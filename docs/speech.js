import { cloze, parts } from "./library.js";

// Rotate on actual reviews (shared across devices), with a different starting
// narrator for each card. Replaying the same side is predictable for dictation.
export const voices = ["F1", "M3", "F4", "M1", "F3", "M4"];
export function narrator(card, offset = 0) {
  let seed = 0;
  for (const ch of card.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  return voices[(seed + card.schedule.reps + offset) % voices.length];
}

export function spoken(card, answer) {
  if (card.kind === "Basic") return answer ? card.back : card.voice || card.front;
  const full = card.front.replace(cloze, (_, raw) => {
    const part = parts(raw);
    if (answer || part.n !== (card.ordinal || 1)) return part.answer;
    return part.hint || (/[가-힣]/.test(card.front) ? " 빈칸 " : " blank ");
  });
  return answer && card.back ? full + "\n" + card.back : full;
}

// Keep each phrase small so a long answer can start playing promptly. Use
// separate language tags for a Korean example and its English translation.
export function phrases(text) {
  const result = [];
  for (const line of text.split(/[\n|•]+/)) {
    const cleaned = line.replace(/_{2,}/g, " blank ").replace(/\s+/g, " ").trim();
    for (let fragment of cleaned.split(/(?<=[.!?])\s+/)) {
      while (fragment.length) {
        let end = Math.min(130, fragment.length);
        if (end < fragment.length) {
          const space = fragment.lastIndexOf(" ", end);
          if (space > 0) end = space;
        }
        const piece = fragment.slice(0, end);
        fragment = fragment.slice(end).trim();
        if (!/[\p{L}\p{N}]/u.test(piece)) continue;
        const ko = piece.match(/[가-힣ㄱ-ㅎㅏ-ㅣ]/g)?.length || 0;
        const en = piece.match(/[a-z]/gi)?.length || 0;
        result.push({ text: piece, lang: ko * 2 > en ? "ko" : "en" });
      }
    }
  }
  return result;
}

export const voiceCache = "featherdeck-voices-supertonic3-v1";
let worker, audio, generation = 0, timer, playing = [], installing = false;
const preference = "featherdeck-neural-1";
export function installed() {
  try { return localStorage.getItem(preference) === "yes"; }
  catch { return false; }
}

function release() {
  clearTimeout(timer);
  worker?.terminate();
  worker = null;
  audio?.close().catch(() => {});
  audio = null;
}
export function stopSpeech() {
  if (installing) return;
  generation++;
  for (const source of playing) source.stop();
  playing = [];
  worker?.postMessage({ cancel: true });
  clearTimeout(timer);
  if (worker) timer = setTimeout(release, 90000);
}

export async function removeSpeech() {
  installing = false;
  stopSpeech();
  release();
  localStorage.removeItem(preference);
  await caches.delete(voiceCache);
}

// AudioContext must be resumed by the tap itself on iOS, before any awaits.
export function speak(card, answer, offset, status, downloading = false) {
  if (installing) return;
  stopSpeech();
  const id = generation;
  let next = 0;
  const fail = (message) => {
    if (id !== generation) return;
    installing = false;
    stopSpeech();
    release();
    status(message || "Voice unavailable. Check space and try the voice download again.");
  };
  try {
    installing = downloading;
    clearTimeout(timer);
    const voice = narrator(card, offset);
    const segments = phrases(spoken(card, answer));
    if (!segments.length) return fail("There is no readable text on this side.");
    status(downloading ? "Preparing voices…" : "Preparing " + voice + "…");
    audio ||= new AudioContext();
    audio.resume().catch(() => fail("Tap play again to allow audio."));
    worker ||= new Worker("./voice-worker.js", { type: "module" });
    worker.onerror = () => fail();
    worker.onmessage = ({ data }) => {
      if (data.id !== generation) return;
      if (data.error) return fail(data.error);
      if (data.progress) return status(data.progress);
      if (data.done) {
        if (installing) {
          installing = false;
          try { localStorage.setItem(preference, "yes"); }
          catch { return fail("Allow browser storage to keep voices."); }
        }
        const delay = Math.max(0, next - audio.currentTime) * 1000;
        setTimeout(() => {
          if (id === generation) status(downloading ? "Six voices ready offline." : "");
        }, delay);
        timer = setTimeout(release, delay + 90000);
        return;
      }
      const buffer = audio.createBuffer(1, data.samples.length, data.rate);
      buffer.copyToChannel(data.samples, 0);
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(audio.destination);
      next = Math.max(next, audio.currentTime);
      playing.push(source);
      source.onended = () => { playing = playing.filter((s) => s !== source); };
      source.start(next);
      next += buffer.duration + 0.19;
      status("Playing · " + voice);
    };
    worker.postMessage({ id, voice, segments, downloading, cacheName: voiceCache });
  } catch { fail(); }
}
