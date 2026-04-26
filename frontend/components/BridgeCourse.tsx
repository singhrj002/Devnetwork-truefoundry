"use client";

import { useEffect, useRef, useState } from "react";

type Lesson = {
  title: string;
  duration_min?: number;
  summary?: string;
  key_points?: string[];
  worked_example?: string;
  practice_question?: { q: string; a: string };
};
type Exercise = {
  title: string;
  // Legacy compact form kept for backward compat
  details?: string;
  // Rich form
  objective?: string;
  setup?: string;
  steps?: string[];
  expected_output?: string;
  rubric?: string[];
  deliverable?: string;
  time_estimate?: number;
};
type KeyConcept = { term: string; explanation: string };
type QuizItem = { q: string; options: string[]; answer: number };
type Module = {
  name: string;
  covers?: string[];
  duration_days?: number;
  summary?: string;
  learning_outcomes?: string[];
  prerequisites?: string[];
  key_concepts?: KeyConcept[];
  lessons?: Lesson[];
  exercises?: Exercise[];
  quiz?: QuizItem[];
};
type Meta = {
  title: string;
  tagline?: string;
  total_days?: number;
  estimated_cost?: number;
  module_count?: number;
};
type Provider = {
  id: number;
  name: string;
  region: string | null;
  country?: string | null;
  skills_offered?: string[];
  duration_days?: number;
  cost?: number;
  placement_rate?: number;
  same_region?: boolean;
  matched_skills?: string[];
  match_reason?: string;
  overlap_ratio?: number;
};
type Scheme = {
  name: string;
  agency: string;
  covers: string;
  url: string;
  tags?: string[];
};

type Props = {
  youthId: number;
  route: { title: string; missing_skills?: string[]; bridge_steps?: string[] };
  onClose?: () => void;
  currency?: string;
};

const fmtCost = (n: number | undefined, currency: string) => {
  if (n == null) return "—";
  if (n === 0) return "Free";
  const sym = currency === "INR" ? "₹" : currency === "KES" ? "KSh " : currency === "GBP" ? "£" : "$";
  return `${sym}${n.toLocaleString()}`;
};

