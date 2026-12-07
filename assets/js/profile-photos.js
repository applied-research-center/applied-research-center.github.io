
const PHOTO_BUCKET = "applicant-photos";
const PHOTO_MAX_SIZE = 5 * 1024 * 1024;
const PHOTO_URL_SECONDS = 3600;

const ALLOWED_PHOTO_TYPES = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
};

/**
 * Get the authenticated user's ID.
 */
async function getAuthenticatedUser(supabase) {
    const {
        data: { user },
        error
    } = await supabase.auth.getUser();

    if (error) throw error;

    if (!user) {
        throw new Error("You must be logged in to manage your profile photo.");
    }

    return user;
}

/**
 * Retrieve a profile and its signed photo URL.
 * Preserves the existing function interface.
 */
export async function getProfilePhoto(supabase, profileId) {
    const { data: profile, error } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_path")
        .eq("id", profileId)
        .single();

    if (error) {
        throw new Error(
            `Profile database lookup failed: ${error.message} (Code: ${error.code || "N/A"})`
        );
    }

    if (!profile.avatar_path) {
        return {
            ...profile,
            avatar_url: ""
        };
    }

    const { data, error: urlError } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrl(profile.avatar_path, PHOTO_URL_SECONDS);

    if (urlError) {
        throw new Error(
            `Storage signed URL generation failed: ${urlError.message} (Code: ${urlError.statusCode || urlError.status || "N/A"})`
        );
    }

    return {
        ...profile,
        avatar_url: data?.signedUrl || ""
    };
}


/**
 * Retrieve profile photos for multiple members using their profiles.id values.
 * Returns a Map keyed by profiles.id, so assignment-table IDs are never used
 * as storage identifiers.
 */
export async function getProfilePhotos(supabase, profileIds) {
    const ids = [...new Set((profileIds || []).filter(Boolean))];
    if (!ids.length) return new Map();

    const { data: profiles, error: profileError } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_path")
        .in("id", ids);

    if (profileError) throw profileError;

    const paths = [...new Set((profiles || []).map(profile => profile.avatar_path).filter(Boolean))];
    const urlByPath = new Map();

    if (paths.length) {
        const { data: signedFiles, error: signedError } = await supabase.storage
            .from(PHOTO_BUCKET)
            .createSignedUrls(paths, PHOTO_URL_SECONDS);

        if (signedError) throw signedError;
        (signedFiles || []).forEach(file => {
            if (file.path && file.signedUrl) urlByPath.set(file.path, file.signedUrl);
        });
    }

    return new Map((profiles || []).map(profile => [profile.id, {
        ...profile,
        avatar_url: profile.avatar_path ? (urlByPath.get(profile.avatar_path) || "") : ""
    }]));
}

/**
 * Upload a new photo or replace the existing photo.
 * Always operates on the authenticated user's own profile.
 */
export async function uploadProfilePhoto(supabase, file) {
    const user = await getAuthenticatedUser(supabase);

    if (!file) {
        throw new Error("Please select a photo first.");
    }

    const extension = ALLOWED_PHOTO_TYPES[file.type];

    if (!extension) {
        throw new Error("Only JPG, PNG, and WebP photos are allowed.");
    }

    if (file.size > PHOTO_MAX_SIZE) {
        throw new Error("Photo size must not exceed 5 MB.");
    }

    // Retrieve the existing photo path.
    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("avatar_path")
        .eq("id", user.id)
        .single();

    if (profileError) throw profileError;

    const oldPath = profile.avatar_path;

    // Generate a unique path inside the user's own folder.
    const uniqueId = globalThis.crypto?.randomUUID?.()
        || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const newPath = `${user.id}/${uniqueId}.${extension}`;

    // Upload the new photo.
    const { error: uploadError } = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(newPath, file, {
            contentType: file.type,
            upsert: false
        });

    if (uploadError) throw uploadError;

    // Update the profile only after the upload succeeds.
    const { error: updateError } = await supabase
        .from("profiles")
        .update({
            avatar_path: newPath
        })
        .eq("id", user.id);

    if (updateError) {
        // Remove the new upload if the database update fails.
        const { error: cleanupError } = await supabase.storage
            .from(PHOTO_BUCKET)
            .remove([newPath]);

        if (cleanupError) {
            console.error("New photo cleanup failed:", cleanupError);
        }

        throw updateError;
    }

    // Delete the previous photo only after the database update succeeds.
    let cleanupWarning = "";

    if (
        oldPath &&
        oldPath !== newPath &&
        oldPath.startsWith(`${user.id}/`)
    ) {
        const { error: deleteError } = await supabase.storage
            .from(PHOTO_BUCKET)
            .remove([oldPath]);

        if (deleteError) {
            console.error("Previous photo cleanup failed:", deleteError);
            cleanupWarning = "The previous photo could not be deleted.";
        }
    }

    // Retrieve the newly saved photo.
    const { data: signedData, error: signedError } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrl(newPath, PHOTO_URL_SECONDS);

    if (signedError) {
        console.error("Photo signed URL error:", signedError);
    }

    return {
        avatar_path: newPath,
        avatar_url: signedData?.signedUrl || "",
        cleanupWarning
    };
}

/**
 * Remove the authenticated user's current profile photo.
 */
export async function removeProfilePhoto(supabase) {
    const user = await getAuthenticatedUser(supabase);

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("avatar_path")
        .eq("id", user.id)
        .single();

    if (profileError) throw profileError;

    const oldPath = profile.avatar_path;

    if (!oldPath) {
        return {
            avatar_path: null,
            avatar_url: ""
        };
    }

    // Clear the database reference first.
    const { error: updateError } = await supabase
        .from("profiles")
        .update({
            avatar_path: null
        })
        .eq("id", user.id);

    if (updateError) throw updateError;

    // Delete only a photo inside the user's own folder.
    if (oldPath.startsWith(`${user.id}/`)) {
        const { error: deleteError } = await supabase.storage
            .from(PHOTO_BUCKET)
            .remove([oldPath]);

        if (deleteError) {
            console.error("Photo deletion failed:", deleteError);

            return {
                avatar_path: null,
                avatar_url: "",
                cleanupWarning: "The profile photo was removed from your profile, but its stored file could not be deleted."
            };
        }
    }

    return {
        avatar_path: null,
        avatar_url: ""
    };
}
