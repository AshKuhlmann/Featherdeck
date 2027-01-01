import { merge } from "./merge.js";
const $ = (q) => document.querySelector(q),
  main = $("main"),
  dialog = $("dialog");
const icons = {
  sync: "M3 10a9 9 0 0 1 15-5l3 3m0-6v6h-6M21 14a9 9 0 0 1-15 5l-3-3m0 6v-6h6",
  feather: "M3 21 16 8M6 18V11L14 3A5 5 0 0 1 21 10L18 13H13L15 16L13 18Z",
  Decks: "M2 7 12 2 22 7 12 12ZM2 12 12 17 22 12M2 17 12 22 22 17",
  Browse: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6",
  History: "M3 10a9 9 0 1 1 1 7M3 4v6h6M12 7v6l4 2",
  moon: "M21 15A10 10 0 0 1 9 3 10 10 0 1 0 21 15Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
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
  console.error(err);
  alert(err.message || "Could not save. Please check available storage.");
}
const request = (r) =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
async function save(checkpoint = false) {
  const tx = db.transaction("library", "readwrite"),
    store = tx.objectStore("library");
  try {
    if (((await request(store.get("revision"))) || 0) !== data.rev)
      throw Error("Your library changed in another tab. Reload before saving.");
    if (checkpoint) store.put(await request(store.get("data")), "recovery");
    store.put(data.rev + 1, "revision");
    store.put({ ...data, rev: data.rev + 1 }, "data");
    await new Promise((ok, no) => {
      tx.oncomplete = ok;
      tx.onabort = () => no(tx.error);
    });
    data.rev++;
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
      render();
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
    dark: matchMedia("(prefers-color-scheme:dark)").matches,
    backup: Date.now(),
    remind: 7,
  };
  for (const [name, rows] of [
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
  ]) {
    const id = uid();
    data.decks.push({ id, name, color: data.decks.length });
    for (const [a, b] of rows)
      data.cards.push(card(id, a, b, b ? "Basic" : "Cloze"));
  }
}
function queue(deckId) {
  const today = data.logs.filter((l) => day(l.time) === day(Date.now()));
  const left = Math.max(
    0,
    data.newLimit - today.filter((l) => !l.before.reps).length,
  );
  const due = data.cards
    .filter(
      (c) => (!deckId || c.deck === deckId) && c.schedule.dueAt <= new Date(),
    )
    .sort((a, b) => a.schedule.dueAt - b.schedule.dueAt);
  return [
    ...due.filter((c) => c.schedule.reps),
    ...due.filter((c) => !c.schedule.reps).slice(0, left),
  ].slice(0, Math.max(0, data.limit - today.length));
}
const deck = (id) => data.decks.find((d) => d.id === id);
const reviews = (n) => n + " review" + (n === 1 ? "" : "s");
const total = (n) => n + " card" + (n === 1 ? "" : "s");
const heading = (title, action = "") =>
  `<div class="flex between"><h2>${esc(title)}</h2>${action}</div>`;
