# B1: Boards in Agave — report

Branch `feat/boards`. The Board view at `/app/#board` (a Board entry in the rail) runs the real Excalidraw editor
from a local bundle, saves boards on the engine, takes finished results by drag and drop, and turns frames into shots
for the Video form.

## What works

- **Local Excalidraw.** Excalidraw 0.18.1 with React 18.3.1 and ReactDOM 18.3.1 is built with esbuild 0.28.2 into one
  ES module, `web/vendor/excalidraw/excalidraw.js`. Its stylesheet and every font it loads sit beside it. The page
  points `EXCALIDRAW_ASSET_PATH` at `/vendor/excalidraw/`, and the build also points Excalidraw's own CDN fallback
  there, then fails if the bundle still names a CDN or holds an API key. `vendor-src/excalidraw/build.sh`
  (`npm ci --ignore-scripts`, then `build.mjs`) rebuilds the folder byte for byte; two builds gave the same
  `SHA256SUMS`.
- **Licences.** The build reads the licence of every package esbuild pulled in and stops on anything other than MIT,
  Apache-2.0, BSD, ISC, 0BSD or CC0-1.0. All 83 bundled packages pass. It also finds code inlined in other packages'
  prebuilt files (7 packages) and stops on any it has no notice for. Fonts are OFL-1.1, except Comic Shanns, which
  is MIT. Every notice is in `web/vendor/excalidraw/LICENSES.txt` and summarised in `NOTICE`.
  `web/vendor/README.md` gives source, version, licence and the sha256 of each of the 236 files.
- **Gateway** (`gateway/src/boards.rs`): `GET /api/boards`, `GET /api/boards/load?name=`, `POST /api/boards/save`,
  `/rename` and `/delete`. Boards are saved as `data/boards/<name>.excalidraw`. All five routes sit behind the
  existing `guard()` (Host, Origin, Sec-Fetch-Site, JSON, launch cookie).
  - Names are a strict file-name set with no dots or slashes, and names that differ only in letter case count as the
    same board. Every lookup matches the exact name in the folder's listing, so it behaves the same on macOS.
  - Each board is limited to 25 MB of compact JSON (as the page measures it), and the save route's body limit
    matches. Larger files in the folder are neither read nor listed.
  - Each file is opened once, without following links, and checked on that handle.
  - Writes are atomic and owner-only, through `fsutil::write_private`.
  - Symlinks and hard links are never treated as boards, and saving over a planted link replaces the link.
  - A save can carry the `rev` it loaded. If the board changed since, it gets 409 `board_changed`, and the page offers
    "Save over it". If the board was renamed or deleted since, it gets 404, and the page offers to save it again.
  - Leftover temp files in `data/boards` are cleared at startup.
- **Studio.** The board bar has Open, a name box, and New, Save, Rename and Delete. Delete takes two clicks, and the
  drawing stays on screen, as an untitled board of its own, so a mistaken delete can be saved again. Unsaved changes
  survive switching to another mode and back, because the editor stays mounted. They also survive opening another
  board or a new one: each board, and each untitled board, is kept in memory under its own entry. Saved boards show
  "(unsaved changes)" in the Open list, untitled ones "Untitled board N (unsaved)", and both come back when reopened.
  The browser asks before leaving the page with unsaved changes.
- **Boards from elsewhere.** A board only ever shows embedded pictures. A picture whose file is a web address, and
  every iframe or web embed, is left out when a board opens, is dropped on the canvas or changes, and the page says
  so. A paste carrying web pictures or embeds is refused, from the keyboard or from the canvas menu's Paste, before
  anything is added. A library item with a web embed (an imported `.excalidrawlib`) is taken out of the library. The
  web-embed tool and the library's Browse libraries link are hidden, and a picture's link opens only when it is one
  of the studio's own `/outputs/` files.
- **Drop.** The Results column holds the studio's last 24 finished results as cards. Drag one onto the board, or press
  Place.
  - Pictures are shrunk to 1600 px on the long side and about 1.9 MB at most (WebP, or JPEG as a fallback), and get
    smaller steps if needed.
  - Videos go on as a still from 0.5 s in (a third of the way into shorter clips). If no frame can be read within
    10 s, they go on as a plain card instead. 3D models go on as their thumbnail, or a plain card if they have none.
    Both link to the result's file, which opens in a new tab, and get a text label grouped with the still.
  - A result dropped on a frame joins that frame.
