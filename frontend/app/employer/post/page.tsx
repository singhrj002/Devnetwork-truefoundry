"use client";

import { useEffect, useMemo, useState } from "react";
import { api, Employer, CandidateMatch } from "../../../lib/api";
import { useAgentStream } from "../../../components/AgentCouncil";
import { AgentNetwork } from "../../../components/AgentNetwork";

export default function EmployerPostPage() {
  const [employers, setEmployers] = useState<Employer[]>([]);
  const [employerId, setEmployerId] = useState<number | "">("");
  const [title, setTitle] = useState("Office Assistant");
  const [desc, setDesc] = useState(
    "Need smart person for office work. Must know computer. Salary 18000. Graduate degree required. Fluent English. 2 years experience."
  );
  const [salaryMin, setSalaryMin] = useState(18000);
  const [salaryMax, setSalaryMax] = useState(28000);
  const [running, setRunning] = useState(false);
  const [matches, setMatches] = useState<CandidateMatch[] | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.employers().then(setEmployers).catch(() => {});
  }, []);

  const body = useMemo(
    () => ({
      employer_id: Number(employerId),
      title,
      raw_description: desc,
      salary_min: Number(salaryMin),
      salary_max: Number(salaryMax),
    }),
    [employerId, title, desc, salaryMin, salaryMax]
  );

  const { events, done, final, roleId, error: streamError } = useAgentStream(
    api.employerCouncilStreamUrl,
    body,
    running
  );

  useEffect(() => {
    if (!done || !roleId) return;
    setMatchLoading(true);
    api
      .matches(roleId)
      .then(setMatches)
      .catch((e) => setError(String(e?.message || e)))
      .finally(() => setMatchLoading(false));
  }, [done, roleId]);

  const start = () => {
    if (!employerId) return;
    setRunning(false);
    setMatches(null);
    setError(null);
    requestAnimationFrame(() => setRunning(true));
  };

  return (
    <div className="space-y-8">
      <div>
        <span className="tag">Employer</span>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight mt-3">
          Employer Council
        </h1>
        <p className="muted mt-2 max-w-2xl">
          Six agents review your role: cleaning the description, breaking it into real tasks, flagging
          over-filtering, designing a bridge-to-hire program, scoring youth-friendliness, and forecasting
          local demand vs supply.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <select
            className="select"
            value={employerId}
            onChange={(e) => setEmployerId(e.target.value ? Number(e.target.value) : "")}
            disabled={running && !done}
          >
            <option value="">Select employer</option>
            {employers.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} — {e.industry} ({e.region?.district})
              </option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Role title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={running && !done}
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              className="input"
              type="number"
              value={salaryMin}
              onChange={(e) => setSalaryMin(Number(e.target.value))}
              placeholder="Salary min"
              disabled={running && !done}
            />
            <input
              className="input"
              type="number"
              value={salaryMax}
              onChange={(e) => setSalaryMax(Number(e.target.value))}
              placeholder="Salary max"
              disabled={running && !done}
            />
          </div>
          <textarea
            className="textarea"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            disabled={running && !done}
          />
          <button
            className="btn-primary"
            onClick={start}
            disabled={!employerId || (running && !done)}
          >
            {running && !done ? "Council in session..." : "Run Employer Council"}
          </button>
          {(error || streamError) && (
            <div className="text-danger text-sm">{error || streamError}</div>
          )}
        </div>

        <div className="card relative overflow-hidden self-start">
          <div className="absolute -top-16 -right-16 size-44 rounded-full bg-accent/20 blur-3xl pointer-events-none" />
          <div className="relative space-y-3">
            <div className="text-sm uppercase tracking-widest text-white/40">How it works</div>
            <ol className="text-sm space-y-2 text-white/85 list-decimal list-inside">
              <li><b>JD Cleaner</b> — strips raw posting into capability blocks + raw filters.</li>
              <li><b>Role Decomposition</b> — turns each block into concrete day-one tasks.</li>
              <li><b>Bias Lens & Bridge Planner</b> — run in parallel: bias detection + ≤21-day bridge program.</li>
              <li><b>Employer Trust</b> — youth-friendliness score with transparent breakdown.</li>
              <li><b>Demand Forecast</b> — 90-day demand vs supply gap.</li>
            </ol>
            <div className="text-xs text-white/55 border-t border-white/10 pt-2.5">
              Watch the live data flow on the network below as agents pass results downstream.
            </div>
          </div>
        </div>
      </div>

      <AgentNetwork events={events} />

      {final && <CouncilResults final={final} />}

      <MatchesSection matches={matches} loading={matchLoading} />
    </div>
  );
}

