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
| `docs/sw.js` | Versioned app cache, offline requests and explicit update activation |
| `docs/fsrs.js` | Vendored scheduler. Keep its license alongside it. |

## Rules for changes

- A card ID matches its FSRS schedule ID. Numbered cloze siblings share a group and note content. A deleted sibling can be absent. Review history survives card deletion.
- Check the stored revision inside the same read/write transaction that updates the library. Save a recovery checkpoint before removing cards or replacing a collection. Never retry a stale edit against a different library automatically.
- A file restore validates schedules before confirmation and discards the old sync point. Sync uses the last common GitHub blob as its base. The event ID, time, card and grade identify a rating. Replay can recompute its schedule.
- Keep credentials, personal exports and test libraries out of Git. To adapt sync for a fork, update the path in `docs/remote.js` and labels in `docs/app.js` together. Verify the private repository check with simulated responses.

## Appearance and idle work

Keep new looks scoped to the root `data-look` attribute in `docs/themes.css`. Only the chosen look name goes into `featherdeck-appearance` in local storage. The picker applies changes without rewriting the library. No animation loop, remote fonts or additional image files are needed. The device suite checks all looks, persistence and dark-mode study. To capture sample screens locally, create an empty directory and run `SHOTS=/path/to/directory DEVICES_ONLY=1 node tests/mobile.cjs`.

The scheduler sets a single timeout for the next calendar boundary, due time or backup reminder on idle study and deck screens. Hidden pages defer rendering. Sync polling checks file metadata before cloning the library.

## Automatic sync

The local snapshot and its pending flag commit together. An automatic exchange requires an existing sync SHA and an authorized connection. A fresh device, file restore or missing remote file never triggers an unsolicited replacement. When the remote SHA still matches and no changes are pending, a poll stops after the metadata requests.

A network operation works on a snapshot outside the UI lock. Recheck the in-memory revision and the stored revision before sending a conditional write and before committing a response. Concurrent local changes invalidate that response. Only the final local write holds the UI lock. HTTP conflicts and temporary network failures retry with backoff. A merge dispute needs user review.

A remembered credential lives under its own IndexedDB key. Keep that record out of the library, recovery slot, exports, repository, logs, caches and service worker. A non-exportable browser key does not isolate mutually untrusted apps on the same origin. The visible app handles transfers. There is no guaranteed background execution while the browser is closed.

## Releasing an offline update

1. Add new runtime dependencies to the install list in `docs/sw.js` and the readiness check in `docs/app.js`. Bump the cache version each time a cached asset changes.
2. Run the fast and browser suites. For a new upgrade baseline, update the fixture commit and old cache name together in `tests/mobile.cjs` and `tests/offline.test.mjs`.
3. Check a populated older installation, activate the update, and reopen offline. Confirm earlier reviews and images survived. Verify a fresh installation separately.
4. GitHub Pages serves `main` from `/docs`. Publishing a change to that branch can update the live app. Keep test-only assets outside `docs/`.
