"use client";

import { useEffect, useRef, useState } from "react";

type Problem = {
  title: string;
  severity: string;
  affected_population?: number;
  root_cause?: string;
  evidence?: string[];
  regions_affected?: string[];
  primary_index?: string;
};

type Intervention = {
  title: string;
  type?: string;
  problem_index?: number;
  target_population?: number;
  regions?: string[];
  summary?: string;
  delivery?: string;
  cost_local?: number;
  cost_currency?: string;
  timeframe_months?: number;
  expected_impact?: string;
  kpis?: string[];
  risk?: string;
  roi_score?: number;
};

type Allocation = { intervention_index: number; title: string; share_pct: number; amount: number; rationale?: string };
type EquityRisk = { risk: string; severity: string; mitigation: string };
type SchemeAlign = { intervention_index: number; schemes: string[]; co_fund_pct?: number };
type FundingPayload = {
  total_spend?: number;
  currency?: string;
  allocation?: Allocation[];
  equity_audit?: EquityRisk[];
  scheme_alignment?: SchemeAlign[];
  summary?: string;
};

type AgentEvent = { agent: string; status: "running" | "done"; msg?: string; payload?: any };

const AGENTS = ["Policy Diagnosis", "Intervention Designer", "Funding & Equity"];

export function PolicyCouncil({
  country,
  onClose,
}: {
  country?: string | null;
  onClose?: () => void;
}) {
  const [statusByAgent, setStatusByAgent] = useState<Record<string, AgentEvent>>({});
  const [diagnosis, setDiagnosis] = useState<{ diagnosis_summary?: string; headline_metric?: string; problems?: Problem[] } | null>(null);
  const [interventions, setInterventions] = useState<Intervention[]>([]);
  const [funding, setFunding] = useState<FundingPayload | null>(null);
  const [phase, setPhase] = useState<"streaming" | "done" | "error">("streaming");
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    let cancelled = false;
    const ctrl = new AbortController();

    (async () => {
      try {
        const res = await fetch("/api/intel/policy-council/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ country: country || null }),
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
    if (evt.type === "agent") {
      setStatusByAgent((p) => ({ ...p, [evt.agent]: evt }));
      if (evt.status === "done" && evt.payload) {
        if (evt.agent === "Policy Diagnosis") setDiagnosis(evt.payload);
        if (evt.agent === "Intervention Designer") setInterventions(evt.payload.interventions || []);
        if (evt.agent === "Funding & Equity") setFunding(evt.payload);
      }
    } else if (evt.type === "orchestrator" && evt.status === "done") {
      setPhase("done");
    } else if (evt.type === "error") {
      setError(evt.msg);
      setPhase("error");
    }
  }

  return (
    <section className="card relative overflow-hidden">
      <div className="absolute -top-24 -left-24 size-72 rounded-full bg-warn/20 blur-[100px]" />
      <div className="absolute -bottom-24 -right-24 size-72 rounded-full bg-accent/20 blur-[100px]" />

      <div className="relative space-y-5">
        <header className="flex items-baseline justify-between gap-3 flex-wrap">
          <div>
            <div className="text-xs uppercase tracking-widest text-warn">🏛️ Policy Council</div>
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight mt-1">
              Where should the government focus next?
            </h2>
            <p className="text-sm text-white/65 mt-1 max-w-2xl">
              Three agents review every region's indices and live demand, then propose a
              concrete, fundable plan with ROI estimates and an equity audit.
            </p>
          </div>
          {onClose && (
            <button className="btn-ghost text-xs" onClick={onClose}>
              Close
            </button>
          )}
        </header>

        <CouncilStatus agents={AGENTS} statusByAgent={statusByAgent} phase={phase} />

        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </div>
        )}

        {diagnosis && <DiagnosisCard diagnosis={diagnosis} />}

        {interventions.length > 0 && (
          <InterventionsSection interventions={interventions} funding={funding} />
        )}

        {funding && <FundingSection funding={funding} interventions={interventions} />}
      </div>
    </section>
  );
}

function CouncilStatus({
  agents,
  statusByAgent,
  phase,
}: {
  agents: string[];
  statusByAgent: Record<string, AgentEvent>;
  phase: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3">
      <div className="text-[10px] uppercase tracking-widest text-white/40 mb-2">Agent council</div>
      <ul className="space-y-1.5">
        {agents.map((name) => {
          const evt = statusByAgent[name];
          const status = evt?.status || (phase === "streaming" ? "queued" : "queued");
          const tone =
            status === "running"
              ? "bg-accent dot-pulse"
              : status === "done"
              ? "bg-good"
              : "bg-white/20";
          return (
            <li key={name} className="flex items-center gap-3 text-sm">
              <span className={"size-2 rounded-full " + tone} />
              <span className="font-medium w-44">{name}</span>
              <span className="text-white/65 truncate">
                {evt?.msg || "queued"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function DiagnosisCard({
  diagnosis,
}: {
  diagnosis: { diagnosis_summary?: string; headline_metric?: string; problems?: Problem[] };
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <div className="text-xs uppercase tracking-widest text-warn">Diagnosis</div>
        {diagnosis.headline_metric && (
          <div className="text-xs text-white/55">📊 {diagnosis.headline_metric}</div>
        )}
      </div>
      {diagnosis.diagnosis_summary && (
        <p className="text-white/85 text-base leading-relaxed">{diagnosis.diagnosis_summary}</p>
      )}
      <div className="grid md:grid-cols-3 gap-3">
        {(diagnosis.problems || []).map((p, i) => (
          <ProblemCard key={i} p={p} index={i} />
        ))}
      </div>
    </div>
  );
}

function ProblemCard({ p, index }: { p: Problem; index: number }) {
  const sevTone =
    p.severity === "critical"
      ? "border-danger/40 bg-danger/[0.06] text-danger"
      : p.severity === "high"
      ? "border-warn/40 bg-warn/[0.06] text-warn"
      : "border-white/15 bg-white/[0.03] text-white/80";
  return (
    <div className={"rounded-2xl border p-3.5 space-y-2 " + sevTone}>
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-[11px] font-mono">P{index + 1}</div>
        <span className={"text-[10px] uppercase tracking-widest font-semibold " + (
          p.severity === "critical" ? "text-danger" : p.severity === "high" ? "text-warn" : "text-white/60"
        )}>
          {p.severity}
        </span>
      </div>
      <div className="text-sm font-semibold text-white">{p.title}</div>
      {p.root_cause && <p className="text-[12px] text-white/70 leading-relaxed">{p.root_cause}</p>}
      {p.affected_population != null && (
        <div className="text-[11px] text-white/55">
          Affected: <span className="font-semibold text-white/85">~{p.affected_population.toLocaleString()}</span>
        </div>
      )}
      {Array.isArray(p.evidence) && p.evidence.length > 0 && (
        <ul className="text-[11px] text-white/65 list-disc pl-4 space-y-0.5">
          {p.evidence.map((e, i) => <li key={i}>{e}</li>)}
        </ul>
      )}
      {Array.isArray(p.regions_affected) && p.regions_affected.length > 0 && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {p.regions_affected.map((r, i) => (
            <span key={i} className="tag !text-[10px] !px-1.5 !py-0.5">{r}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function InterventionsSection({
  interventions,
  funding,
}: {
  interventions: Intervention[];
  funding: FundingPayload | null;
}) {
  const allocByIdx: Record<number, Allocation> = {};
  for (const a of funding?.allocation || []) allocByIdx[a.intervention_index] = a;
  const schemeByIdx: Record<number, SchemeAlign> = {};
  for (const s of funding?.scheme_alignment || []) schemeByIdx[s.intervention_index] = s;

  return (
    <div className="space-y-3">
      <div className="text-xs uppercase tracking-widest text-accent">Recommended interventions</div>
      <div className="grid md:grid-cols-2 gap-3">
        {interventions.map((it, i) => (
          <InterventionCard
            key={i}
            it={it}
            index={i}
            allocation={allocByIdx[i]}
            scheme={schemeByIdx[i]}
          />
        ))}
      </div>
    </div>
  );
}

function fmtCurrency(n: number | undefined, currency: string | undefined) {
  if (n == null) return "—";
  const sym = currency === "INR" ? "₹" : currency === "KES" ? "KSh " : currency === "GBP" ? "£" : "";
  if (n >= 10000000) return `${sym}${(n / 10000000).toFixed(1)} Cr`;
  if (n >= 100000) return `${sym}${(n / 100000).toFixed(1)} L`;
  if (n >= 1000) return `${sym}${(n / 1000).toFixed(1)}k`;
  return `${sym}${n}`;
}

const TYPE_TONE: Record<string, string> = {
  training: "border-accent/40 bg-accent/[0.06]",
  subsidy: "border-good/40 bg-good/[0.06]",
  infrastructure: "border-accent2/40 bg-accent2/[0.06]",
  policy_reform: "border-warn/40 bg-warn/[0.06]",
  program: "border-danger/40 bg-danger/[0.06]",
};

function InterventionCard({
  it,
  index,
  allocation,
  scheme,
}: {
  it: Intervention;
  index: number;
  allocation?: Allocation;
  scheme?: SchemeAlign;
}) {
  const tone = TYPE_TONE[it.type || ""] || "border-white/15 bg-white/[0.03]";
  return (
    <div className={"rounded-2xl border p-4 space-y-2.5 " + tone}>
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-white/55">I{index + 1}</span>
          {it.type && (
            <span className="text-[10px] uppercase tracking-widest text-white/55">
              {it.type.replace("_", " ")}
            </span>
          )}
        </div>
        {it.roi_score != null && (
          <div className="text-[11px] text-white/55">
            ROI{" "}
            <span className={"font-semibold " + (it.roi_score >= 9 ? "text-good" : it.roi_score >= 7 ? "text-accent" : "text-warn")}>
              {it.roi_score}/10
            </span>
          </div>
        )}
      </div>
      <div className="text-sm font-semibold text-white leading-snug">{it.title}</div>
      {it.summary && <p className="text-[12px] text-white/75 leading-relaxed">{it.summary}</p>}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
        <Mini label="Cost" value={fmtCurrency(it.cost_local, it.cost_currency)} />
        <Mini label="Time" value={`${it.timeframe_months ?? "—"} mo`} />
        <Mini
          label="Target"
          value={it.target_population ? it.target_population.toLocaleString() : "—"}
        />
        <Mini
          label="Allocation"
          value={allocation ? `${allocation.share_pct}%` : "—"}
          tone={allocation ? "accent" : ""}
        />
      </div>

      {it.expected_impact && (
        <div className="rounded-lg bg-good/[0.08] border border-good/30 p-2 text-[11px] text-white/85 leading-relaxed">
          <span className="text-good text-[10px] uppercase tracking-widest">Expected impact</span>
          <div className="mt-0.5">{it.expected_impact}</div>
        </div>
      )}

      {Array.isArray(it.regions) && it.regions.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {it.regions.map((r, i) => (
            <span key={i} className="tag !text-[10px] !px-1.5 !py-0.5">{r}</span>
          ))}
        </div>
      )}

      {it.delivery && (
        <div className="text-[11px] text-white/60 italic leading-relaxed">{it.delivery}</div>
      )}

      {Array.isArray(it.kpis) && it.kpis.length > 0 && (
        <div>
          <div className="text-[10px] uppercase tracking-widest text-white/40 mb-0.5">KPIs</div>
          <div className="flex flex-wrap gap-1">
            {it.kpis.map((k, i) => (
              <span key={i} className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/30">
                {k}
              </span>
            ))}
          </div>
        </div>
      )}

      {scheme && Array.isArray(scheme.schemes) && scheme.schemes.length > 0 && (
        <div className="border-t border-white/10 pt-2">
          <div className="text-[10px] uppercase tracking-widest text-warn">
            Scheme alignment {scheme.co_fund_pct ? `· ${scheme.co_fund_pct}% co-funded` : ""}
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            {scheme.schemes.map((s, i) => (
              <span key={i} className="text-[10px] px-1.5 py-0.5 rounded-full bg-warn/10 text-warn border border-warn/30">
                {s}
              </span>
            ))}
          </div>
        </div>
      )}

      {it.risk && (
        <div className="text-[11px] text-white/55">
          <span className="text-warn">Risk:</span> {it.risk}
        </div>
      )}
    </div>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone?: string }) {
  const cls = tone === "accent" ? "text-accent" : "text-white";
  return (
    <div className="rounded-lg border border-white/10 bg-black/20 py-1.5">
      <div className="text-[9px] uppercase tracking-widest text-white/45">{label}</div>
      <div className={"text-[11px] font-semibold mt-0.5 " + cls}>{value}</div>
    </div>
  );
}

function FundingSection({
  funding,
  interventions,
}: {
  funding: FundingPayload;
  interventions: Intervention[];
}) {
  const total = funding.total_spend || 0;
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <div className="text-xs uppercase tracking-widest text-good">Funding plan</div>
        <div className="text-xs text-white/55">
          Total: <span className="font-semibold text-white">{fmtCurrency(total, funding.currency)}</span>
        </div>
      </div>

      {funding.summary && (
        <p className="text-sm text-white/80 leading-relaxed">{funding.summary}</p>
      )}

      {Array.isArray(funding.allocation) && funding.allocation.length > 0 && (
        <div className="card !p-3">
          <div className="text-[10px] uppercase tracking-widest text-white/40 mb-2">
            Budget split (ROI-weighted)
          </div>
          <div className="flex h-3 rounded-full overflow-hidden border border-white/10">
            {funding.allocation.map((a, i) => (
              <div
                key={i}
                title={`${a.title} — ${a.share_pct}%`}
                style={{
                  width: `${a.share_pct}%`,
                  background: `hsl(${(i * 60) % 360}, 70%, 55%)`,
                }}
              />
            ))}
          </div>
          <ul className="mt-3 space-y-1.5 text-xs">
            {funding.allocation.map((a, i) => (
              <li key={i} className="flex items-center gap-2">
                <span
                  className="size-2 rounded-full shrink-0"
                  style={{ background: `hsl(${(i * 60) % 360}, 70%, 55%)` }}
                />
                <span className="text-white/85 truncate flex-1">{a.title}</span>
                <span className="text-white/55 shrink-0">{a.share_pct}%</span>
                <span className="font-mono text-white/85 shrink-0 w-20 text-right">
                  {fmtCurrency(a.amount, funding.currency)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {Array.isArray(funding.equity_audit) && funding.equity_audit.length > 0 && (
        <div className="card !p-3">
          <div className="text-[10px] uppercase tracking-widest text-warn mb-2">
            Equity audit
          </div>
          <ul className="space-y-2">
            {funding.equity_audit.map((e, i) => (
              <li key={i} className="rounded-lg border border-warn/25 bg-warn/[0.05] p-2 text-[12px]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-white/85 font-medium">{e.risk}</span>
                  <span className={
                    "text-[10px] uppercase tracking-widest shrink-0 " +
                    (e.severity === "high" ? "text-danger" : e.severity === "med" ? "text-warn" : "text-white/55")
                  }>
                    {e.severity}
                  </span>
                </div>
                <div className="text-[11px] text-white/65 mt-1">
                  <span className="text-good">→</span> {e.mitigation}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
