# Featherdeck

[Open Featherdeck](https://ashkuhlmann.github.io/Featherdeck/)

A lightweight, offline-first flashcard app with FSRS spaced repetition that runs in your browser and keeps your data on your device.

## Install and study

1. Open the site in Safari on iPhone or Chrome on Android. Use Share → Add to Home Screen on iPhone or the browser menu → Install app / Add to Home screen on Android.
2. Open the installed app online until **Ready offline** appears. Use that same installed app each time. Browser profiles and standalone apps can have separate storage. Test with airplane mode before leaving Wi-Fi.
3. Try a starter deck or choose **New deck** and **Add card**. Use the three dots for deck actions. **Settings → Remove unused sample decks** removes only matching example decks without reviews.
4. Recall the answer, reveal it, then choose Again for a missed answer, Hard for difficult recall, Good for normal recall or Easy for effortless recall. Use Undo for the last rating in a session.

The bundled [ts-fsrs 6.0.1](https://www.npmjs.com/package/ts-fsrs/v/6.0.1) scheduler uses FSRS-7 with 1 and 10 minute learning steps and a 10 minute relearning step. Settings apply to future ratings. Daily new and total rating caps are shared across decks and reset at local midnight. A deck shows its availability if studied next. The overall queue applies the shared caps once.

**Keys** — Space reveals, 1–4 rate, Z undoes, D opens decks, B opens Browse, A adds a card outside study.

## Cards and imports

Use plain text with an optional front image (PNG, JPEG, WebP, GIF). Use double braces like `The sky is {{blue}}` or numbered clozes like `{{c1::Mercury}} is closest to the {{c2::Sun::star}}`. Each distinct number creates a card. Editing a numbered note updates siblings. Deleting a card retains review history.

Choose **Save & add another** to keep entering cards in the same deck. For a cloze, select part of the front and tap **Hide selected text** to number it automatically.

Choose **Browse → Import cards** for UTF-8 CSV, TSV or simple two-field Anki text exports. The preview shows the first three new notes. Matching front, back and type are skipped within the destination deck or file. Quote fields containing separators or line breaks. If the type is omitted, double braces indicate a cloze.

Anki text imports recognize separator, HTML and tags-column directives. They simplify formatting to plain text, skip the declared tags column and reject referenced media. They do not transfer scheduling, custom templates, decks or tags. Use a Featherdeck JSON backup for a complete transfer.

```csv
Front,Back,Type
"Capital of Canada?",Ottawa,Basic
"The capital of {{c1::Japan}} is {{c2::Tokyo}}.",,Cloze
```

## Protect your library

No sign-in is required to study. Cards, media, settings and review history live in IndexedDB on this device. Clearing site data, storage eviction, or losing your phone can erase them. Avoid private browsing. Use **Settings → Download backup** regularly (or **Share or save file → Save to Files** on supported phones) and keep the JSON file somewhere safe. Restore replaces the local library after confirmation. The file is unencrypted. Reminders appear on the deck screen.

### Optional manual sync

This deployment targets the owner's private GitHub repository `AshKuhlmann/Featherdeck-data`. Forks should change that path in docs/app.js. **Never put tokens or deck backups in this public repository.**

1. [Create a fine-grained token](https://github.com/settings/personal-access-tokens/new) with an expiration, only the private Featherdeck-data repository selected, and Contents set to Read and write. Store it in a password manager. Paste it only into the app's Sync dialog. The app keeps it in memory until disconnect or reload.
2. On your main device choose **Sync → Sync now**. Confirm the first upload. On a new device sync before adding cards to load the existing library. If both devices have already been used and their decks are independent, the app offers to combine them, including any duplicate starter decks.
3. Tap **Sync now** after studying or when switching devices. The app compares both libraries against their last common GitHub file. It combines independent changes and replays concurrent ratings of the same card through FSRS in time order. Keep your device clocks accurate. The theme stays local. A network interruption can leave the upload complete but unconfirmed, so retry sync before making changes.
4. If two devices edited the same card differently, sync pauses. Make a backup on each device. Reconcile the conflicting edits or use **Sync → Recovery options → Restore from GitHub** to explicitly replace this device's copy. **Settings → Recover** restores the most recent automatic local copy from before a replacement or deletion. This single recovery slot is overwritten by the next replacement. A file restore resets the sync connection to avoid treating an old backup as current.

The app caps uploads at 95 MB of JSON. GitHub retains previous versions in commit history. The token only goes to the GitHub API. It is excluded from backups and local app storage.

No analytics or third-party assets. GitHub Pages serves the app, and GitHub's API handles optional sync. Hosting providers receive normal web requests. Other sites on the same GitHub Pages origin share browser storage. Only host trusted projects there.

## Development

Serve the docs folder with `python3 -m http.server 8080 --directory docs` and open http://localhost:8080/. No build or CDN needed. GitHub Pages serves main /docs. Bump the service worker cache version in docs/sw.js when changing assets. Close old tabs and reopen online to activate updates. The bundled scheduler has its own MIT license in docs/FSRS-LICENSE.txt.

Anki package import and personalized scheduler training are outside this version.

## Browser tests

With Node.js and Playwright installed, run `npx playwright install chromium webkit`, `node tests/browser.cjs` and `node tests/mobile.cjs` from the repository root. The suite runs a local HTTP server, creates isolated mobile browser contexts and intercepts GitHub calls with a temporary in-memory repository. It covers offline study, sync after simultaneous reviews, failed transfers, a private-repository check, edit conflicts, local recovery and CSV import. No GitHub credentials are needed.

The mobile suite uses the prior release from Git history (commit 2ed0cf1) to test upgrading an installed library. It also tests storage exhaustion, retry, invalid backups, 1,500 imported rows, sample cleanup, stale tabs, a backup round trip with an image and layouts from 320 to 430 CSS pixels. It needs a clone with that commit in history.
