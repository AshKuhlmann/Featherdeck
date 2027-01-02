import test from "node:test";
import assert from "node:assert/strict";
import { exchange, rememberToken, readToken } from "../docs/remote.js";
import { shared } from "../docs/library.js";

const token = "github_pat_test_only";
const sha = "a".repeat(40);
const base = {
  version: 1, decks: [], cards: [], logs: [], limit: 100,
  newLimit: 20, ret: 90, remind: 7,
};
function options(overrides = {}) {
  return {
    data: { ...base, syncSha: sha, pending: false },
    token, automatic: true, signal: new AbortController().signal,
    ensureCurrent() {}, beforeUpload() {}, progress() {},
    engine() {}, validateSchedules() {}, ...overrides,
  };
}
function api(t, replies) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.ok(url.startsWith("https://api.github.com/repos/AshKuhlmann/Featherdeck-data"));
    assert.equal(init.redirect, "error");
    assert.equal(init.cache, "no-store");
    assert.equal(init.headers.Authorization, "Bearer " + token);
    calls.push({ url, init });
    assert.ok(replies.length, "Unexpected request to " + url);
    const reply = replies.shift();
    return reply instanceof Response ? reply : Response.json(reply);
  });
  return calls;
}
const listing = (sha) => [{ name: "library.json", sha }];
const blob = (value) => ({ content: Buffer.from(JSON.stringify(value)).toString("base64") });

test("remembering a connection survives structured cloning outside the library", async () => {
  const saved = structuredClone(await rememberToken(token));
  assert.equal(saved.key.extractable, false);
  assert.equal(await readToken(saved), token);
  assert.ok(!JSON.stringify(saved).includes(token));
  assert.deepEqual(shared({ ...base, credential: saved, pending: true }), base);
});

test("never start an unattended sync without a previously confirmed baseline", async (t) => {
  const calls = api(t, []);
  await assert.rejects(exchange(options({ data: base })), /manually/);
  await assert.rejects(exchange(options({ downloadOnly: true })), /manually/);
  assert.equal(calls.length, 0);
});

test("an idle poll checks privacy and file identity without downloading cards", async (t) => {
  const calls = api(t, [{ private: true }, listing(sha)]);
  assert.equal(await exchange(options()), null);
  assert.equal(calls.length, 2);
  assert.ok(calls.every(({ init }) => init.method === "GET"));
});

test("automatic sync stops when the library goes missing or becomes public", async (t) => {
  const calls = api(t, [{ private: false }, { private: true }, []]);
  await assert.rejects(exchange(options()), /private/);
  await assert.rejects(exchange(options()), /No library/);
  assert.ok(calls.every(({ init }) => init.method === "GET"));
});

test("a newer local revision blocks an outgoing stale request", async (t) => {
  const calls = api(t, [{ private: true }, listing(sha), blob(base)]);
  let checks = 0;
  await assert.rejects(exchange(options({
    data: { ...base, limit: 20, pending: true, syncSha: sha },
    ensureCurrent() { if (++checks === 3) throw Error("changed locally"); },
  })), /changed locally/);
  assert.equal(checks, 3);
  assert.ok(calls.every(({ init }) => init.method === "GET"));
});

test("a pending write carries the expected SHA and excludes device-only data", async (t) => {
  const next = "b".repeat(40);
  const calls = api(t, [{ private: true }, listing(sha), blob(base), { content: { sha: next } }]);
  const result = await exchange(options({
    data: { ...base, limit: 40, dark: true, rev: 8, syncSha: sha, pending: true },
  }));
  assert.equal(result.sha, next);
  const { init } = calls.at(-1);
  assert.equal(init.method, "PUT");
  const body = JSON.parse(init.body);
  assert.equal(body.sha, sha);
  assert.deepEqual(JSON.parse(Buffer.from(body.content, "base64")), { ...base, limit: 40 });
});

test("temporary errors retry, expired credentials require a fresh connection", async (t) => {
  api(t, [409, 429, 503, 401].map((status) => new Response(null, { status })));
  for (let i = 0; i < 3; i++)
    await assert.rejects(exchange(options()), { retryable: true, unauthorized: false });
  await assert.rejects(exchange(options()), { retryable: false, unauthorized: true });
});

