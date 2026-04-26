"use client";

import { useMemo } from "react";

type SkillRow = { skill: string; demand: number; supply: number; gap: number; coverage: number };
type Industry = { industry: string; openings: number; employer_count: number; color: string };

export function SkillDemandPanel({
  topDemand,
  topGaps,
  industries,
  totals,
  selectedSkill,
  onSelectSkill,
}: {
  topDemand: SkillRow[];
  topGaps: SkillRow[];
  industries: Industry[];
  totals: { open_positions: number; active_employers: number; skills_tracked: number; mapped_youth: number };
  selectedSkill: string | null;
  onSelectSkill: (s: string | null) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KPI label="Open positions" value={totals.open_positions.toLocaleString()} tone="accent" />
        <KPI label="Active employers" value={totals.active_employers} />
        <KPI label="Skills tracked" value={totals.skills_tracked} />
        <KPI label="Mapped youth (supply)" value={totals.mapped_youth} tone="good" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <DemandSupplyChart
          title="Most demanded skills"
          subtitle="Demand bars (purple) vs supply bars (green)"
          rows={topDemand}
          selectedSkill={selectedSkill}
          onSelectSkill={onSelectSkill}
        />
        <GapChart
          title="Largest skill gaps"
          subtitle="Demand minus supply — focus interventions here"
          rows={topGaps}
          selectedSkill={selectedSkill}
          onSelectSkill={onSelectSkill}
        />
      </div>

      <IndustryStrip industries={industries} />
    </div>
  );
}

function KPI({ label, value, tone }: { label: string; value: any; tone?: string }) {
  const cls = tone === "accent" ? "text-accent" : tone === "good" ? "text-good" : "text-white";
  return (
    <div className="card text-center">
      <div className={"metric " + cls}>{value}</div>
      <div className="text-xs muted mt-1">{label}</div>
    </div>
  );
}

function DemandSupplyChart({
  title,
  subtitle,
  rows,
  selectedSkill,
  onSelectSkill,
}: {
  title: string;
  subtitle: string;
  rows: SkillRow[];
  selectedSkill: string | null;
  onSelectSkill: (s: string | null) => void;
}) {
  const max = useMemo(
    () => rows.reduce((m, r) => Math.max(m, r.demand, r.supply), 1),
    [rows]
  );
  return (
    <div className="card space-y-4">
      <div>
        <div className="text-sm uppercase tracking-widest text-white/40">{title}</div>
        <div className="text-xs text-white/55 mt-0.5">{subtitle}</div>
      </div>
      <ul className="space-y-2.5">
        {rows.map((r) => {
          const dPct = (r.demand / max) * 100;
          const sPct = (r.supply / max) * 100;
          const isSel = selectedSkill === r.skill;
          return (
            <li
              key={r.skill}
              className={
                "rounded-xl border p-2.5 cursor-pointer transition " +
                (isSel
                  ? "border-accent/60 bg-accent/[0.05]"
                  : "border-white/10 bg-white/[0.02] hover:border-white/20")
              }
              onClick={() => onSelectSkill(isSel ? null : r.skill)}
            >
              <div className="flex items-baseline justify-between gap-2">
                <div className={"text-sm font-medium " + (isSel ? "text-accent" : "text-white/90")}>
                  {r.skill}
                </div>
                <div className="text-[11px] text-white/55">
                  D <b className="text-accent">{r.demand}</b> / S{" "}
                  <b className="text-good">{r.supply}</b> · cov{" "}
                  <b className={r.coverage < 0.25 ? "text-danger" : r.coverage < 0.5 ? "text-warn" : "text-good"}>
                    {Math.round(r.coverage * 100)}%
                  </b>
                </div>
              </div>
              <div className="mt-1.5 space-y-1">
                <Bar value={dPct} color="bg-accent" />
                <Bar value={sPct} color="bg-good" />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function GapChart({
  title,
  subtitle,
  rows,
  selectedSkill,
  onSelectSkill,
}: {
  title: string;
  subtitle: string;
  rows: SkillRow[];
  selectedSkill: string | null;
  onSelectSkill: (s: string | null) => void;
}) {
  const max = useMemo(() => rows.reduce((m, r) => Math.max(m, r.gap), 1), [rows]);
  return (
    <div className="card space-y-4">
      <div>
        <div className="text-sm uppercase tracking-widest text-warn">{title}</div>
        <div className="text-xs text-white/55 mt-0.5">{subtitle}</div>
      </div>
      <ul className="space-y-2.5">
        {rows.map((r) => {
          const pct = (r.gap / max) * 100;
          const isSel = selectedSkill === r.skill;
          return (
            <li
              key={r.skill}
              className={
                "rounded-xl border p-2.5 cursor-pointer transition " +
                (isSel
                  ? "border-warn/60 bg-warn/[0.06]"
                  : "border-white/10 bg-white/[0.02] hover:border-white/20")
              }
              onClick={() => onSelectSkill(isSel ? null : r.skill)}
            >
              <div className="flex items-baseline justify-between gap-2">
                <div className={"text-sm font-medium " + (isSel ? "text-warn" : "text-white/90")}>
                  {r.skill}
                </div>
                <div className="text-[11px] text-white/55">
                  Gap <b className="text-danger">{r.gap}</b> · supply {r.supply}
                </div>
              </div>
              <div className="mt-1.5">
                <Bar value={pct} color="bg-gradient-to-r from-warn to-danger" />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <div className="relative h-2 rounded-full bg-white/[0.05] overflow-hidden">
      <div
        className={"absolute inset-y-0 left-0 transition-all " + color}
        style={{ width: `${Math.max(2, Math.min(100, value))}%` }}
      />
    </div>
  );
}

function IndustryStrip({ industries }: { industries: Industry[] }) {
  const total = useMemo(
    () => industries.reduce((s, i) => s + i.openings, 0) || 1,
    [industries]
  );
  return (
    <div className="card space-y-3">
      <div>
        <div className="text-sm uppercase tracking-widest text-white/40">
          Demand by industry
        </div>
        <div className="text-xs text-white/55 mt-0.5">
          Total openings split across {industries.length} industries
        </div>
      </div>
      <div className="flex h-3 rounded-full overflow-hidden border border-white/10">
        {industries.map((ind) => (
          <div
            key={ind.industry}
            style={{
              width: `${(ind.openings / total) * 100}%`,
              background: ind.color,
            }}
            title={`${ind.industry}: ${ind.openings} openings`}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1.5 text-xs">
        {industries.slice(0, 12).map((ind) => (
          <div key={ind.industry} className="flex items-center gap-2">
            <span className="size-2 rounded-full shrink-0" style={{ background: ind.color }} />
            <span className="truncate text-white/85">{ind.industry}</span>
            <span className="ml-auto text-white/50">{ind.openings}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