export function BridgeCourse({ youthId, route, onClose, currency = "INR" }: Props) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [finalTask, setFinalTask] = useState<string | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [phase, setPhase] = useState<"starting" | "course" | "matching" | "done" | "error">("starting");
  const [statusMsg, setStatusMsg] = useState<string>("Designing your bridge course…");
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    let cancelled = false;
    const ctrl = new AbortController();

    (async () => {
      try {
        const res = await fetch(`/api/youth/${youthId}/bridge-course/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            route_title: route.title,
            missing_skills: route.missing_skills || [],
            bridge_steps: route.bridge_steps || [],
          }),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) {
          setError(`HTTP ${res.status}`);
          setPhase("error");
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() || "";
          for (const chunk of chunks) {
            const line = chunk.replace(/^data:\s*/, "").trim();
            if (!line) continue;
            try {
              const evt = JSON.parse(line);
              handleEvent(evt);
            } catch {}
          }
        }
      } catch (e: any) {
        if (!cancelled) {
          setError(String(e?.message || e));
          setPhase("error");
        }
      }
    })();

    return () => {
      cancelled = true;
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleEvent(evt: any) {
    if (evt.type === "system") {
      setStatusMsg(evt.msg || "");
    } else if (evt.type === "course-meta") {
      setMeta(evt.payload);
      setPhase("course");
      setStatusMsg("Streaming modules…");
    } else if (evt.type === "module") {
      setModules((prev) => [...prev, evt.payload]);
    } else if (evt.type === "final-proof") {
      setFinalTask(evt.payload);
    } else if (evt.type === "providers") {
      setProviders(evt.payload || []);
      setPhase("matching");
      setStatusMsg("Matching local providers + government schemes…");
    } else if (evt.type === "schemes") {
      setSchemes(evt.payload || []);
    } else if (evt.type === "done") {
      setPhase("done");
      setStatusMsg("Course ready.");
    } else if (evt.type === "error") {
      setError(evt.msg);
      setPhase("error");
    }
  }

  return (
    <section className="card relative overflow-hidden">
      <div className="absolute -top-20 -right-20 size-72 rounded-full bg-good/20 blur-[100px]" />
      <div className="absolute -bottom-20 -left-20 size-72 rounded-full bg-accent/20 blur-[100px]" />

      <div className="relative space-y-5">
        <header className="flex items-baseline justify-between gap-3 flex-wrap">
          <div>
            <div className="text-xs uppercase tracking-widest text-good">Live Course Generator</div>
            <h2 className="text-2xl font-semibold tracking-tight mt-1">
              {meta?.title || `Bridge course for ${route.title}`}
            </h2>
            {meta?.tagline && <p className="text-sm text-white/65 mt-1">{meta.tagline}</p>}
          </div>
          {onClose && (
            <button className="btn-ghost text-xs" onClick={onClose}>
              Close
            </button>
          )}
        </header>

        <StatusStrip phase={phase} msg={statusMsg} error={error} />

        {meta && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Stat label="Total days" value={meta.total_days ?? "—"} suffix={meta.total_days ? "d" : ""} tone="accent" />
            <Stat label="Modules" value={meta.module_count ?? "—"} />
            <Stat label="Cost" value={fmtCost(meta.estimated_cost, currency)} tone={meta.estimated_cost === 0 ? "good" : ""} />
            <Stat label="Skill gaps closed" value={(route.missing_skills || []).length} />
          </div>
        )}

        {(modules.length > 0 || phase === "course") && (
          <div className="space-y-3">
            <div className="text-xs uppercase tracking-widest text-white/40">Modules</div>
            <div className="space-y-3">
              {modules.map((m, i) => (
                <ModuleCard key={i} m={m} index={i} />
              ))}
              {phase === "course" && modules.length < (meta?.module_count || 0) && (
                <ModuleSkeleton />
              )}
            </div>
          </div>
        )}

        {finalTask && (
          <div className="rounded-2xl border border-accent/30 bg-accent/[0.06] p-4">
            <div className="text-xs uppercase tracking-widest text-accent mb-1.5">
              Final proof task
            </div>
            <p className="text-sm text-white/85 leading-relaxed">{finalTask}</p>
          </div>
        )}

        {(providers.length > 0 || phase === "matching" || phase === "done") && (
          <ProvidersSection providers={providers} currency={currency} loading={phase === "matching"} />
        )}

        {(schemes.length > 0 || phase === "done") && (
          <SchemesSection schemes={schemes} />
        )}
      </div>
    </section>
  );
}

function StatusStrip({ phase, msg, error }: { phase: string; msg: string; error: string | null }) {
  if (error) {
    return (
      <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
        {error}
      </div>
    );
  }
  const tone =
    phase === "done"
      ? "bg-good"
      : phase === "starting"
      ? "bg-accent dot-pulse"
      : "bg-accent2 dot-pulse";
  return (
    <div className="flex items-center gap-2.5 text-xs text-white/70">
      <span className={"size-2 rounded-full " + tone} />
      <span>{msg}</span>
    </div>
  );
}

function ModuleCard({ m, index }: { m: Module; index: number }) {
  const [open, setOpen] = useState(true);
  const lessonCount = (m.lessons || []).length;
  const exCount = (m.exercises || []).length;
  const quizCount = (m.quiz || []).length;

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-baseline justify-between gap-3 p-4 text-left hover:bg-white/[0.02] transition"
      >
        <div className="flex items-baseline gap-3 min-w-0">
          <div className="size-6 rounded-md bg-accent/20 text-accent text-xs font-semibold flex items-center justify-center shrink-0">
            {index + 1}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-sm leading-tight">{m.name}</div>
            {m.summary && (
              <p className="text-[11px] text-white/55 mt-0.5 leading-snug line-clamp-2">{m.summary}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0 text-[10px] text-white/55">
          {m.duration_days != null && <span>{m.duration_days}d</span>}
          <span>{lessonCount} lessons</span>
          <span>{exCount} ex.</span>
          {quizCount > 0 && <span>{quizCount} quiz</span>}
          <span className={"text-white/40 transition " + (open ? "rotate-90" : "")}>›</span>
        </div>
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4 border-t border-white/5">
          {Array.isArray(m.covers) && m.covers.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-3">
              {m.covers.map((c, i) => (
                <span key={i} className="tag !text-[10px] !px-1.5 !py-0.5">{c}</span>
              ))}
            </div>
          )}

          {Array.isArray(m.learning_outcomes) && m.learning_outcomes.length > 0 && (
            <SubSection label="Learning outcomes" tone="accent">
              <ul className="space-y-1 text-xs text-white/85">
                {m.learning_outcomes.map((o, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-accent">✓</span>
                    <span>{o}</span>
                  </li>
                ))}
              </ul>
            </SubSection>
          )}

          {Array.isArray(m.prerequisites) && m.prerequisites.length > 0 && (
            <SubSection label="You'll need">
              <ul className="text-xs text-white/65 list-disc pl-5 space-y-0.5">
                {m.prerequisites.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
            </SubSection>
          )}

          {Array.isArray(m.key_concepts) && m.key_concepts.length > 0 && (
            <SubSection label="Key concepts">
              <div className="grid sm:grid-cols-2 gap-2">
                {m.key_concepts.map((k, i) => (
                  <div key={i} className="rounded-lg border border-white/10 bg-white/[0.02] p-2">
                    <div className="text-[11px] font-semibold text-accent">{k.term}</div>
                    <div className="text-[11px] text-white/70 mt-0.5 leading-relaxed">{k.explanation}</div>
                  </div>
                ))}
              </div>
            </SubSection>
          )}

          {Array.isArray(m.lessons) && m.lessons.length > 0 && (
            <SubSection label="Lessons" tone="accent2">
              <div className="space-y-2.5">
                {m.lessons.map((l, i) => (
                  <LessonCard key={i} l={l} index={i} />
                ))}
              </div>
            </SubSection>
          )}

          {Array.isArray(m.exercises) && m.exercises.length > 0 && (
            <SubSection label="Exercises" tone="good">
              <div className="space-y-2.5">
                {m.exercises.map((e, i) => (
                  <ExerciseCard key={i} e={e} index={i} />
                ))}
              </div>
            </SubSection>
          )}

          {Array.isArray(m.quiz) && m.quiz.length > 0 && (
            <SubSection label="Self-check quiz" tone="warn">
              <div className="space-y-2.5">
                {m.quiz.map((q, i) => (
                  <QuizCard key={i} q={q} index={i} />
                ))}
              </div>
            </SubSection>
          )}
        </div>
      )}
    </div>
  );
}

function SubSection({
  label,
  tone,
  children,
}: {
  label: string;
  tone?: "accent" | "accent2" | "good" | "warn";
  children: React.ReactNode;
}) {
  const cls =
    tone === "accent"
      ? "text-accent"
      : tone === "accent2"
      ? "text-accent2"
      : tone === "good"
      ? "text-good"
      : tone === "warn"
      ? "text-warn"
      : "text-white/40";
  return (
    <div>
      <div className={"text-[10px] uppercase tracking-widest mb-1.5 " + cls}>{label}</div>
      {children}
    </div>
  );
}

function LessonCard({ l, index }: { l: Lesson; index: number }) {
  const [showAns, setShowAns] = useState(false);
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <div className="font-medium text-xs text-white/90">
          <span className="text-white/40">{index + 1}.</span> {l.title}
        </div>
        {l.duration_min != null && (
          <span className="text-[10px] text-white/45">{l.duration_min} min</span>
        )}
      </div>
      {l.summary && (
        <p className="text-[12px] text-white/75 leading-relaxed">{l.summary}</p>
      )}
      {Array.isArray(l.key_points) && l.key_points.length > 0 && (
        <ul className="text-[11px] text-white/70 list-disc pl-5 space-y-0.5">
          {l.key_points.map((kp, i) => <li key={i}>{kp}</li>)}
        </ul>
      )}
      {l.worked_example && (
        <div className="rounded-lg bg-accent2/[0.06] border border-accent2/30 p-2 text-[11px] text-white/85 leading-relaxed">
          <div className="text-[10px] uppercase tracking-widest text-accent2 mb-0.5">Worked example</div>
          {l.worked_example}
        </div>
      )}
      {l.practice_question && (
        <div className="rounded-lg bg-warn/[0.06] border border-warn/30 p-2">
          <div className="text-[10px] uppercase tracking-widest text-warn mb-0.5">Practice</div>
          <div className="text-[11px] text-white/85">{l.practice_question.q}</div>
          {showAns ? (
            <div className="text-[11px] text-good mt-1">↳ {l.practice_question.a}</div>
          ) : (
            <button
              className="text-[10px] text-warn underline mt-1"
              onClick={() => setShowAns(true)}
            >
              Show answer
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ExerciseCard({ e, index }: { e: Exercise; index: number }) {
  return (
    <div className="rounded-xl border border-good/25 bg-good/[0.05] p-3 space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <div className="font-medium text-xs text-white/95">
          <span className="text-white/40">{index + 1}.</span> {e.title}
        </div>
        {e.time_estimate != null && (
          <span className="text-[10px] text-white/45">~{e.time_estimate} min</span>
        )}
      </div>
      {e.objective && (
        <div className="text-[11px] text-white/80 leading-relaxed">
          <span className="text-good">Objective:</span> {e.objective}
        </div>
      )}
      {e.setup && (
        <div className="text-[11px] text-white/70 italic">{e.setup}</div>
      )}
      {Array.isArray(e.steps) && e.steps.length > 0 ? (
        <ol className="text-[11px] text-white/85 list-decimal pl-5 space-y-1 leading-relaxed">
          {e.steps.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
      ) : e.details ? (
        <div className="text-[11px] text-white/80 leading-relaxed">{e.details}</div>
      ) : null}
      {e.expected_output && (
        <div className="rounded-lg bg-black/20 border border-white/10 p-2 text-[11px] text-white/80 leading-relaxed">
          <span className="text-good text-[10px] uppercase tracking-widest">Success looks like</span>
          <div className="mt-0.5">{e.expected_output}</div>
        </div>
      )}
      {Array.isArray(e.rubric) && e.rubric.length > 0 && (
        <div>
          <div className="text-[10px] uppercase tracking-widest text-white/45">Self-check rubric</div>
          <ul className="text-[11px] text-white/75 list-none pl-0 mt-0.5 space-y-0.5">
            {e.rubric.map((r, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-good">▢</span>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {e.deliverable && (
        <div className="text-[10px] text-good/95">📎 Submit: {e.deliverable}</div>
      )}
    </div>
  );
}

function QuizCard({ q, index }: { q: QuizItem; index: number }) {
  const [picked, setPicked] = useState<number | null>(null);
  const correct = picked === q.answer;
  return (
    <div className="rounded-xl border border-warn/25 bg-warn/[0.04] p-3 space-y-2">
      <div className="text-xs text-white/90">
        <span className="text-white/40">Q{index + 1}.</span> {q.q}
      </div>
      <div className="space-y-1">
        {q.options.map((opt, i) => {
          const showResult = picked != null;
          const isPicked = picked === i;
          const isAnswer = i === q.answer;
          let cls = "border-white/15 bg-white/[0.02] text-white/85";
          if (showResult && isAnswer) cls = "border-good/40 bg-good/10 text-good";
          else if (showResult && isPicked && !isAnswer) cls = "border-danger/40 bg-danger/10 text-danger";
          return (
            <button
              key={i}
              type="button"
              onClick={() => picked == null && setPicked(i)}
              disabled={picked != null}
              className={"w-full text-left text-[11px] px-2 py-1.5 rounded-md border transition " + cls}
            >
              <span className="text-white/40 mr-1.5">{String.fromCharCode(97 + i)}.</span>
              {opt}
            </button>
          );
        })}
      </div>
      {picked != null && (
        <div className="text-[11px]">
          {correct ? (
            <span className="text-good">✓ Correct</span>
          ) : (
            <span className="text-danger">✕ Try again — the right answer is highlighted.</span>
          )}
        </div>
      )}
    </div>
  );
}

function ModuleSkeleton() {
  return (
    <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-4 space-y-2 animate-pulse">
      <div className="flex items-center gap-2">
        <div className="size-6 rounded-md bg-white/10" />
        <div className="h-3.5 w-40 rounded bg-white/10" />
      </div>
      <div className="h-2.5 w-full rounded bg-white/10" />
      <div className="h-2.5 w-3/4 rounded bg-white/10" />
      <div className="h-2.5 w-2/3 rounded bg-white/10" />
    </div>
  );
}

function ProvidersSection({
  providers,
  currency,
  loading,
}: {
  providers: Provider[];
  currency: string;
  loading: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="text-xs uppercase tracking-widest text-white/40">
        🎓 Local NGO / training providers
      </div>
      {providers.length === 0 && loading && (
        <div className="text-sm text-white/55">Looking up providers in your district…</div>
      )}
      {providers.length === 0 && !loading && (
        <div className="text-sm text-white/55">No matching providers in your region — schemes below.</div>
      )}
      {providers.length > 0 && (
        <div className="grid md:grid-cols-2 gap-3">
          {providers.map((p) => (
            <div key={p.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <div className="font-semibold text-sm">{p.name}</div>
                {p.same_region ? (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-good/15 text-good border border-good/30">
                    Same district
                  </span>
                ) : (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent/15 text-accent border border-accent/30">
                    Skill overlap
                  </span>
                )}
              </div>
              <div className="text-[11px] text-white/55">
                {p.region}
                {p.country ? ` · ${p.country}` : ""}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <Stat small label="Duration" value={`${p.duration_days ?? "—"}d`} />
                <Stat small label="Cost" value={fmtCost(p.cost, currency)} tone={p.cost === 0 ? "good" : ""} />
                <Stat small label="Placement" value={`${Math.round((p.placement_rate ?? 0) * 100)}%`} tone="accent" />
              </div>
              {Array.isArray(p.matched_skills) && p.matched_skills.length > 0 && (
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-white/40 mb-0.5">
                    Closes for you
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {p.matched_skills.map((s, i) => (
                      <span key={i} className="tag bg-good/10 border-good/30 text-good !text-[10px] !px-1.5 !py-0.5">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {Array.isArray(p.skills_offered) && p.skills_offered.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {p.skills_offered.map((s, i) => (
                    <span key={i} className="tag !text-[10px] !px-1.5 !py-0.5">{s}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SchemesSection({ schemes }: { schemes: Scheme[] }) {
  if (schemes.length === 0) return null;
  return (
    <div className="space-y-3">
      <div className="text-xs uppercase tracking-widest text-white/40">
        🏛️ Government schemes that fund this
      </div>
      <div className="grid md:grid-cols-3 gap-3">
        {schemes.map((s) => (
          <a
            key={s.name}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 hover:border-warn/40 transition block space-y-2"
          >
            <div className="flex items-baseline justify-between gap-2">
              <div className="font-semibold text-sm leading-tight">{s.name}</div>
              <span className="text-[11px] text-warn shrink-0">↗</span>
            </div>
            <div className="text-[11px] text-white/55">{s.agency}</div>
            <p className="text-xs text-white/80 leading-relaxed">{s.covers}</p>
            {Array.isArray(s.tags) && s.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {s.tags.map((t) => (
                  <span key={t} className="text-[10px] px-1.5 py-0.5 rounded-full bg-warn/10 text-warn border border-warn/30">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </a>
        ))}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
  suffix,
  small,
}: {
  label: string;
  value: any;
  tone?: string;
  suffix?: string;
  small?: boolean;
}) {
  const cls = tone === "good" ? "text-good" : tone === "accent" ? "text-accent" : "";
  return (
    <div className={"rounded-xl border border-white/10 bg-white/[0.03] " + (small ? "p-1.5" : "p-2.5")}>
      <div className={"text-[10px] uppercase tracking-widest text-white/40 " + (small ? "" : "")}>{label}</div>
      <div className={(small ? "text-xs" : "text-lg") + " font-semibold mt-0.5 " + cls}>
        {value}
        {suffix}
      </div>
    </div>
  );
}