const tile = (i) => `<span class="tile t${i}">${icon(shapes[i])}</span>`;
function render() {
  document.documentElement.classList.toggle("dark", data.dark);
  $("header").innerHTML =
    btn("Decks", icon("feather") + "Featherdeck", "brand") +
    "<nav>" +
    ["Decks", "Browse", "History"]
      .map((k) => btn(k, icon(k) + k, page === k ? "active" : ""))
      .join("") +
    '</nav><div class="flex">' +
    tool("sync", "sync", "Sync") +
    tool("theme", data.dark ? "sun" : "moon", "Toggle theme") +
    tool("settings", "Settings", "Settings and backups") +
    "</div>";
  $("footer").innerHTML =
    icon("check") +
    (ready ? "Saved on device · Ready offline" : "Saved on this device");
  if (page === "Decks") home();
  if (page === "Browse") browse();
  if (page === "History") historyView();
  if (page === "Study") study();
}
function home() {
  const q = queue(),
    n = q.filter((c) => !c.schedule.reps).length,
    done = data.logs.filter((l) => day(l.time) === day(Date.now())).length;
  main.innerHTML = `<section class="hero"><div class="eyebrow">${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
 <h1>${q.length ? total(q.length) + " due" : data.cards.length ? "All caught up" : "Ready to learn?"}</h1>
 <p>${q.length ? n + " new &nbsp; · &nbsp; " + (q.length - n) + " to review" : data.cards.length ? done + " ratings today" : "Create your first cards to get started."}</p>
 ${q.length ? btn("study", "Study now " + icon("arrow"), "primary") : btn(data.decks.length ? "add" : "new", icon("plus") + (data.decks.length ? "Add card" : "New deck"), "primary")}</section>
 ${data.remind && Date.now() - data.backup >= 86400000 * data.remind ? btn("backup", "Time for a backup · Download now", "full") : ""}
 ${heading("Your decks", '<div class="flex wrap">' + (data.decks.length ? btn("add", "Add card", "plain") : "") + btn("new", icon("plus") + "New deck") + "</div>")}
 <section class="panel">${data.decks
   .map((d) => {
     const count = queue(d.id).length;
     return (
       '<div class="row">' +
       btn(
         "overview",
         tile(d.color) +
           "<span>" +
           esc(d.name) +
           "<small>" +
           total(data.cards.filter((c) => c.deck === d.id).length) +
           "</small></span>",
         "open",
         d.id,
       ) +
       btn(
         count ? "study" : "open",
         count ? count + " due" : "View",
         "count",
         d.id,
       ) +
       tool("options", "more", "Deck options", d.id) +
       "</div>"
     );
   })
   .join("")}</section>`;
}
function modal(title, html) {
  dialog.innerHTML = heading(title, tool("close", "close", "Close")) + html;
  dialog.showModal();
}
function form(title, body, submit, run) {
  modal(
    title,
    "<form>" + body + '<button class="primary">' + submit + "</button></form>",
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    guard(async () => {
      await run(Object.fromEntries(new FormData(e.target)));
      await save();
      dialog.close();
      render();
    });
  };
}
function options(id) {
  modal(
    deck(id).name,
    '<div class="stack">' +
      btn("add", "Add card", "primary", id) +
      btn("open", "Browse cards", "", id) +
      btn("import", "Import CSV", "", id) +
      btn("rename", "Rename deck", "", id) +
      btn("deleteDeck", "Delete deck", "danger", id) +
      "</div>",
  );
}
function deckForm(id) {
  form(
    id ? "Rename deck" : "New deck",
    `<label>Deck name<input autofocus name="name" required maxlength="90" value="${esc(deck(id)?.name || "")}" placeholder="e.g. Spanish vocabulary"></label>`,
    id ? "Save" : "Create deck",
    (v) => {
      const name = v.name.trim();
      if (
        !name ||
        data.decks.some(
          (d) => d.id !== id && d.name.toLowerCase() === name.toLowerCase(),
        )
      )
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
        `<option value="${d.id}" ${id === d.id ? "selected" : ""}>${esc(d.name)}</option>`,
    )
    .join("");
}
function browse() {
  main.innerHTML =
    heading(
      "Browse",
      btn("add", icon("plus") + "Add card", "primary", filter),
    ) +
    `<input id="search" type="search" placeholder="Search cards" aria-label="Search cards" value="${esc(query)}"><div class="flex"><select id="filter" aria-label="Deck"><option value="">All decks</option>${choices(filter)}</select>${btn("import", "Import CSV", "", filter)}</div><br><section class="panel" id="results"></section>`;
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
function results() {
  $("#results").innerHTML =
    data.cards
      .filter(
        (c) =>
          (!filter || filter === c.deck) &&
          (c.front + " " + c.back).toLowerCase().includes(query.toLowerCase()),
      )
      .map(
        (c) =>
          '<div class="row">' +
          btn(
            "edit",
            "<span>" +
              esc(c.front) +
              "<small>" +
              esc(deck(c.deck).name) +
              " · " +
              esc(c.back || c.kind) +
              "</small></span>",
            "open",
            c.id,
          ) +
          "</div>",
      )
      .join("") || '<p class="row">No cards here yet.</p>';
}
const cloze = /\{\{([^{}]+)\}\}/g;
const validText = (c) =>
  c.front.trim() &&
  (c.kind === "Cloze"
    ? !!c.front.match(cloze)
    : c.kind === "Basic" && c.back.trim());
const validImage = (s) =>
  s === "" ||
  /^data:image\/(png|jpeg|gif|webp);base64,[a-zA-Z0-9+/]+=*$/.test(s);
function editor(id, c) {
  if (!data.decks.length) return deckForm("");
  form(
    c ? "Edit card" : "Add card",
    `<label>Deck<select name="deck">${choices(c?.deck || id)}</select></label>
 <label>Type<select name="kind"><option>Basic</option><option ${c?.kind === "Cloze" ? "selected" : ""}>Cloze</option></select></label>
 <label>Front<textarea name="front" autofocus required rows="3">${esc(c?.front || "")}</textarea></label>
 <p id="hint">Use {{answer}} or {{c1::answer::hint}}. Different numbers create separate cards. Editing updates the whole note.</p>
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
      const item = card(v.deck, v.front, v.back, v.kind);
      Object.assign(item, {
        deck: v.deck,
        front: v.front,
        back: v.back,
        kind: v.kind,
        image,
      });
      if (c)
        updateNote(c, {
          deck: v.deck,
          front: v.front,
          back: v.back,
          kind: v.kind,
          image,
          group: undefined,
          ordinal: undefined,
        });
      else data.cards.push(...expand(item));
      if (filter) filter = v.deck;
      toast("Card saved");
    },
  );
  const kind = $("[name=kind]");
  kind.onchange = () => {
    $("#optional").hidden = $("#hint").hidden = kind.value === "Basic";
  };
  kind.onchange();
}
function historyView() {
  main.innerHTML =
    heading("Review history", btn("backup", "Back up")) +
    '<section class="panel">' +
    data.logs
      .slice()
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
    (data.logs.length
      ? ""
      : "<p>Reviews will appear here after you rate a card.</p>");
}
function interval(ms) {
  const m = ms / 60000;
  return m < 60
    ? Math.max(1, Math.round(m)) + " min"
    : m < 1440
      ? Math.round(m / 60) + " hr"
      : Math.round(m / 1440) + " d";
}
function study() {
  const q = queue(filter);
  if (shown && current && q.includes(current))
    q.unshift(q.splice(q.indexOf(current), 1)[0]);
  current = q[0];
  main.innerHTML =
    heading(filter ? deck(filter).name : "All decks", btn("Decks", "Finish")) +
    '<div class="flex between"><small>' +
    q.length +
    " remaining</small>" +
    (canUndo ? btn("undo", "Undo ↶") : "") +
    "</div>";
  if (!current) {
    shown = false;
    main.innerHTML +=
      '<div class="panel study"><h2>Session complete</h2><br><p>No more cards due within today’s limits.</p>' +
      btn("Decks", "Return to decks", "full") +
      "</div>";
    return;
  }
  const c = current,
    front = esc(c.front);
  main.innerHTML += `<section class="panel study"><div class="eyebrow">${esc(deck(c.deck).name)}</div>
 <div class="text">${c.kind === "Basic" ? front : renderCloze(c)}</div>
 ${c.image ? '<img src="' + c.image + '" alt="Card illustration">' : ""}
 ${shown && c.back ? '<hr><div class="text">' + esc(c.back) + "</div>" : ""}</section><br>`;
  if (!shown)
    main.innerHTML += btn("show", "Show answer · Space", "primary full");
  else {
    const now = new Date();
    main.innerHTML +=
      '<div class="flex ratings">' +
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
      "</div><footer>Press 1–4 to rate</footer>";
  }
}
async function rate(grade) {
  if (!shown || !current) return;
  const now = new Date(),
    before = current.schedule,
    r = scheduler.review({ card: before, grade, now });
  data.logs.push({
    id: uid(),
    time: +now,
    front: current.front,
    deck: deck(current.deck).name,
    grade,
    before,
    after: r.card,
    revlog: r.revlog,
  });
  current.schedule = r.card;
  await save();
  shown = false;
  canUndo = true;
  study();
}
function settings() {
  const num = (key, label, min, max) =>
    `<label>${label}<input type="number" name="${key}" min="${min}" max="${max}" value="${data[key]}" required></label>`;
  form(
    "Settings",
    num("ret", "FSRS target retention (%)", 70, 99) +
      num("newLimit", "New cards per day", 0, 99999) +
      num("limit", "Total ratings per day", 0, 99999) +
      num("remind", "Backup reminder in days (0 disables)", 0, 365) +
      '<div class="flex wrap">' +
      btn("backup", "Download backup") +
      btn("restore", "Restore file") +
      btn("recovery", "Recover") +
      '</div><input id="restore" type="file" accept=".json" hidden><hr><p>Install from your browser menu using Add to Home Screen or Install app. On iPhone use Safari → Share → Add to Home Screen. Open the installed app online once and check for Ready offline.</p>',
    "Save settings",
    async (v) => {
      const next = await engine(+v.ret);
      for (const k of ["ret", "newLimit", "limit", "remind"]) data[k] = +v[k];
      scheduler = next;
    },
  );
  $("#restore").onchange = (e) =>
    guard(async () => {
      if (e.target.files[0]) await restore(await e.target.files[0].text());
    });
}
function backup() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  a.download = "Featherdeck-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function parseBackup(text) {
  const obj = JSON.parse(text, (k, v) =>
    ["lastReviewAt", "dueAt", "reviewTime"].includes(k) && v !== null
      ? new Date(v)
      : v,
  );
  const id = (s) => typeof s === "string" && /^[a-z0-9-]+$/i.test(s);
  const str = (s) => typeof s === "string";
  const range = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const schedule = (s) =>
    s &&
    id(s.cardId) &&
    Number.isFinite(+s.dueAt) &&
    s.dueAt instanceof Date &&
    (s.lastReviewAt === null ||
      (s.lastReviewAt instanceof Date && Number.isFinite(+s.lastReviewAt))) &&
    [
      "stability",
      "stabilityFast",
      "difficulty",
      "reps",
      "lapses",
      "scheduledDays",
      "learningStep",
      "state",
    ].every((k) => Number.isFinite(s[k]));
  if (
    obj.version !== 1 ||
    !["cards", "decks", "logs"].every((k) => Array.isArray(obj[k])) ||
    !range(obj.ret, 70, 99) ||
    !range(obj.limit, 0, 99999) ||
    !range(obj.newLimit, 0, 99999) ||
    !range(obj.remind, 0, 365) ||
    !obj.decks.every((d) => id(d.id) && str(d.name) && range(d.color, 0, 3)) ||
    !["cards", "decks"].every(
      (k) => new Set(obj[k].map((o) => o.id)).size === obj[k].length,
    ) ||
    !obj.cards.every(
      (c) =>
        obj.decks.some((d) => d.id === c.deck) &&
        schedule(c.schedule) &&
        c.id === c.schedule.cardId &&
        str(c.image) &&
        validImage(c.image) &&
        str(c.front) &&
        str(c.back) &&
        validText(c) &&
        (!c.ordinal || range(c.ordinal, 1, 99999)),
    ) ||
    new Set(
      obj.logs.map(
        (l) => l.id || [l.before?.cardId, l.time, l.grade].join(":"),
      ),
    ).size !== obj.logs.length ||
    !obj.logs.every(
      (l) =>
        (!l.id || id(l.id)) &&
        l.before?.cardId === l.after?.cardId &&
        str(l.deck) &&
        str(l.front) &&
        Number.isFinite(l.time) &&
        range(l.grade, 1, 4) &&
        schedule(l.before) &&
        schedule(l.after) &&
        l.revlog,
    )
  )
    throw Error("Invalid Featherdeck backup.");
  return obj;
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
  await save(true);
  scheduler = next;
  dialog.close();
  navigate("Decks");
  toast("Library restored");
}
function csv(text) {
  const rows = [];
  let row = [],
    field = "",
    quoted = false;
  text = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (ch === "," || ch === "\n")) {
      row.push(field);
      field = "";
      if (ch === "\n") {
        if (row.some((v) => v.trim())) rows.push(row);
        row = [];
      }
    } else field += ch;
  }
  if (quoted) throw Error("Unclosed quote in CSV.");
  if (
    rows[0]?.[0].trim().toLowerCase() === "front" &&
    rows[0][1]?.trim().toLowerCase() === "back"
  )
    rows.shift();
  return rows;
}
function importForm(id) {
  if (!data.decks.length) return deckForm("");
  form(
    "Import CSV",
    '<label>Deck<select name="deck">' +
      choices(id) +
      '</select></label><p>Use columns Front, Back and optionally Type (Basic or Cloze). The header is optional.</p><label>CSV file<input name="file" required type="file" accept=".csv,text/csv"></label>',
    "Import cards",
    async (v) => {
      const items = csv(await v.file.text()).flatMap(
        ([a, b = "", kind = "Basic", ...extra], i) => {
          const c = card(
            v.deck,
            a,
            b,
            kind.trim().toLowerCase() === "cloze" ? "Cloze" : "Basic",
          );
          if (extra.length || !validText(c))
            throw Error("Check CSV entry " + (i + 1));
          return expand(c);
        },
      );
      if (!items.length) throw Error("This file has no cards.");
      data.cards = data.cards.concat(items);
      filter = v.deck;
      page = "Browse";
      query = "";
      toast(total(items.length) + " imported");
    },
  );
}
let token = "";
function syncDialog() {
  const last = data.syncedAt
    ? "Last sync " + new Date(data.syncedAt).toLocaleString()
    : "This device hasn’t synced yet.";
  modal(
    "Sync",
    `<div class="stack">
 <p>${esc(last)}</p>
 <p>Combine decks and reviews with your private GitHub library. Only sync when you’re online.</p>
 <form id="connect">
 ${
   token
     ? "<p>Connected to Featherdeck-data</p>"
     : `<details><summary>Connect your GitHub account</summary>
 <p>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">GitHub token settings</a>. Select only Featherdeck-data and set Contents to Read and write. Keep the token in your password manager. Featherdeck forgets it on reload.</p></details>
 <input type="text" name="username" autocomplete="username" value="AshKuhlmann" hidden>
 <label>GitHub token<input type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required id="token" placeholder="github_pat_…"></label>`
 }
 <button class="primary" id="syncNow">Sync now</button></form>
 <p id="progress" role="status"></p>
 ${btn("backup", "Download local backup") + (token ? btn("disconnect", "Disconnect") : "")}
 <details><summary>Recovery options</summary><p>Replace this device’s library with the GitHub copy. A local recovery copy is saved first.</p>${btn("pull", "Restore from GitHub", "full")}</details></div>`,
  );
  $("#connect").onsubmit = (e) => {
    e.preventDefault();
    guard(() => sync(false));
  };
}
function shared(d) {
  const { version, decks, cards, logs, ret, newLimit, limit, remind } = d;
  return { version, decks, cards, logs, ret, newLimit, limit, remind };
}
async function sync(downloadOnly) {
  const input = $("#token");
  if (input) token = input.value.trim();
  const status = $("#progress");
  if (!token.startsWith("github_pat_")) {
    token = "";
    status.textContent = "Enter a fine-grained GitHub token.";
    return;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  status.textContent = "Checking GitHub…";
  $("#syncNow").disabled = true;
  async function api(path, body) {
    const res = await fetch(
      "https://api.github.com/repos/AshKuhlmann/Featherdeck-data" + path,
      {
        method: body ? "PUT" : "GET",
        signal: controller.signal,
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/vnd.github+json",
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        cache: "no-store",
        redirect: "error",
        body: body && JSON.stringify(body),
      },
    );
    if (!res.ok) {
      if ([401, 403, 404].includes(res.status)) token = "";
      throw Error(
        [409, 422].includes(res.status)
          ? "GitHub changed during sync. Tap Sync now to retry."
          : "GitHub error " +
              res.status +
              ". Check token access to Featherdeck-data and try again.",
      );
    }
    return res.json();
  }
  async function read(sha) {
    if (!/^[0-9a-f]{40}$/.test(sha)) throw Error("Invalid library reference.");
    const blob = await api("/git/blobs/" + sha);
    const bytes = Uint8Array.from(atob(blob.content), (c) => c.charCodeAt(0));
    return shared(
      parseBackup(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
    );
  }
  try {
    if (!navigator.onLine)
      throw Error(
        "You’re offline. Your cards are saved here. Sync again when connected.",
      );
    if ((await api("")).private !== true)
      throw Error("Sync requires a private repository.");
    const file = (await api("/contents/")).find(
      (f) => f.name === "library.json",
    );
    let sha = file?.sha;
    if (!sha && (downloadOnly || data.syncSha))
      throw Error(
        "No library found on GitHub. Your local cards are unchanged.",
      );
    let next = shared(data),
      remote;
    if (sha) {
      status.textContent = "Checking changes…";
      remote = await read(sha);
      if (
        !downloadOnly &&
        !data.syncSha &&
        JSON.stringify(next) !== JSON.stringify(remote) &&
        data.rev > 1
      ) {
        // Disconnected libraries have no trusted common ancestor. Only combine disjoint identities.
        const existing = new Set(
          [...remote.cards, ...remote.decks].map((x) => x.id),
        );
        const overlap = [...next.cards, ...next.decks].some((x) =>
          existing.has(x.id),
        );
        if (overlap)
          throw Error(
            "These libraries share cards but have no saved sync point. Back up this device, then use Recovery options to load GitHub’s copy.",
          );
        if (
          !confirm(
            "Combine this device’s " +
              total(next.cards.length) +
              " with " +
              total(remote.cards.length) +
              " on GitHub? Both sets of decks, including starter decks, will be kept. GitHub study settings will apply.",
          )
        )
          return;
        next = {
          ...remote,
          decks: remote.decks.concat(next.decks),
          cards: remote.cards.concat(next.cards),
          logs: remote.logs.concat(next.logs).sort((a, b) => a.time - b.time),
        };
      } else if (
        downloadOnly ||
        (!data.syncSha && JSON.stringify(next) !== JSON.stringify(remote))
      ) {
        if (
          !confirm(
            "Load " +
              total(remote.cards.length) +
              " and " +
              reviews(remote.logs.length) +
              " from GitHub? This replaces this device’s library. A recovery copy will be available in Settings.",
          )
        )
          return;
        next = remote;
      } else if (data.syncSha && sha !== data.syncSha) {
        const base = await read(data.syncSha);
        // Use the active retention setting for concurrent reviews.
        const target = next.ret === base.ret ? remote.ret : next.ret;
        next = merge(base, next, remote, await engine(target));
      }
    } else if (
      !confirm(
        "Save " +
          total(next.cards.length) +
          " and " +
          reviews(next.logs.length) +
          " to your private Featherdeck-data repository? GitHub retains previous versions.",
      )
    )
      return;
    const json = JSON.stringify(next);
    const checked = parseBackup(json),
      newEngine = await validateSchedules(checked);
    const changed = json !== JSON.stringify(shared(data));
    if (json !== JSON.stringify(remote)) {
      status.textContent = "Saving to GitHub…";
      const bytes = new TextEncoder().encode(json);
      if (bytes.length > 95000000)
        throw Error("Library too large for GitHub sync. Use file backup.");
      let raw = "";
      for (let i = 0; i < bytes.length; i += 16384)
        raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
      const result = await api("/contents/library.json", {
        message: "Sync Featherdeck library",
        sha,
        content: btoa(raw),
      });
      sha = result.content.sha;
    }
    data = {
      ...checked,
      dark: data.dark,
      rev: data.rev,
      syncSha: sha,
      syncedAt: Date.now(),
      backup: Date.now(),
    };
    await save(changed);
    scheduler = newEngine;
    navigate("Decks");
    toast(
      "Synced · " +
        total(data.cards.length) +
        " · " +
        reviews(data.logs.length),
    );
  } catch (err) {
    const msg =
      err instanceof TypeError || controller.signal.aborted
        ? "Sync interrupted. Your local data is safe. Retry when connected."
        : err.message;
    if (!token) syncDialog();
    $("#progress").textContent = msg;
  } finally {
    clearTimeout(timeout);
    if ($("#syncNow")) $("#syncNow").disabled = false;
  }
}
function navigate(p, id = "") {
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
    case "Decks":
    case "Browse":
    case "History":
      return navigate(a);
    case "close":
      return dialog.close();
    case "theme":
      data.dark = !data.dark;
      await save();
      return render();
    case "settings":
      return settings();
    case "new":
      return deckForm("");
    case "rename":
      return deckForm(id);
    case "options":
      return options(id);
    case "overview":
      return overview(id);
    case "open":
      return navigate("Browse", id);
    case "add":
      return editor(id);
    case "edit":
      return editor(
        "",
        data.cards.find((c) => c.id === id),
      );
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
      await save();
      dialog.close();
      return render();
    case "study":
      return navigate("Study", id);
    case "show":
      shown = true;
      return study();
    case "rate":
      return rate(+id);
    case "undo":
      if (canUndo) {
        const l = data.logs.pop();
        data.cards.find((c) => c.id === l.before.cardId).schedule = l.before;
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
          "No recovery copy yet. A copy is saved before sync or restore replaces local data.",
        );
      return restore(JSON.stringify(previous));
    }
    case "disconnect":
      token = "";
      return syncDialog();
  }
}
async function guard(fn) {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (err) {
    fail(err);
  } finally {
    busy = false;
  }
}
dialog.oncancel = (e) => {
  if (busy) e.preventDefault();
};
document.onclick = (e) => {
  const b = e.target.closest("[data-action]");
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
  if (page === "Study" && k === " " && current && !shown) {
    e.preventDefault();
    guard(() => action("show"));
  } else if (page === "Study" && /^[1-4]$/.test(k) && shown)
    guard(() => rate(+k));
  else if (page === "Study" && k === "z") guard(() => action("undo"));
  else if (k === "a" && page !== "Study") editor(filter);
  else if (k === "b") navigate("Browse");
  else if (k === "d") navigate("Decks");
};
async function init() {
  const r = indexedDB.open("featherdeck-v1", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("library");
  db = await request(r);
  data = await request(
    db.transaction("library").objectStore("library").get("data"),
  );
  scheduler = await engine(data?.ret || 90);
  if (!data) {
    seed();
    await save();
  }
  setInterval(() => {
    if (
      !busy &&
      !dialog.open &&
      (page === "Decks" || (page === "Study" && !current))
    )
      render();
  }, 30000);
  render();
  if ("serviceWorker" in navigator) {
    await navigator.serviceWorker.register("./sw.js");
    await navigator.serviceWorker.ready;
    ready = true;
    $("footer").innerHTML = icon("check") + "Saved on device · Ready offline";
  }
}
window.addEventListener("DOMContentLoaded", () => init().catch(fail));
function parts(text) {
  const match = /^c([1-9]\d{0,4})::(.+?)(?:::(.+))?$/s.exec(text);
  return match
    ? { n: +match[1], answer: match[2], hint: match[3] }
    : { n: 1, answer: text };
}
function ordinals(c) {
  return [...new Set([...c.front.matchAll(cloze)].map((m) => parts(m[1]).n))];
}
function expand(c) {
  if (c.kind === "Basic") return [c];
  const group = uid();
  return ordinals(c).map((ordinal, i) => ({
    ...(i ? card(c.deck, c.front, c.back, c.kind) : c),
    image: c.image,
    group,
    ordinal,
  }));
}
function renderCloze(c) {
  return esc(c.front).replace(cloze, (_, text) => {
    const { n, answer, hint } = parts(text);
    if (n !== (c.ordinal || 1)) return answer;
    return shown ? "<mark>" + answer + "</mark>" : "[" + (hint || "…") + "]";
  });
}
function updateNote(c, values) {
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
  data.cards = data.cards
    .filter((s) => !siblings.includes(s))
    .concat(replacements);
}
function overview(id) {
  const d = deck(id),
    q = queue(id);
  const fresh = q.filter((c) => !c.schedule.reps).length,
    review = q.filter((c) => c.schedule.state === 2).length;
  const next = data.cards
    .filter((c) => c.deck === id && c.schedule.dueAt > new Date())
    .sort((a, b) => a.schedule.dueAt - b.schedule.dueAt)[0];
  modal(
    d.name,
    `<div class="stack">
 <div class="flex between">New <strong>${fresh}</strong></div>
 <div class="flex between">Learning <strong>${q.length - review - fresh}</strong></div>
 <div class="flex between">To review <strong>${review}</strong></div>
 ${q.length ? btn("study", "Study now", "primary", id) : "<p>No cards due within your limits." + (next ? " Next scheduled for " + next.schedule.dueAt.toLocaleString() : "") + "</p>"}
 <div class="flex wrap">${btn("add", "Add card", "", id) + btn("open", "Browse", "", id) + btn("options", "Options", "", id)}</div></div>`,
  );
}
