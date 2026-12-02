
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
