"use client";

/**
 * Browser-native speech primitives — instant, no API roundtrip.
 *
 *   speakBrowser(text, lang)         → resolves when the utterance finishes
 *   startDictation({ onInterim })    → returns { stop, cancel } + a finalText promise
 *   browserSpeechSupported()         → true if both TTS + STT exist (Chrome/Edge/Safari)
 *
 * The interview falls back to ElevenLabs (via VoiceRecorder helpers) when
 * the browser doesn't support the Web Speech API (e.g. Firefox).
 */

type SpeechRecognitionCtor = new () => any;

const getRecognition = (): SpeechRecognitionCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

export const browserSpeechSupported = (): boolean => {
  if (typeof window === "undefined") return false;
  return Boolean(getRecognition()) && "speechSynthesis" in window;
};

let voicesCache: SpeechSynthesisVoice[] | null = null;
const loadVoices = (): Promise<SpeechSynthesisVoice[]> =>
  new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve([]);
      return;
    }
    if (voicesCache) {
      resolve(voicesCache);
      return;
    }
    const initial = speechSynthesis.getVoices();
    if (initial && initial.length) {
      voicesCache = initial;
      resolve(initial);
      return;
    }
    const onChange = () => {
      voicesCache = speechSynthesis.getVoices();
      speechSynthesis.removeEventListener("voiceschanged", onChange);
      resolve(voicesCache);
    };
    speechSynthesis.addEventListener("voiceschanged", onChange);
    setTimeout(() => {
      voicesCache = speechSynthesis.getVoices();
      resolve(voicesCache);
    }, 800);
  });

const pickVoice = (voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | undefined => {
  if (!voices.length) return undefined;
  const lower = lang.toLowerCase();
  // Prefer exact match, then the language family, then any default
  return (
    voices.find((v) => v.lang.toLowerCase() === lower) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(lower.split("-")[0])) ||
    voices.find((v) => v.default) ||
    voices[0]
  );
};

export async function speakBrowser(text: string, lang = "en-IN"): Promise<void> {
  if (!text || typeof window === "undefined" || !("speechSynthesis" in window)) return;

  const voices = await loadVoices();
  const voice = pickVoice(voices, lang);

  return new Promise<void>((resolve) => {
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = lang;
    if (voice) utt.voice = voice;
    utt.rate = 1.0;
    utt.pitch = 1.0;

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    utt.onend = finish;
    utt.onerror = finish;

    // Failsafe: long-text utterances sometimes never fire onend on Chrome/macOS.
    const safetyMs = Math.max(2500, text.length * 75) + 1500;
    const timer = setTimeout(finish, safetyMs);
    utt.onend = () => { clearTimeout(timer); finish(); };
    utt.onerror = () => { clearTimeout(timer); finish(); };

    try {
      // cancel anything queued — we want one utterance at a time
      speechSynthesis.cancel();
      // tiny delay so cancel() doesn't race the new speak()
      setTimeout(() => {
        try {
          speechSynthesis.speak(utt);
        } catch {
          finish();
        }
      }, 30);
    } catch {
      finish();
    }
  });
}

export type Dictation = {
  stop: () => void;
  cancel: () => void;
  finalText: Promise<string>;
};

/**
 * Start live speech recognition with interim results.
 * Resolves `finalText` when recognition ends (auto-silence, manual stop, or error).
 */
export function startDictation(opts: {
  lang?: string;
  onInterim?: (text: string) => void;
  onStart?: () => void;
}): Dictation {
  const SR = getRecognition();
  if (!SR) {
    return {
      stop: () => {},
      cancel: () => {},
      finalText: Promise.resolve(""),
    };
  }

  const rec = new SR();
  rec.lang = opts.lang || "en-IN";
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;

  let finalText = "";
  let resolveFinal!: (s: string) => void;
  const finalPromise = new Promise<string>((res) => {
    resolveFinal = res;
  });

  rec.onstart = () => opts.onStart?.();

  rec.onresult = (e: any) => {
    let interimText = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const result = e.results[i];
      if (result.isFinal) {
        finalText = (finalText + " " + result[0].transcript).trim();
      } else {
        interimText += result[0].transcript;
      }
    }
    if (interimText && opts.onInterim) opts.onInterim(interimText);
  };

  rec.onend = () => resolveFinal(finalText.trim());
  rec.onerror = () => resolveFinal(finalText.trim());

  try {
    rec.start();
  } catch (e) {
    console.warn("startDictation: rec.start() threw", e);
    resolveFinal("");
  }

  return {
    stop: () => {
      try {
        rec.stop();
      } catch {}
    },
    cancel: () => {
      try {
        rec.abort();
      } catch {}
      resolveFinal("");
    },
    finalText: finalPromise,
  };
}
