# AIRC v1.4 — single clean-route website

Each page lives in its route folder as index.html. Edit root index.html for the home page; other public pages have their own static header markup. The shared CSS is assets/css/style.css. JavaScript in assets/js/main.js updates elements carrying data-auth-nav; the desktop Open Positions link intentionally does not carry that attribute. Mobile navigation and footer retain portal access.

## Preview
Run `python -m http.server 8000` in this directory, then open http://localhost:8000/. Do not use file://. Existing CDN dependencies require internet access.

## Required deployment precautions
Back up your production repository. In Supabase Authentication > URL Configuration, add the exact production URLs https://applied-research-center.github.io/login/ and https://applied-research-center.github.io/reset-password/ to Redirect URLs before deploying. Verify email templates, any custom redirects and third-party integrations use these new paths. Existing emailed or bookmarked .html links will no longer work once the redirect files are removed; keep v1.3 until outstanding authentication links expire or are reissued. Do not remove old allowlist entries until migration is complete. Deploy folder contents to the GitHub Pages repository root, including .nojekyll. Delete obsolete standalone HTML files from the repository (not just overwrite). No schema changes. No npm build required; Tailwind/DaisyUI CDN dependencies remain.

## Changes
Desktop header has one rounded Open Positions link to /join/ on all public pages that use the desktop header. Homepage Lab Portal links to /login/. Removed 31 legacy redirect stubs. Updated registration and password reset callback URLs. Static validation only; browser and live authentication tests remain necessary.


## v1.5 navigation
- Uses supplied updated homepage and CSS as the base.
- All 15 existing/new institutional headers have the same navigation hierarchy. Mobile retains Lab Portal access.
- New directory routes: /researchers/, /events/, /publications/. Researchers and events contain honest empty states until approved content is available.
- No schema, storage, or authentication configuration changes.
- No additional library or backend request for navigation.
- Run `python -m http.server 8000` from this folder, then open http://localhost:8000/.
- Browser and live authentication testing still required. Existing CDN dependencies retained.

## v1.8 CMS foundation

### Install in this order
1. Back up the Supabase project and current website. Confirm the current founder profiles are legitimate.
2. In Supabase SQL Editor, run the separately supplied `AIRC_v1.8_CMS_migration.sql` once as the project owner. It creates only three CMS tables, their indexes/policies, a trigger and a publishing function. Do not run the old context-only schema export. The migration is transactional and deliberately fails if its tables already exist.
3. Review the editor allowlist using the SELECT statement at the end of the migration. The existing founders are enrolled once; later access changes require the project owner to maintain `cms_editors`. Existing recruitment roles and RLS policies are untouched. Never grant CMS edit access to applicants or use a service-role key in frontend code.
4. Deploy the contents of this AIRC directory to the GitHub Pages repository root, including `.nojekyll`. Hard-refresh your browser. No build step or new dependency is needed.
5. Sign in as an authorized founder and open Admin Dashboard > Website Content (`/admin/content/`).

### Included
- Six editable text slots on Home and About; original text remains in the HTML as fallback.
- News, events, journal and conference publication entries: title, plain-text body, optional HTTPS link and optional date. No HTML editing or media upload in this release.
- Drafts and published snapshots are independent; draft saves do not change public content. Publish operates atomically on the selected saved revision. Unpublish preserves the draft. Existing static news remains displayed; empty event/publication placeholders are hidden only when corresponding published records exist.
- Founder CMS access is enforced by RLS against a dedicated owner-maintained allowlist, not solely by the browser role check.
- Public reads use the existing Supabase publishable key with no session token. One request on CMS-enabled pages, a 60-second in-memory cache and a 5-second timeout. No polling. Public lists display the latest 100 entries; the admin list uses 25-row pagination. Current visitors see edits on reload or subsequent navigation after cache expiry, not automatically while remaining on the page.
- All published content is rendered as plain text; external links must use HTTPS. Existing static HTML remains if the API is unavailable. Search engines without JavaScript see the static fallback, not the CMS edits; build-time SEO publishing is deferred.

### Verification after deployment
- As founder, edit and save a homepage draft. In a private browser confirm no public change. Publish and reload; check the text and typewriter. Edit again without publishing and confirm the previous published copy remains. Unpublish and confirm static fallback returns.
- Create an event, publish it, verify the event page, unpublish and verify empty state returns. Check News, Journal and Conference similarly.
- As an applicant or recruitment-only admin, confirm the CMS workspace is unavailable; test that direct API requests cannot read drafts or modify published records. An anonymous request should only read published content. SQL policies have not been executed against production in this delivery.
- Confirm Home/About navigation, browser Back/Forward, Join, login, applications, and researcher management still work. Existing public navigation requires root-level hosting.

### Deferred
Navigation editing, arbitrary page creation, full page editing, media library, appearance controls, SEO settings, public leadership/researcher publishing, and automated GitHub build/publish integration. These are not part of the foundation release.
