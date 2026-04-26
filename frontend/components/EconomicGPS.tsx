"use client";

import { useMemo, useState } from "react";

type Route = {
  title: string;
  sector?: string;
  skill_match?: number;
  time_to_income_days?: number;
  expected_income_min?: number;
  expected_income_max?: number;
  cost?: number;
  distance_km?: number;
  automation_risk?: string;
  confidence?: number;
  missing_skills?: string[];
  bridge_steps?: string[];
  why?: string;
};

const RISK_RANK: Record<string, number> = {
  low: 0,
  "low-medium": 1,
  medium: 2,
  "medium-high": 3,
  high: 4,
};

const ROUTE_LANES = [
  {
    key: "fastest",
    icon: "🚀",
    name: "Fastest Income",
    color: "text-accent",
    border: "border-accent/40",
    bg: "from-accent/15 to-transparent",
    pick: (rs: Route[]) => [...rs].sort((a, b) => (a.time_to_income_days ?? 999) - (b.time_to_income_days ?? 999))[0],
    sub: "Lowest time to first paycheque",
  },
  {
    key: "growth",
    icon: "🌱",
    name: "Highest Growth",
    color: "text-accent2",
    border: "border-accent2/40",
    bg: "from-accent2/15 to-transparent",
    pick: (rs: Route[]) =>
      [...rs].sort((a, b) => (b.expected_income_max ?? 0) - (a.expected_income_max ?? 0))[0],
    sub: "Highest income ceiling",
  },
  {
    key: "safe",
    icon: "🛟",
    name: "Local Safe Route",
    color: "text-good",
    border: "border-good/40",
    bg: "from-good/15 to-transparent",
    pick: (rs: Route[]) => {
      // safe = low automation risk + closest distance
      return [...rs].sort((a, b) => {
        const ra = RISK_RANK[(a.automation_risk || "medium").toLowerCase()] ?? 2;
        const rb = RISK_RANK[(b.automation_risk || "medium").toLowerCase()] ?? 2;
        if (ra !== rb) return ra - rb;
        return (a.distance_km ?? 999) - (b.distance_km ?? 999);
      })[0];
    },
    sub: "Lowest automation risk · closest commute",
  },
];

export function EconomicGPS({ routes, currency = "INR" }: { routes: Route[]; currency?: string }) {
  const lanes = useMemo(() => buildLanes(routes), [routes]);
  if (!routes || routes.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4">
      <div className="flex items-baseline justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest text-white/40">Economic GPS</div>
          <h2 className="text-2xl font-semibold tracking-tight mt-1">Three routes to income.</h2>
          <p className="text-sm text-white/60 mt-1">
            Like Google Maps, but for your career. Pick the route that fits your life.
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        {lanes.map((lane) =>
          lane.route ? (
            <RouteLane key={lane.key} lane={lane} route={lane.route} currency={currency} />
          ) : (
            <EmptyLane key={lane.key} lane={lane} />
          )
        )}
      </div>
    </section>
  );
}

function buildLanes(routes: Route[]) {
  // Pick distinct lanes; fall back gracefully if only 1-2 routes exist.
  const used = new Set<Route>();
  return ROUTE_LANES.map((lane) => {
    const candidates = routes.filter((r) => !used.has(r));
    const pick = lane.pick(candidates) || lane.pick(routes) || null;
    if (pick) used.add(pick);
    return { ...lane, route: pick };
  });
}

