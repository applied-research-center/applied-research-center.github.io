// Shared progressive enhancement. Public pages do not load Supabase for anonymous visitors.
const year = document.getElementById("currentYear");
if (year) year.textContent = new Date().getFullYear();
const copy = document.getElementById("copyEmailButton");
const message = document.getElementById("copyMessage");
if (copy && message) copy.addEventListener("click", async () => {
  const email = "applied.irc@gmail.com";
  try { await navigator.clipboard.writeText(email); message.textContent = "Email address copied."; }
  catch { message.textContent = `Copy this email address: ${email}`; }
  message.classList.remove("hidden");
});
const authLinks = () => [...document.querySelectorAll("[data-auth-nav]")];
const base = new URL("../../", import.meta.url);
const authKey = "sb-tuwtxghojyodqbruwttz-auth-token";
let clientPromise;
let subscription;
let navigationSession = null;
function renderNavigation(session) {
  navigationSession = session;
  for (const link of authLinks()) {
    link.textContent = session ? "My Workspace" : "Join AIRC";
    link.href = new URL("join/", base).href;
    link.setAttribute("aria-label", session ? "Open AIRC workspace" : "Join AIRC");
  }
}
async function initNavigation() {
  if (!authLinks().length) return;
  let hasSession = false;
  try { hasSession = Boolean(localStorage.getItem(authKey)); }
  catch { hasSession = true; }
  if (!hasSession) { renderNavigation(null); return; }
  try {
    clientPromise ??= import("./config.js");
    const { supabase } = await clientPromise;
    if (!subscription) subscription = supabase.auth.onAuthStateChange((_event, session) => renderNavigation(session)).data.subscription;
    const { data, error } = await supabase.auth.getSession();
    if (!error) renderNavigation(data.session);
  } catch (error) { console.warn("Navigation session unavailable", error); }
}
initNavigation();
document.addEventListener("airc:pagechange", () => renderNavigation(navigationSession));
window.addEventListener("storage", e => { if (e.key === authKey || e.key === null) initNavigation(); });
// Escape closes open navigation disclosures; native details remain keyboard operable.
document.addEventListener("keydown", e => {
  if (e.key === "Escape") document.querySelectorAll("header details[open]").forEach(el => {el.open=false;});
});
// A real skip link, without altering existing form and dashboard IDs.
const main = document.querySelector("main");
if (main) {
  if (!main.id) main.id = "airc-main";
  const skip = document.createElement("a"); skip.className="airc-skip";
  skip.href=`#${main.id}`; skip.textContent="Skip to main content";
  document.body.prepend(skip);
}

// v1.5: close sibling disclosures and dismiss navigation outside the header.
for (const nav of document.querySelectorAll('.airc-desktop-nav, .airc-mobile-nav nav')) {
  nav.addEventListener('toggle', event => {
    const item = event.target;
    if (!(item instanceof HTMLDetailsElement) || !item.open || item.parentElement !== nav) return;
    for (const sibling of nav.children) {
      if (sibling !== item && sibling instanceof HTMLDetailsElement) sibling.open = false;
    }
  }, true);
}
document.addEventListener('click', event => {
  if (event.target instanceof Element && !event.target.closest('.airc-institution-header')) {
    document.querySelectorAll('.airc-institution-header details[open]').forEach(item => { item.open = false; });
  }
});
