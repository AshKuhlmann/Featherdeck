import { looks, modes, lookKey, modeKey, deviceProfile, themeChoices, preferences, lighting } from "./appearance.js";
import {
  cloze, ordinals, parseBackup, parts, validImage, validText,
} from "./library.js";
import { installed, speak, stopSpeech, removeSpeech } from "./speech.js";
import { statistics } from "./stats.js";
import { activity, plan } from "./study.js";
import { notes, fingerprint } from "./import.js";
import { additions, deckGroups, deckLabel, deckPath, unpack } from "./pack.js";
import { exchange, forgetSources, readToken, rememberToken } from "./remote.js";
const $ = (q) => document.querySelector(q),
  main = $("main"),
  dialog = $("dialog");
const icons = {
  auto: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18ZM12 3a9 9 0 0 1 0 18Z",
  light: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5",
  dark: "M20.8 14.2A9 9 0 0 1 9.8 3.2a9 9 0 1 0 11 11Z",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 2.83q-1 .45-1 2.17M12 17h.01",
  back: "M15 5l-7 7 7 7",
  chevron: "M9 5l7 7-7 7",
  archive: "M3 4h18v5H3zM5 9v11h14V9m-9 4h4",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  phone: "M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2M11 18h2",
  laptop: "M4 17V6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v11M2 17h20l-1 2H3z",
  share: "M12 15V2m-4 4 4-4 4 4M8 9H4v12h16V9h-4",
  addHome: "M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3M7 12h10m-5-5v10",
  shield: "M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6",
  sound: "M3 9h4l5-5v16l-5-5H3ZM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14",
  trash: "M3 6h18M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7",
  gear: "M10 2h4l.6 3 2 .9 2.6-1.3 2.1 3.5-2.3 2v3.8l2.3 2-2.1 3.5-2.6-1.3-2 .9-.6 3h-4l-.6-3-2-.9-2.6 1.3-2.1-3.5 2.3-2v-3.8l-2.3-2 2.1-3.5 2.6 1.3 2-.9ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  sync: "M3 10a9 9 0 0 1 15-5l3 3m0-6v6h-6M21 14a9 9 0 0 1-15 5l-3-3m0 6v-6h6",
  feather: "M3 21 16 8M6 18V11L14 3A5 5 0 0 1 21 10L18 13H13L15 16L13 18Z",
  Decks: "M2 7 12 2 22 7 12 12ZM2 12 12 17 22 12M2 17 12 22 22 17",
  Browse: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6",
  Stats: "M3 3v18h18M8 16v-5m5 5V5m5 11V8",
  History: "M3 10a9 9 0 1 1 1 7M3 4v6h6M12 7v6l4 2",
  Settings:
    "M3 7h4m5 0h9M3 17h10m5 0h3M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
  plus: "M5 12h14M12 5v14",
  arrow: "M3 12h17m-7-7 7 7-7 7",
  close: "M5 5l14 14M19 5 5 19",
  more: "M5 12h.5m6 0h.5m6 0h.5",
  globe:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
  leaf: "M12 22v-8Q11 4 22 3Q22 14 12 14ZM12 18Q2 18 2 8Q12 8 12 18",
  star: "M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3M19 2v6m-3-3h6M18 17v4m-2-2h4",
  check: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6",
};
const icon = (k) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`;
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (action, label, css = "", id = "") =>
  `<button type="button" class="${css}" data-action="${action}" data-id="${esc(id)}">${label}</button>`;
const tool = (a, k, title, id) =>
  btn(a, icon(k), "plain", id).replace(
    "<button",
    `<button title="${title}" aria-label="${title}"`,
  );
const uid = () => crypto.randomUUID(),
  day = (t) => new Date(t).toDateString();
const names = ["", "Again", "Hard", "Good", "Easy"],
  shapes = ["globe", "leaf", "star", "Decks"];
let db,
  data,
  scheduler,
  page = "Decks",
  filter = "",
  query = "",
  current,
  shown = false,
  canUndo = false,
  busy = false,
  timer,
  ready = false;
function toast(msg) {
  const out = $("output");
  out.hidden = false;
  out.textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => (out.hidden = true), 3500);
}
function fail(err) {
  const message =
    err?.name === "QuotaExceededError"
      ? "Storage is full. Free space and retry. Your previous library is unchanged."
      : err?.message || "Could not save. Please check available storage.";
  if (dialog.open && $("#formError")) {
    $("#formError").textContent = message;
    $("#formError").scrollIntoView({ block: "nearest" });
  } else alert(message);
}
const request = (r) =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
async function save(checkpoint = false, { synced = false, credential } = {}) {
  const tx = db.transaction("library", "readwrite"),
    store = tx.objectStore("library");
  try {
    if (((await request(store.get("revision"))) || 0) !== data.rev)
      throw Error("Your library changed in another tab. Reload before saving.");
    if (checkpoint) store.put(await request(store.get("data")), "recovery");
    if (new Set(data.cards.map((c) => c.id)).size !== data.cards.length)
      throw Error("Duplicate card identity. No changes saved.");
    // The credential is a separate record, never part of a backup or recovery.
    if (credential === null) store.delete("credential");
    else if (credential) store.put(credential, "credential");
    if (data.syncSha) data.pending = !synced;
    store.put(data.rev + 1, "revision");
    store.put({ ...data, rev: data.rev + 1 }, "data");
    await new Promise((ok, no) => {
      tx.oncomplete = ok;
      tx.onabort = () => no(tx.error);
    });
    data.rev++;
    if (!synced && data.syncSha) {
      scheduleSync(page === "Study" ? 12000 : 2000);
      showStatus();
    }
  } catch (e) {
    try {
      tx.abort();
    } catch {}
    data = await request(
      db.transaction("library").objectStore("library").get("data"),
    );
    if (data) {
      scheduler = await engine(data.ret);
      canUndo = false;
      shown = false;
      current = null;
      if (filter && !deck(filter)) filter = "";
      render();
    }
    if (e.message?.includes("another tab")) {
      dialog.close();
      navigate("Decks");
    }
    throw e;
  }
}
const engine = (ret) =>
  FSRS.DefaultScheduler({
    desiredRetention: ret / 100,
    enableFuzz: false,
    allowModelOverride: false,
    learningSteps: ["1m", "10m"],
    relearningSteps: ["10m"],
  });
function card(deck, front, back, kind = "Basic") {
  const schedule = scheduler.newCard({ now: new Date() });
  return { id: schedule.cardId, deck, front, back, kind, schedule, image: "" };
}
const starters = [
  [
    "World Geography",
    [
      ["What is the capital of Canada?", "Ottawa"],
      ["Which ocean lies east of Africa?", "The Indian Ocean"],
      ["What is the largest island in the Mediterranean?", "Sicily"],
      ["Which country surrounds Lesotho?", "South Africa"],
      ["Which river flows through Paris?", "The Seine"],
    ],
  ],
  [
    "Biology Basics",
    [
      ["Which organelle carries out photosynthesis?", "The chloroplast"],
      ["DNA stands for {{deoxyribonucleic acid}}.", ""],
      ["What do ribosomes make?", "Proteins"],
      ["What pigment gives leaves their green color?", "Chlorophyll"],
    ],
  ],
  [
    "Astronomy",
    [
      ["Which planet has the shortest year?", "Mercury"],
      ["What is the brightest star in the night sky?", "Sirius"],
      ["Our galaxy is called the {{Milky Way}}.", ""],
    ],
  ],
];
// Exact, untouched examples only. A single rating or modified card protects the deck.
function unusedExamples() {
  return data.decks.filter((d) => {
    const rows = starters.find(([name]) => name === d.name)?.[1];
    if (!rows) return false;
    const cards = data.cards.filter((c) => c.deck === d.id);
    return (
      rows.length === cards.length &&
      rows.every(([front, back]) =>
        cards.some(
          (c) =>
            c.front === front &&
            c.back === back &&
            c.kind === (back ? "Basic" : "Cloze") &&
            !c.image &&
            !c.schedule.reps,
        ),
      )
    );
  });
}
async function clearExamples() {
  const decks = unusedExamples();
  if (
    !decks.length ||
    !confirm(
      "Remove these unstudied sample decks? " +
        decks.map((d) => d.name).join(", ") +
        ". A recovery copy will be saved first.",
    )
  )
    return;
  const ids = new Set(decks.map((d) => d.id));
  data.decks = data.decks.filter((d) => !ids.has(d.id));
  data.cards = data.cards.filter((c) => !ids.has(c.deck));
  await save(true);
  navigate("Decks");
  toast("Unused examples removed");
}

function seed() {
  data = {
    version: 1,
    rev: 0,
    decks: [],
    cards: [],
    logs: [],
    ret: 90,
    newLimit: 20,
    limit: 200,
    dark: false, // Legacy backup field. Appearance now lives on the device.
    backup: Date.now(),
    remind: 7,
  };
  for (const [name, rows] of starters) {
    const id = uid();
    data.decks.push({ id, name, color: data.decks.length });
    for (const [a, b] of rows)
      data.cards.push(card(id, a, b, b ? "Basic" : "Cloze"));
  }
}
const deck = (id) => data.decks.find((d) => d.id === id);
const reviews = (n) => n + " review" + (n === 1 ? "" : "s");
const total = (n) => n + " card" + (n === 1 ? "" : "s");
const heading = (title, action = "") =>
  `<div class="flex between"><h2>${esc(title)}</h2>${action}</div>`;
const tile = (i) => `<span class="tile t${i}">${icon(shapes[i])}</span>`;
function toolbar() {
  const anki = look === "anki";
  const links = anki ? ["Decks", "add", "Browse", "Stats", "sync"] : ["Browse", "Stats"];
  const currentPage = page === "History" ? "Stats" : page;
  $("header").innerHTML =
    (anki ? "" : btn("Decks", badge(look) + "Featherdeck", "brand")
      .replace("<button", '<button aria-label="Featherdeck · Decks" title="Back to decks"')) +
    '<nav aria-label="Main">' + links.map((k) => {
      const label = k === "add" ? "Add" : k === "sync" ? "Sync" : k;
      const mark = anki ? (k === "Decks" ? badge(look) : "") : icon(k);
      return btn(k, mark + label, currentPage === k ? "active" : "");
    }).join("") + '</nav><div class="flex">' +
    tool("settings", "Settings", "Settings and backups") + "</div>";
  $("header .active")?.setAttribute("aria-current", "page");
}
function render() {
  stopSpeech();
  toolbar();
  showStatus();
  if (page === "Decks") home();
  if (page === "Browse") browse();
  if (page === "History") historyView();
  if (page === "Stats") dashboard();
  if (page === "Study") study();
  else scheduleRefresh();
}
function nextReview({ next, limited, now }) {
  if (limited) return "Daily limit reached · Resets at midnight";
  if (!Number.isFinite(next)) return "No cards scheduled";
  return (
    "Next review " +
    (day(next) === day(now)
      ? "at " +
        new Date(next).toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        })
      : new Date(next).toLocaleDateString([], {
          month: "short",
          day: "numeric",
        }))
  );
}
function home() {
  const { decks, queue, upcoming, stages, today } = plan(data),
    q = queue(),
    n = q.filter((c) => !c.schedule.reps).length;
  if (look === "anki") return ankiHome(decks, stages(), q, upcoming, today);
  main.innerHTML = `<section class="hero"><div class="eyebrow">${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
 <h1>${q.length ? total(q.length) + " due" : data.cards.length ? "All caught up" : "Ready to learn?"}</h1>
 <p>${q.length ? n + " new &nbsp; · &nbsp; " + (q.length - n) + " to review" : data.cards.length ? esc(nextReview(upcoming())) : "Create your first cards to get started."}</p>
 ${q.length ? btn("study", "Study now " + icon("arrow"), "primary") : btn(data.decks.length ? "add" : "new", icon("plus") + (data.decks.length ? "Add card" : "New deck"), "primary")}</section>
 ${data.remind && Date.now() - data.backup >= 86400000 * data.remind ? btn("backup", "Time for a backup · Download now", "full") : ""}
 ${heading("Your decks", '<div class="flex wrap">' + (data.decks.length ? btn("add", "Add card", "plain") : "") + btn("new", icon("plus") + "New deck") + "</div>")}
 <section class="panel">${deckRows(decks)}</section>`;
}
// Only sections own cards. Never sum due counts across a shared daily limit.
const folded = new Set();
function deckRows(decks, columns) {
  return deckGroups(data.decks).map(({ subject, sections }) => {
    const hidden = folded.has(subject);
    let header = "";
    if (subject) {
      const size = sections.reduce((sum, { deck }) => sum + decks.get(deck.id).total, 0);
      const button = '<button type="button" class="open subject" data-action="fold" data-id="' +
        esc(subject) + '" aria-expanded="' + !hidden + '">' +
        (columns ? "" : tile(sections[0].deck.color)) + "<span>" + esc(subject) +
        "</span><small>" + total(size) + "</small>" + icon("chevron") + "</button>";
      header = columns ? '<tr><th colspan="5">' + button + '</th></tr>' : '<div class="row">' + button + '</div>';
    }
    const rows = sections.map(({ deck: d, label }) => {
      const attrs = ' data-deck="' + esc(d.id) + '"' + (hidden ? " hidden" : "");
      const gear = tool("options", "gear", "Options for " + esc(deckLabel(d)), d.id);
      if (columns) {
        const cells = columns.get(d.id).map(v => '<td class="' + (v ? "" : "zero") + '">' +
          btn("studyDeck", v, "plain deck-number", d.id).replace("<button", '<button tabindex="-1"') +
          '</td>').join("");
        return '<tr' + (subject ? ' class="section-row"' : "") + attrs + '><th scope="row">' +
          btn("studyDeck", esc(label), "open", d.id) + "</th>" + cells +
          "<td>" + gear + "</td></tr>";
      }
      const { available, total: size } = decks.get(d.id);
      const title = (subject ? "" : tile(d.color)) + "<span>" + esc(label) +
        (subject && sections.length === 1 ? "" : "<small>" + total(size) + "</small>") + "</span>";
      return '<div class="row' + (subject ? " section-row" : "") + '"' + attrs + '>' +
        btn("studyDeck", title, "open", d.id) +
        btn("studyDeck", size ? available + " due" : "Empty", "count", d.id) +
        gear + "</div>";
    });
    return header + rows.join("");
  }).join("");
}

function toggleSubject(button) {
  const subject = button.dataset.id;
  const hide = !folded.has(subject);
  if (hide) folded.add(subject);
  else folded.delete(subject);
  button.setAttribute("aria-expanded", String(!hide));
  let row = button.closest("tr, .row").nextElementSibling;
  while (row?.classList.contains("section-row")) {
    row.hidden = hide;
    row = row.nextElementSibling;
  }
}

function ankiHome(decks, columns, q, upcoming, today) {
  const rows = deckRows(decks, columns);
  main.innerHTML = `<table class="deck-list" aria-label="Decks">
    <thead><tr><th scope="col">Deck</th><th scope="col">New</th><th scope="col">Learn</th>
    <th scope="col">Due</th><th scope="col" aria-label="Options"></th></tr></thead>
    <tbody>${rows}</tbody></table>
    <section class="hero"><p>${reviews(today)} today.</p>
    ${q.length ? btn("study", "Study Now", "primary") : data.cards.length ? esc(nextReview(upcoming())) : "Add cards to start studying."}</section>
    <div class="anki-tools flex wrap">${btn("new", "Create Deck")}${btn("import", "Import File")}</div>
    ${data.remind && Date.now() - data.backup >= 86400000 * data.remind ? btn("backup", "Time for a backup · Download now", "full") : ""}`;
}
// The on-screen keyboard can shrink the visual viewport without resizing
// the layout viewport. Keep the dialog scrollable above it, including on iPad.
function fitDialog() {
  const view = window.visualViewport;
  if (!dialog.open || !view) return;
  if (view.scale !== 1) {
    dialog.style.removeProperty("--visible-height");
    dialog.style.removeProperty("--visible-top");
    return;
  }
  dialog.style.setProperty("--visible-height", view.height + "px");
  dialog.style.setProperty("--visible-top", view.offsetTop + "px");
}
window.visualViewport?.addEventListener("resize", fitDialog);
window.visualViewport?.addEventListener("scroll", fitDialog);

function modal(title, html) {
  delete dialog.dataset.preference;
  $("output").hidden = true;
  dialog.setAttribute("aria-label", title);
  dialog.innerHTML =
    heading(title, tool("close", "close", "Close")) +
    html +
    '<p id="formError" role="alert"></p>';
  dialog.scrollTop = 0;
  dialog.showModal();
  fitDialog();
}
function form(title, body, submit, run) {
  modal(
    title,
    "<form>" + body + '<button class="primary">' + submit + "</button></form>",
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    guard(async () => {
      const result = await run(Object.fromEntries(new FormData(e.target)));
      await save(result?.checkpoint);
      dialog.close();
      render();
      if (result?.message) toast(result.message);
      if (e.submitter?.id === "another") {
        const { deck, kind } = e.target.elements;
        editor(deck.value);
        const select = $("[name=kind]");
        select.value = kind.value;
        select.onchange();
        $("dialog h2").textContent = "Saved · Add card";
      }
    });
  };
}
function options(id) {
  const d = deck(id);
  const [fresh, learning, review] = plan(data).stages().get(id);
  form(deckLabel(d),
    '<div class="deck-summary">' +
      '<span><strong>' + fresh + '</strong>New</span>' +
      '<span><strong>' + learning + '</strong>Learning</span>' +
      '<span><strong>' + review + '</strong>To review</span></div>' +
    '<div class="pref-fields"><label>New cards per day' +
      '<input type="number" inputmode="numeric" name="deckLimit" min="0" max="99999" ' +
      'aria-describedby="limit-help" placeholder="' + data.newLimit + '" value="' + (d.newLimit ?? "") + '"></label></div>' +
    '<p id="limit-help">Leave blank to share the library limit of ' + data.newLimit +
      ' new cards per day. Set a lower cap here, or enter 0 for reviews only.</p>',
    "Save options",
    ({ deckLimit }) => {
      if (deckLimit === "") delete deck(id).newLimit;
      else deck(id).newLimit = Number(deckLimit);
    });
  $("dialog form").insertAdjacentHTML("afterend", '<div class="deck-tools">' +
    btn("rename", "Rename deck", "plain", id) +
    btn("deleteDeck", "Delete deck", "plain danger", id) + "</div>");
}
function deckForm(id) {
  const original = deck(id);
  const path = original ? deckPath(original).filter(Boolean).join("::") : "";
  form(
    id ? "Rename deck" : "New deck",
    `<label>Deck name<input autofocus name="name" required maxlength="90" value="${esc(path)}" placeholder="e.g. Spanish vocabulary"></label><small>Use Subject::Section to group decks, e.g. Korean::Chapter 2.</small>`,
    id ? "Save" : "Create deck",
    (v) => {
      const name = v.name.trim();
      if (original && name === path) return;
      const label = deckLabel({ id, name }).toLowerCase();
      if (!name || data.decks.some(d => d.id !== id &&
          (d.name.toLowerCase() === name.toLowerCase() || deckLabel(d).toLowerCase() === label)))
        throw Error("Choose a unique deck name.");
      if (id) deck(id).name = name;
      else {
        filter = uid();
        data.decks.push({ id: filter, name, color: data.decks.length % 4 });
        page = "Browse";
        query = "";
      }
    },
  );
}
function choices(id) {
  return data.decks
    .map(
      (d) =>
        `<option value="${d.id}" ${id === d.id ? "selected" : ""}>${esc(deckLabel(d))}</option>`,
    )
    .join("");
}
function browse() {
  main.innerHTML =
    heading(
      "Browse",
      btn("add", icon("plus") + "Add card", "primary", filter),
    ) +
    `<input id="search" type="search" placeholder="Search cards" aria-label="Search cards" value="${esc(query)}"><div class="flex"><select id="filter" aria-label="Deck"><option value="">All decks</option>${choices(filter)}</select>${btn("import", "Import cards", "", filter)}</div><br><section class="panel" id="results"></section>`;
  $("#filter").onchange = (e) => {
    filter = e.target.value;
    browse();
  };
  $("#search").oninput = (e) => {
    query = e.target.value;
    results();
  };
  results();
}
function results(max = 50) {
  const term = query.trim().toLowerCase();
  const matches = data.cards.filter(
    (c) =>
      (!filter || filter === c.deck) &&
      (c.front + " " + c.back).toLowerCase().includes(term),
  );
  $("#results").innerHTML =
    matches
      .slice(0, max)
      .map(
        (c) =>
          '<div class="row">' +
          btn(
            "edit",
            "<span>" +
              esc(c.front) +
              "<small>" +
              esc(deckLabel(deck(c.deck))) +
              " · " +
              esc(c.back || c.kind) +
              "</small></span>",
            "open",
            c.id,
          ) +
          "</div>",
      )
      .join("") ||
    (term
      ? '<p class="row">No matching cards. Try another search.</p>'
      : '<p class="row">No cards here yet. Add a card or import a file to begin.</p>');
  if (matches.length > max)
    $("#results").insertAdjacentHTML(
      "beforeend",
      btn(
        "moreCards",
        "Show more · " + max + " of " + matches.length,
        "full",
        max + 50,
      ),
    );
}
function editor(id, c) {
  if (!data.decks.length) return deckForm("");
  form(
    c ? "Edit card" : "Add card",
    `<label>Deck<select name="deck">${choices(c?.deck || id)}</select></label>
 <label>Type<select name="kind"><option>Basic</option><option ${c?.kind === "Cloze" ? "selected" : ""}>Cloze</option></select></label>
 <label>Front<textarea name="front" autofocus required rows="3">${esc(c?.front || "")}</textarea></label>
 <div id="hint">${btn("cloze", "Hide selected text", "full")}<p>Use {{answer}} or {{c1::answer::hint}}. Different numbers create separate cards. Editing updates the whole note.</p></div>
 <label>Back <small id="optional">(optional)</small><textarea name="back" rows="2">${esc(c?.back || "")}</textarea></label>
 <label>Front image<input type="file" name="pic" accept="image/png,image/jpeg,image/webp,image/gif"></label>
 ${c?.image ? '<img src="' + c.image + '" alt="Current image">' + btn("remove", "Remove image") : ""}
 ${c ? btn("delete", "Delete card", "danger", c.id) : ""}`,
    c ? "Save changes" : "Save card",
    async (v) => {
      if (!validText(v))
        throw Error("Enter both sides or mark a cloze with {{braces}}.");
      let image = c?.image && $("dialog img") ? c.image : "";
      if (v.pic.size)
        image = await new Promise((ok, no) => {
          const r = new FileReader();
          r.onload = () => ok(r.result);
          r.onerror = () => no(r.error);
          r.readAsDataURL(v.pic);
        });
      if (!validImage(image)) throw Error("Use PNG, JPEG, GIF or WebP.");
      let checkpoint = false;
      if (c) {
        checkpoint = updateNote(c, {
          deck: v.deck,
          front: v.front,
          back: v.back,
          kind: v.kind,
          image,
          voice: c.back === v.back && v.kind === "Basic" ? c.voice : undefined,
          group: v.kind === "Cloze" ? c.group : undefined,
          ordinal: undefined,
        });
      } else {
        const item = card(v.deck, v.front, v.back, v.kind);
        item.image = image;
        data.cards.push(...expand(item));
      }
      if (filter) filter = v.deck;
      return { message: "Card saved", checkpoint };
    },
  );
  if (!c)
    $("form").insertAdjacentHTML(
      "beforeend",
      '<button class="full" id="another">Save & add another</button>',
    );
  const kind = $("[name=kind]");
  kind.onchange = () => {
    $("#optional").hidden = $("#hint").hidden = kind.value === "Basic";
  };
  kind.onchange();
}
let period = 30;
function dashboard() {
  const s = statistics(data, filter, period);
  const number = (v) => v.toLocaleString();
  const bars = (labels, values) => labels.map((label, i) =>
    `<div class="distribution"><span>${label}</span>
      <progress max="${Math.max(1, ...values)}" value="${values[i]}" aria-label="${label}"></progress>
      <b>${number(values[i])}</b></div>`,
  ).join("");
  const metric = (value, label, detail) =>
    `<div><small>${label}</small><strong>${value}</strong><small>${detail}</small></div>`;
  const recall = s.attempts ? Math.round(100 * s.recalled / s.attempts) + "%" : "—";
  const peak = Math.max(1, ...s.calendar.map((d) => d.count));
  const daily = s.calendar.map(({ date, count }) => {
    const label = esc(date.toLocaleDateString([], { month: "short", day: "numeric" })) + " · " + reviews(count);
    return `<li title="${label}" data-level="${Math.ceil(count * 4 / peak)}"><span>${label}</span></li>`;
  }).join("");
  const max = Math.max(1, ...s.week.map((day) => day.count));
  main.innerHTML = heading("Statistics", btn("History", icon("History") + "History")) +
    `<div class="stats-filters"><select id="scope" aria-label="Statistics deck"><option value="">All decks</option>${choices(filter)}</select>
      <select id="period" aria-label="Review period">${[7, 30, 90].map((n) =>
        `<option value="${n}" ${n === period ? "selected" : ""}>${n} days</option>`).join("")}</select></div>
    <div class="stats-grid">
      <section class="panel metrics">
        ${metric(number(s.today), "Ratings today", s.newToday + " first seen")}
        ${metric(s.streak, "Day streak", s.active + " of " + period + " days active")}
        ${metric(recall, "Recall", s.recalled + " of " + s.attempts + " reviews")}
        ${metric(number(s.due), "Due now", "Before daily limits")}
      </section>
      <section class="panel timeline">
        <h3>${reviews(s.total)} in ${period} days</h3>
        <ol class="heat days-${period}">${daily}</ol>
        <small>${s.total ? "Oldest to newest · Darker cells mean more ratings." : "Rate a card to start your activity calendar."}</small>
      </section>
      <section class="panel"><h3>Card stages</h3>
        ${bars(["New", "Learning", "Relearning", "Young", "Mature"], s.states)}
        <small>Mature cards have an interval of at least 21 days.</small></section>
      <section class="panel"><h3>Answer buttons</h3>
        ${bars(names.slice(1), s.grades)}
        <small>Recall counts Hard, Good and Easy on cards in review. Learning steps are excluded.</small></section>
      <section class="panel timeline"><h3>Next 7 days</h3>
        <div class="forecast">${s.week.map(({ date, count }, i) =>
          `<div><b>${number(count)}</b><progress max="${max}" value="${count}" aria-label="${esc(day(date))}"></progress>
          ${i ? esc(date.toLocaleDateString([], { weekday: "short" })) : "Today"}</div>`).join("")}</div>
        <small>Next scheduled appearance of each studied card. Today includes overdue cards.</small></section>
    </div>`;
  $("#scope").onchange = (e) => { filter = e.target.value; dashboard(); $("#scope").focus(); };
  $("#period").onchange = (e) => { period = +e.target.value; dashboard(); $("#period").focus(); };
}
function activityPanel() {
  const { week, today, introduced } = activity(data.logs);
  const peak = Math.max(1, ...week.map((d) => d.count));
  const sum = week.reduce((n, d) => n + d.count, 0);
  const bars = week.map(({ date, count }) => {
    const day = date.toLocaleDateString([], { weekday: "short" });
    return `<li><strong>${count}</strong>
      <progress aria-label="${esc(day)} reviews" max="${peak}" value="${count}"></progress>
      ${esc(day)}</li>`;
  });
  return `<section class="panel activity" aria-label="Study activity">
    <h3>${reviews(sum)} in the last 7 days</h3>
    <p>${today} today · ${introduced} new · ${today - introduced} repeat</p>
    <ol>${bars.join("")}</ol></section>`;
}
function historyView(max = 50) {
  main.innerHTML =
    heading("Review history", btn("backup", "Back up")) +
    activityPanel() +
    '<section class="panel log-list">' +
    data.logs
      .slice(-max)
      .reverse()
      .map(
        (l) =>
          '<div class="row"><div class="stack"><strong>' +
          esc(l.front) +
          "</strong><small>" +
          esc(l.deck) +
          " · " +
          new Date(l.time).toLocaleString() +
          " · " +
          names[l.grade] +
          " · " +
          interval(l.after.dueAt - l.time) +
          "</small></div></div>",
      )
      .join("") +
    "</section>" +
    (data.logs.length > max
      ? btn(
          "moreHistory",
          "Show more · " + max + " of " + data.logs.length,
          "full",
          max + 50,
        )
      : "") +
    (data.logs.length ? "" : "<p>Reviews will appear here after you rate a card.</p>");
}
function interval(ms) {
  const m = ms / 60000;
  return m < 60
    ? Math.max(1, Math.round(m)) + " min"
    : m < 1440
      ? Math.round(m / 60) + " hr"
      : Math.round(m / 1440) + " d";
}
let sessionStart = 0, voiceOffset = 0;
function study() {
  stopSpeech();
  const { queue, upcoming } = plan(data);
  const q = queue(filter, current);
  if (current !== q[0]) { shown = false; voiceOffset = 0; }
  current = q[0];
  scheduleRefresh();
  const completed = Math.max(0, data.logs.length - sessionStart);
  const fresh = q.filter((c) => !c.schedule.reps).length,
    review = q.filter((c) => c.schedule.state === 2).length;
  const counts = q.length
    ? `<div class="study-counts"><span>${fresh} new</span><span>${q.length - fresh - review} learning</span><span>${review} to review</span></div>`
    : "";

  main.innerHTML =
    heading(filter ? deckLabel(deck(filter)) : "All decks", btn("Decks", "Finish")) +
    '<div class="flex between"><small>' +
    completed +
    " done · " +
    q.length +
    " remaining</small>" +
    (canUndo ? btn("undo", "Undo ↶") : "") +
    "</div>" +
    `<progress aria-label="Session progress" max="${Math.max(1, completed + q.length)}" value="${completed}"></progress>` +
    counts;
  if (!current) {
    shown = false;
    main.innerHTML +=
      `<div class="panel study"><div class="eyebrow">${reviews(completed)}</div><h2>Session complete</h2><br><p>${esc(nextReview(upcoming(filter)))}</p>` +
      btn("Decks", "Return to decks", "full") +
      "</div>";
    return;
  }
  const c = current,
    front = esc(c.voice && !installed() ? "What does " + c.voice + " mean?" : c.front);
  main.innerHTML += `<section class="panel study"><div class="eyebrow">${esc(deckLabel(deck(c.deck)))}</div>
 <div class="text">${c.kind === "Basic" ? front : renderCloze(c)}</div>

 ${c.image ? '<img src="' + c.image + '" alt="Card illustration">' : ""}
 ${shown && c.back ? '<hr><div class="text">' + esc(c.back) + "</div>" : ""}
 <div class="speech-controls">${btn("readFront", c.voice ? "Play Korean" : "Read front")}${shown ? btn("readBack", "Read back") : ""}
 ${installed() ? btn("voiceNext", "Next voice", "plain") + btn("voiceStop", "Stop", "plain") : ""}</div>
 <small id="speech" role="status"></small></section>`;
  if (!shown)
    main.innerHTML +=
      '<div class="study-actions">' +
      btn("show", 'Show answer<span class="key-hint">· Space</span>', "primary full") +
      "</div>";
  else {
    const now = new Date();
    main.innerHTML +=
      '<div class="study-actions"><div class="flex ratings">' +
      [...scheduler.preview({ card: c.schedule, now })]
        .map((r) =>
          btn(
            "rate",
            "<small>" +
              interval(r.card.dueAt - now) +
              "</small>" +
              names[r.grade],
            "",
            r.grade,
          ),
        )
        .join("") +
      '</div></div><footer class="key-hint">Press 1–4 to rate</footer>';
  }
}
async function rate(grade) {
  if (!shown || !current) return;
  stopSpeech();
  const now = new Date(),
    before = current.schedule,
    r = scheduler.review({ card: before, grade, now });
  data.logs.push({
    id: uid(),
    time: +now,
    front: current.front,
    deck: deck(current.deck).name,
    deckId: current.deck,
    grade,
    before,
    after: r.card,
    revlog: r.revlog,
  });
  current.schedule = r.card;
  await save();
  window.scrollTo(0, 0);
  shown = false;
  canUndo = true;
  undoUntil = Date.now() + 12000;
  current = null;
  study();
}
// Switch only the palette when the clock changes. Leave drafts, audio and focus alone.
const device = deviceProfile(navigator);
let theme = "device", look = device.look, mode = "auto", lightTimer;
function applyAppearance() {
  clearTimeout(lightTimer);
  const { dark, next } = lighting(mode);
  const root = document.documentElement;
  look = theme === "device" ? device.look : theme;
  if (root.dataset.look !== look) {
    root.dataset.look = look;
    for (const link of document.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]'))
      link.href = "icon-" + look + ".png";
  }
  root.classList.toggle("dark", dark);
  $("meta[name=theme-color]").content = getComputedStyle(root).getPropertyValue("--tint").trim();
  if (next && !document.hidden)
    lightTimer = setTimeout(applyAppearance, Math.max(1, next - Date.now()));
}
function appearance() {
  const choices = themeChoices(device.look);
  const selected = theme === device.look ? "device" : theme;
  const legacy = choices.includes(selected) ? "" :
    `<small class="legacy-note">${looks[theme]} stays active until you pick a theme below. You won’t be able to reselect it.</small>`;
  const choice = key =>
    `<label class="look-choice">
      <input type="radio" name="look" value="${key}" ${selected === key ? "checked" : ""}>
      ${badge(key === "device" ? device.look : key)}
      <span>${key === "device" ? "Device" : looks[key]}</span></label>`;
  return `<div class="appearance">
    <fieldset><legend>Theme</legend>${legacy}
      <div class="looks">${choices.map(choice).join("")}</div>
      <small class="device-note">Device uses <strong>${looks[device.look]}</strong> here.</small>
    </fieldset>
    <fieldset><legend>Color mode</legend><div class="modes">
    ${Object.entries(modes).map(([key, label]) =>
      `<label><input type="radio" name="mode" value="${key}" ${mode === key ? "checked" : ""}>${icon(key)}${label}</label>`).join("")}
    </div>
    <small id="look-note">Auto uses light from 07:00 to 19:00 local time.</small></fieldset>
  </div>`;
}
const build = 20;
const badge = (key) => `<img class="theme-icon" width="28" height="28" alt="" src="icon-${key}.png">`;

function updateControls() {
  return `<div class="flex wrap app-version">
    <small>Build ${build}</small>
    <button id="check-update" type="button" class="plain">Check for updates</button>
  </div><p id="update-status" role="status"></p>`;
}

function settings() {
  const row = (key, name, glyph, value = "") =>
    btn("preference", (glyph ? icon(glyph) : badge(look)) +
      `<span>${name}</span><small>${value}</small>${icon("chevron")}`, "pref-row plain", key);
  modal("Settings",
    '<div class="pref-menu">' +
      '<div class="pref-group">' +
        row("appearance", "Appearance", null, (theme === "device" ? "Auto · " : "") + looks[look]) +
        row("study", "Study settings", "Decks") +
        row("voices", "Read aloud", "sound", installed() ? "Ready" : "") +
      '</div><div class="pref-group">' +
        row("sync", "Sync devices", "sync") +
        row("library", "Backups & data", "archive") +
        row("offline", "Install & offline", "download") +
      '</div>' +
      updateControls() +
    "</div>");
  $("#check-update").onclick = manualUpdate;
}

// Reuse the existing dialog. A back button returns to the list and the X
// always returns to the underlying screen, even on a short landscape display.
function openPreference(key) {
  const panels = {
    appearance: appearanceSettings, study: studySettings, voices: voiceDialog,
    sync: syncDialog, library: librarySettings, offline: offlineSettings,
  };
  if (!Object.hasOwn(panels, key)) return;
  panels[key]();
  dialog.dataset.preference = key;
  const title = $("dialog > .between");
  title.insertAdjacentHTML("afterbegin", tool("settings", "back", "Back to settings", key));
  if (key === "appearance") appearanceNavigation();
  title.firstElementChild.focus({ preventScroll: true });
}

// Switch the title bar in place so changing themes never steals radio focus.
function appearanceNavigation() {
  const classic = look === "classic";
  for (const [action, text, glyph, hint] of [
    ["settings", "Back", "back", "Back to settings"],
    ["close", "Done", "close", "Close"],
  ]) {
    const button = dialog.querySelector(`.between [data-action="${action}"]`);
    button.innerHTML = classic ? `<span>${text}</span>` : icon(glyph);
    button.title = classic && action === "close" ? text : hint;
    button.setAttribute("aria-label", button.title);
  }
}

function appearanceSettings() {
  modal("Appearance", appearance());
  $(".appearance").onchange = (e) => {
    const changingLook = e.target.name === "look";
    if (changingLook) theme = e.target.value;
    else mode = e.target.value;
    applyAppearance();
    if (changingLook) {
      $(".legacy-note")?.remove();
      appearanceNavigation();
      toolbar();
      if (page === "Decks") home();
      showStatus();
    }
    try {
      localStorage.setItem(changingLook ? lookKey : modeKey, e.target.value);
    } catch {
      $("#look-note").textContent = "This browser can only keep this choice until you reload.";
    }
  };
}

function studySettings() {
  const num = (key, label, min, max) =>
    `<label>${label}<input type="number" inputmode="numeric" name="${key}" min="${min}" max="${max}" value="${data[key]}" required></label>`;
  form("Study settings",
    '<div class="pref-fields">' +
      num("newLimit", "New cards per day", 0, 99999) +
      num("limit", "Total ratings per day", 0, 99999) +
      num("ret", "Target retention (%)", 70, 99) +
      num("remind", "Backup reminder (days)", 0, 365) +
    '</div><p>Set the reminder to 0 to turn it off.</p>',
    "Save settings",
    async (v) => {
      const next = await engine(+v.ret);
      for (const k of ["ret", "newLimit", "limit", "remind"]) data[k] = +v[k];
      scheduler = next;
    },
  );
}

function librarySettings() {
  const share = navigator.canShare?.({
    files: [new File(["{}"], "Featherdeck.json", { type: "application/json" })],
  });
  const examples = unusedExamples();
  modal("Backups & data",
    '<div class="pref-data">' +
      (share ? btn("shareBackup", "Share or save file") : "") +
      btn("backup", "Download backup") +
      btn("restore", "Restore file") +
      btn("recovery", "Recover") +
    '</div><input id="restore" type="file" accept=".json" hidden>' +
    '<p>Recover opens the local copy saved before a deletion, restore or sync replacement.</p>' +
    (examples.length ?
      '<section class="sample-cleanup"><h3>Sample decks</h3>' +
      '<p>Only untouched examples can be removed. You’ll confirm the names first.</p>' +
      btn("examples", icon("trash") + "Remove unused sample decks", "danger full") + '</section>'
      : ""));
  $("#restore").onchange = (e) =>
    guard(async () => {
      const file = e.target.files[0];
      e.target.value = "";
      if (file) await restore(await file.text());
    });
}

function installSteps(device) {
  const steps = {
    ios: [
      `In Safari, tap <strong>${icon("share")} Share</strong>.`,
      `Choose <strong>${icon("addHome")} Add to Home Screen</strong>.
        <p>Turn on <b>Open as Web App</b> if offered, then tap <b>Add</b>.</p>`,
    ],
    mac: [
      "Open Featherdeck in <strong>Safari</strong>.",
      `Choose <strong>File → Add to Dock</strong>, then click <strong>Add</strong>.
        <p>In another browser, look for <b>Install app</b>.</p>`,
    ],
    other: [
      "Open your browser’s <strong>menu</strong>.",
      `Choose <strong>Install app</strong> or <strong>Add to Home Screen</strong>.
        <p>If neither appears, bookmark this page.</p>`,
    ],
  };
  return [...steps[device],
    `Open ${device === "other" ? "Featherdeck" : "the new app"} while online.
      <p>Wait for <b>Ready offline</b>.</p>`,
  ].map(step => `<li>${step}</li>`).join("");
}

function offlineSettings() {
  const selected = device.install;
  const option = (key, glyph, label) => `<label>
    <input type="radio" name="device" value="${key}" ${key === selected ? "checked" : ""}>
    ${icon(glyph)}${label}</label>`;
  modal("Install & offline", `<div class="offline-guide">
    <section class="pref-group">
      <div class="offline-banner flex">
        <div id="offline-status" role="status"></div>${badge(look)}
      </div>
      <div class="install-options modes" role="radiogroup" aria-label="Install on">
        ${option("ios", "phone", "iPhone & iPad")}
        ${option("mac", "laptop", "Mac")}
        ${option("other", "globe", "Other")}
      </div>
      <ol class="install-steps" role="list" aria-live="polite">${installSteps(selected)}</ol>
    </section>
    <section class="offline-library">
      ${icon("shield")}
      <div><h3>Keep your cards safe</h3>
        <p>Tabs and apps can store cards separately. Use the same icon or browser profile each time.</p>
        <p>Sync or back up before switching devices or clearing site data.</p>
      </div>
    </section>
    <div class="pref-data">
      ${btn("preference", icon("sync") + "Sync devices", "", "sync")}
      ${btn("backup", icon("archive") + "Download backup")}
    </div>
    ${updateControls()}
  </div>`);
  showOfflineStatus();
  $(".install-options").onchange = e => {
    $(".install-steps").innerHTML = installSteps(e.target.value);
  };
  $("#check-update").onclick = manualUpdate;
}

function showOfflineStatus() {
  const status = $("#offline-status");
  if (!status || status.dataset.ready === String(ready)) return;
  status.dataset.ready = ready;
  status.innerHTML = ready
    ? `<h3>${icon("check")} Ready offline</h3><p>Study here without Wi-Fi.</p>`
    : `<h3>${icon("download")} Set up offline study</h3><p>Open Featherdeck online and wait for <b>Ready offline</b>.</p>`;
}

function backupFile() {
  return new File(
    [JSON.stringify(data)],
    "Featherdeck-" + new Date().toISOString().replace(/[.:]/g, "-") + ".json",
    { type: "application/json" },
  );
}
function backup() {
  const file = backupFile();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function validateSchedules(obj) {
  const next = await engine(obj.ret);
  for (const c of obj.cards)
    Array.from(
      next.preview({
        card: c.schedule,
        now: new Date(Math.max(Date.now(), +c.schedule.lastReviewAt)),
      }),
    );
  return next;
}
async function restore(text) {
  const obj = parseBackup(text),
    next = await validateSchedules(obj);
  if (
    !confirm(
      `Replace all local data (${total(data.cards.length)}, ${reviews(data.logs.length)}) with ${obj.decks.length} decks, ${total(obj.cards.length)} and ${reviews(obj.logs.length)}? A recovery copy will be saved in Settings.`,
    )
  )
    return;
  data = {
    ...obj,
    rev: data.rev,
    backup: Date.now(),
    syncSha: null,
    syncedAt: null,
  };
  await save(true, { credential: null });
  forgetConnection();
  channel?.postMessage("disconnect");
  scheduler = next;
  dialog.close();
  navigate("Decks");
  toast("Library restored");
}
function importForm(id) {
  if (!data.decks.length) return deckForm("");
  let selected,
    pack, addedDecks,
    entries,
    readNumber = 0;
  form(
    "Import cards",
    '<label>Deck<select name="deck">' +
      choices(id) +
      '</select></label><p>Choose a CSV, TSV or Anki text export with Front, Back and optionally Type. A Featherdeck JSON pack uses its own decks and keeps existing progress.</p><label>Card file<input name="file" required type="file" accept=".csv,.tsv,.txt,.json,application/json,text/csv,text/plain,text/tab-separated-values"></label><div id="preview" aria-live="polite"></div>',
    "Import cards",
    (v) => {
      update();
      if (!selected?.length) throw Error("Preview your file first.");
      const items = pack ? selected : selected.flatMap((n) =>
        expand(card(v.deck, n.front, n.back, n.kind)),
      );
      if (pack) data.decks.push(...addedDecks);
      data.cards = data.cards.concat(items);
      filter = pack ? "" : v.deck;
      page = "Browse";
      query = "";
      return { message: total(items.length) + " imported" };
    },
  );
  const file = $("[name=file]"),
    dest = $("[name=deck]"),
    preview = $("#preview"),
    submit = $("form button.primary");
  submit.disabled = true;
  function update() {
    if (!entries) return;
    const seen = new Set(pack ? [] :
      data.cards.filter((c) => c.deck === dest.value).map(fingerprint),
    );
    if (pack) {
      const additionsOnly = additions(data, pack);
      selected = additionsOnly.cards;
      addedDecks = additionsOnly.decks;
    } else selected = entries.filter((n) => {
      const key = fingerprint(n);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const count = pack ? selected.length : selected.reduce(
      (sum, n) => sum + (n.kind === "Basic" ? 1 : ordinals(n).length),
      0,
    );
    submit.disabled = !count;
    submit.textContent = count
      ? "Import " + total(count)
      : "Nothing new to import";
    preview.innerHTML =
      (pack ? "<p>" + addedDecks.length + " new decks · Existing edits and schedules kept</p>" : "") +
      "<p>" +
      total(count) +
      " to add · " +
      (entries.length - selected.length) +
      (entries.length - selected.length === 1
        ? " duplicate skipped</p>"
        : " duplicates skipped</p>") +
      selected
        .slice(0, 3)
        .map(
          (n) =>
            '<div class="sample">' +
            esc(n.front.slice(0, 130)) +
            "<small>" +
            esc(n.back.slice(0, 100) || n.kind) +
            "</small></div>",
        )
        .join("");
  }
  dest.onchange = update;
  file.onchange = async () => {
    const ticket = ++readNumber;
    entries = selected = pack = null;
    dest.disabled = false;
    submit.disabled = true;
    preview.textContent = "Reading file…";
    try {
      const input = file.files[0];
      if (!input) {
        preview.textContent = "";
        return;
      }
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await input.arrayBuffer(),
      );
      if (ticket !== readNumber) return;
      if (/\.json$/i.test(input.name)) {
        pack = unpack(JSON.parse(text), scheduler);
        entries = pack.cards;
        dest.disabled = true;
        update();
        return;
      }
      const parsed = notes(text);
      const bad = parsed.findIndex((c) => !validText(c));
      if (bad >= 0)
        throw Error(
          "Check entry " +
            (bad + 1) +
            ". Add both sides or mark a cloze with double braces.",
        );
      entries = parsed;
      update();
    } catch (e) {
      if (ticket === readNumber) preview.textContent = e.message;
    }
  };
}
let token = "",
  remembered = false,
  auto = false,
  paused = "",
  retryDelay = 5000,
  syncTimer,
  transfer,
  undoUntil = 0,
  connectionGeneration = 0;
const credentialStore = () => db.transaction("library").objectStore("library");

function syncBadge() {
  if (!token && !data?.syncSha && !paused) return look === "anki" ? "" : btn("sync", icon("sync") + "Sync", "plain");
  let label = "Synced";
  if (paused) label = "Sync paused";
  else if (!token) label = "Reconnect to sync";
  else if (transfer) label = "Syncing…";
  else if (!auto) label = "Manual sync";
  else if (navigator.onLine === false) label = "Offline · Sync queued";
  else if (data.pending) label = "Sync pending";
  return btn("sync", icon("sync") + label, "plain sync-status");
}

function quickStart() {
  modal("Get started", `<div class="guide">
    <h3>Study a deck</h3>
    <p>Tap a deck or chapter to start. The gear opens deck options. On a computer, you can also right-click the row.</p>
    <p>Use Add card to create cards. Browse lets you find, edit or import them.</p>
    <h3>Bring your decks here</h3>
    <p>Use Sync on each device for private decks. If you’ve already studied here, download a backup and choose Combine when offered.</p>
    ${btn("sync", "Open Sync", "full")}
    <h3>Study at your pace</h3>
    <p>Recall the answer before revealing it. Use Again for a miss, Hard for a difficult success, Good for normal recall or Easy for instant recall.</p>
    <p>Tap Featherdeck or Decks to return home. Stats shows your streak, upcoming reviews and History. Settings has themes, daily limits and optional voices.</p>
    <div class="flex wrap">${btn("Stats", "View stats")}${btn("settings", "Settings")}</div>
  </div>`);
}

function syncDialog() {
  const last = data.syncedAt
    ? "Last sync " + new Date(data.syncedAt).toLocaleString()
    : "This device hasn’t synced yet.";
  modal(
    "Sync",
    `<div class="stack">
 <p>${esc(last)}</p>
 <p>Cards save here first. Connect the same private Featherdeck-data library on each device.</p>
 <form id="connect">
 ${token
   ? "<p>Connected to Featherdeck-data</p>"
   : `<details open><summary>Connect your GitHub account</summary>
 <ol class="setup-steps"><li>Open <a href="https://github.com/settings/personal-access-tokens/new?name=Featherdeck&amp;description=Private+study+sync&amp;contents=write" target="_blank" rel="noreferrer">GitHub token settings</a>. Add the device name and choose an expiration.</li>
 <li>Under Only select repositories, choose <strong>Featherdeck-data</strong> alone. Check that Contents is set to Read and write.</li>
 <li>Generate the token and paste it below. Keep it private and use a separate token per device.</li></ol></details>
 <input type="text" name="username" autocomplete="username" value="AshKuhlmann" hidden>
 <label>GitHub token<input type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required id="token" placeholder="github_pat_…"></label>`}
 <label class="toggle"><input type="checkbox" id="autoSync" ${!token || auto ? "checked" : ""}>Sync automatically when online</label>
 <label class="toggle"><input type="checkbox" id="remember" ${remembered ? "checked" : ""}>Remember this device</label>
 <p>Only remember a token on a trusted device. This saves access in this browser. Other sites on this same origin can use it. Disconnect to forget it.</p>
 <button class="primary" id="syncNow">Sync now</button></form>
 <p id="progress" role="status">${esc(paused)}</p>
 ${btn("backup", "Download local backup") + (token || remembered ? btn("disconnect", "Disconnect") : "")}
 <details><summary>Recovery options</summary><p>Replace this device’s library with the GitHub copy. A local recovery copy is saved first.</p>${btn("pull", "Restore from GitHub", "full")}</details></div>`,
  );
  $("#connect").onsubmit = (e) => {
    e.preventDefault();
    guard(() => sync(false));
  };
}

function forgetConnection() {
  forgetSources();
  connectionGeneration++;
  clearTimeout(syncTimer);
  transfer?.abort();
  transfer = null;
  token = paused = "";
  auto = remembered = false;
  retryDelay = 5000;
}

async function disconnect() {
  forgetConnection();
  const tx = db.transaction("library", "readwrite");
  tx.objectStore("library").delete("credential");
  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
  channel?.postMessage("disconnect");
  showStatus();
}

let channel;
async function startSync() {
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel("featherdeck-connection");
    } catch {
      // Some profiles disable cross-tab messaging but still allow local data.
    }
  }
  if (channel) {
    channel.onmessage = () => {
      forgetConnection();
      showStatus();
      if (dialog.open && $("#connect") && !busy) syncDialog();
    };
  }
  const resume = () => {
    showStatus();
    scheduleSync(250);
  };
  window.addEventListener("online", resume);
  window.addEventListener("offline", showStatus);
  window.addEventListener("pageshow", resume);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) resume();
  });
  if (!data.syncSha) return;
  try {
    const generation = connectionGeneration;
    const saved = await request(credentialStore().get("credential"));
    if (!saved) return;
    const restored = await readToken(saved);
    if (token || !data.syncSha || generation !== connectionGeneration || transfer) return;
    token = restored;
    remembered = true;
    auto = saved.auto;
    resume();
  } catch {
    paused = "Could not reopen the saved connection. Reconnect in Sync.";
    showStatus();
  }
}

// Coalesce writes. Local changes are durable even if the OS closes the app
// before this timer fires. Opening a remembered connection checks again.
function scheduleSync(delay) {
  clearTimeout(syncTimer);
  if (!auto || !token || paused || !data?.syncSha || navigator.onLine === false) return;
  syncTimer = setTimeout(() => {
    if (document.hidden || navigator.onLine === false) return;
    if (busy || dialog.open || transfer || (canUndo && Date.now() < undoUntil)) {
      scheduleSync(1000);
      return;
    }
    sync(false, true).catch(fail);
  }, delay);
}

async function sync(downloadOnly, automatic = false) {
  const form = automatic ? null : $("#connect");
  const access = form?.querySelector("#token")?.value.trim() || token;
  const remember = automatic ? remembered : $("#remember").checked;
  const enable = automatic ? auto : $("#autoSync").checked;
  const progress = (message) => {
    if (form && dialog.open) $("#progress").textContent = message;
  };
  if (!access.startsWith("github_pat_")) {
    progress("Enter a fine-grained GitHub token.");
    return;
  }
  clearTimeout(syncTimer);
  transfer?.abort();
  const controller = new AbortController();
  transfer = controller;
  const timeout = setTimeout(() => controller.abort(), 60000);
  // Clone the full library only if the GitHub file actually needs exchanging.
  const snapshot = { ...data };
  const stale = Error("Local changes are still being saved.");
  const ensureCurrent = async () => {
    const latest = await request(credentialStore().get("revision"));
    if (
      controller !== transfer ||
      snapshot.rev !== data.rev ||
      (automatic && (busy || dialog.open || document.hidden))
    ) throw stale;
    if (snapshot.rev !== latest)
      throw Error("Another tab saved changes. Reload this tab before syncing.");
  };
  let delay = 60000;
  showStatus();
  progress("Checking GitHub…");
  if (form) {
    for (const field of form.elements) field.disabled = true;
  }
  try {
    const credential = automatic
      ? undefined
      : remember
        ? { ...(await rememberToken(access)), auto: enable }
        : null;
    const result = await exchange({
      data: snapshot, token: access, signal: controller.signal,
      downloadOnly, automatic, ensureCurrent, progress, engine,
      validateSchedules, total, reviews,
      beforeUpload() {
        // A published rating becomes immutable history on other devices.
        if (canUndo) {
          canUndo = false;
          $("[data-action=undo]")?.remove();
        }
      },
    });
    if (controller !== transfer) return;
    await ensureCurrent();
    retryDelay = 5000;
    if (!result) return;
    const { checked, changed, sha, newEngine } = result;
    // Network waits never block local interactions. Lock only the final
    // IndexedDB write, after checking both the tab and persistent revisions.
    if (automatic) busy = true;
    try {
      const completed = data.logs.length - sessionStart;
      const active = current;
      data = {
        ...(changed ? checked : data), dark: data.dark, rev: data.rev,
        syncSha: sha, syncedAt: Date.now(), backup: Date.now(),
      };
      await save(changed, { synced: true, credential });
      if (controller !== transfer) return;
      token = access;
      remembered = remember;
      auto = enable;
      paused = "";
      scheduler = newEngine;
      if (!automatic) {
        if ($("#token")) $("#token").value = "";
        navigate("Decks");
        toast("Synced · " + total(data.cards.length) + " · " + reviews(data.logs.length));
      } else if (changed) {
        if (filter && !deck(filter)) filter = "";
        current = active && data.cards.find((c) => c.id === active.id);
        if (!current || current.front !== active.front || current.back !== active.back)
          shown = false;
        sessionStart = data.logs.length - completed;
        canUndo = false;
        render();
      }
    } finally {
      if (automatic) busy = false;
    }
  } catch (err) {
    if (controller !== transfer) return;
    if (err === stale) {
      delay = 2000;
      return;
    }
    const interrupted = err instanceof TypeError || controller.signal.aborted;
    const msg = interrupted
      ? "Sync interrupted or offline. Your local data is safe."
      : err.message;
    if (err.unauthorized) {
      await disconnect();
      if (form) syncDialog();
    }
    if (interrupted || err.retryable) {
      delay = retryDelay;
      retryDelay = Math.min(300000, retryDelay * 2);
    } else paused = msg;
    if (form && !dialog.open) throw err;
    progress(msg);
  } finally {
    clearTimeout(timeout);
    if (controller === transfer) {
      transfer = null;
      scheduleSync(delay);
      tryUpdate();
    }
    if (form) {
      for (const field of form.elements) field.disabled = false;
    }
    showStatus();
  }
}

function voiceDialog() {
  modal("Read aloud", `<p>Six neural voices for English and Korean. The narrator changes after each rating. Use Next voice to switch sooner.</p>
    <p>Download about 415 MB once per device over Wi-Fi. Speech runs here with no account or usage fees. Card text stays on this device during narration.</p>
    <p>Uses <a href="https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE" target="_blank" rel="noopener">Supertonic 3 · OpenRAIL-M</a>. Generated speech is synthetic. Model files come from Hugging Face and the runtime from jsDelivr.</p>
    ${btn("installVoice", installed() ? "Verify voices and play sample" : "Download voices and play sample", "primary full")}
    ${btn("clearVoice", "Remove voice files", "plain full")}
    <p id="voiceInfo" role="status"></p>`);
}
let lastSide = false;
function readSide(answer) {
  if (!current) return;
  if (!installed()) return voiceDialog();
  lastSide = answer;
  const status = $("#speech");
  speak(current, answer, voiceOffset, (message) => { status.textContent = message; });
}
function navigate(p, id = "") {
  $("output").hidden = true;
  window.scrollTo(0, 0);
  current = null;
  if (page === "Study" && p !== page && data.pending) scheduleSync(250);
  page = p;
  filter = id;
  query = "";
  shown = false;
  canUndo = false;
  dialog.close();
  render();
}
async function action(a, id) {
  switch (a) {
    case "reload":
      location.reload();
      return;
    case "update":
      if (page !== "Decks") return toast("Return to Decks to finish updating.");
      if (registration?.waiting) {
        updating = true;
        registration.waiting.postMessage("activate");
      } else location.reload();
      return;
    case "voices":
      return voiceDialog();
    case "installVoice": {
      const status = $("#voiceInfo");
      return speak({ id: "sample", front: "Welcome to Featherdeck.\n함께 공부해요.", kind: "Basic", schedule: { reps: 0 } },
        false, 0, (msg) => {
          status.textContent = msg;
          if (msg.includes("ready offline") && page === "Study") study();
        }, true);
    }
    case "clearVoice":
      await removeSpeech();
      $("#voiceInfo").textContent = "Voice files removed. Cards and reviews are unchanged.";
      if (page === "Study") study();
      return;
    case "readFront":
      return readSide(false);
    case "readBack":
      return readSide(true);
    case "voiceNext":
      voiceOffset++;
      return readSide(shown && lastSide);
    case "voiceStop":
      stopSpeech();
      $("#speech").textContent = "";
      return;
    case "Decks":
    case "Browse":
    case "Stats":
    case "History":
      return navigate(a);
    case "close":
      return dialog.close();
    case "examples":
      return clearExamples();
    case "shareBackup": {
      const payload = { files: [backupFile()] };
      if (!navigator.canShare?.(payload))
        throw Error("Choose Download backup to save this file.");
      try {
        await navigator.share(payload);
      } catch (e) {
        if (e.name === "AbortError") return;
        throw e;
      }
      data.backup = Date.now();
      await save();
      render();
      return;
    }
    case "preference":
      return openPreference(id);
    case "settings":
      settings();
      if (id) $("dialog [data-id='" + id + "']")?.focus({ preventScroll: true });
      return;
    case "new":
      return deckForm("");
    case "rename":
      return deckForm(id);
    case "options":
      return options(id);
    case "studyDeck": {
      const { decks, upcoming } = plan(data);
      const counts = decks.get(id);
      if (!counts.total) return toast("This deck is empty. Choose Add card to get started.");
      if (!counts.available) return toast(nextReview(upcoming(id)));
      return action("study", id);
    }
    case "add":
      return editor(id);
    case "moreHistory":
      return historyView(+id);
    case "moreCards":
      return results(+id);
    case "edit":
      return editor(
        "",
        data.cards.find((c) => c.id === id),
      );
    case "cloze": {
      const front = $("[name=front]"),
        start = front.selectionStart,
        end = front.selectionEnd;
      const value = front.value.slice(start, end);
      const number = 1 + Math.max(0, ...ordinals({ front: front.value }));
      const prefix = "{{c" + number + "::";
      front.setRangeText(prefix + value + "}}", start, end);
      front.focus();
      front.setSelectionRange(
        start + prefix.length,
        start + prefix.length + value.length,
      );
      return;
    }
    case "remove":
      $("dialog img").remove();
      return $("[data-action=remove]").remove();
    case "import":
      return importForm(id);
    case "deleteDeck":
    case "delete":
      if (
        !confirm(
          "Delete " +
            (a === "delete" ? "this card" : "this deck and all its cards") +
            "? Review history will be retained.",
        )
      )
        return;
      if (a === "deleteDeck")
        data.decks = data.decks.filter((d) => d.id !== id);
      data.cards = data.cards.filter((c) => c.deck !== id && c.id !== id);
      await save(true);
      dialog.close();
      return render();
    case "study":
      sessionStart = data.logs.length;
      return navigate("Study", id);
    case "show":
      if (!current) return;
      shown = true;
      return study();
    case "rate":
      return rate(+id);
    case "undo":
      if (canUndo) {
        const l = data.logs.pop();
        current = data.cards.find((c) => c.id === l.before.cardId);
        current.schedule = l.before;
        await save();
        canUndo = false;
        shown = false;
        study();
      }
      return;
    case "backup":
      backup();
      data.backup = Date.now();
      await save();
      return render();
    case "restore":
      return $("#restore").click();
    case "guide":
      return quickStart();
    case "sync":
      return syncDialog();
    case "pull":
      return sync(true);
    case "recovery": {
      const previous = await request(
        db.transaction("library").objectStore("library").get("recovery"),
      );
      if (!previous)
        throw Error(
          "No recovery copy yet. A copy is saved before a deletion, restore or sync replacement.",
        );
      return restore(JSON.stringify(previous));
    }
    case "disconnect":
      await disconnect();
      return syncDialog();
  }
}
async function guard(fn) {
  if (busy) return;
  busy = true;
  if ($("#formError")) $("#formError").textContent = "";
  try {
    await fn();
  } catch (err) {
    fail(err);
  } finally {
    busy = false;
    tryUpdate();
  }
}
dialog.onclose = () => {
  if (!dialog.open && $("#token")) $("#token").value = "";
};
dialog.oncancel = (e) => {
  if (busy) e.preventDefault();
};
// A deck's label is the keyboard target. The rest of the row, including
// Anki's numeric columns, has the same pointer action except for the gear.
main.oncontextmenu = (e) => {
  const row = e.target.closest("[data-deck]");
  if (!row) return;
  e.preventDefault();
  guard(() => options(row.dataset.deck));
};
document.onclick = (e) => {
  const b = e.target.closest("[data-action]");
  const row = e.target.closest("[data-deck]");
  if (!b && row) return guard(() => action("studyDeck", row.dataset.deck));
  if (b?.dataset.action === "fold") return toggleSubject(b);
  if (b) guard(() => action(b.dataset.action, b.dataset.id));
};
document.onkeydown = (e) => {
  if (
    busy ||
    dialog.open ||
    e.repeat ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.target.matches("input,select,textarea")
  )
    return;
  const k = e.key.toLowerCase();
  if (k === " " && e.target.closest("button,summary")) return;
  if (page === "Study" && k === " " && current && !shown) {
    e.preventDefault();
    guard(() => action("show"));
  } else if (page === "Study" && /^[1-4]$/.test(k) && shown)
    guard(() => rate(+k));
  else if (page === "Study" && k === "z") guard(() => action("undo"));
  else if (k === "a" && page !== "Study") editor(filter);
  else if (k === "b") navigate("Browse");
  else if (k === "s" && page !== "Study") navigate("Stats");
  else if (k === "d") navigate("Decks");
};
let registration, updateTimer, lastCheck = 0,
  updating = false, reloadDue = false;

function safeToUpdate() {
  return page === "Decks" && !dialog.open && !document.hidden &&
    !transfer && !busy && !document.querySelector("input:focus, textarea:focus");
}
// A complete new cache can wait. Never replace an open note or a live review.
function tryUpdate() {
  if (!safeToUpdate()) return;
  if (reloadDue) return location.reload();
  if (updating || !registration?.waiting) return;
  clearTimeout(updateTimer);
  updateTimer = setTimeout(() => {
    if (!safeToUpdate() || !registration?.waiting) return;
    updating = true;
    registration.waiting.postMessage("activate");
    setTimeout(() => { updating = false; }, 15000);
  }, 600);
}
function checkForUpdate(force = false) {
  if (!registration || document.hidden || !navigator.onLine) return;
  tryUpdate();
  if (registration.waiting || registration.installing ||
      (!force && Date.now() - lastCheck < 60000)) return;
  lastCheck = Date.now();
  registration.update().catch(() => { lastCheck = 0; });
}
// Keep this separate from the library write guard so a slow network check
// never traps the user in Settings. Only update the dialog that requested it.
async function manualUpdate(event) {
  const button = event.currentTarget, status = $("#update-status");
  const done = (text) => {
    status.textContent = text;
    button.disabled = false;
  };
  const readyMessage = "Update ready. Close Settings and return to Decks to apply it.";
  if (registration?.waiting || reloadDue) return done(readyMessage);
  if (!navigator.onLine) return done("Offline. Reconnect to check for updates.");
  if (!registration?.active) return done("Reopen Featherdeck online to check for updates.");
  button.disabled = true;
  status.textContent = "Checking for updates…";
  try {
    if (!registration.installing) await registration.update();
    const worker = registration.installing;
    if (registration.waiting || reloadDue) return done(readyMessage);
    if (!worker) return done("No newer build found.");
    status.textContent = "Downloading update…";
    const report = () => {
      if (worker.state === "installing") return;
      worker.removeEventListener("statechange", report);
      done(worker.state === "redundant" ? "Download failed. Try again online." : readyMessage);
    };
    worker.addEventListener("statechange", report);
    report();
  } catch {
    done("Couldn’t check for updates. Try again online.");
  }
}
function showStatus() {
  showOfflineStatus();
  const saved = ready ? 'Saved on device <span>Ready offline</span>' : 'Saved on this device';
  $("body>footer").innerHTML =
    '<div class="save-state">' + icon("check") + '<span>' + saved + '</span></div>' +
    '<div class="status-actions">' + syncBadge() +
    (page === "Decks" ? tool("guide", "help", "Get started") : "") + '</div>' +
    (registration?.waiting ? btn("update", "Update available") : "");
}
async function checkOffline() {
  if (!("serviceWorker" in navigator) || !("caches" in window)) return;
  registration = await navigator.serviceWorker.register("./sw.js", {
    updateViaCache: "none",
  });
  function watch() {
    const worker = registration.installing;
    worker?.addEventListener("statechange", () => {
      if (worker.state === "installed") setTimeout(() => {
        showStatus();
        tryUpdate();
      }, 100);
    });
  }
  registration.addEventListener("updatefound", watch);
  watch();
  // A second tab can activate a new worker while this one holds a draft.
  let controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    const firstInstall = !controlled && !updating;
    controlled = true;
    if (firstInstall) return;
    reloadDue = true;
    tryUpdate();
  });
  await navigator.serviceWorker.ready;
  window.addEventListener("online", () => checkForUpdate(true));
  window.addEventListener("pageshow", () => checkForUpdate());
  document.addEventListener("visibilitychange", () => checkForUpdate());
  dialog.addEventListener("close", tryUpdate);
  checkForUpdate(true);
  const keys = await caches.keys();
  const active = keys.filter((k) => k.startsWith("featherdeck-v1-"));
  ready = (
    await Promise.all(
      active.map(async (name) => {
        const cache = await caches.open(name);
        return (
          await Promise.all(
            [
              "./",
              "app.js",
              "style.css",
              "themes.css",
              "aqua.svg",
              "appearance.js",
              ...Object.keys(looks).map((key) => "icon-" + key + ".png"),
              "cards.svg",
              "prism.svg",
              "grain.svg",
              "pen.svg",
              "fsrs.js",
              "merge.js",
              "remote.js",
              "import.js",
              "library.js",
              "study.js",
              "pack.js",
              "speech.js",
              "voice-worker.js",
              "neural.js",
              "stats.js",
            ].map((file) => cache.match(file)),
          )
        ).every(Boolean);
      }),
    )
  ).some(Boolean);
  showStatus();
}
// Wake only at the next due card, reminder or local midnight. While hidden
// or editing, defer the refresh until the user returns.
let refreshTimer, refreshAt = Infinity;
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshAt = Infinity;
  if (page !== "Decks" && page !== "Stats" && !(page === "Study" && !current)) return;
  const now = Date.now(), midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  refreshAt = +midnight;
  for (const card of data.cards) {
    const due = +card.schedule.dueAt;
    if (due > now && due < refreshAt) refreshAt = due;
  }
  const reminder = data.backup + 86400000 * data.remind;
  if (data.remind && reminder > now) refreshAt = Math.min(refreshAt, reminder);
  refreshTimer = setTimeout(refreshIfDue, refreshAt - now + 50);
}
function refreshIfDue() {
  if (document.hidden || dialog.open || Date.now() < refreshAt) return;
  if (busy) {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refreshIfDue, 1000);
  } else render();
}

async function init() {
  if (window.isSecureContext === false) {
    main.innerHTML = '<section class="panel study"><h2>Open over HTTPS</h2>' +
      "<p>Use a secure connection or localhost to open your library.</p></section>";
    return;
  }
  try { ({ look: theme, mode } = preferences(localStorage)); } catch {}
  applyAppearance();
  document.addEventListener("visibilitychange", applyAppearance);
  window.addEventListener("pageshow", applyAppearance);
  const r = indexedDB.open("featherdeck-v1", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("library");
  db = await request(r);
  data = await request(
    db.transaction("library").objectStore("library").get("data"),
  );
  // Refuse unsupported storage or a missing record instead of reseeding over it.
  if (data && data.version !== 1) throw Error("This library needs a newer app.");
  scheduler = await engine(data?.ret || 90);
  if (!data) {
    if (await request(db.transaction("library").objectStore("library").get("revision")))
      throw Error("Library record missing. Your recovery slot was preserved.");
    seed();
    await save();
  }
  document.addEventListener("visibilitychange", refreshIfDue);
  dialog.addEventListener("close", refreshIfDue);
  render();
  if (location.hash === "#start") {
    history.replaceState(null, "", location.pathname + location.search);
    quickStart();
  }
  startSync().catch(() => {
    paused = "Reconnect in Sync to resume automatic updates.";
    showStatus();
  });
  checkOffline().catch(() => {
    ready = false;
    showStatus();
  });
}
window.addEventListener("DOMContentLoaded", () =>
  init().catch((err) => {
    main.innerHTML =
      '<section class="panel study"><h2>Library unavailable</h2><p>Check that this browser allows website storage, then reopen Featherdeck. Keep your site data to preserve existing cards.</p>' +
      btn("reload", "Try again", "full") +
      "</section>";
    console.error(err);
  }),
);
function expand(c) {
  if (c.kind === "Basic") return [c];
  const group = c.group || uid();
  return ordinals(c).map((ordinal, i) => ({
    ...(i ? card(c.deck, c.front, c.back, c.kind) : c),
    image: c.image,
    group,
    ordinal,
  }));
}
function renderCloze(c, revealed = shown) {
  return esc(c.front).replace(cloze, (_, text) => {
    const { n, answer, hint } = parts(text);
    if (n !== (c.ordinal || 1)) return answer;
    return revealed ? "<mark>" + answer + "</mark>" : "[" + (hint || "…") + "]";
  });
}
function updateNote(original, values) {
  // A failed write rehydrates IndexedDB objects while the editor stays open.
  const c = data.cards.find((item) => item.id === original.id);
  if (!c) throw Error("This card no longer exists. Reopen the editor.");
  const siblings = c.group
    ? data.cards.filter((x) => x.group === c.group)
    : [c];
  const updated = expand({ ...c, ...values });
  const replacements = updated.map((x, i) => {
    const prior =
      siblings.find((s) => s.ordinal === x.ordinal) ||
      (siblings.length === 1 &&
      i === 0 &&
      !updated.some((y) => y.ordinal === c.ordinal)
        ? c
        : null);
    if (prior) return { ...x, id: prior.id, schedule: prior.schedule };
    const fresh = card(x.deck, x.front, x.back, x.kind);
    return { ...x, id: fresh.id, schedule: fresh.schedule };
  });
  const removed = siblings.filter((x) => !replacements.some((n) => n.id === x.id));
  if (
    removed.some((x) => x.schedule.reps) &&
    !confirm("This edit removes reviewed cards and their schedules. Continue?")
  )
    throw Error("Keep the original numbers to preserve your schedule.");
  data.cards = data.cards
    .filter((s) => !siblings.includes(s))
    .concat(replacements);
  return removed.length > 0;
}
