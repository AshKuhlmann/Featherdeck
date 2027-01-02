const version = "featherdeck-v1-17";
const files = [
  "./",
  "index.html",
  "style.css",
  "themes.css",
  "aqua.svg",
  "grain.svg",
  "pen.svg",
  "app.js",
  "merge.js",
  "remote.js",
  "library.js",
  "study.js",
  "stats.js",
  "pack.js",
  "speech.js",
  "voice-worker.js",
  "neural.js",
  "import.js",
  "fsrs.js",
  "192.png",
  "512.png",
  "app.webmanifest",
  "appearance.js",
  "icon-minimal.png",
  "icon-aqua.png",
  "icon-classic.png",
  "icon-modern.png",
  "icon-anki.png",

  "cards.svg",
  "prism.svg",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(files.map((f) => new Request(f, { cache: "reload" }))),
      ),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("featherdeck-v1-") && k !== version)
          await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method === "GET" &&
    e.request.url.startsWith(self.registration.scope)
  )
    e.respondWith(
      caches
        .open(version)
        .then(
          async (cache) =>
            (await cache.match(e.request, { ignoreSearch: true })) ||
            fetch(e.request),
        ),
    );
});
// The client requests activation only when it is safe to reload.
self.addEventListener("message", (event) => {
  if (event.data === "activate") event.waitUntil(self.skipWaiting());
});
