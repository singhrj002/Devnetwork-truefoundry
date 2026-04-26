"use client";

import { useEffect, useMemo, useState } from "react";
import { api, HeatmapRow } from "../../lib/api";

type Youth = {
  id: number;
  name: string;
  age: number;
  region?: { district: string; country: string } | null;
  work_readiness: number;
  skill_dna?: { detected?: { skill: string }[] } | null;
};

export default function NGOPage() {
  const [rows, setRows] = useState<HeatmapRow[]>([]);
  const [youth, setYouth] = useState<Youth[]>([]);
  const [districtFilter, setDistrictFilter] = useState<string>("");

  useEffect(() => {
    api.heatmap().then(setRows).catch(() => {});
    api.youthList().then(setYouth).catch(() => {});
  }, []);

  const districts = useMemo(
    () => Array.from(new Set(rows.map((r) => r.district))).sort(),
    [rows]
  );

  const focused = useMemo(
    () => (districtFilter ? rows.find((r) => r.district === districtFilter) : null),
    [rows, districtFilter]
  );

  const cohort = useMemo(() => {
    if (!districtFilter) return youth.slice(0, 12);
    return youth.filter((y) => y.region?.district === districtFilter).slice(0, 12);
  }, [youth, districtFilter]);

  const aggregate = useMemo(() => aggregateSkills(cohort), [cohort]);

  return (
    <div className="space-y-8">
      <div>
        <span className="tag">NGO / Training provider</span>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight mt-3">
          Train what's actually needed.
        </h1>
        <p className="muted mt-2 max-w-2xl">
          Pick a district and see the live cohort, the skills they already have, the gaps to fill,
          and how your programs map to local employer demand.
        </p>
      </div>

      <div className="card flex items-center gap-3 flex-wrap">
        <select
          className="select max-w-xs"
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
        >
          <option value="">All districts</option>
          {districts.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        {focused && (
          <div className="text-sm text-white/70">
            <span className="text-white/40">Focused on</span>{" "}
            <span className="font-medium">{focused.district}, {focused.country}</span>
          </div>
        )}
      </div>

      {focused && (
        <div className="grid md:grid-cols-4 gap-4">
          <Stat label="Mapped youth" value={focused.mapped_youth} />
          <Stat label="Talent Waste Index" value={focused.indices.talent_waste_index} tone="warn" />
          <Stat label="Skill→Economy Conversion" value={`${focused.indices.skill_to_economy_conversion}%`} tone="good" />
          <Stat label="Training Capacity" value={Math.round((focused.metrics?.training_capacity ?? 0) * 100)} tone="accent" suffix="/100" />
        </div>
      )}

      <section className="grid lg:grid-cols-2 gap-6">
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm uppercase tracking-widest text-white/40">Cohort skills (top 10)</div>
            <div className="text-xs text-white/50">{cohort.length} youth</div>
          </div>
          {aggregate.top.length === 0 ? (
            <div className="muted text-sm">No mapped youth in this district yet.</div>
          ) : (
            <ul className="space-y-2 text-sm">
              {aggregate.top.map((s) => (
                <li key={s.label} className="flex items-center gap-3">
                  <div className="w-44 truncate text-white/85">{s.label}</div>
                  <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-accent" style={{ width: `${(s.count / aggregate.maxCount) * 100}%` }} />
                  </div>
                  <div className="text-xs text-white/50 w-8 text-right">{s.count}</div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm uppercase tracking-widest text-white/40">Local employer demand</div>
            {focused && <div className="text-xs text-white/50">from country pack</div>}
          </div>
          {focused?.metrics?.top_sectors?.length ? (
            <ul className="space-y-2 text-sm">
              {focused.metrics.top_sectors.map((s: string, i: number) => (
                <li key={i} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 flex items-center justify-between">
                  <span>{s}</span>
                  <span className="text-good text-xs">High demand</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="muted text-sm">Pick a district to see top sectors.</div>
          )}
          <div className="text-xs text-white/50 border-t border-white/10 pt-3">
            Tip: align your modules to these sectors. The placement-rate boost is typically 1.5–2x when courses match the local mix.
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="text-sm uppercase tracking-widest text-white/40">Recommended cohort ({cohort.length})</div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {cohort.map((y) => (
            <a key={y.id} href={`/youth/profile?id=${y.id}`} className="card hover:border-accent/40 transition">
              <div className="text-xs muted">{y.region?.district || "—"} · age {y.age}</div>
              <div className="text-base font-medium">{y.name}</div>
              <div className="text-sm mt-1">
                Readiness:{" "}
                <span className="font-semibold text-good">
                  {Math.round((y.work_readiness || 0) * 100)}%
                </span>
              </div>
              {(y.skill_dna?.detected || []).slice(0, 3).map((s, i) => (
                <span key={i} className="tag mr-1 mt-2">{s.skill}</span>
              ))}
            </a>
          ))}
          {cohort.length === 0 && (
            <div className="card text-white/60 text-sm">No youth found.</div>
          )}
        </div>
      </section>

      {focused && (
        <section className="card space-y-3">
          <div className="text-sm uppercase tracking-widest text-white/40">Curriculum alignment</div>
          <ul className="space-y-2 text-sm text-white/85">
            <li>· Add Excel + reporting basics (closes ~{Math.max(2, Math.round(focused.indices.youth_friction_score / 25))} skill gaps detected in this cohort)</li>
            <li>· Add a customer-handling simulation block — high local demand</li>
            <li>· Bridge module covering local language + employer email tone</li>
            <li>· Embed 2 proof tasks per learner (counts towards Skill Passport)</li>
          </ul>
        </section>
      )}
    </div>
  );
}

function aggregateSkills(youth: Youth[]) {
  const counts = new Map<string, number>();
  for (const y of youth) {
    const detected = y.skill_dna?.detected || [];
    for (const s of detected) {
      const key = (s.skill || "").trim();
      if (!key) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  const sorted = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([label, count]) => ({ label, count }));
  return {
    top: sorted,
    maxCount: sorted[0]?.count || 1,
  };
}

function Stat({ label, value, tone, suffix }: { label: string; value: any; tone?: string; suffix?: string }) {
  const cls =
    tone === "good" ? "text-good" : tone === "warn" ? "text-warn" : tone === "accent" ? "text-accent" : "";
  return (
    <div className="card text-center">
      <div className={"metric " + cls}>
        {value}
        {suffix && <span className="text-base text-white/40">{suffix}</span>}
      </div>
      <div className="text-xs muted mt-1">{label}</div>
    </div>
  );
}
