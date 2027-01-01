# Decisions
**Web app, not app store apps.** One version for iPad and Android, no store fees or Mac needed.

**Google Apps Script, not Google Cloud sign-in.** A small script in her own account does the saving. No Cloud project, and no signing in again every hour. The trade-offs: Google asks for access to all of Drive even though the script only uses the Kobinnia folder, and anyone with the connection code could read the journals.

**Merge by item, not by page.** If both devices change the same page while apart, both sets of changes are kept.

**A drawn cover is a hidden page.** It uses the same editor and sync as pages, so the Drive script did not have to change.

**Original art only.** All layouts, covers and stickers were made for Kobinnia. Fonts are open licensed.

**Her fonts stay out of the repo.** The repo is public, so putting bought fonts in it would be giving them away. She adds them in the app instead.
- A passcode hides a journal in the app but does not scramble the pages in Drive. Scrambling would mean a forgotten code loses the journal for good.
- Voice notes are stored as squeezed plain sound (IMA ADPCM in an `a_` doc), not the recorder's own format. iPads and Android tablets record differently, and this plays on both. About 2.7 MB for 3 minutes.
- Painted stickers (`stickers4.js`) are drawn by recipes in code, not stored as pictures. They add little to the download, work offline and come out the same on every device.
- The outline choice is saved on each placed sticker (`ne`), not on the sticker itself. Everything already on a page looks the same until she changes it, and her own saved pictures are never altered.
- The holiday look is a setting on a calendar page, not new layouts. That way she can turn it on for pages she has already written on, and nothing moves.
- Chosen holidays are kept with her dates instead of in each journal, so she chooses once and it is the same everywhere.
