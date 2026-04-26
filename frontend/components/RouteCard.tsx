"use client";

const RISK_COLOR: Record<string, string> = {
  low: "bg-good/15 text-good border-good/30",
  "low-medium": "bg-good/15 text-good border-good/30",
  medium: "bg-warn/15 text-warn border-warn/30",
  "medium-high": "bg-warn/15 text-warn border-warn/30",
  high: "bg-danger/15 text-danger border-danger/30",
};

const ROUTE_LABELS = ["Fastest to Income", "Balanced", "Growth"];

export function RouteCard({ route, index }: { route: any; index: number }) {
  const r = RISK_COLOR[(route.automation_risk || "").toLowerCase()] || "bg-white/5 text-white border-white/10";
  return (
    <div className="card relative overflow-hidden">
      <div className="absolute top-3 right-3 text-[10px] uppercase tracking-widest text-white/40">
        {ROUTE_LABELS[index] || `Route ${index + 1}`}
      </div>
      <div className="text-xs text-white/40 mb-1">{route.sector}</div>
      <h3 className="text-lg font-semibold tracking-tight">{route.title}</h3>
      <p className="text-sm text-white/70 mt-2">{route.why}</p>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <Metric label="Skill match" value={`${Math.round((route.skill_match || 0) * 100)}%`} />
        <Metric label="Time to income" value={`${route.time_to_income_days}d`} />
        <Metric label="Income" value={`${route.expected_income_min.toLocaleString()}–${route.expected_income_max.toLocaleString()}`} />
        <Metric label="Cost" value={`${route.cost.toLocaleString()}`} />
        <Metric label="Distance" value={`${route.distance_km} km`} />
        <Metric label="Confidence" value={`${Math.round((route.confidence || 0) * 100)}%`} />
      </div>

      <div className={`mt-4 inline-flex items-center rounded-full border px-2.5 py-1 text-xs ${r}`}>
        Automation risk: {route.automation_risk}
      </div>

      {Array.isArray(route.missing_skills) && route.missing_skills.length > 0 && (
        <div className="mt-4">
          <div className="text-xs uppercase text-white/40 mb-1.5">Missing skills</div>
          <div className="flex flex-wrap gap-1.5">
            {route.missing_skills.map((s: string, i: number) => (
              <span key={i} className="tag">{s}</span>
            ))}
          </div>
        </div>
      )}

      {Array.isArray(route.bridge_steps) && route.bridge_steps.length > 0 && (
        <div className="mt-4">
          <div className="text-xs uppercase text-white/40 mb-1.5">Bridge plan</div>
          <ol className="text-sm space-y-1 list-decimal list-inside text-white/80">
            {route.bridge_steps.map((s: string, i: number) => <li key={i}>{s}</li>)}
          </ol>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-widest text-white/40">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
