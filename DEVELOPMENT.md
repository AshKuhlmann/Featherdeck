# Developing Featherdeck

The app runs directly from `docs/`. No build, account or runtime package installation is required. Use an isolated browser profile for manual tests. Localhost and GitHub Pages have separate libraries.

## Local setup

From the repository root, run the following command and visit [127.0.0.1:8080](http://127.0.0.1:8080/).

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

Opening the HTML file directly will not exercise the module loader and service worker correctly. If an older version appears, wait for **Update available** or close every tab for this local origin and reopen it online. Only clear site data in a disposable profile.

## Tests

Use Node.js 24. The fast suite uses built-in Node modules and the checked-in FSRS scheduler.

```sh
node --check docs/app.js
TZ=America/Los_Angeles node --test tests/*.test.mjs
python3 -B tests/import_pipeline.py
```

The calendar tests include a daylight-saving transition in the timezone above. The offline tests simulate service worker events and cache storage. The browser suites exercise actual IndexedDB and service workers.

Install the test runner locally and run the browser suites from a full Git checkout. They start their own loopback servers on free ports.

```sh
npm install --no-save --no-package-lock playwright@1.62.1
npx playwright install chromium webkit firefox
DEVICES_ONLY=1 node tests/mobile.cjs
node tests/browser.cjs
node tests/mobile.cjs
```

On Linux CI, use `npx playwright install --with-deps chromium webkit firefox`. The [workflow](.github/workflows/test.yml) checks out full history. The upgrade fixture reads release `1fc34ad` with `git show`. A source ZIP or shallow checkout may lack it.

- **Browser suite** runs isolated devices with a simulated GitHub API. It covers offline study, concurrent ratings, retries after interrupted writes, conflicting edits, private repository enforcement and recovery. It also runs a Mac, iPad and iPhone with independent storage, offline edits, interrupted uploads, reloads and disconnection. Use the built-in test token only.
- **Device suite** checks desktop keyboard navigation in Chromium, WebKit and Firefox, and touch interactions in Chromium and WebKit. It rotates iPhone, iPad mini and iPad viewports while studying and editing, checks a 320 CSS pixel split view, and verifies persistence after reload.
- **Mobile suite** covers the prior release upgrade, card entry, images, cloze, undo, 1,500-row import, storage failure, stale tabs, backup restoration, long review history and narrow layouts.
- **Manual check** on a phone or tablet should include installing from the browser, opening in airplane mode, downloading a backup and restoring it in a fresh profile. A desktop emulator cannot verify the device’s file picker or installed-app storage behavior.

## Code map

| File | Responsibility |
| --- | --- |
| `docs/app.js` | UI, editing, keyboard input, IndexedDB transactions and sync scheduling |
| `docs/study.js` | Local calendar windows, daily budgets, per-deck totals and review priority |
| `docs/library.js` | Cloze syntax, backup validation and the fields shared between devices |
| `docs/import.js` | Delimited text parsing, Anki directives and duplicate keys |
| `docs/remote.js` | Scoped GitHub requests, device credential wrapping and library exchange |
| `docs/merge.js` | Three-way merge and deterministic replay of concurrent reviews |
| `docs/sw.js` | Versioned app cache, offline requests and safe-point update activation |
| `docs/fsrs.js` | Vendored scheduler. Keep its license alongside it. |

## Rules for changes

- A card ID matches its FSRS schedule ID. Numbered cloze siblings share a group and note content. A deleted sibling can be absent. Review history survives card deletion.
- Check the stored revision inside the same read/write transaction that updates the library. Save a recovery checkpoint before removing cards or replacing a collection. Never retry a stale edit against a different library automatically.
- A file restore validates schedules before confirmation and discards the old sync point. Sync uses the last common GitHub blob as its base. The event ID, time, card and grade identify a rating. Replay can recompute its schedule.
- Keep credentials, personal exports and test libraries out of Git. To adapt sync for a fork, update the path in `docs/remote.js` and labels in `docs/app.js` together. Verify the private repository check with simulated responses.

## Appearance and idle work

Keep new looks scoped to the root `data-look` attribute in `docs/themes.css`. The picker saves only preferences in `featherdeck-look-v2` and `featherdeck-mode`. The `device` setting resolves locally to Aqua or Classic using the same platform hints as the installation guide. The picker offers Device, the opposite of its resolved theme and Minimal. If an older explicit choice matches the local default, mark Device selected without rewriting storage. Keep Modern and Anki available for existing preferences only. Store the preference separately from the resolved theme. An iPad in desktop mode may report a Mac with multiple touch points. Window size never determines the theme. The legacy `featherdeck-appearance` value is read only as a fallback. Its old Minimal identifier maps to Aqua. Auto mode schedules one wake-up at the next local 07:00 or 19:00 boundary, recalculates on foregrounding and changes the palette without re-rendering a draft or study session. The Anki table reuses the existing study plan. Avoid animation loops and remote fonts. The device suite checks all looks, persistence and dark-mode study. To capture sample screens locally, create an empty directory and run `SHOTS=/path/to/directory DEVICES_ONLY=1 node tests/mobile.cjs`.

Settings uses a compact index and a single native dialog. Each section keeps its own actions, validation and focus. Keep destructive actions labeled and visible without hover. Device tests exercise the menu in portrait and landscape, verify each icon link, and capture both light and dark sample cleanup screens.

Regenerate the five 192 × 192 PNGs with `node tools/icons.mjs` from the repository root. The generator requires Inkscape and ImageMagick with `convert`. Each name follows its identifier in `docs/appearance.js`. Include new icons in `docs/sw.js` to make them available offline. The manifest retains a stable installation identity. The page selects the icon and Apple touch icon for the current theme.

The scheduler sets a single timeout for the next calendar boundary, due time or backup reminder on idle study and deck screens. Hidden pages defer rendering. Sync polling checks file metadata before cloning the library.

## Automatic sync

The local snapshot and its pending flag commit together. An automatic exchange requires an existing sync SHA and an authorized connection. A fresh device, file restore or missing remote file never triggers an unsolicited replacement. When the remote SHA still matches and no changes are pending, a poll stops after the metadata requests.

A network operation works on a snapshot outside the UI lock. Recheck the in-memory revision and the stored revision before sending a conditional write and before committing a response. Concurrent local changes invalidate that response. Only the final local write holds the UI lock. HTTP conflicts and temporary network failures retry with backoff. A merge dispute needs user review.

A remembered credential lives under its own IndexedDB key. Keep that record out of the library, recovery slot, exports, repository, logs, caches and service worker. A non-exportable browser key does not isolate mutually untrusted apps on the same origin. The visible app handles transfers. There is no guaranteed background execution while the browser is closed.

## Private deck packs

`tools/import_decks.py` exports a UTF-8 JSON object with format `featherdeck-pack-1`, deck metadata and notes. Each note is an array of stable key, deck ID, front, back, type and optional Korean listening text. Source IDs take precedence where available. A note with several numbered blanks produces one FSRS schedule per ordinal. The import preview is additive and skips existing cloze groups as a unit.

The transport accepts legacy v1 libraries and a v2 private index. An index references immutable pack blob SHAs, carries decks and settings, and lists changed or extra cards, removed identities and review events. `docs/pack.js` reconstructs the full library before validation and three-way merge. Keep each referenced pack as a JSON file in the private repository root on the default branch. Pack references must match the current directory listing before the app can read them, even from its in-memory cache. Historical library indexes still use the saved sync SHA for three-way merge. Missing or corrupt source data stops sync. Local storage, exports and recovery copies are self-contained v1 snapshots. New ordinary libraries do not require a pack server or an index.

## Speech checks

Run `SPEECH_ONLY=1 node tests/mobile.cjs` with the same Playwright setup to exercise real English and Korean inference, restart, both faces and narrator changes in Chromium and WebKit. This test downloads about 415 MB per engine. Use `node tests/check-voices.cjs` to inspect candidate upstream hashes when updating dependencies. Review model and runtime changes before changing pins. Also change the voice cache key and recheck memory usage on target devices.

The dedicated worker loads the [MIT-licensed reference implementation](https://github.com/supertone-oss-archive/supertonic/tree/main/web) adapted in `docs/neural.js`, with [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) and Supertonic weights downloaded only by opt-in. It checks asset digests before saving them and checks the runtime before execution. The app shell and the voice cache have independent lifetimes. Keep card text out of all network requests for speech.

## Releasing an offline update

1. Add new runtime dependencies to the install list in `docs/sw.js` and the readiness check in `docs/app.js`. Increment the cache version and matching build number in `docs/app.js` each time a cached asset changes. The displayed number must refer to the loaded code even during an update.
2. Run the fast and browser suites. For a new upgrade baseline, update the fixture commit and old cache name together in `tests/mobile.cjs` and `tests/offline.test.mjs`.
3. Check a populated older installation, activate the update, and reopen offline. Confirm earlier reviews and images survived. Verify a fresh installation separately.
4. GitHub Pages serves `main` from `/docs`. Publishing a change to that branch can update the live app. Keep test-only assets outside `docs/`.
