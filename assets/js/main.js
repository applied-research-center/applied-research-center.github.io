
import { supabase } from "./config.js";


// Update copyright year
const currentYear = document.getElementById("currentYear");

if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
}


// Copy AIRC contact email
const copyButton = document.getElementById("copyEmailButton");
const copyMessage = document.getElementById("copyMessage");

if (copyButton && copyMessage) {
    copyButton.addEventListener("click", async () => {
        const email = "applied.irc@gmail.com";

        try {
            await navigator.clipboard.writeText(email);
            copyMessage.textContent = "Email address copied.";
        } catch (error) {
            copyMessage.textContent = `Copy this email address: ${email}`;
        }

        copyMessage.classList.remove("hidden");
    });
}


// Shared authentication navigation
const authNavLinks = document.querySelectorAll("[data-auth-nav]");

function updateAuthNavigation(isLoggedIn) {
    authNavLinks.forEach((link) => {
        if (isLoggedIn) {
            link.textContent = "Sign Out";
            link.href = "./index.html";
            link.setAttribute("aria-label", "Sign out of AIRC");

            link.onclick = async (event) => {
                event.preventDefault();

                const { error } = await supabase.auth.signOut();

                if (error) {
                    alert("Unable to sign out. Please try again.");
                    return;
                }

                window.location.replace("./index.html");
            };
        } else {
            link.textContent = "Join AIRC";
            link.href = "./join.html";
            link.setAttribute("aria-label", "Join AIRC");
            link.onclick = null;
        }
    });
}


// Check existing session
async function initializeAuthNavigation() {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
        console.error("Session check failed:", error.message);
        updateAuthNavigation(false);
        return;
    }

    updateAuthNavigation(Boolean(data.session));
}

initializeAuthNavigation();


// Keep navigation updated when authentication changes
supabase.auth.onAuthStateChange((event, session) => {
    updateAuthNavigation(Boolean(session));
});
