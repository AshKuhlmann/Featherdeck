# Featherdeck

[Open Featherdeck](https://ashkuhlmann.github.io/Featherdeck/) · [Run locally and test](DEVELOPMENT.md) · [Back up and restore](#protect-your-library)

A lightweight, offline-first flashcard app with FSRS spaced repetition that runs in your browser and keeps your data on your device.

## Try a card

[Open the quick start](https://ashkuhlmann.github.io/Featherdeck/#start) or tap the **?** at the bottom of Decks. Tap a deck or chapter to start studying immediately. You can reveal the answer and leave without rating it. Only a rating changes the schedule.

Choose **Open Sync** to connect your private library. On a device with existing progress, download a backup first and check the counts in the confirmation. Choose **Combine** when offered to retain both sets of decks. On fresh devices, connect before changing the sample library. Avoid importing the same pack by hand on several devices.

## Install and study

Use Featherdeck in a current browser with JavaScript and IndexedDB enabled. The layout follows your available window, including landscape orientation and narrow iPad windows. Installation is optional.

1. **iPhone, iPad or iPad mini** — Open [Featherdeck](https://ashkuhlmann.github.io/Featherdeck/) in Safari. Tap **Share → Add to Home Screen**. If offered, turn on **Open as Web App**, then tap **Add**. On other devices, use the browser’s install option or bookmark the page.
2. Open the app online and wait for **Ready offline** before disconnecting. When offline caching is unavailable, keep using the browser online. Use the same browser profile or Home Screen icon each time. Before switching, download a backup. Installed apps and browser tabs can keep separate libraries.
3. Try a starter deck or choose **New deck** and **Add card**. Use the gear or right-click a deck for options. Open **Browse** to search, edit or import cards. **Settings → Backups & data → Remove unused sample decks** removes only matching example decks without reviews.
4. Recall the answer, reveal it, then choose Again for a missed answer, Hard for difficult recall, Good for normal recall or Easy for effortless recall. Use Undo for the latest rating before it syncs.

**Moving between devices** — Cards stay on the device where you created them. For a one-time move, download a backup and restore it on the other device. For ongoing updates, [connect each device](#sync-across-devices) once. Installing the app alone does not connect a device.

**Updates** — Open Featherdeck online. A new release downloads in the background. Return to **Decks** to let the app reload after your dialog, study session or sync has finished. From build 13, **Settings → Check for updates** shows the installed build and checks for a newer one. Close Settings and return to Decks to apply it. On older versions, tap **Update available** if shown or close all Featherdeck windows and reopen the Home Screen app online. Keep your site data.

The bundled [ts-fsrs 6.0.1](https://www.npmjs.com/package/ts-fsrs/v/6.0.1) scheduler uses FSRS-7 with 1 and 10 minute learning steps and a 10 minute relearning step. Change daily limits, retention and backup reminders in **Settings → Study settings**. Tap **Save settings** to apply them to future ratings. Daily new and total rating caps are shared across decks and reset at local midnight. A deck shows its availability if studied next. The overall queue applies the shared caps once.

**Deck options** — Tap the gear beside a deck or right-click its row to see today's counts, set an optional daily new-card cap, rename the deck or delete it. Leave the cap blank to use the shared budget. Set it to 0 to pause new cards while keeping reviews. For example, with a shared limit of 20, setting Korean to 8 allows up to 8 new Korean cards and leaves at least 12 slots for other decks. Caps sync with the deck.

**Stats → History** shows the last seven calendar days and your review log, newest first. A first rating counts as new. Each later rating counts as a repeat, including a second attempt on the same day. Choose **Show more** for the next 50 reviews. The dates follow the device’s local time.

**Keys** — Space reveals, 1–4 rate, Z undoes, D opens decks, B opens Browse, S opens Stats, A adds a card outside study.

## Statistics

**Stats** shows today’s ratings, current streak, activity calendar, answer buttons, card stages and a seven-day forecast. Choose a deck and a 7, 30 or 90 day period. The streak continues through yesterday until you have studied today. The activity calendar, recall and button counts follow the selected period. Other figures describe the current library.

- Recall measures the share of scheduled review ratings above Again. Learning and relearning steps are excluded.
- Mature cards have a scheduled interval of at least 21 days. The forecast counts each studied card once, at its next due date. Today includes overdue cards. Daily caps and future answers can change your actual workload.
- The all-decks totals include past reviews of deleted cards. Filtering uses the current membership of a deck. Days use the device’s local timezone.

## Read aloud

Choose **Settings → Read aloud → Download voices and play sample**. The optional download is about 415 MB per browser profile. Use Wi-Fi and keep the app open until the sample finishes. The six [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) neural voices run on your device without a speech account or fees. Review the [model license](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE) before downloading.

Tap **Read front**, then reveal the answer to use **Read back**. Each rating advances the narrator. **Next voice** lets you change it immediately. Korean listening prompts use **Play Korean**. Without voice files, these show a written recall prompt. The front of a cloze reads the hint or speaks a blank. The back reads the completed sentence and extra text.

Playback requires a current browser with WebAssembly SIMD, module workers, Web Audio and enough memory. The first sentence may take a moment. Pronunciation can vary, especially for technical terms and mixed-language phrases. The engine releases memory after idle time. If the browser evicts voice files, verify the download in Settings. **Remove voice files** leaves the study library intact.

## Appearance

Tap **Featherdeck** to return to the deck list. Use **Browse** to edit or import cards and **Stats → History** for recent ratings. Open **Sync** in the footer or **Settings → Sync devices**.

**Settings → Appearance → Device** is the default. It picks Aqua on a Mac or PC and Classic on an iPhone, iPad or other mobile device. It uses local browser hints, so rotating or resizing the window keeps the same theme. Existing manual selections stay in place. Choose Device to return to automatic selection or pick any theme if the browser misidentifies your device.

Theme and color mode are independent. Tap the back arrow for the Settings list or × to return to the app. Both apply immediately, work offline and stay on this device. **Auto** uses light from 07:00 until 19:00 local time and dark overnight. Choose **Light** or **Dark** to keep the same palette all day.

The app and browser tab use a matching icon. When adding Featherdeck to an Apple Home Screen, select a theme in Safari first. The system can keep an existing installation’s original icon. Keep your installation and local cards intact if its icon stays the same.

- **Minimal** uses warm paper, sage accents and an illustrated stack of cards.
- **Aqua** retains the former Minimal design, including the silver toolbar, blue controls and folder icons. Devices that had selected the old Minimal open in Aqua.
- **Classic** keeps the stitched leather toolbar, ruled notebook and glossy iOS 6-style controls.
- **Modern** uses softly raised buttons, rounded cards and indigo highlights.
- **Anki** uses a compact desktop-style table. New, Learn and Due show available cards under your daily limits, assuming you study that deck next. Select a deck name or count to start studying, the gear for options, or **Study Now** to study across decks. Use **Decks** to return home. This look retains Featherdeck’s own scheduling, sync and import behavior.

## Cards and imports

Use plain text with an optional front image (PNG, JPEG, WebP, GIF). Use double braces like `The sky is {{blue}}` or numbered clozes like `{{c1::Mercury}} is closest to the {{c2::Sun::star}}`. Each distinct number creates a card. Editing a numbered note updates siblings. Deleting a card retains review history. If an edit removes a numbered card, **Settings → Backups & data → Recover** can bring back the library from immediately before the edit. This replaces any changes you made since then.

Choose **Save & add another** to keep entering cards in the same deck. For a cloze, select part of the front and tap **Hide selected text** to number it automatically.

Choose **Browse → Import cards** for UTF-8 CSV, TSV or simple two-field Anki text exports. The preview shows the first three new notes. Matching front, back and type are skipped within the destination deck or file. Quote fields containing separators or line breaks. If the type is omitted, double braces indicate a cloze.

Anki text imports recognize separator, HTML and tags-column directives. They simplify formatting to plain text, skip the declared tags column and reject referenced media. They do not transfer scheduling, custom templates, decks or tags. Use a Featherdeck JSON backup for a complete transfer.

```csv
Front,Back,Type
"Capital of Canada?",Ottawa,Basic
"The capital of {{c1::Japan}} is {{c2::Tokyo}}.",,Cloze
```

### Repeatable deck imports

Choose **Browse → Import cards** to add a Featherdeck deck pack. Review the preview, then confirm. Packs supply their own deck names. Existing identities keep edits and scheduling. The same pack can be imported again without doubling existing cards. Deleted cards can be reintroduced on a later import. A regular backup belongs under **Restore file**.

**Subjects and sections** — On Decks, tap **Korean** or **Security+** to collapse or expand its sections. Tap **Chapter 1** or **1.0 General Security** to study that section. Existing imports appear automatically with the same cards and review progress. Future chapter and domain imports join the same subjects. To group your own decks, use a name like `Korean::Practice` when creating or renaming one. The subject shows the total number of cards. Daily limits still apply across the whole library.

To make a pack from trusted local source checkouts, run this from the Featherdeck repository with Python 3.9 or later. The defaults are the first domain and first chapter. Omit either source to build just one.

```sh
python3 tools/import_decks.py --security /path/to/security --korean /path/to/language -o ~/Downloads/first.json
python3 tools/import_decks.py --korean /path/to/language --chapter 2 -o ~/Downloads/chapter-2.json
python3 tools/import_decks.py --security /path/to/security --domain 2 -o ~/Downloads/domain-2.json
```

Keep the output private. The security adapter **executes the trusted checkout’s** `tools/mindeck.py` and calls its own ordering, table and glossary renderers. Suspended duplicates are skipped. The language adapter reads chapter Hashcards Markdown, including cloze and listening prompts. It converts listening questions to neural speech cues. Recordings, rich layouts, Anki review logs and Anki scheduling are not included. Newly imported cards start fresh under Featherdeck’s FSRS scheduler. A changed text-only Korean source note gets a new identity. Back up first if replacing a source edition.

## Protect your library

No sign-in is required to study. Cards, media, settings and review history live in IndexedDB on this device. Clearing site data, storage eviction, or losing your phone can erase them. Avoid private browsing. Use **Settings → Backups & data → Download backup** regularly (or **Share or save file → Save to Files** on supported phones) and keep the JSON file somewhere safe. Restore replaces the local library after confirmation. The file is unencrypted. Reminders appear on the deck screen.

### Restore a backup

1. Download a current backup first. Choose **Settings → Backups & data → Restore file**, then select the Featherdeck JSON file.
2. Check the incoming deck, card and review counts. Cancel if they look wrong. A damaged or incompatible file can fail validation before this prompt.
3. After restoring, check **Stats → History** and open a familiar card. Use **Settings → Backups & data → Recover** immediately if you chose the wrong file.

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

No analytics. Optional voice installation downloads pinned assets from Hugging Face and jsDelivr. Speech synthesis runs locally. GitHub Pages serves the app, and GitHub's API handles optional sync. Hosting providers receive normal web requests. Other sites on the same GitHub Pages origin share browser storage. Only host trusted projects there.

## Development

Serve the static app from the repository root with `python3 -m http.server 8080 --bind 127.0.0.1 --directory docs`. Open [the local app](http://127.0.0.1:8080/). Run `node --test tests/*.test.mjs` with Node.js 24 for the dependency-free checks.

See [DEVELOPMENT.md](DEVELOPMENT.md) for browser tests, the project structure and the offline release checklist. The bundled scheduler is distributed under its [MIT license](docs/FSRS-LICENSE.txt).

Anki package import and personalized scheduler training are outside this version.
