"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { api, type Region } from "../lib/api";
import {
  browserSpeechSupported,
  speakBrowser,
  startDictation,
  type Dictation,
} from "../lib/speech";
import { playSpeech, transcribe, useRecorder } from "./VoiceRecorder";
import { LANGUAGE_GROUPS, TOTAL_LANGUAGE_COUNT, findLanguage } from "../lib/languages";

/**
 * Real-time voice interview.
 *
 * Primary mode: browser Web Speech API
 *   - speechSynthesis.speak() for instant TTS (no roundtrip, no autoplay traps)
 *   - SpeechRecognition with interim results — words appear as the user speaks,
 *     auto-ends on silence
 *
 * Fallback (Firefox / older browsers): ElevenLabs TTS + MediaRecorder + Scribe STT.
 */

type StepBase = {
  key: string;
  question: string;
  hint?: string;
  optional?: boolean;
};
type Step =
  | (StepBase & { type: "name" })
  | (StepBase & { type: "age" })
  | (StepBase & { type: "region" })
  | (StepBase & { type: "gender" })
  | (StepBase & { type: "languages" })
  | (StepBase & { type: "narrative" });

type Phase =
  | "idle"
  | "asking"
  | "listening"
  | "transcribing"
  | "confirming"
  | "typing"
  | "complete";

type Answers = {
  name: string;
  age: string;
  region_id: string;
  gender: string;
  languages: string;
  daily_life: string;
  hands_on: string;
  helping: string;
  online: string;
  aspiration: string;
  constraints: string;
};

const initialAnswers: Answers = {
  name: "",
  age: "",
  region_id: "",
  gender: "",
  languages: "",
  daily_life: "",
  hands_on: "",
  helping: "",
  online: "",
  aspiration: "",
  constraints: "",
};

const buildIntakeText = (a: Answers) => {
  const sections: { label: string; value: string }[] = [
    { label: "A normal day for me", value: a.daily_life },
    { label: "Things I can make, fix, repair, or sell", value: a.hands_on },
    { label: "How I help others", value: a.helping },
    { label: "What I do on my phone / online", value: a.online },
    { label: "What kind of work feels right to me", value: a.aspiration },
    { label: "Things to know about my situation", value: a.constraints },
  ];
  return sections
    .filter((s) => s.value.trim())
    .map((s) => `${s.label}:\n${s.value.trim()}`)
    .join("\n\n");
};

export type InterviewSubmission = {
  name: string;
  age: number;
  gender: string | null;
  region_id: number | null;
  languages: string[];
  intake_text: string;
};

/* ---------- Best-guess parsers for structured fields ---------- */

