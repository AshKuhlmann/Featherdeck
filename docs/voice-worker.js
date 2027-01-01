// No card text leaves this worker. It fetches a fixed set of public assets
// only on explicit installation. Neither library access nor tokens are needed.
import { setRuntime, TextToSpeech, Style, UnicodeProcessor } from "./neural.js";

const cdn = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
const repo = "https://huggingface.co/Supertone/supertonic-3/resolve/3cadd1ee6394adea1bd021217a0e650ede09a323/";
const hashes = {
  "ort.wasm.min.mjs": "6ef726f355b791129f7ddf3f62e7877a16b9b777abe87004b8ab306e6b9cf265",
  "ort-wasm-simd-threaded.mjs": "30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8",
  "ort-wasm-simd-threaded.wasm": "71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4",
  "tts.json": "42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09",
  "unicode_indexer.json": "9bf7346e43883a81f8645c81224f786d43c5b57f3641f6e7671a7d6c493cb24f",
  "duration_predictor.onnx": "c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db",
  "text_encoder.onnx": "c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff",
  "vector_estimator.onnx": "883ac868ea0275ef0e991524dc64f16b3c0376efd7c320af6b53f5b780d7c61c",
  "vocoder.onnx": "085de76dd8e8d5836d6ca66826601f615939218f90e519f70ee8a36ed2a4c4ba",
  "F1.json": "bbdec6ee00231c2c742ad05483df5334cab3b52fda3ba38e6a07059c4563dbc2",
  "M1.json": "e35604687f5d23694b8e91593a93eec0e4eca6c0b02bb8ed69139ab2ea6b0a5b",
  "F3.json": "12f6ef2573baa2defa1128069cb59f203e3ab67c92af77b42df8a0e3a2f7c6ab",
  "M3.json": "ea1ac35ccb91b0d7ecad533a2fbd0eec10c91513d8951e3b25fbba99954e159b",
  "F4.json": "c2fa764c1225a76dfc3e2c73e8aa4f70d9ee48793860eb34c295fff01c2e032b",
  "M4.json": "ca8eefad4fcd989c9379032ff3e50738adc547eeb5e221b82593a6d7b3bac303"
};
let ort, tts, active, cache, chain = Promise.resolve();
const styles = new Map();

function url(name) {
  if (name.startsWith("ort")) return cdn + name;
  return repo + (/^[MF]\d/.test(name) ? "voice_styles/" : "onnx/") + name;
}

async function asset(name) {
  if (!Object.hasOwn(hashes, name)) throw Error("Unknown voice file");
  const hit = await cache.match(url(name));
  if (!hit) throw Error("Voice files missing");
  const buffer = await hit.arrayBuffer();
  if (name.startsWith("ort")) {
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    if (hex(digest) !== hashes[name]) throw Error("Runtime mismatch");
  }
  return buffer;
}
function hex(bytes) {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}
async function json(name) {
  return JSON.parse(new TextDecoder().decode(await asset(name)));
}
async function install(id) {
  const files = Object.keys(hashes);
  for (const [i, name] of files.entries()) {
    if (active !== id) return;
    postMessage({ id, progress: "Preparing voices · " + (i + 1) + " of " + files.length });
    if (await cache.match(url(name))) continue;
    const response = await fetch(url(name), { credentials: "omit", referrerPolicy: "no-referrer" });
    if (!response.ok) throw Error(name + " download failed " + response.status);
    const bytes = await response.arrayBuffer();
    if (hex(await crypto.subtle.digest("SHA-256", bytes)) !== hashes[name])
      throw Error("Voice file mismatch " + name);
    await cache.put(url(name), new Response(bytes));
  }
}
async function script(name) {
  // Emscripten resolves relative URLs against import.meta.url at startup.
  // A blob URL cannot be a base URL. Restore the module's pinned origin
  // after digest verification, while still supplying both WASM files locally.
  const source = new TextDecoder().decode(await asset(name));
  const code = source.replaceAll("import.meta.url", JSON.stringify(url(name)));
  return URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
}
async function start(id) {
  const entry = await script("ort.wasm.min.mjs");
  const glue = await script("ort-wasm-simd-threaded.mjs");
  try {
    ort = await import(entry);
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = { mjs: glue };
    ort.env.wasm.wasmBinary = await asset("ort-wasm-simd-threaded.wasm");
    setRuntime(ort);
    const sessions = [];
    for (const file of ["duration_predictor", "text_encoder", "vector_estimator", "vocoder"]) {
      postMessage({ id, progress: "Loading " + file.replaceAll("_", " ") + "…" });
      const model = await asset(file + ".onnx");
      sessions.push(await ort.InferenceSession.create(model, {
        executionProviders: ["wasm"], enableCpuMemArena: false, enableMemPattern: false,
      }));
    }
    tts = new TextToSpeech(await json("tts.json"),
      new UnicodeProcessor(await json("unicode_indexer.json")), ...sessions);
  } finally {
    URL.revokeObjectURL(entry);
    URL.revokeObjectURL(glue);
  }
}
async function synthesize({ id, voice, segments, downloading, cacheName }) {
  if (id !== active) return;
  cache ||= await caches.open(cacheName);
  if (downloading) {
    await install(id);
    postMessage({ id, progress: "Starting the speech engine…" });
  }
  if (!tts) await start(id);
  if (!styles.has(voice)) {
    const v = await json(voice + ".json");
    const tensor = (x) => new ort.Tensor("float32", new Float32Array(x.data.flat(Infinity)), x.dims);
    styles.set(voice, new Style(tensor(v.style_ttl), tensor(v.style_dp)));
  }
  const rate = tts.sampleRate;
  for (const { lang, text } of segments) {
    if (id !== active) return;
    const { wav, duration } = await tts._infer([text], [lang], styles.get(voice), 8, lang === "ko" ? 0.94 : 1.02);
    if (id !== active) return;
    const samples = wav.slice(0, Math.floor(duration[0] * rate));
    if (!samples.length || !samples.some((n) => Math.abs(n) > 0.001)) throw Error("Empty voice");
    postMessage({ id, samples, rate }, [samples.buffer]);
  }
  postMessage({ id, done: true });
}
self.onmessage = ({ data }) => {
  active = data.id;
  if (data.cancel) return;
  chain = chain.then(() => synthesize(data)).catch((error) => {
    console.error("Speech engine:", error.name);
    postMessage({ id: data.id, error: data.downloading
      ? "Couldn’t prepare voices. Check storage and internet, then retry. Completed files are kept."
      : "Speech unavailable. Open Settings to verify voice files." });
  });
};