function RouteLane({ lane, route, currency }: { lane: typeof ROUTE_LANES[number]; route: Route; currency: string }) {
  const [open, setOpen] = useState(false);
  const fmt = currencyFormatter(currency);
  const matchPct = Math.round((route.skill_match ?? 0) * 100);
  const tone =
    matchPct >= 80 ? "text-good" : matchPct >= 60 ? "text-accent" : matchPct >= 40 ? "text-warn" : "text-danger";

  return (
    <div
      className={
        "rounded-2xl border bg-gradient-to-br " +
        lane.border +
        " " +
        lane.bg +
        " p-5 flex flex-col"
      }
    >
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="text-2xl">{lane.icon}</div>
          <div>
            <div className={"text-xs uppercase tracking-widest " + lane.color}>{lane.name}</div>
            <div className="text-[11px] text-white/55 mt-0.5">{lane.sub}</div>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-1">
        <div className="text-[11px] text-white/45">{route.sector}</div>
        <div className="text-lg font-semibold tracking-tight">{route.title}</div>
      </div>

      {route.why && <p className="text-sm text-white/70 mt-2 leading-relaxed">{route.why}</p>}

      {/* Hero stats */}
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Stat
          label="Match"
          big={`${matchPct}%`}
          tone={tone}
        />
        <Stat label="Time" big={`${route.time_to_income_days ?? "—"}d`} />
        <Stat
          label="Income"
          big={
            route.expected_income_max
              ? `${fmt(route.expected_income_min || 0)}–${fmt(route.expected_income_max)}`
              : "—"
          }
          small
        />
      </div>

      {/* Compact metrics */}
      <div className="mt-3 flex items-center gap-3 text-xs text-white/65 flex-wrap">
        {route.distance_km != null && <Chip>📍 {route.distance_km} km</Chip>}
        {route.cost != null && <Chip>💸 {fmt(route.cost)} bridge cost</Chip>}
        {route.automation_risk && <Chip>🤖 {route.automation_risk}</Chip>}
        {route.confidence != null && <Chip>✓ {Math.round(route.confidence * 100)}% confidence</Chip>}
      </div>

      {Array.isArray(route.missing_skills) && route.missing_skills.length > 0 && (
        <div className="mt-3">
          <div className="text-[11px] uppercase tracking-widest text-white/40 mb-1">
            Missing — close these to unlock
          </div>
          <div className="flex flex-wrap gap-1.5">
            {route.missing_skills.slice(0, 4).map((s, i) => (
              <span key={i} className="tag bg-warn/10 border-warn/30 text-warn !text-[11px]">
                {s}
              </span>
            ))}
            {route.missing_skills.length > 4 && (
              <span className="text-[11px] text-white/50">+{route.missing_skills.length - 4} more</span>
            )}
          </div>
        </div>
      )}

      {Array.isArray(route.bridge_steps) && route.bridge_steps.length > 0 && (
        <div className="mt-auto pt-4">
          <button className="btn-ghost w-full justify-center" onClick={() => setOpen((o) => !o)}>
            {open ? "Hide" : "Show"} bridge plan ({route.bridge_steps.length} steps)
          </button>
          {open && (
            <ol className="mt-3 space-y-1.5 text-sm text-white/85 list-decimal list-inside">
              {route.bridge_steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

function EmptyLane({ lane }: { lane: typeof ROUTE_LANES[number] }) {
  return (
    <div className={"rounded-2xl border " + lane.border + " p-5 text-white/55 flex flex-col items-start gap-2 opacity-70"}>
      <div className="flex items-center gap-2.5">
        <div className="text-2xl">{lane.icon}</div>
        <div>
          <div className={"text-xs uppercase tracking-widest " + lane.color}>{lane.name}</div>
          <div className="text-[11px] text-white/55 mt-0.5">{lane.sub}</div>
        </div>
      </div>
      <div className="text-sm">No matching route yet — run the agent council to generate routes.</div>
    </div>
  );
}

function Stat({ label, big, tone, small }: { label: string; big: string; tone?: string; small?: boolean }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] py-2">
      <div className="text-[10px] uppercase tracking-widest text-white/40">{label}</div>
      <div className={(small ? "text-xs " : "text-lg ") + "font-semibold mt-0.5 " + (tone || "")}>
        {big}
      </div>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1">
      {children}
    </span>
  );
}

function currencyFormatter(currency: string): (n: number) => string {
  const symbol = currency === "INR" ? "₹" : currency === "KES" ? "KSh " : currency === "GBP" ? "£" : "$";
  return (n: number) => {
    if (!n) return `${symbol}0`;
    if (n >= 100000) return `${symbol}${Math.round(n / 1000)}k`;
    if (n >= 1000) return `${symbol}${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
    return `${symbol}${n}`;
  };
}
