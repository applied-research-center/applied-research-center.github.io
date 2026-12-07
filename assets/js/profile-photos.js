
export async function getProfilePhoto(supabase, profileId) {
    const { data: profile, error } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_path")
        .eq("id", profileId)
        .single();

    if (error) throw error;

    if (!profile.avatar_path) {
        return {
            ...profile,
            avatar_url: ""
        };
    }

    const { data, error: urlError } = await supabase.storage
        .from("applicant-photos")
        .createSignedUrl(profile.avatar_path, 3600);

    if (urlError) throw urlError;

    return {
        ...profile,
        avatar_url: data?.signedUrl || ""
    };
}
