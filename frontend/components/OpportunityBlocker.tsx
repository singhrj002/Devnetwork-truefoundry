"use client";

import { useMemo, useState } from "react";
import { BridgeCourse } from "./BridgeCourse";

type Route = {
  title: string;
  skill_match?: number;
  time_to_income_days?: number;
  missing_skills?: string[];
  bridge_steps?: string[];
};

type Barrier = { code: string; severity?: string; note?: string };

/**
 * "Why not yet?" — Opportunity Blocker Scanner.
 *
 * Picks the highest-skill-match route the youth is NOT yet 100% ready for, and
 * shows: current readiness → readiness after bridge, what's blocking, and the
 * fastest unlock path. The "Generate live course" button streams a tailored
 * course (modules + exercises) and pulls matching NGO + government schemes.
 */
export function OpportunityBlocker({
  routes,
  barriers = [],
  youthId,
  currency = "INR",
}: {
  routes: Route[];
  barriers?: Barrier[];
  youthId?: number;
  currency?: string;
}) {
  const [routeIdx, setRouteIdx] = useState(0);
  const [courseOpen, setCourseOpen] = useState(false);

  const ranked = useMemo(() => {
    if (!routes || routes.length === 0) return [];
    // Pick routes that aren't fully ready (skill_match < 1)
    const blocked = routes.filter((r) => (r.skill_match ?? 1) < 0.95);
    return blocked.length ? blocked : routes;
  }, [routes]);

  if (ranked.length === 0) return null;
  const route = ranked[Math.min(routeIdx, ranked.length - 1)];

  const current = Math.round((route.skill_match ?? 0) * 100);
  const skillCount = (route.missing_skills?.length || 0);
  const stepCount = (route.bridge_steps?.length || 0);
  // Heuristic: each closed missing skill ≈ +6pp (capped); each bridge step ≈ +4pp.
  const projected = Math.min(98, current + skillCount * 6 + stepCount * 4);

  const sortedBarriers = useMemo(
    () => [...barriers].sort((a, b) => severityRank(b.severity) - severityRank(a.severity)),
    [barriers]
  );

  return (
    <section className="card relative overflow-hidden">
      <div className="absolute -top-16 -right-16 size-48 rounded-full bg-warn/20 blur-3xl" />
      <div className="relative space-y-5">
        <div className="flex items-baseline justify-between flex-wrap gap-3">
          <div>
            <div className="text-xs uppercase tracking-widest text-warn">Why not yet?</div>
            <h2 className="text-2xl font-semibold tracking-tight mt-1">
              Opportunity Blocker Scanner
            </h2>
            <p className="text-sm text-white/65 mt-1">
              Most platforms only say "apply". Lumen tells you exactly what's stopping you and
              the fastest way to unlock.
            </p>
          </div>
          {ranked.length > 1 && (
            <select
              className="select max-w-xs"
              value={routeIdx}
              onChange={(e) => setRouteIdx(Number(e.target.value))}
            >
              {ranked.map((r, i) => (
                <option key={i} value={i}>
                  {r.title}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <div className="flex items-baseline justify-between flex-wrap gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-widest text-white/40">Target route</div>
              <div className="text-lg font-semibold mt-0.5">{route.title}</div>
            </div>
            {route.time_to_income_days != null && (
              <div className="text-xs text-white/55">~{route.time_to_income_days}d to income</div>
            )}
          </div>

          <ReadinessBar current={current} projected={projected} />
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <BlockerList missing={route.missing_skills || []} barriers={sortedBarriers} />
          <UnlockPlan steps={route.bridge_steps || []} projected={projected} current={current} />
        </div>

        {youthId != null && (route.missing_skills?.length || route.bridge_steps?.length) ? (
          <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
            <div className="text-xs text-white/55 max-w-md">
              Want a personalised course for this route? Lumen can generate one live with
              hands-on exercises, then match it to local NGOs + government schemes.
            </div>
            <button
              className={"btn-primary " + (courseOpen ? "opacity-70" : "")}
              onClick={() => setCourseOpen((v) => !v)}
            >
              {courseOpen ? "Hide course" : "✨ Generate live course →"}
            </button>
          </div>
        ) : null}

        {courseOpen && youthId != null && (
          <div className="pt-2">
            <BridgeCourse
              key={routeIdx}
              youthId={youthId}
              route={route}
              currency={currency}
              onClose={() => setCourseOpen(false)}
            />
          </div>
        )}
      </div>
    </section>
  );
}

function ReadinessBar({ current, projected }: { current: number; projected: number }) {
  return (
    <div className="mt-4 space-y-2">
      <div className="flex items-baseline justify-between text-sm">
        <div className="flex items-baseline gap-2">
          <span className="text-[11px] uppercase tracking-widest text-white/40">Current readiness</span>
          <span className="text-2xl font-semibold tabular-nums text-warn">{current}%</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[11px] uppercase tracking-widest text-white/40">After unlock</span>
          <span className="text-2xl font-semibold tabular-nums text-good">{projected}%</span>
        </div>
      </div>
      <div className="relative h-3 rounded-full bg-white/[0.05] overflow-hidden">
        {/* projected (background, fades) */}
        <div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-good/30 to-good/60 transition-all"
          style={{ width: `${projected}%` }}
        />
        {/* current (foreground, solid) */}
        <div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-warn to-warn/70 transition-all"
          style={{ width: `${current}%` }}
        />
        {/* projected end marker */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-good"
          style={{ left: `${projected}%` }}
        />
      </div>
      <div className="text-[11px] text-white/50">
        Closing every blocker lifts you{" "}
        <span className="font-semibold text-good">+{projected - current}pp</span> on this route.
      </div>
    </div>
  );
}

function BlockerList({ missing, barriers }: { missing: string[]; barriers: Barrier[] }) {
  return (
    <div className="rounded-2xl border border-warn/30 bg-warn/[0.05] p-4 space-y-3">
      <div className="text-xs uppercase tracking-widest text-warn">What's blocking you</div>

      {missing.length === 0 && barriers.length === 0 && (
        <div className="text-sm text-white/60">Nothing blocking — you're route-ready.</div>
      )}

      {missing.length > 0 && (
        <div>
          <div className="text-[11px] uppercase tracking-widest text-white/45 mb-1.5">Missing skills</div>
          <ul className="space-y-1.5">
            {missing.map((s, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <span className="size-4 rounded-full bg-warn/20 text-warn flex items-center justify-center text-[10px] font-bold">
                  ✕
                </span>
                <span className="text-white/85">{s}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {barriers.length > 0 && (
        <div>
          <div className="text-[11px] uppercase tracking-widest text-white/45 mb-1.5">Real-world barriers</div>
          <ul className="space-y-1.5">
            {barriers.slice(0, 4).map((b, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span
                  className={
                    "shrink-0 size-4 rounded-full flex items-center justify-center text-[10px] font-bold mt-0.5 " +
                    (b.severity === "high"
                      ? "bg-danger/20 text-danger"
                      : b.severity === "med"
                      ? "bg-warn/20 text-warn"
                      : "bg-good/20 text-good")
                  }
                >
                  !
                </span>
                <span>
                  <span className="text-white/85 font-medium capitalize">{b.code}</span>
                  {b.note && <span className="text-white/60"> · {b.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function UnlockPlan({ steps, projected, current }: { steps: string[]; projected: number; current: number }) {
  const [done, setDone] = useState<Set<number>>(new Set());
  const liftPerStep = steps.length ? Math.round((projected - current) / steps.length) : 0;
  const earnedLift = Array.from(done).length * liftPerStep;
  const liveProjection = Math.min(98, current + earnedLift);

  return (
    <div className="rounded-2xl border border-good/30 bg-good/[0.05] p-4 space-y-3">
      <div className="text-xs uppercase tracking-widest text-good">Fastest unlock</div>

      {steps.length === 0 ? (
        <div className="text-sm text-white/60">No bridge steps suggested. You're ready to apply.</div>
      ) : (
        <>
          <ul className="space-y-2">
            {steps.map((s, i) => {
              const checked = done.has(i);
              return (
                <li
                  key={i}
                  className="flex items-start gap-2.5 cursor-pointer text-sm"
                  onClick={() =>
                    setDone((prev) => {
                      const n = new Set(prev);
                      if (n.has(i)) n.delete(i);
                      else n.add(i);
                      return n;
                    })
                  }
                >
                  <span
                    className={
                      "shrink-0 size-5 rounded-md flex items-center justify-center mt-0.5 transition border " +
                      (checked
                        ? "bg-good text-black border-good"
                        : "bg-white/[0.04] text-white/40 border-white/15")
                    }
                  >
                    {checked ? "✓" : i + 1}
                  </span>
                  <span className={checked ? "text-white/55 line-through" : "text-white/90"}>{s}</span>
                </li>
              );
            })}
          </ul>

          <div className="mt-2 rounded-xl border border-white/10 bg-black/20 p-2.5 text-xs flex items-center justify-between">
            <span className="text-white/55">Live projection</span>
            <span className="font-semibold">
              <span className="text-warn">{current}%</span>
              <span className="mx-1.5 text-white/40">→</span>
              <span className="text-good">{liveProjection}%</span>
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function severityRank(s?: string) {
  return s === "high" ? 3 : s === "med" ? 2 : s === "low" ? 1 : 0;
}
