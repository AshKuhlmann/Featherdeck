# Featherdeck

[Open Featherdeck](https://ashkuhlmann.github.io/Featherdeck/) · [Run locally and test](DEVELOPMENT.md) · [Back up and restore](#protect-your-library)

A lightweight, offline-first flashcard app with FSRS spaced repetition that runs in your browser and keeps your data on your device.

## Install and study

Use Featherdeck in a current browser with JavaScript and IndexedDB enabled. The layout follows your available window, including landscape orientation and narrow iPad windows. Installation is optional.

1. **iPhone, iPad or iPad mini** — Open [Featherdeck](https://ashkuhlmann.github.io/Featherdeck/) in Safari. Tap **Share → Add to Home Screen**. If offered, turn on **Open as Web App**, then tap **Add**. On other devices, use the browser’s install option or bookmark the page.
2. Open the app online and wait for **Ready offline** before disconnecting. When offline caching is unavailable, keep using the browser online. Use the same browser profile or Home Screen icon each time. Before switching, download a backup. Installed apps and browser tabs can keep separate libraries.
3. Try a starter deck or choose **New deck** and **Add card**. Use the three dots for deck actions. **Settings → Remove unused sample decks** removes only matching example decks without reviews.
4. Recall the answer, reveal it, then choose Again for a missed answer, Hard for difficult recall, Good for normal recall or Easy for effortless recall. Use Undo for the latest rating before it syncs.

**Moving between devices** — Cards stay on the device where you created them. For a one-time move, download a backup and restore it on the other device. For ongoing updates, [connect each device](#sync-across-devices) once. Installing the app alone does not connect a device.

**Updates** — Finish your current review, then tap **Update available** at the bottom of the page while online. Reopen the app and check **History**. If the old interface remains, close any other Featherdeck windows and reload. Keep your site data.

The bundled [ts-fsrs 6.0.1](https://www.npmjs.com/package/ts-fsrs/v/6.0.1) scheduler uses FSRS-7 with 1 and 10 minute learning steps and a 10 minute relearning step. Settings apply to future ratings. Daily new and total rating caps are shared across decks and reset at local midnight. A deck shows its availability if studied next. The overall queue applies the shared caps once.

**History** shows the last seven calendar days and your review log, newest first. A first rating counts as new. Each later rating counts as a repeat, including a second attempt on the same day. Choose **Show more** for the next 50 reviews. The dates follow the device’s local time.

**Keys** — Space reveals, 1–4 rate, Z undoes, D opens decks, B opens Browse, A adds a card outside study.

## Appearance

Choose a look in **Settings → Appearance**. The change applies immediately and stays in the current browser profile. The sun or moon in the toolbar toggles light and dark mode separately.

- **Default** keeps the illustrated hills and colorful deck icons.
- **Minimal** uses plain surfaces, fine rules and a single accent. It removes the landscape, shadows and dialog blur.
- **Classic** pairs a stitched leather toolbar with ruled index cards and glossy buttons.

All three work offline. A phone, tablet and Mac can use different looks while sharing the same decks.

## Cards and imports

Use plain text with an optional front image (PNG, JPEG, WebP, GIF). Use double braces like `The sky is {{blue}}` or numbered clozes like `{{c1::Mercury}} is closest to the {{c2::Sun::star}}`. Each distinct number creates a card. Editing a numbered note updates siblings. Deleting a card retains review history. If an edit removes a numbered card, **Settings → Recover** can bring back the library from immediately before the edit. This replaces any changes you made since then.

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

### Restore a backup

1. Download a current backup first. Choose **Settings → Restore file**, then select the Featherdeck JSON file.
2. Check the incoming deck, card and review counts. Cancel if they look wrong. A damaged or incompatible file can fail validation before this prompt.
3. After restoring, check **History** and open a familiar card. Use **Settings → Recover** immediately if you chose the wrong file.

There is one automatic recovery slot. A later deletion, edit that removes cards, restore or sync replacement can overwrite it. Keep a separate downloaded copy. A file restore clears the saved sync point. If GitHub still holds a related collection, the app pauses instead of guessing which edits to keep.

### Sync across devices

Cards, images and reviews always save on the current device first. With automatic sync enabled, the app checks the same private GitHub library when it opens, returns to the foreground, reconnects or saves changes. It also checks once a minute while active. The app can be closed or suspended by the operating system, so check for **Synced** before switching devices.

#### Connect once per device

1. Start on the device with your existing cards. Download a backup first. On iPhone and iPad, open the Home Screen app if that is where you study.
2. [Create a fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new) with an expiration, repository access limited to **Featherdeck-data**, and **Contents** set to **Read and write**. Use one token per device so you can revoke access individually.
3. Open **Sync** in Featherdeck and paste the token there. Leave **Sync automatically when online** checked. On a trusted device, tick **Remember this device** to reconnect after reopening the app. Otherwise the connection lasts until reload or disconnect.
4. Tap **Sync now**. Confirm the first upload or check the incoming counts before accepting the existing library. A device with independent cards will offer to combine the collections. This can include duplicate starter decks.
5. Repeat on each other device, using the same private repository. Connect before adding new cards on a fresh installation. A different browser or profile may need its own connection.

#### What the sync status means

| Status | What to do |
| --- | --- |
| **Synced** | The most recent check succeeded. Use **Sync now** to check again immediately. |
| **Sync pending** or **Offline** | Keep studying. Changes stay on this device until a successful transfer. Reopen the app online to resume. |
| **Sync paused** | Open **Sync** for details. Back up both devices before resolving a conflict. |
| **Reconnect to sync** | Connect again after a reload without a remembered token, or after access expires. |

Automatic sync waits while an editor is open. After a rating, you have at least 12 seconds in the study session to undo before automatic upload. Finishing a session requests an earlier sync. Shared ratings are permanent history. Independent edits merge, and concurrent ratings replay in time order. If both devices changed the same card differently, sync pauses. To deliberately replace one device’s copy, use **Sync → Recovery options → Restore from GitHub**. A file restore disconnects that device.

**Privacy** — Remembering a device stores a wrapped token and its browser key separately from the library in IndexedDB. Other scripts on the same origin could use that access. Only enable it in a trusted profile. **Disconnect** forgets that browser’s connection without erasing cards. Revoke the token in GitHub if the device is lost. Tokens are excluded from library backups and uploads. GitHub retains previous library versions. The app caps sync uploads at 95 MB of JSON.

This deployment targets the owner's private repository `AshKuhlmann/Featherdeck-data`. Forks must update the destination in `docs/remote.js` and the labels in `docs/app.js`. **Never put tokens or deck backups in the public app repository.**

No analytics or third-party assets. GitHub Pages serves the app, and GitHub's API handles optional sync. Hosting providers receive normal web requests. Other sites on the same GitHub Pages origin share browser storage. Only host trusted projects there.

## Development

Serve the static app from the repository root with `python3 -m http.server 8080 --bind 127.0.0.1 --directory docs`. Open [the local app](http://127.0.0.1:8080/). Run `node --test tests/*.test.mjs` with Node.js 24 for the dependency-free checks.

See [DEVELOPMENT.md](DEVELOPMENT.md) for browser tests, the project structure and the offline release checklist. The bundled scheduler is distributed under its [MIT license](docs/FSRS-LICENSE.txt).

Anki package import and personalized scheduler training are outside this version.
