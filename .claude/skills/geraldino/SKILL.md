---
name: geraldino
description: Maintain Geraldino’s German children’s music site geraldino-musik.de, its static HTML, music player, concert calendar and GitHub editor.
---

# Geraldino

Read the project README for the file map and local preview. Keep the public page and editor in German. Write for children, families and concert organizers. Design decisions belong to the owner. Preserve the approved combination of the original site, geraldino.net cover grid, sticky header and wavy hover. Keep refactoring separate from visual changes. Check contrast, long German words, touch navigation and the booking link.

## Editing

- Keep the static one-page site, native modules and HTTP preview. No build step. Keep anchors stable, including #ueber for the biography.
- Keep public text and concerts in index.html. Editors use the German Webmaster form only. Preserve #hallo-content, #musik-content and #bio-content with a heading and one plain paragraph each. Preserve ul#dates-list. The editor maps the form to plain text and attributes via admin/pages.js. Preserve the data-webmaster version and the unique selectors.
- Do not invent personal details or concert listings. Preserve the single .catalog in descending year order and MusicAlbum and MusicRecording microdata. Do not separate release types. Load one player on demand. Map links via services.js, omit Amazon and Pandora and keep unknown service links usable. Use admin/schema.js and the shared dialog in admin/editor.js for events, albums, songs and services. Keep admin/release.js and the editor template in sync with public markup. Verify streaming links and distinguish original release dates from reissues.
- Use admin/dates.js and calendar.js for calendar logic. Validate day, city and link. Treat dates as calendar days across time zones. Keep each performance editable as one MusicEvent. Shared data for consecutive matching shows uses itemref.
- Run node server.mjs for the localhost Webmaster. It writes index.html and uploaded images to the local working copy. Keep the loopback binding, origin validation and conflict checks. The hosted admin writes to leon-k-martin/geraldino on main via admin/github.js. Keep credentials in memory. Use the offline browser test for writes. Preserve drafts after errors and block stale updates.
- Keep CNAME and deployment settings separate from code cleanup. Do not publish without authorization.

## Sections and assets

- Keep Home first. The logo links to /. Keep the other sections in the same order as their navigation links. Under Seiten, + adds a section and Reihenfolge changes both orders. Preserve stable IDs on edits, including custom sections. Use the shared schema, dialog and arrow controls for new content.
- Keep the selected Startlied on the track via data-start. Preserve it across reordering. An explicit service choice takes priority. Use playerSource for availability checks.
- Keep unused illustrations in the ignored _archive directory. Do not expose a download gallery. The favicon uses the G from the logo.
- Check the styled Webmaster preview in Chrome and WebKit. Keep the iframe sandboxed with scripts disabled. Test draft saves against a disposable copy and mock GitHub. Hosted changes combine the HTML and images in one fast-forward update.

## Verification

Run node tests/site.cjs and node tests/local.cjs with Playwright and Chrome. Only perform test writes in the disposable project copy. Inspect narrow and wide screenshots, including the editor. Verify both working and empty calendars, accents, portrait loading, missing data, conflicts, and keyboard navigation. The test mocks streaming providers, so it checks the integration markup only. The optional SHOTS environment variable points to an existing directory for screenshots.

Edit this file through .claude/skills/geraldino. The .agents/skills/geraldino symlink exposes the same instructions to Codex.
