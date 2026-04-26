"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Primitives for voice flows:
 *   - playSpeech(text): TTS via ElevenLabs, resolves when audio finishes
 *   - useRecorder(): start/stop/cancel mic recording, returns blob from stop()
 *   - transcribe(blob): POST audio to ElevenLabs Scribe, returns text
 *
 * Plus the original VoiceRecorder button-component and `speak()` are kept
 * for callers that don't need the lower-level control.
 */

/**
 * Plays ElevenLabs TTS for `text`. Resolves with true if audio actually
 * played to completion, false if the request failed, returned no audio,
 * was blocked by autoplay policy, or timed out. Callers can fall back to
 * the browser SpeechSynthesis on a false return.
 */
export async function playSpeech(text: string): Promise<boolean> {
  if (!text) return false;
  // Hard cap: never let one TTS call block the UI for more than 25s.
  const HARD_TIMEOUT_MS = 25_000;
  const timer = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), HARD_TIMEOUT_MS));
  const job = (async (): Promise<boolean> => {
    try {
      const r = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!r.ok) {
        console.warn("TTS request failed", r.status, await r.text().catch(() => ""));
        return false;
      }
      const blob = await r.blob();
      if (!blob.size) return false;
      const url = URL.createObjectURL(blob);
      return await new Promise<boolean>((resolve) => {
        const audio = new Audio(url);
        let settled = false;
        const finish = (success: boolean) => {
          if (settled) return;
          settled = true;
          URL.revokeObjectURL(url);
          resolve(success);
        };
        audio.addEventListener("ended", () => finish(true), { once: true });
        audio.addEventListener("error", () => finish(false), { once: true });
        // Some browsers block autoplay when not on the same task as a click —
        // resolve false so the caller can fall back to browser TTS.
        audio.play().catch((err) => {
          console.warn("TTS audio.play() rejected", err);
          finish(false);
        });
      });
    } catch (e) {
      console.warn("TTS error", e);
      return false;
    }
  })();
  return Promise.race([job, timer]);
}

export async function transcribe(blob: Blob): Promise<string> {
  if (!blob || !blob.size) return "";
  const fd = new FormData();
  fd.append("file", blob, "answer.webm");
  const r = await fetch("/api/voice/stt", { method: "POST", body: fd });
  if (!r.ok) throw new Error(`STT ${r.status}`);
  const data = await r.json();
  return data.text || "";
}

type StopResolver = { resolve: (b: Blob) => void; reject: (e: unknown) => void };

export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const stopRef = useRef<StopResolver | null>(null);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {}
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const start = async (): Promise<void> => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream, { mimeType: "audio/webm" });
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const r = stopRef.current;
        stopRef.current = null;
        r?.resolve(blob);
      };
      rec.start();
      recRef.current = rec;
      setRecording(true);
    } catch (e: any) {
      const msg = String(e?.message || e);
      setError(msg);
      throw e;
    }
  };

  const stop = (): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      if (!recRef.current) {
        resolve(new Blob());
        return;
      }
      stopRef.current = { resolve, reject };
      try {
        recRef.current.stop();
      } catch (e) {
        stopRef.current = null;
        reject(e);
      }
      recRef.current = null;
      setRecording(false);
    });
  };

  const cancel = () => {
    try {
      recRef.current?.stop();
    } catch {}
    streamRef.current?.getTracks().forEach((t) => t.stop());
    recRef.current = null;
    streamRef.current = null;
    stopRef.current?.resolve(new Blob());
    stopRef.current = null;
    setRecording(false);
  };

  return { recording, error, start, stop, cancel };
}

/* ---------- Backwards-compatible button + speak() ---------- */

export function VoiceRecorder({ onTranscript }: { onTranscript: (text: string) => void }) {
  const recorder = useRecorder();
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setError(null);
    try {
      await recorder.start();
    } catch (e: any) {
      setError(String(e?.message || e));
    }
  };

  const stop = async () => {
    try {
      const blob = await recorder.stop();
      setTranscribing(true);
      const text = await transcribe(blob);
      onTranscript(text);
    } catch (e: any) {
      setError(String(e?.message || e));
    } finally {
      setTranscribing(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      {!recorder.recording ? (
        <button onClick={start} className="btn-ghost" type="button">
          <span className="size-2 rounded-full bg-danger mr-2 inline-block" />
          Record voice
        </button>
      ) : (
        <button onClick={stop} className="btn-primary" type="button">
          <span className="size-2 rounded-full bg-white mr-2 inline-block dot-pulse" />
          Stop & transcribe
        </button>
      )}
      {transcribing && <span className="text-xs text-white/60">Transcribing…</span>}
      {(error || recorder.error) && (
        <span className="text-xs text-danger">{error || recorder.error}</span>
      )}
    </div>
  );
}

/** Fire-and-forget TTS for one-off "Listen" buttons. Use playSpeech for anything that needs to await audio end. */
export async function speak(text: string): Promise<void> {
  await playSpeech(text);
}