- **Frames become shots.** Each frame lists as a shot, in reading order. Its text (labels left out) is the prompt. Its
  start image is its first picture, where a picture (a studio picture result, or one drawn or dropped by hand) beats
  a video or model still and reading order breaks ties (Christian's call, 2026-10-23): the result's original
  `/outputs` file, or for other pictures the board's copy,
  uploaded with `/api/uploads`. Plain cards are never used. Send to Video switches to Video, fills the prompt and the
  reference tray, and says to check the model and cost and press Generate. It starts no job: the check compares the
  job count before and after.

## Checks

After the review fixes:

- `cargo test --offline`: **178 passed**, 0 failed, 2 ignored, on this Mac (case-insensitive APFS). Before this
  branch it was 168. The 10 new tests are in `boards.rs`: 6 from the first round, 3 from the review fixes and 1 from
  round 2. The review fixes also extended 3 existing tests.
- `cargo clippy --all-targets --offline -- -D warnings`: clean.
- gitleaks 8.30.1, the CI `secrets` step (`gitleaks git . --redact --exit-code 1`): no leaks over the full history.
- `sha256sum -c web/vendor/excalidraw/SHA256SUMS`: all 236 files match. The README list matches `SHA256SUMS`.
- Browser checks, now in `tools/browser-checks/`. Each ran in headless Chromium against a test-mode gateway
  (`AGAVE_FAKE_PROVIDERS=1`) and printed `ok` on every step:
  - `board.mjs`, at 1440×900 and 390×844: the whole flow, with no sideways scroll at 390 px. It passed 5 runs. One
    earlier run printed a problem line that my output filter hid, so I don't know what it was. It did not come back
    in the next 4 runs.
  - `hostile-board.mjs`: the review's hostile board, opened, dropped as a file, pasted with the keyboard and with
    the canvas menu's Paste (right-click, Paste), and Send to Video on its shot.
  - `untitled-boards.mjs`: New, reopening and Delete with several untitled boards.
  - All three: **no console errors or warnings, no request off 127.0.0.1**.
  - After round 2, on this Mac (headless Chrome for Testing): all three passed; `board.mjs` and `hostile-board.mjs`
    3 runs each, `untitled-boards.mjs` 1 run.
  - Against the code from before the fixes, `hostile-board.mjs` failed 8 of its steps, with requests to
    attacker.example. `untitled-boards.mjs` failed on New.

## Bundle size

- `excalidraw.js`: 3,180,022 bytes. About 1.8 MB of that is Excalidraw's own font-subsetting WebAssembly, stored as
  text.
- `excalidraw.css`: 144,644 bytes.
- `LICENSES.txt`: 145,493 bytes.
- `fonts/`: 13 MB, mostly the Xiaolai CJK font in 209 pieces.
- In total, 236 files and 16.5 MB (16,538,212 bytes). The bundle loads only when the board first opens, and fonts load
  only when a board uses them.

## What does not work, and decisions to check

- **Left out for licence reasons:**
  - Mermaid ("Mermaid to Excalidraw" now says it is not available).
  - Liberation Sans 1.05, which is GPL with a font exception; Excalidraw only uses it server-side.
  - `pako`, which is MIT and Zlib; replaced by a shim on `fflate` (MIT).
- **fractional-indexing:** the original package (CC0-1.0, by Rocicorp) ships as published, with its CC0 dedication in
  `LICENSES.txt`. The earlier shim and its comparison are gone.
- **SVG export:** Excalidraw subsets fonts with WebAssembly, and the page policy (`script-src 'self'`, no
  `wasm-unsafe-eval`) blocks that. An SVG export embeds each whole font and logs two console errors ("Failed to use
  workers for subsetting" and "Skipped glyph subsetting"). PNG export is unaffected. I did not change the page
  policy. The README and CHANGELOG now state this.
- **Video stills in this test browser:** headless Chromium on Linux has no H.264 decoder, so video thumbnails in
  Results were blank and the placed "still" fell back to a plain card. That fallback path is tested. On this Mac,
  headless Chrome for Testing decodes the test video, and the placed still is a real frame. Desktop Chrome and Safari
  were not tried.
- **HTML pasted through the canvas menu:** Excalidraw handles HTML with a picture from the web before its `onPaste`
  runs, so the board cannot refuse it there. Excalidraw then fetches the picture, and the page policy
  (`connect-src 'self'`) refuses the fetch. No request leaves the studio, but the console shows two policy errors and
  Excalidraw shows its own "Failed to fetch image" dialog; the board adds no note of its own. A keyboard paste of the
  same HTML is refused with a note.
- **First key after load:** right after the page loads, Excalidraw ignores the first keyboard shortcut until it has
  focus. This is Excalidraw's behaviour; the toolbar works at once.
- **Drag sources:** the drag source is the board's Results column. Gallery cards are hidden while the board shows,
  so they are not drag sources.
- **Listing cost:** each list call reads every board file of 25 MB or less to hash it. This is fine for tens of
  boards, but slow with hundreds of large ones.
- **macOS:** the letter-case fix passes on this Mac's case-insensitive APFS (`cargo test --offline` in `gateway/`).
- **Secret in history:** the first board commit (`7f52913`) still holds Excalidraw's public Firebase web key.
  `.gitleaksignore` names that one finding, so CI passes. Removing it from history would mean squashing the branch
  and force-pushing, which I have not done.
- **Video form limits:** Send to Video fills one shot at a time. A shot whose words are over the engine's 2,000
  characters is refused at Generate with the usual message.
- **Network at build time:** `cargo fetch` had to run once, because this container had no crate cache. Building the
  bundle needs npm. Nothing uses the network at runtime.

## Next steps

1. Check video stills and the drag feel in desktop Chrome and Safari with real H.264 results.
2. Decide on allowing `wasm-unsafe-eval` for SVG export, and on squashing the branch before it merges, so `main`
   never holds the Firebase key (then drop `.gitleaksignore`).
3. "Send all shots": queue each frame as its own filled Video form, each still waiting for its own Generate.
4. Let gallery cards drag onto the board when both are visible (a split view).
5. Cache `rev` by mtime and size so listing does not hash every board.

## Review fixes

Two reviews came in: security (`docs/reviews/B1-security.md` on `claude/b1-review-security`) and fit
(`docs/reviews/B1-fit.md` on `claude/b1-review-fit-wh9dxc`). There is one commit per finding.

| Finding | Fix | Commit |
|---|---|---|
| macOS bug | `load("Shots")` found SHOTS.excalidraw after a rename on a case-insensitive disk. Every lookup now uses the exact name from the folder's listing. | `f96da43` |
| Security I2 | The 25 MB limit is measured on compact JSON. New test: a body just under the limit, made of many small strokes. | `f233bd4` |
| Security N1 | Files over 25 MB in the folder are not read or listed. | `8e5fff5` |
| Security N2 | One handle (`O_NOFOLLOW`, `O_NONBLOCK`); type, link count and length are checked on it. | `214ba39` |
| Security N3 | A save with a `rev` for a board that no longer exists gets 404, and the page asks. | `3614a79` |
| Security N4 | An oversized rename or delete body gets `bad_request`; the API.md part is in `1e659e9`. | `e7473f5`, `1e659e9` |
| Security I1 | `scrub()` runs when a board opens and on every change, and on board files dropped on the canvas. Pastes that reach the web are refused, `validateEmbeddable` returns false, and Shots and Send to Video use `data:` pictures only. Covered by `hostile-board.mjs`. | `9a3d196` |
| Security N5 | `openLink` opens only `/outputs/` links. | `cd1239f` |
| Security N6 | `save()` returns early while Save is disabled. | `859184b` |
| Security N7 | Browse libraries is hidden. | `c191c33` |
| Security I0, fit 10 | The build blanks Excalidraw's Firebase config and fails on any API key. `.gitleaksignore` covers the old commit. | `efe095b` |
| Fit 1 | Notices for fonteditor-core, harfbuzzjs (with its Apache-2.0 Zephyr and MIT/NCSA emmalloc parts), glur, multimath, object-assign, webworkify and inherits. The build fails on inlined code with no notice. | `a5e2640` |
| Fit 2, 4 | The original fractional-indexing package, credited as published. The comparison is dropped with the shim. | `57c6d8c` |
| Fit 3 | Each untitled board is kept under its own key. New and Delete keep every unsaved drawing. Covered by `untitled-boards.mjs`. | `9248352` |
| Fit 5 | Video stills time out after 10 s and are refused when the video is zero-width. API.md now says when the still is taken. | `ce73ccf` |
| Fit 9 | The web-embed tool is hidden, and API.md says what a board leaves out. | `c99d451` |
| Fit 6 | The known gaps are listed in the README and the CHANGELOG. | `5507082` |
| Fit 7 | NOTICE names exactly the licences in `LICENSES.txt`. | `fbbf643` |
| Fit 8 | API.md lists `500 read_failed`. | `ab6e68c` |
| (checks) | The end-to-end board check is kept in `tools/browser-checks/board.mjs`. | `e2674bf` |

The bundle was rebuilt three times: for I0, fit 1 and fit 2. Each rebuild updated `SHA256SUMS` and the list in
`web/vendor/README.md`. The last rebuild reproduced byte for byte.

### Round 2

| Finding | Fix | Commit |
|---|---|---|
| R2-1 | The paste check also runs in Excalidraw's own `onPaste`, inside `pasteFromClipboard`, before anything is added. That covers the canvas menu's Paste, which fires no paste event. The window listener stays, for HTML with a web picture, which Excalidraw handles before `onPaste`. `hostile-board.mjs` pastes through right-click, Paste. | `7fc48fe` |
| R2-2 | `onLibraryChange` takes library items with an `iframe` or `embeddable` out through `api.updateLibrary`. Checked by hand: an imported `.excalidrawlib` with one such item kept only the other item, and nothing loaded from elsewhere. | `e68a649` |
| R2-3 | A save with a `rev` whose name matches a board only apart from letter case gets 404, so the page offers to save it again. New test. API.md says so. | `a966980` |
| R2-4 | The macOS bullet now says the fix passes on this Mac. Next step 6 is gone. | this commit |
| R2-5 | The result link was never lost. Place puts a result in the middle of the view, which in this check was inside the frame. On this Mac the video's still is a real frame, so it came first in the frame's reading order and became the start picture, sent as the board's WebP copy. On Linux the still was a plain card, which shots skip. The check now scrolls the view before Place, so the video lands below the frame, and a new step checks that. The existing assertions are unchanged. No product code changed. | `204bac6` |

### Round 3 (2026-10-23, the round-2 fix diff `aa5dbd2..5ecfc19`)

Verdict: MERGE. No Important findings; two nits.

| Finding | Outcome |
|---|---|
| R3-1 | The HTML-through-the-menu bullet above said the board says nothing; Excalidraw shows "Failed to fetch image". Reworded. |
| R3-2 | After a rename that changed only letter case in another window, the 404 handler offers "Save it as <name>", which the server then refuses with `board_exists` ("Pick another name"). Nothing is lost; one extra click. Left as is. |

Verified by the critic: `onPaste` receives the same `{elements, files}` the scrub checks for both copied-elements formats; image files, text, spreadsheet and mermaid pastes are not blocked; hostile-board.mjs step 5 fails with the old `board.js` and passes with the new; the remaining HTML-through-the-menu gap cannot leak the IP (`DOMParser` loads nothing, the `fetch` is blocked by `connect-src` before DNS); `onLibraryChange` cannot loop; a save without a rev to a case variant still gets 409. On this Mac: 178 passed, 0 failed, 2 ignored; clippy clean; all three browser checks pass with no request off 127.0.0.1.

Decided by Christian on 2026-10-23: a picture in a frame wins over a video still, reading order as the tie-break (built on main after the merge; `board.mjs` places the video still in the frame above the picture and checks the picture is sent); the branch was squash-merged into `main` so it never holds the public Firebase web key, and `.gitleaksignore` was dropped.

### After the merge (2026-10-23, on main)

Christian's call: a picture in a frame wins over a video or model still as the shot's start picture; reading order
breaks ties. `shots()` ranks pictures (a studio picture result, or one drawn or dropped by hand) before stills; plain
cards still never count. `board.mjs` now places the video still inside the frame, above the picture, and checks the
picture is what Send to Video uses. README, API.md, CHANGELOG and the Board help text say the rule.

Checks on the Mac against a fresh test gateway: `board.mjs` passed 4 of 5 runs; the one failure was the first run on
a cold gateway, which did not show a Results card within the check's 15 s wait (the seeded jobs were done). It did
not come back in the four runs after. `hostile-board.mjs` and `untitled-boards.mjs` pass. Note for the Mac: with
many old fake results in `data/fake-providers` (129, 63 of them videos) the check reports aborted video loads
(`net::ERR_ABORTED`) as problems; run it against a fresh test folder.
