"use client";

import { useMemo, useState } from "react";
import type { HeatmapRow } from "../lib/api";

const METRICS: { key: keyof HeatmapRow["indices"]; label: string; high: "good" | "bad" }[] = [
  { key: "human_potential_unlock_score", label: "Human Potential Unlock", high: "good" },
  { key: "opportunity_gap_index", label: "Opportunity Gap Index", high: "bad" },
  { key: "talent_waste_index", label: "Talent Waste Index", high: "bad" },
  { key: "youth_friction_score", label: "Youth Friction", high: "bad" },
  { key: "skill_to_economy_conversion", label: "Skill→Economy Conversion", high: "good" },
  { key: "regional_equity_score", label: "Regional Equity", high: "good" },
  { key: "automation_risk", label: "Automation Risk", high: "bad" },
  { key: "employer_absorption", label: "Employer Absorption", high: "good" },
];

export function Heatmap({ rows, onSelect }: { rows: HeatmapRow[]; onSelect?: (r: HeatmapRow) => void }) {
  const [metric, setMetric] = useState<typeof METRICS[number]>(METRICS[1]); // OGI default

  const colorFor = (v: number) => {
    // 0-100 -> color. If high is "bad", red is high. If high is "good", green is high.
    const norm = Math.max(0, Math.min(100, v)) / 100;
    const score = metric.high === "bad" ? norm : 1 - norm;
    // green -> yellow -> red gradient
    const hue = 130 - score * 130; // 130 (green) to 0 (red)
    return `hsl(${hue}, 75%, 45%)`;
  };

  const sorted = useMemo(
    () => [...rows].sort((a, b) => b.indices[metric.key] - a.indices[metric.key]),
    [rows, metric]
  );

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div className="text-sm uppercase tracking-widest text-white/40">Opportunity Heatmap</div>
        <select
          className="select max-w-xs"
          value={metric.key}
          onChange={(e) => setMetric(METRICS.find((m) => m.key === e.target.value) || METRICS[0])}
        >
          {METRICS.map((m) => (
            <option key={m.key} value={m.key}>{m.label}</option>
          ))}
        </select>
      </div>

      <div className="grid md:grid-cols-3 gap-3">
        {sorted.map((r) => {
          const v = r.indices[metric.key];
          return (
            <button
              key={r.region_id}
              onClick={() => onSelect?.(r)}
              className="text-left rounded-2xl border border-white/10 p-4 transition hover:border-accent/40"
              style={{ background: `linear-gradient(135deg, ${colorFor(v)}33, transparent)` }}
            >
              <div className="text-xs text-white/50">{r.state} · {r.country}</div>
              <div className="text-lg font-medium">{r.district}</div>
              <div className="mt-3 flex items-baseline gap-2">
                <div className="metric" style={{ color: colorFor(v) }}>{v}</div>
                <div className="text-xs text-white/50">{metric.label}</div>
              </div>
              <div className="mt-2 text-xs text-white/60">
                {r.youth_population.toLocaleString()} youth · {r.mapped_youth} mapped
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