type FinalPayload = {
  structured?: any;
  must_have_skills?: any[];
  trainable_skills?: any[];
  bias_warnings?: any[];
  pool_lift?: any;
};

function CouncilResults({ final }: { final: FinalPayload }) {
  const s = final.structured || {};
  const lift = final.pool_lift || {};
  const trust = s.trust_breakdown || {};
  const bridge = s.bridge_plan || {};
  const forecast = s.demand_forecast || {};

  return (
    <section className="space-y-6">
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card space-y-4">
          <div className="text-sm uppercase tracking-widest text-white/40">Structured role</div>
          <div>
            <div className="text-xs muted">Cleaned title</div>
            <div className="text-lg font-medium">{s.clean_title}</div>
          </div>
          {s.summary && <p className="text-sm text-white/70">{s.summary}</p>}

          {Array.isArray(s.capability_blocks) && s.capability_blocks.length > 0 && (
            <div>
              <div className="text-xs uppercase tracking-widest text-white/40 mb-1.5">Capability blocks</div>
              <div className="flex flex-wrap gap-1.5">
                {s.capability_blocks.map((b: string, i: number) => (
                  <span key={i} className="tag">{b}</span>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs uppercase tracking-widest text-white/40 mb-1.5">Must-have</div>
              <div className="flex flex-wrap gap-1.5">
                {(final.must_have_skills || []).map((sk: any, i: number) => (
                  <span key={i} className="tag">{typeof sk === "string" ? sk : sk.skill || sk.name}</span>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-widest text-white/40 mb-1.5">Trainable</div>
              <div className="flex flex-wrap gap-1.5">
                {(final.trainable_skills || []).map((sk: any, i: number) => (
                  <span key={i} className="tag">{typeof sk === "string" ? sk : sk.skill || sk.name}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <BiasCard biasWarnings={final.bias_warnings || []} lift={lift} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <BridgeCard bridge={bridge} />
        <TrustCard trust={trust} />
        <ForecastCard forecast={forecast} />
      </div>

      {Array.isArray(s.task_graph) && s.task_graph.length > 0 && (
        <TaskGraphCard taskGraph={s.task_graph} />
      )}
    </section>
  );
}

function BiasCard({ biasWarnings, lift }: { biasWarnings: any[]; lift: any }) {
  return (
    <div className="card space-y-4">
      <div className="text-sm uppercase tracking-widest text-warn">Bias Lens</div>
      {biasWarnings.length === 0 ? (
        <div className="muted text-sm">No over-filtering detected.</div>
      ) : (
        <ul className="space-y-1.5">
          {biasWarnings.map((b: any, i: number) => (
            <li key={i} className="rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-sm">
              <div className="flex items-center justify-between">
                <div className="font-medium">{b.filter}</div>
                {b.impact && (
                  <span className="text-[11px] uppercase text-warn">{b.impact} impact</span>
                )}
              </div>
              <div className="text-white/70">{b.reason}</div>
              {b.recommendation && (
                <div className="text-white/60 text-xs mt-1">→ {b.recommendation}</div>
              )}
            </li>
          ))}
        </ul>
      )}

      {(lift.before_eligible || lift.after_relaxed) && (
        <div className="rounded-xl border border-accent/30 bg-accent/10 p-3">
          <div className="text-xs uppercase tracking-widest text-accent mb-1.5">Pool lift</div>
          <div className="text-sm">
            <span className="font-semibold">{lift.before_eligible}</span> eligible today →{" "}
            <span className="font-semibold">{lift.after_relaxed}</span> if filters relaxed (
            <span className="font-semibold">{lift.multiplier}x</span>).
          </div>
          {lift.narrative && <div className="text-white/70 text-xs mt-1">{lift.narrative}</div>}
        </div>
      )}
    </div>
  );
}

function BridgeCard({ bridge }: { bridge: any }) {
  if (!bridge || !Array.isArray(bridge.modules) || bridge.modules.length === 0) {
    return (
      <div className="card text-white/50 text-sm">
        <div className="text-sm uppercase tracking-widest text-white/40 mb-2">Bridge plan</div>
        No bridge plan generated.
      </div>
    );
  }
  return (
    <div className="card space-y-3">
      <div className="text-sm uppercase tracking-widest text-accent">Bridge plan</div>
      <div className="text-sm text-white/80">
        <span className="font-semibold">{bridge.total_days}d</span> · cost {bridge.total_cost ?? 0} · expected
        match lift <span className="font-semibold text-good">+{bridge.expected_match_lift ?? 0}pp</span>
      </div>
      <ul className="space-y-1.5 text-sm">
        {bridge.modules.map((m: any, i: number) => (
          <li key={i} className="rounded-xl border border-white/10 bg-white/[0.02] p-2.5">
            <div className="font-medium">{m.name}</div>
            <div className="text-white/60 text-xs">
              {m.duration_days}d · {m.format} · {m.provider_type}
            </div>
            {Array.isArray(m.covers) && (
              <div className="mt-1 flex flex-wrap gap-1">
                {m.covers.map((c: string, j: number) => (
                  <span key={j} className="tag">{c}</span>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      {Array.isArray(bridge.proof_tasks) && bridge.proof_tasks.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-widest text-white/40 mb-1">Proof tasks</div>
          <ul className="text-xs text-white/70 list-disc pl-4 space-y-0.5">
            {bridge.proof_tasks.map((t: string, i: number) => <li key={i}>{t}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

function TrustCard({ trust }: { trust: any }) {
  if (!trust || trust.score == null) {
    return (
      <div className="card text-white/50 text-sm">
        <div className="text-sm uppercase tracking-widest text-white/40 mb-2">Employer Trust</div>
        Not computed.
      </div>
    );
  }
  const tone =
    trust.score >= 85 ? "text-good" : trust.score >= 70 ? "text-accent" : trust.score >= 55 ? "text-warn" : "text-danger";
  return (
    <div className="card space-y-3">
      <div className="text-sm uppercase tracking-widest text-white/40">Employer Trust</div>
      <div className="flex items-baseline gap-3">
        <div className={"text-3xl font-semibold " + tone}>{trust.score}</div>
        <div className="text-white/60 text-sm">{trust.grade}</div>
      </div>
      {trust.youth_summary && <p className="text-sm text-white/70">{trust.youth_summary}</p>}
      {Array.isArray(trust.breakdown) && (
        <ul className="space-y-1 text-xs">
          {trust.breakdown.map((b: any, i: number) => (
            <li key={i} className="flex items-center justify-between gap-2 border-b border-white/5 py-1">
              <span className="text-white/70">{b.factor}</span>
              <span
                className={
                  "font-mono " + (b.delta > 0 ? "text-good" : b.delta < 0 ? "text-danger" : "text-white/40")
                }
              >
                {b.delta > 0 ? "+" : ""}
                {b.delta}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ForecastCard({ forecast }: { forecast: any }) {
  if (!forecast || !forecast.gap_signal) {
    return (
      <div className="card text-white/50 text-sm">
        <div className="text-sm uppercase tracking-widest text-white/40 mb-2">Demand Forecast</div>
        Not computed.
      </div>
    );
  }
  const gapTone =
    forecast.gap_signal === "surplus"
      ? "text-good"
      : forecast.gap_signal === "balanced"
      ? "text-accent"
      : forecast.gap_signal === "shortage"
      ? "text-warn"
      : "text-danger";
  return (
    <div className="card space-y-3">
      <div className="text-sm uppercase tracking-widest text-white/40">Demand Forecast</div>
      <div className="text-sm">
        <span className="text-white/60">90-day demand:</span>{" "}
        <span className="font-semibold">{forecast.expected_demand}</span> ·{" "}
        <span className="text-white/60">ready supply:</span>{" "}
        <span className="font-semibold">{forecast.estimated_supply_ready}</span>
      </div>
      <div className="text-sm">
        <span className="text-white/60">After bridge:</span>{" "}
        <span className="font-semibold text-good">{forecast.estimated_supply_after_bridge}</span>
      </div>
      <div className="flex items-center gap-3 text-xs">
        <span className={"uppercase tracking-widest " + gapTone}>{forecast.gap_signal}</span>
        <span className="text-white/40">·</span>
        <span className="uppercase tracking-widest text-white/60">{forecast.fill_outlook}</span>
      </div>
      {forecast.fill_reason && <p className="text-xs text-white/60">{forecast.fill_reason}</p>}
      {Array.isArray(forecast.recommendations) && forecast.recommendations.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-widest text-white/40 mb-1">Recommended interventions</div>
          <ul className="text-xs text-white/70 list-disc pl-4 space-y-0.5">
            {forecast.recommendations.map((r: string, i: number) => <li key={i}>{r}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

function TaskGraphCard({ taskGraph }: { taskGraph: any[] }) {
  return (
    <div className="card space-y-3">
      <div className="text-sm uppercase tracking-widest text-white/40">Task graph</div>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
        {taskGraph.map((g: any, i: number) => (
          <div key={i} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <div className="font-medium text-sm">{g.block}</div>
            <ul className="mt-2 space-y-1.5">
              {(g.tasks || []).map((t: any, j: number) => (
                <li key={j} className="text-xs">
                  <div className="text-white/80">{t.task}</div>
                  <div className="text-white/40 mt-0.5">complexity: {t.complexity}</div>
                  {Array.isArray(t.must_have) && t.must_have.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {t.must_have.map((s: string, k: number) => (
                        <span key={k} className="tag">{s}</span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function MatchesSection({ matches, loading }: { matches: CandidateMatch[] | null; loading: boolean }) {
  if (loading) {
    return <div className="card text-white/60 text-sm">Matching candidates...</div>;
  }
  if (!matches) return null;
  if (matches.length === 0) {
    return <div className="card text-white/60 text-sm">No mapped candidates yet for this role.</div>;
  }
  return (
    <section>
      <div className="text-sm uppercase tracking-widest text-white/40 mb-3">Recommended candidates</div>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {matches.map((c) => {
          const dpct = Math.round(c.direct_match * 100);
          const bpct = Math.round(c.bridge_match * 100);
          return (
            <div key={c.youth_id} className="card">
              <div className="text-xs muted">{c.region} · age {c.age}</div>
              <div className="text-lg font-medium">{c.name}</div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-[11px] uppercase text-white/40">Direct match</div>
                  <div className="font-semibold">{dpct}%</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase text-white/40">After bridge ({c.bridge_days}d)</div>
                  <div className="font-semibold text-good">{bpct}%</div>
                </div>
              </div>
              {c.missing_skills?.length > 0 && (
                <div className="mt-3">
                  <div className="text-[11px] uppercase text-white/40 mb-1">Missing</div>
                  <div className="flex flex-wrap gap-1.5">
                    {c.missing_skills.map((s, i) => <span key={i} className="tag">{s}</span>)}
                  </div>
                </div>
              )}
              {c.why && <p className="mt-3 text-sm text-white/80">{c.why}</p>}
              <a href={`/youth/profile?id=${c.youth_id}`} className="mt-3 inline-block text-accent text-sm hover:underline">
                See passport →
              </a>
            </div>
          );
        })}
      </div>
    </section>
  );
}