test("pull-only changes do not rewrite the remote library", async (t) => {
  const next = "b".repeat(40);
  const incoming = { ...base, decks: [{ id: "deck", name: "New", color: 0 }] };
  const calls = api(t, [{ private: true }, listing(next), blob(incoming), blob(base)]);
  const result = await exchange(options());
  assert.equal(result.sha, next);
  assert.equal(result.changed, true);
  assert.deepEqual(shared(result.checked), incoming);
  assert.ok(calls.every(({ init }) => init.method === "GET"));
});

test("automatic sync never asks for confirmation or overwrites concurrent edits", async (t) => {
  const next = "b".repeat(40);
  const calls = api(t, [
    { private: true }, listing(next), blob({ ...base, ret: 80 }), blob(base),
  ]);
  await assert.rejects(exchange(options({
    data: { ...base, ret: 85, syncSha: sha, pending: true },
  })), /Sync paused/);
  assert.ok(calls.every(({ init }) => init.method === "GET"));
});

test("private pack sync uploads only changes and retains an independent offline copy", async (t) => {
  const { default: FSRS } = await import("../docs/fsrs.js");
  const { forgetSources } = await import("../docs/remote.js");
  const scheduler = await FSRS.DefaultScheduler({});
  const refs = ["c".repeat(40)];
  const published = (sha) => [...listing(sha), { type: "file", name: "lesson.json", sha: refs[0] }];
  const fixture = {
    format: "featherdeck-pack-1", decks: [{ id: "one", name: "Lesson", color: 0 }],
    notes: ["a", "b"].map((letter) =>
      ["fd-" + letter.repeat(24), "one", "question " + letter, "answer", "Basic", ""]),
  };
  const index = { ...base, version: 2, decks: fixture.decks, packs: refs, removed: [] };
  const replies = [{ private: true }, published(sha), blob(index), blob(fixture)];
  const calls = api(t, replies);
  globalThis.confirm = () => true;
  t.after(() => { delete globalThis.confirm; });
  const connect = { data: { ...base, rev: 1 }, automatic: false,
    total: String, reviews: String, engine: () => scheduler };
  const first = await exchange(options(connect));
  assert.equal(first.checked.cards.length, 2);
  assert.equal(calls.length, 4);
  // An unlisted reference must fail before a cached pack is used, too.
  replies.push({ private: true }, listing(sha), blob(index));
  await assert.rejects(exchange(options(connect)), /pack is missing/);
  assert.equal(calls.length, 7);
  const next = "e".repeat(40);
  replies.push({ private: true }, published(sha), blob(index), { content: { sha: next } });
  first.checked.cards[1].back = "edited";
  await exchange(options({ ...connect, data: { ...first.checked, pending: true, syncSha: sha } }));
  const uploaded = JSON.parse(Buffer.from(JSON.parse(calls.at(-1).init.body).content, "base64"));
  assert.equal(uploaded.cards.length, 1);
  assert.equal(uploaded.cards[0].back, "edited");
  assert.deepEqual(uploaded.packs, refs);
  forgetSources();
  replies.push({ private: true }, published(next), blob(uploaded), blob(fixture));
  const second = await exchange(options(connect));
  assert.deepEqual(second.checked, first.checked);
  assert.equal(calls.filter(({ init }) => init.method === "PUT").length, 1);
  forgetSources();
  replies.push({ private: true }, published(next), blob(uploaded), new Response("", { status: 404 }));
  await assert.rejects(exchange(options(connect)), /404/);
  assert.equal(calls.filter(({ init }) => init.method === "PUT").length, 1);
});

test("unlisted pack IDs cannot trigger a blob read or write", async (t) => {
  const pack = "d".repeat(40);
  const index = { ...base, version: 2, packs: [pack], removed: [] };
  const calls = api(t, [{ private: true }, [
    ...listing(sha), { type: "file", name: "other.json", sha: "b".repeat(40) },
    { type: "dir", name: "wrong.json", sha: pack },
  ], blob(index)]);
  await assert.rejects(exchange(options({ data: { ...base, rev: 1 }, automatic: false })),
    /pack is missing/);
  assert.equal(calls.length, 3);
  assert.ok(calls.every(({ url, init }) => !url.includes(pack) && init.method === "GET"));
});
