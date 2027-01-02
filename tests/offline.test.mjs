import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";

const scope = "https://example.test/Featherdeck/";
const read = (name) => readFileSync(new URL("../docs/" + name, import.meta.url), "utf8");

test("Settings identifies the installed build even when a newer cache is waiting", () => {
  const build = read("app.js").match(/const build = (\d+);/)[1];
  assert.ok(read("sw.js").includes('"featherdeck-v1-' + build + '"'));
});

function worker() {
  const handlers = {}, stores = new Map();
  let claimed = false, skipped = false;
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Set());
      const urls = stores.get(name);
      return {
        async addAll(requests) {
          for (const req of requests) {
            assert.equal(req.cache, "reload");
            assert.ok(req.url.startsWith(scope));
            const path = req.url.slice(scope.length) || "index.html";
            assert.ok(existsSync(new URL("../docs/" + path, import.meta.url)), path);
            urls.add(req.url);
          }
        },
        async match(request, options) {
          const url = new URL(request.url);
          if (options.ignoreSearch) url.search = "";
          return urls.has(url.href) ? "cached" : undefined;
        },
      };
    },
  };
  runInNewContext(read("sw.js"), {
    self: {
      registration: { scope },
      clients: { claim() { claimed = true; } },
      skipWaiting() { skipped = true; },
      addEventListener(name, fn) { handlers[name] = fn; },
    },
    Request: class extends Request {
      constructor(path, options) { super(new URL(path, scope), options); }
    },
    fetch: () => "network", caches,
  });
  function dispatch(type, props = {}) {
    let result;
    const respond = (promise) => { result = promise; };
    handlers[type]({ ...props, waitUntil: respond, respondWith: respond });
    return result;
  }
  return { dispatch, stores, claimed: () => claimed, skipped: () => skipped };
}

test("offline installation includes each local dependency, including nested imports", async () => {
  const { dispatch, stores } = worker();
  await dispatch("install");
  const [cache] = stores.values();
  const paths = new Set(["", "index.html", "sw.js"]);
  for (const path of paths) {
    if (path === "sw.js" || !path) continue;
    const source = read(path);
    if (path.endsWith(".webmanifest")) {
      for (const icon of JSON.parse(source).icons) paths.add(icon.src);
    } else if (path !== "fsrs.js") {
      const pattern = path.endsWith(".js")
        ? /from "\.\/([^"]+)"/g
        : /(?:src="|href="|url\()([\w.-]+)/g;
      for (const match of source.matchAll(pattern)) paths.add(match[1]);
    }
  }
  const { looks } = await import("../docs/appearance.js");
  for (const look of Object.keys(looks)) paths.add("icon-" + look + ".png");
  paths.delete("sw.js");
  for (const path of paths) assert.ok(cache.has(scope + path), path || "root");
});

test("upgrade waits for the activate message and leaves other apps' caches alone", async () => {
  const sw = worker();
  sw.stores.set("unrelated", new Set());
  sw.stores.set("featherdeck-v1-3", new Set());
  await sw.dispatch("install");
  await sw.dispatch("message", { data: "ignore" });
  assert.ok(!sw.skipped());
  await sw.dispatch("message", { data: "activate" });
  assert.ok(sw.skipped());
  await sw.dispatch("activate");
  assert.ok(sw.claimed());
  assert.ok(sw.stores.has("unrelated"));
  assert.ok(!sw.stores.has("featherdeck-v1-3"));
  assert.equal(sw.stores.size, 2);
});

test("only scoped GETs are cached, with network fallback for missing resources", async () => {
  const { dispatch } = worker();
  await dispatch("install");
  const get = (url, method = "GET") =>
    dispatch("fetch", { request: new Request(url, { method }) });
  assert.equal(await get(scope + "?source=home"), "cached");
  assert.equal(await get(scope + "study.js"), "cached");
  assert.equal(await get(scope + "missing"), "network");
  assert.equal(get(scope, "POST"), undefined);
  assert.equal(get("https://api.github.com/repos/example"), undefined);
});
