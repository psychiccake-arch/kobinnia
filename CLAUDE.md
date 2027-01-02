# Kobinnia
Handwriting journal and planner web app (PWA) for one person, used on an iPad (Apple Pencil + finger) and an Android device, synced through that person's own Google Drive. Original art and layouts only: do not copy Zinnia's assets, templates or branding.

## Layout
- `app/`: the whole site. Plain ES modules, no build step. `Code.gs.txt` is the Google Apps Script that runs in the owner's account.
- `tests/`: browser tests. `tests/lib.cjs` runs the real `Code.gs.txt` against a fake Drive.
- `notes/`: Obsidian vault with the project notes.

## After every change
1. Run the tests, in parallel: `editor`, `sync`, `fonts`, `turn`, `tour`, `cover`, `color`, `paint`, `land`, `smudge`, `tape`, `stickers`, `scrap`, `scrap2`, `straight`, `hold`, `shapes`, `update`, `share`, `find`, `fill`, `coloring`, `pdf`, `daily`, `lock`, `voice`, `offline`, `fun`, `textbox`, `shots <folder>`.
2. If any file in `app/` changed, bump `VERSION` in `app/sw.js`, or devices keep the old copy.
3. Add an entry to `notes/Log.md`, and to `notes/Decisions.md` for a real decision.
4. Commit and push. The user asked for this so nothing is lost.

Never commit fonts the owner bought: the repo is public, and she adds them inside the app.
Never commit a connection code, script key or web app URL: together they open the journals.

## Running tests
Node is not installed on this PC. `pip install playwright` in a venv includes one:
`PW=<venv>/Lib/site-packages/playwright/driver/package <venv>/Lib/site-packages/playwright/driver/node.exe tests/sync.cjs`
They use the installed Chrome.

## Data rules
- `in` on an item is the flip-up note it is tucked under. `D.sorted` lists only what is showing; `D.everything` lists all. `cl` on a stroke is the stencil it was painted through. Her own stickers are `a_` docs with `jid: 'stickers'`.
- Scrapbook papers, edges, frames, ribbons, stamps and clips (`scrap.js`) are saved by name. Never rename, remove or visibly change a released one.
- Stickers are saved by name, and labels by their place in the list. Never rename or remove one, and only add labels at the end. The painted ones (`stickers4.js`) share drawing tools in `kit`, so changing a tool changes stickers already on pages.
- `ne` on a placed sticker is its white outline: 1 is none, 0 is white. Missing means white for built-in ones and as saved for her own (`st: 1`).
- `opt.fun` on a calendar page is the holiday look (`fun.js`). It may only fill empty space, and its pictures stay where they are once released. Moving holidays are worked out, except Lunar New Year, Passover, Hanukkah, the Eids, Ramadan, Purim, Rosh Hashanah and Yom Kippur, which are lists that end in 2040, and Diwali, which ends in 2030.
- Holidays she turns on or off are saved by name (`n` in `HOLIDAYS`, `fun.js`) as `t: 'hol'` items in `p_dates`. Never rename one.
- Never change a washi tape pattern that is already released (`draw.js`, `tapes.js`). Add a new one.
- A smudge (`t: 'm'`) is a path re-applied to whatever is under it, never pixels. `er: 1` marks an eraser rub over smudged paint.
- A paint stroke stores its path, brush and seed, never pixels. Changing a brush in `paint.js` changes paintings already made with it: add a new brush instead.
- Each page item has an edit time `u`; merging keeps the newest of each item (`merge.js`). Deletes are markers (`d: 1`), never removals.
- `spots()` in `templates.js` lists the dates on a calendar page that can be tapped. A new dated layout should add its own with `c.spot` or `c.dayspot`.
- A fill (`t: 'f'`) is closed loops in `p`, placed under the lines around it. Coloring pages (`coloring.js`) draw their lines again on top of everything. Never change a released one. Her own layouts are `a_` docs with `jid: 'layouts'`.
- Birthdays and dates are items in one doc, `p_dates` (`jid: 'dates'`), drawn by the layouts. A journal's passcode is `lock` on its `j_` doc, hashed. It hides pages in the app only: anything new that lists pages must skip `locked()` journals.
- A voice note (`t: 'v'`) points at an `a_` doc with its sound in `voice` (IMA ADPCM, base64). Never change how `voice.js` reads it, or old recordings turn to noise.
- Save on the device first, then Drive. A page is 1000 x 1400 units, or 1400 x 1000 when `meta.land` is set. Every layout needs both a portrait (`templates.js`) and a landscape (`landscape.js`) version. Never move things in an existing layout: people have written on it.
- Changing `Code.gs.txt` means the owner must paste and redeploy it by hand, so avoid it when possible.
