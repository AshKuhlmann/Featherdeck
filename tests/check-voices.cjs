// Print SHA-256 digests for reviewing upstream neural speech assets before pinning.
const { createHash } = require("node:crypto");
const cdn = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
const root = "https://huggingface.co/Supertone/supertonic-3/";
async function check() {
  const revision = (await (await fetch("https://huggingface.co/api/models/Supertone/supertonic-3")).json()).sha;
  console.log("Voice revision", revision);
  const files = [
    ...["ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"].map(f => cdn + f),
    ...["onnx/tts.json", "onnx/unicode_indexer.json",
      ...["duration_predictor", "text_encoder", "vector_estimator", "vocoder"].map(k => "onnx/" + k + ".onnx"),
      ...["F1","M1","F3","M3","F4","M4"].map(k => "voice_styles/" + k + ".json")
    ].map(f => root + "resolve/" + revision + "/" + f),
  ];
  for (const url of files) {
    const response = await fetch(url, { headers: { Origin: "https://example.org" } });
    const hash = createHash("sha256");
    let size = 0;
    for await (const chunk of response.body) {
      hash.update(chunk);
      size += chunk.length;
    }
    console.log("Voice asset", url.split("/").pop(), response.status, size,
      response.headers.get("access-control-allow-origin"), hash.digest("hex"));
    if (!response.ok) process.exitCode = 1;
  }
}
check();
