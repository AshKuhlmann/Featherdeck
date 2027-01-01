import { parseBackup, shared } from "./library.js";
import { merge } from "./merge.js";

// Only wrap credentials when the user explicitly trusts this browser profile.
// A non-exportable key protects against an accidental plaintext export. Scripts
// running on this origin can still use the key, so it is not an access boundary.
export async function rememberToken(token) {
  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv }, key, new TextEncoder().encode(token),
  );
  return { key, iv, ciphertext };
}

export async function readToken({ key, iv, ciphertext }) {
  const bytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
  const token = new TextDecoder().decode(bytes);
  if (!token.startsWith("github_pat_")) throw Error("Reconnect GitHub.");
  return token;
}

// Work on an isolated snapshot. Never write to IndexedDB or navigate the UI here.
export async function exchange({
  data, token, signal, downloadOnly, automatic, ensureCurrent, beforeUpload,
  progress, engine, validateSchedules, total, reviews,
}) {
  async function api(path, body) {
    const res = await fetch(
      "https://api.github.com/repos/AshKuhlmann/Featherdeck-data" + path,
      {
        method: body ? "PUT" : "GET",
        signal,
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
      const retryable = res.status === 409 || res.status === 429 || res.status >= 500;
      throw Object.assign(Error(
        [409, 422].includes(res.status)
          ? "GitHub changed during sync. Tap Sync now to retry."
          : "GitHub error " +
              res.status +
              ". Check token access to Featherdeck-data and try again.",
      ), { retryable, unauthorized: [401, 403, 404].includes(res.status) });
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
  if (automatic && (!data.syncSha || downloadOnly))
    throw Error("Connect this library manually before automatic sync.");
  await ensureCurrent();
  if (navigator.onLine === false)
    throw new TypeError("Offline");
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
  // A successful save marks the local copy dirty in the same transaction.
  // An idle check can stop at the SHA without downloading the library.
  if (automatic && sha === data.syncSha && data.pending === false) return null;
  await ensureCurrent();
  data = structuredClone(data);
  let next = shared(data),
    remote;
  if (sha) {
    progress("Checking changes…");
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
        return null;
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
        return null;
      next = remote;
    } else if (data.syncSha && sha !== data.syncSha) {
      const base = await read(data.syncSha);
      // Use the active retention setting for concurrent reviews.
      const target = next.ret === base.ret ? remote.ret : next.ret;
      const merged = merge(base, next, remote, await engine(target));
      // Keep the remote field order when only the remote changed. A pure
      // download should never generate a Git commit just to reorder keys.
      if (JSON.stringify(next) === JSON.stringify(base) ||
          JSON.stringify(next) === JSON.stringify(remote)) next = remote;
      else next = merged;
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
    return null;
  const json = JSON.stringify(next);
  const checked = parseBackup(json),
    newEngine = await validateSchedules(checked);
  const changed = json !== JSON.stringify(shared(data));
  if (json !== JSON.stringify(remote)) {
    progress("Saving to GitHub…");
    const bytes = new TextEncoder().encode(json);
    if (bytes.length > 95000000)
      throw Error("Library too large for GitHub sync. Use file backup.");
    let raw = "";
    for (let i = 0; i < bytes.length; i += 16384)
      raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
    await ensureCurrent();
    beforeUpload();
    const result = await api("/contents/library.json", {
      message: "Sync Featherdeck library",
      sha,
      content: btoa(raw),
    });
    sha = result.content.sha;
    if (!/^[a-f0-9]{40}$/.test(sha)) throw new TypeError("Upload unconfirmed");
  }
  return { checked, changed, sha, newEngine };
}