const stripPrefixes = (t: string) =>
  t
    .replace(/^\s*(my name is|i am|i'm|this is|hello,? this is|call me)\s+/i, "")
    .replace(/[.,!?]\s*$/, "")
    .trim();

const parseName = (t: string) => {
  const cleaned = stripPrefixes(t);
  if (!cleaned) return "";
  const first = cleaned.split(/\s+/).slice(0, 3).join(" ");
  return first.charAt(0).toUpperCase() + first.slice(1);
};

const parseAge = (t: string) => {
  const m = t.match(/\b(\d{1,2})\b/);
  if (!m) return "";
  const n = Number(m[1]);
  if (n < 10 || n > 60) return "";
  return String(n);
};

const parseGender = (t: string) => {
  const lower = t.toLowerCase();
  if (/\b(female|woman|girl|she|her)\b/.test(lower)) return "female";
  if (/\b(male|man|boy|he|him)\b/.test(lower)) return "male";
  if (/\b(other|non-?binary|prefer not)\b/.test(lower)) return "other";
  return "";
};

const parseLanguages = (t: string) => {
  const cleaned = t.replace(/\band\b/gi, ",");
  const parts = cleaned
    .split(/[,;]/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase());
  return Array.from(new Set(parts)).join(", ");
};

const parseRegion = (t: string, regions: Region[]): string => {
  const lower = t.toLowerCase();
  for (const r of regions) {
    if (lower.includes(r.district.toLowerCase())) return String(r.id);
  }
  for (const r of regions) {
    if (lower.includes(r.state.toLowerCase())) return String(r.id);
  }
  for (const r of regions) {
    if (lower.includes(r.country.toLowerCase())) return String(r.id);
  }
  return "";
};

/* ---------- Component ---------- */

export function InterviewIntake({
  regions,
  onSubmit,
}: {
  regions: Region[];
  onSubmit: (s: InterviewSubmission) => void;
}) {
  const steps: Step[] = useMemo(
    () => [
      { key: "name", type: "name", question: "Hi! Let's start simple. What's your name?" },
      { key: "age", type: "age", question: "Great. How old are you?" },
      {
        key: "region_id",
        type: "region",
        question: "Where do you live? Tell me your district or city.",
      },
      {
        key: "gender",
        type: "gender",
        question: "If you'd like, could you share how you'd like to be addressed?",
        optional: true,
      },
      {
        key: "languages",
        type: "languages",
        question: "What languages do you speak?",
      },
      {
        key: "daily_life",
        type: "narrative",
        question:
          "Now tell me about a normal day. What do you do from morning to evening?",
        hint: "Anything counts — household work, family business, school, errands.",
      },
      {
        key: "hands_on",
        type: "narrative",
        question:
          "What can you make, fix, repair, or sell? Things you've done with your own hands.",
        hint: "Repair work, cooking, tailoring, content, anything.",
        optional: true,
      },
      {
        key: "helping",
        type: "narrative",
        question: "Who do you help, and how do you help them?",
        hint: "Family, neighbours, customers, students — counts even if it's unpaid.",
        optional: true,
      },
      {
        key: "online",
        type: "narrative",
        question:
          "What do you do on your phone? Apps, social media, anything you create or sell online?",
        optional: true,
      },
      {
        key: "aspiration",
        type: "narrative",
        question:
          "If you could earn a steady income, what kind of work feels right to you?",
        hint: "Describe a feeling, not a job title.",
        optional: true,
      },
      {
        key: "constraints",
        type: "narrative",
        question:
          "Last one. Anything I should know about your situation? Distance you can travel, family responsibilities, internet, documents — anything.",
        optional: true,
      },
    ],
    []
  );

  const [phase, setPhase] = useState<Phase>("idle");
  const [stepIdx, setStepIdx] = useState(-1);
  const [answers, setAnswers] = useState<Answers>(initialAnswers);
  const [interim, setInterim] = useState("");
  const [pendingTranscript, setPendingTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [supportsBrowserSpeech, setSupportsBrowserSpeech] = useState<boolean>(true);
  const [lang, setLang] = useState("en-US");
  const [translatedQuestions, setTranslatedQuestions] = useState<string[] | null>(null);
  const [preparingLang, setPreparingLang] = useState(false);
  const dictRef = useRef<Dictation | null>(null);
  const recorder = useRecorder();
  const cancelledRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const typingRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setSupportsBrowserSpeech(browserSpeechSupported());
  }, []);

  const baseStep = stepIdx >= 0 ? steps[stepIdx] : steps[0];
  const localisedQuestion =
    translatedQuestions && stepIdx >= 0 && translatedQuestions[stepIdx]
      ? translatedQuestions[stepIdx]
      : baseStep.question;
  const current: Step = { ...baseStep, question: localisedQuestion } as Step;

  /* ---- main interview state machine ---- */

  useEffect(() => {
    if (stepIdx < 0) return;
    cancelledRef.current = false;
    runAskListenLoop();
    return () => {
      cancelledRef.current = true;
      dictRef.current?.cancel();
      recorder.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIdx]);

  useEffect(() => {
    if (phase === "typing" && typingRef.current) typingRef.current.focus();
  }, [phase]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [stepIdx, phase, pendingTranscript, interim]);

  const runAskListenLoop = async () => {
    setPhase("asking");
    setPendingTranscript("");
    setInterim("");
    setError(null);

    // Speak the question — server-side TTS first for the rich voice, browser
    // SpeechSynthesis as a silent fallback if the request fails or autoplay
    // is blocked.
    const elevenOk = await playSpeech(current.question);
    if (!elevenOk && supportsBrowserSpeech) {
      await speakBrowser(current.question, lang);
    }
    if (cancelledRef.current) return;

    // Open the mic with the user's selected language.
    if (supportsBrowserSpeech) {
      const dict = startDictation({
        lang,
        onInterim: (t) => setInterim(t),
        onStart: () => setPhase("listening"),
      });
      dictRef.current = dict;
      setPhase("listening");
      const text = await dict.finalText;
      dictRef.current = null;
      if (cancelledRef.current) return;
      onAnswerCaptured(text);
    } else {
      try {
        await recorder.start();
        setPhase("listening");
      } catch {
        setPhase("typing");
      }
    }
  };

  const stopAndProcessFallback = async () => {
    setPhase("transcribing");
    try {
      const blob = await recorder.stop();
      const text = await transcribe(blob);
      onAnswerCaptured(text);
    } catch (e: any) {
      setError(String(e?.message || e));
      setPhase("typing");
    }
  };

  const stopDictationAndUseWhatWeHave = () => {
    dictRef.current?.stop();
  };

  const onAnswerCaptured = (rawText: string) => {
    const text = rawText.trim();
    setPendingTranscript(text);
    setInterim("");

    if (!text) {
      if (current.optional) {
        advance();
        return;
      }
      setPhase("typing");
      return;
    }

    if (current.type === "narrative") {
      saveAndAdvance({ [current.key]: text });
      return;
    }

    setPhase("confirming");
  };

  const saveAndAdvance = (patch: Partial<Answers>) => {
    setAnswers((prev) => ({ ...prev, ...patch }));
    advance();
  };

  const advance = () => {
    if (stepIdx + 1 >= steps.length) {
      setPhase("complete");
      return;
    }
    setStepIdx((i) => i + 1);
  };

  const skip = () => {
    if (!current.optional) return;
    dictRef.current?.cancel();
    recorder.cancel();
    setPendingTranscript("");
    setInterim("");
    advance();
  };

  const switchToTyping = async () => {
    dictRef.current?.cancel();
    if (recorder.recording) {
      try { await recorder.stop(); } catch {}
    }
    setPhase("typing");
  };

  const restartInterview = () => {
    dictRef.current?.cancel();
    recorder.cancel();
    setAnswers(initialAnswers);
    setPendingTranscript("");
    setInterim("");
    setStepIdx(-1);
    setPhase("idle");
    setTranslatedQuestions(null);
  };

  const finalize = () => {
    onSubmit({
      name: answers.name.trim() || "Anonymous",
      age: Number(answers.age) || 0,
      gender: answers.gender ? answers.gender : null,
      region_id: answers.region_id ? Number(answers.region_id) : null,
      languages: answers.languages
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      intake_text: buildIntakeText(answers),
    });
  };

  const startInterview = async () => {
    setError(null);
    if (lang.toLowerCase().startsWith("en")) {
      setTranslatedQuestions(null);
      setPhase("asking");
      setStepIdx(0);
      return;
    }
    setPreparingLang(true);
    try {
      const res = await api.translate(steps.map((s) => s.question), lang);
      const ts = res.translations || [];
      setTranslatedQuestions(ts.length === steps.length ? ts : null);
    } catch {
      setTranslatedQuestions(null);
    } finally {
      setPreparingLang(false);
    }
    setPhase("asking");
    setStepIdx(0);
  };

  /* ---- chat transcript: Q & A bubbles ---- */

  const transcript: { role: "interviewer" | "you"; text: string; live?: boolean }[] = [];
  const askedText = (i: number) =>
    (translatedQuestions && translatedQuestions[i]) || steps[i].question;
  for (let i = 0; i < stepIdx; i++) {
    const s = steps[i];
    transcript.push({ role: "interviewer", text: askedText(i) });
    const v = (answers as any)[s.key] as string;
    if (s.type === "region") {
      const r = regions.find((rr) => String(rr.id) === v);
      transcript.push({ role: "you", text: r ? `${r.district}, ${r.state}` : "(skipped)" });
    } else {
      transcript.push({ role: "you", text: v || "(skipped)" });
    }
  }
  if (phase !== "idle" && phase !== "complete") {
    transcript.push({ role: "interviewer", text: current.question });
    const liveText = pendingTranscript || interim;
    if (liveText) {
      transcript.push({
        role: "you",
        text: liveText,
        live: !pendingTranscript && Boolean(interim),
      });
    }
  }

  /* ---- render ---- */

  if (phase === "idle") {
    const selected = findLanguage(lang);
    return (
      <div className="card max-w-2xl mx-auto text-center space-y-5 py-10">
        <SpeakingOrb idle />
        <h2 className="text-3xl font-semibold tracking-tight">Voice interview</h2>
        <p className="muted max-w-md mx-auto">
          I'll ask you about {steps.length} questions and listen to your answers. Just speak
          naturally — I'll show your words as you say them, and move on automatically when you
          finish.
        </p>

        <div className="max-w-md mx-auto space-y-2 text-left">
          <label className="text-xs uppercase tracking-widest text-white/40 flex items-center justify-between">
            <span>🌐 Choose your language</span>
            <span className="text-[10px] normal-case tracking-normal text-white/45">
              {TOTAL_LANGUAGE_COUNT}+ supported
            </span>
          </label>
          <select
            className="select"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            {LANGUAGE_GROUPS.map((g) => (
              <optgroup key={g.name} label={g.name}>
                {g.items.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native === l.label ? l.label : `${l.native} — ${l.label}`}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {selected && !lang.toLowerCase().startsWith("en") && (
            <div className="text-[11px] text-white/55">
              Questions will be spoken and transcribed in <b className="text-white/85">{selected.native}</b>.
              Translation runs once at the start of the interview.
            </div>
          )}
        </div>

        <button
          className="btn-primary mx-auto"
          onClick={startInterview}
          disabled={preparingLang}
        >
          {preparingLang
            ? `Preparing in ${selected?.native ?? lang}…`
            : "Start interview →"}
        </button>
      </div>
    );
  }

  if (phase === "complete") {
    return (
      <div className="grid lg:grid-cols-[1fr_320px] gap-6">
        <div className="card space-y-5">
          <div className="flex items-center justify-between">
            <span className="tag">Interview complete</span>
            <button className="btn-ghost" onClick={restartInterview}>
              Restart
            </button>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">
            Thanks {answers.name || "friend"} — that's everything I need.
          </h2>
          <p className="muted">
            Review your answers below. Click any one to edit it before running the agent council.
          </p>

          <ul className="space-y-2">
            {steps.map((s, i) => {
              const v = (answers as any)[s.key] as string;
              const display =
                s.type === "region"
                  ? regions.find((r) => String(r.id) === v)?.district || v
                  : v;
              return (
                <li
                  key={s.key}
                  className="rounded-xl border border-white/10 bg-white/[0.02] p-3 cursor-pointer hover:border-accent/40"
                  onClick={() => {
                    setStepIdx(i);
                    setPendingTranscript("");
                    setPhase("typing");
                  }}
                >
                  <div className="text-xs uppercase tracking-widest text-white/40">
                    {shortLabel(s.key)}
                  </div>
                  <div className="text-sm text-white/85 mt-1 line-clamp-3">
                    {display || <span className="text-white/40 italic">skipped</span>}
                  </div>
                </li>
              );
            })}
          </ul>

          <button className="btn-primary" onClick={finalize}>
            Run Agent Council →
          </button>
        </div>

        <SidePanel steps={steps} answers={answers} regions={regions} stepIdx={stepIdx} />
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-6">
      <div className="card flex flex-col" style={{ minHeight: 600 }}>
        <header className="flex items-center justify-between mb-4 gap-3">
          <span className="tag">
            {stepIdx + 1} / {steps.length}
          </span>
          <ProgressBar step={stepIdx} total={steps.length} />
          <button className="btn-ghost text-xs" onClick={restartInterview}>
            End
          </button>
        </header>

        <div className="flex justify-center my-4">
          <SpeakingOrb
            speaking={phase === "asking"}
            listening={phase === "listening"}
            thinking={phase === "transcribing"}
          />
        </div>

        <div className="text-center mb-4">
          <PhaseLabel phase={phase} />
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto pr-1 space-y-3" style={{ maxHeight: 280 }}>
          {transcript.map((m, i) => (
            <Bubble key={i} role={m.role} text={m.text} live={m.live} />
          ))}
        </div>

        <div className="mt-4 border-t border-white/10 pt-4">
          {phase === "asking" && (
            <div className="text-xs text-white/50 text-center">Listening will start automatically…</div>
          )}

          {phase === "listening" && (
            <div className="flex items-center gap-3 flex-wrap justify-center">
              <button
                className="btn-primary"
                onClick={() =>
                  supportsBrowserSpeech ? stopDictationAndUseWhatWeHave() : stopAndProcessFallback()
                }
              >
                Done speaking
              </button>
              <button className="btn-ghost" onClick={switchToTyping}>
                Type instead
              </button>
              {current.optional && (
                <button className="btn-ghost" onClick={skip}>
                  Skip
                </button>
              )}
            </div>
          )}

          {phase === "transcribing" && (
            <div className="text-xs text-white/60 text-center">Processing…</div>
          )}

          {phase === "confirming" && (
            <ConfirmStructured
              step={current}
              transcript={pendingTranscript}
              regions={regions}
              onConfirm={(value) => saveAndAdvance({ [current.key]: value } as Partial<Answers>)}
              onRedo={() => runAskListenLoop()}
            />
          )}

          {phase === "typing" && (
            <TypingFallback
              step={current}
              regions={regions}
              initial={pendingTranscript || ((answers as any)[current.key] as string) || ""}
              textareaRef={typingRef}
              onSubmit={(value) => {
                if (!value && !current.optional) return;
                saveAndAdvance({ [current.key]: value } as Partial<Answers>);
              }}
              onSkip={current.optional ? skip : undefined}
              onUseVoice={() => runAskListenLoop()}
            />
          )}

          {error && <div className="text-xs text-danger mt-2 text-center">{error}</div>}
        </div>
      </div>

      <SidePanel steps={steps} answers={answers} regions={regions} stepIdx={stepIdx} />
    </div>
  );
}

/* ---------- Subcomponents ---------- */

function PhaseLabel({ phase }: { phase: Phase }) {
  const map: Record<Phase, { label: string; tone: string }> = {
    idle: { label: "", tone: "" },
    asking: { label: "🎙 Interviewer is speaking…", tone: "text-accent" },
    listening: { label: "👂 Listening to you…", tone: "text-good" },
    transcribing: { label: "💭 Processing…", tone: "text-white/60" },
    confirming: { label: "Confirm what I heard", tone: "text-warn" },
    typing: { label: "Type your answer", tone: "text-white/70" },
    complete: { label: "", tone: "" },
  };
  const v = map[phase];
  if (!v.label) return null;
  return <div className={"text-sm " + v.tone}>{v.label}</div>;
}

function SpeakingOrb({
  speaking,
  listening,
  thinking,
  idle,
}: {
  speaking?: boolean;
  listening?: boolean;
  thinking?: boolean;
  idle?: boolean;
}) {
  const tone = speaking
    ? "bg-accent shadow-[0_0_60px_rgba(56,189,248,0.6)]"
    : listening
    ? "bg-good shadow-[0_0_60px_rgba(34,197,94,0.5)]"
    : thinking
    ? "bg-white/20"
    : "bg-white/15";
  const animate = speaking ? "animate-pulse" : listening ? "animate-pulse" : "";
  return (
    <div className="relative">
      {(speaking || listening) && (
        <div
          className={
            "absolute inset-0 rounded-full " +
            (speaking ? "bg-accent/30" : "bg-good/30") +
            " animate-ping"
          }
          style={{ inset: -8 }}
        />
      )}
      <div
        className={
          "relative rounded-full flex items-center justify-center transition " +
          tone +
          " " +
          animate
        }
        style={{ width: idle ? 88 : 80, height: idle ? 88 : 80 }}
      >
        <span style={{ fontSize: idle ? 36 : 32 }}>
          {speaking ? "🎙" : listening ? "👂" : thinking ? "💭" : "🎙"}
        </span>
      </div>
    </div>
  );
}

function Bubble({ role, text, live }: { role: "interviewer" | "you"; text: string; live?: boolean }) {
  const isYou = role === "you";
  return (
    <div className={"flex gap-3 " + (isYou ? "flex-row-reverse" : "")}>
      <div
        className={
          "shrink-0 size-8 rounded-full flex items-center justify-center text-sm " +
          (isYou ? "bg-accent/30 text-accent" : "bg-white/10 text-white/80")
        }
      >
        {isYou ? "🙂" : "🎙"}
      </div>
      <div
        className={
          "rounded-2xl px-3.5 py-2.5 max-w-[80%] text-sm leading-relaxed " +
          (isYou
            ? live
              ? "bg-accent/10 border border-dashed border-accent/40 text-white/90"
              : "bg-accent/15 border border-accent/30 text-white"
            : "bg-white/[0.04] border border-white/10 text-white/90")
        }
      >
        {text}
        {live && <span className="ml-1 inline-block size-1.5 rounded-full bg-accent dot-pulse" />}
      </div>
    </div>
  );
}

function ProgressBar({ step, total }: { step: number; total: number }) {
  const pct = ((step + 1) / total) * 100;
  return (
    <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
      <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
    </div>
  );
}

function ConfirmStructured({
  step,
  transcript,
  regions,
  onConfirm,
  onRedo,
}: {
  step: Step;
  transcript: string;
  regions: Region[];
  onConfirm: (value: string) => void;
  onRedo: () => void;
}) {
  const [value, setValue] = useState<string>(() => initialFromTranscript(step, transcript, regions));

  return (
    <div className="space-y-3">
      <div className="text-xs uppercase tracking-widest text-white/40 text-center">I heard you say…</div>
      <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/80 text-center">
        "{transcript}"
      </div>
      <div className="text-xs uppercase tracking-widest text-white/40">Confirm or correct</div>

      {step.type === "name" && (
        <input className="input" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
      )}
      {step.type === "age" && (
        <input
          className="input"
          type="number"
          min={10}
          max={60}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
        />
      )}
      {step.type === "region" && (
        <select className="select" value={value} onChange={(e) => setValue(e.target.value)} autoFocus>
          <option value="">Select a region</option>
          {regions.map((r) => (
            <option key={r.id} value={String(r.id)}>
              {r.district}, {r.state}, {r.country}
            </option>
          ))}
        </select>
      )}
      {step.type === "gender" && (
        <select className="select" value={value} onChange={(e) => setValue(e.target.value)} autoFocus>
          <option value="">Prefer not to say</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="other">Other</option>
        </select>
      )}
      {step.type === "languages" && (
        <input
          className="input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Hindi, English"
          autoFocus
        />
      )}

      <div className="flex items-center gap-2 justify-center">
        <button
          className="btn-primary"
          onClick={() => onConfirm(value)}
          disabled={!step.optional && !value.trim()}
        >
          Confirm →
        </button>
        <button className="btn-ghost" onClick={onRedo}>
          Redo with voice
        </button>
      </div>
    </div>
  );
}

function initialFromTranscript(step: Step, transcript: string, regions: Region[]): string {
  switch (step.type) {
    case "name":
      return parseName(transcript);
    case "age":
      return parseAge(transcript);
    case "region":
      return parseRegion(transcript, regions);
    case "gender":
      return parseGender(transcript);
    case "languages":
      return parseLanguages(transcript);
    default:
      return transcript;
  }
}

function TypingFallback({
  step,
  regions,
  initial,
  textareaRef,
  onSubmit,
  onSkip,
  onUseVoice,
}: {
  step: Step;
  regions: Region[];
  initial: string;
  textareaRef: React.MutableRefObject<HTMLTextAreaElement | null>;
  onSubmit: (value: string) => void;
  onSkip?: () => void;
  onUseVoice: () => void;
}) {
  const [value, setValue] = useState(initial);
  useEffect(() => setValue(initial), [initial, step.key]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (step.type !== "narrative" || e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      onSubmit(value.trim());
    }
  };

  return (
    <div className="space-y-3">
      <div className="text-xs uppercase tracking-widest text-white/40">Type your answer</div>
      {step.type === "name" && (
        <input className="input" value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={onKey} autoFocus />
      )}
      {step.type === "age" && (
        <input className="input" type="number" min={10} max={60} value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={onKey} autoFocus />
      )}
      {step.type === "region" && (
        <select className="select" value={value} onChange={(e) => setValue(e.target.value)} autoFocus>
          <option value="">Select a region</option>
          {regions.map((r) => (
            <option key={r.id} value={String(r.id)}>{r.district}, {r.state}, {r.country}</option>
          ))}
        </select>
      )}
      {step.type === "gender" && (
        <select className="select" value={value} onChange={(e) => setValue(e.target.value)} autoFocus>
          <option value="">Prefer not to say</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="other">Other</option>
        </select>
      )}
      {step.type === "languages" && (
        <input className="input" value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={onKey} placeholder="Hindi, English" autoFocus />
      )}
      {step.type === "narrative" && (
        <textarea
          ref={textareaRef}
          className="textarea"
          rows={5}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKey}
        />
      )}

      <div className="flex items-center gap-2">
        <button className="btn-primary" onClick={() => onSubmit(value.trim())} disabled={!step.optional && !value.trim()}>
          Continue →
        </button>
        <button className="btn-ghost" onClick={onUseVoice}>
          Use voice
        </button>
        {onSkip && (
          <button className="btn-ghost" onClick={onSkip}>
            Skip
          </button>
        )}
      </div>
    </div>
  );
}

function SidePanel({
  steps,
  answers,
  regions,
  stepIdx,
}: {
  steps: Step[];
  answers: Answers;
  regions: Region[];
  stepIdx: number;
}) {
  return (
    <aside className="card self-start">
      <div className="text-sm uppercase tracking-widest text-white/40 mb-3">Progress</div>
      <ul className="space-y-2 text-sm">
        {steps.map((s, i) => {
          const v = (answers as any)[s.key] as string;
          const isCurrent = i === stepIdx;
          const filled = Boolean(v && v.trim());
          const display =
            s.type === "region" ? regions.find((r) => String(r.id) === v)?.district || v : v;
          return (
            <li
              key={s.key}
              className={
                "rounded-xl border px-3 py-2 transition " +
                (isCurrent
                  ? "border-accent/50 bg-accent/10"
                  : filled
                  ? "border-white/10 bg-white/[0.03]"
                  : "border-white/10 bg-transparent")
              }
            >
              <div className="flex items-center gap-2">
                <span
                  className={
                    "size-2 rounded-full " +
                    (isCurrent
                      ? "bg-accent dot-pulse"
                      : filled
                      ? "bg-good"
                      : "bg-white/20")
                  }
                />
                <span className="text-white/80 truncate">{shortLabel(s.key)}</span>
              </div>
              {filled && (
                <div className="text-white/50 text-xs mt-1 line-clamp-2">{display}</div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-4 text-xs muted border-t border-white/10 pt-3">
        Multilingual voice intake. Speak naturally — your answers are transcribed live and persist
        in Postgres after the agent council runs.
      </div>
    </aside>
  );
}

function shortLabel(k: string): string {
  switch (k) {
    case "name": return "Name";
    case "age": return "Age";
    case "region_id": return "Region";
    case "gender": return "Gender";
    case "languages": return "Languages";
    case "daily_life": return "A normal day";
    case "hands_on": return "Hands-on skills";
    case "helping": return "How you help others";
    case "online": return "Online activity";
    case "aspiration": return "What feels right";
    case "constraints": return "Constraints";
    default: return k;
  }
}
