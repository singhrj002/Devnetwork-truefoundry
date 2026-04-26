"use client";

import { useMemo, useState } from "react";
import type { HeatmapRow } from "../lib/api";

const METRICS: { key: keyof HeatmapRow["indices"]; label: string; high: "good" | "bad" }[] = [
  { key: "opportunity_gap_index", label: "Opportunity Gap", high: "bad" },
  { key: "talent_waste_index", label: "Talent Waste", high: "bad" },
  { key: "youth_friction_score", label: "Youth Friction", high: "bad" },
  { key: "human_potential_unlock_score", label: "Human Potential Unlock", high: "good" },
  { key: "skill_to_economy_conversion", label: "Skill→Economy Conversion", high: "good" },
  { key: "regional_equity_score", label: "Regional Equity", high: "good" },
  { key: "employer_absorption", label: "Employer Absorption", high: "good" },
  { key: "automation_risk", label: "Automation Risk", high: "bad" },
];

// Equirectangular projection bounds (clamped to populated latitudes for screen efficiency).
const W = 1000;
const H = 480;
const LNG_MIN = -170;
const LNG_MAX = 180;
const LAT_MIN = -55;
const LAT_MAX = 78;

const project = (lng: number, lat: number) => ({
  x: ((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * W,
  y: ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * H,
});

// Simplified continent silhouettes — hand-drawn polygons in lng/lat space.
// Aim is recognisable shapes, not cartographic accuracy.
const CONTINENTS: { name: string; points: [number, number][] }[] = [
  {
    name: "North America",
    points: [
      [-168, 66], [-156, 71], [-140, 70], [-128, 70], [-95, 78], [-65, 78],
      [-55, 70], [-52, 60], [-58, 47], [-65, 44], [-70, 41], [-74, 39],
      [-78, 35], [-80, 32], [-83, 30], [-85, 30], [-90, 29], [-94, 29],
      [-97, 26], [-98, 26], [-104, 22], [-110, 23], [-115, 30], [-118, 33],
      [-122, 38], [-124, 42], [-130, 53], [-138, 58], [-152, 60], [-165, 62],
    ],
  },
  {
    name: "South America",
    points: [
      [-78, 12], [-72, 12], [-62, 9], [-58, 7], [-50, 0], [-45, -2],
      [-38, -8], [-35, -10], [-37, -22], [-43, -23], [-48, -28], [-58, -34],
      [-62, -40], [-68, -50], [-72, -54], [-75, -45], [-72, -32], [-72, -18],
      [-78, -6], [-80, 0], [-79, 8],
    ],
  },
  {
    name: "Europe",
    points: [
      [-9, 38], [-3, 36], [3, 37], [9, 38], [15, 38], [22, 36], [27, 36],
      [30, 41], [40, 42], [40, 50], [42, 60], [38, 64], [32, 70], [25, 71],
      [12, 65], [8, 60], [5, 60], [-2, 58], [-5, 56], [-8, 54], [-10, 50],
      [-9, 44],
    ],
  },
  {
    name: "Africa",
    points: [
      [-17, 14], [-15, 22], [-9, 30], [-2, 35], [10, 36], [22, 32], [32, 31],
      [34, 30], [37, 22], [42, 15], [48, 11], [51, 10], [50, 4], [42, -1],
      [40, -8], [40, -16], [36, -22], [32, -28], [25, -34], [18, -34],
      [12, -22], [8, -10], [9, -2], [4, 5], [-7, 4], [-13, 8],
    ],
  },
  {
    name: "Asia",
    points: [
      [40, 50], [46, 55], [55, 65], [70, 73], [90, 75], [110, 76], [130, 73],
      [140, 70], [150, 65], [155, 58], [148, 50], [140, 45], [136, 35],
      [127, 35], [122, 30], [120, 22], [110, 18], [108, 12], [105, 11],
      [100, 13], [98, 9], [98, 4], [104, -3], [113, -2], [120, 5], [125, 7],
      [120, 22], [110, 28], [98, 32], [88, 27], [80, 22], [73, 22],
      [70, 28], [65, 30], [55, 27], [48, 30], [42, 38],
    ],
  },
  {
    name: "Australia",
    points: [
      [114, -22], [122, -19], [130, -12], [138, -12], [144, -10], [148, -19],
      [153, -25], [150, -34], [144, -38], [138, -36], [129, -32], [118, -34],
      [115, -28],
    ],
  },
  {
    name: "United Kingdom",
    points: [
      [-5, 50], [-3, 50], [0, 51], [1, 53], [-1, 55], [-3, 58], [-5, 58], [-6, 55], [-5, 52],
    ],
  },
  {
    name: "Madagascar",
    points: [
      [43, -25], [46, -23], [49, -16], [50, -12], [48, -14], [46, -22], [44, -25],
    ],
  },
  {
    name: "Japan",
    points: [
      [131, 32], [134, 33], [138, 35], [141, 38], [142, 42], [140, 45], [137, 41], [134, 36], [131, 33],
    ],
  },
];

const continentPath = (points: [number, number][]) => {
  const projected = points.map(([lng, lat]) => project(lng, lat));
  return (
    "M " +
    projected.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L ") +
    " Z"
  );
};

const colorFor = (v: number, mode: "good" | "bad") => {
  const norm = Math.max(0, Math.min(100, v)) / 100;
  const score = mode === "bad" ? norm : 1 - norm;
  const hue = 130 - score * 130;
  return `hsl(${hue}, 75%, 50%)`;
};

const radiusFor = (population: number) =>
  6 + Math.sqrt(Math.max(population, 1) / 12000);

export function WorldMap({
  rows,
  onSelect,
  selectedId,
}: {
  rows: HeatmapRow[];
  onSelect?: (r: HeatmapRow) => void;
  selectedId?: number | null;
}) {
  const [metric, setMetric] = useState<typeof METRICS[number]>(METRICS[0]);
  const [hover, setHover] = useState<HeatmapRow | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);

  const sorted = useMemo(
    () => [...rows].sort((a, b) => radiusFor(b.youth_population) - radiusFor(a.youth_population)),
    [rows]
  );

  const continentPaths = useMemo(
    () => CONTINENTS.map((c) => ({ name: c.name, d: continentPath(c.points) })),
    []
  );

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div>
          <div className="text-sm uppercase tracking-widest text-white/40">World Opportunity Map</div>
          <div className="text-xs text-white/50 mt-0.5">
            Bubble size = youth population · color = selected metric
          </div>
        </div>
        <select
          className="select max-w-xs"
          value={metric.key}
          onChange={(e) =>
            setMetric(METRICS.find((m) => m.key === e.target.value) || METRICS[0])
          }
        >
          {METRICS.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto rounded-2xl"
          style={{ background: "linear-gradient(180deg, rgba(40,80,140,0.18), rgba(20,30,55,0.4))" }}
        >
          {/* Latitude grid */}
          {[-40, -20, 0, 20, 40, 60].map((lat) => {
            const y = project(0, lat).y;
            return (
              <line
                key={`lat${lat}`}
                x1={0}
                y1={y}
                x2={W}
                y2={y}
                stroke="rgba(255,255,255,0.05)"
                strokeWidth={1}
                strokeDasharray={lat === 0 ? "0" : "3 6"}
              />
            );
          })}
          {/* Longitude grid */}
          {[-120, -60, 0, 60, 120].map((lng) => {
            const x = project(lng, 0).x;
            return (
              <line
                key={`lng${lng}`}
                x1={x}
                y1={0}
                x2={x}
                y2={H}
                stroke="rgba(255,255,255,0.05)"
                strokeWidth={1}
                strokeDasharray="3 6"
              />
            );
          })}

          {/* Continent silhouettes */}
          {continentPaths.map((c) => (
            <path
              key={c.name}
              d={c.d}
              fill="rgba(255,255,255,0.06)"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth={1}
              strokeLinejoin="round"
            />
          ))}

          {/* Markers */}
          {sorted.map((r) => {
            const p = project(r.lng, r.lat);
            const v = r.indices[metric.key];
            const radius = radiusFor(r.youth_population);
            const isSelected = selectedId === r.region_id;
            return (
              <g
                key={r.region_id}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => {
                  setHover(r);
                  setHoverPos({ x: p.x, y: p.y });
                }}
                onMouseLeave={() => setHover(null)}
                onClick={() => onSelect?.(r)}
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={radius + 6}
                  fill={colorFor(v, metric.high)}
                  opacity={0.18}
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={radius}
                  fill={colorFor(v, metric.high)}
                  opacity={0.85}
                  stroke={isSelected ? "white" : "rgba(255,255,255,0.5)"}
                  strokeWidth={isSelected ? 2.5 : 1}
                />
                <text
                  x={p.x}
                  y={p.y - radius - 6}
                  textAnchor="middle"
                  fontSize={11}
                  fill="white"
                  style={{ fontWeight: isSelected ? 600 : 400, pointerEvents: "none" }}
                >
                  {r.district}
                </text>
                <text
                  x={p.x}
                  y={p.y + 3.5}
                  textAnchor="middle"
                  fontSize={10}
                  fill="rgba(0,0,0,0.7)"
                  style={{ pointerEvents: "none", fontWeight: 600 }}
                >
                  {v}
                </text>
              </g>
            );
          })}
        </svg>

        {hover && hoverPos && (
          <div
            className="absolute pointer-events-none rounded-xl border border-white/15 bg-black/85 px-3 py-2 text-xs shadow-lg"
            style={{
              left: `${(hoverPos.x / W) * 100}%`,
              top: `${(hoverPos.y / H) * 100}%`,
              transform: "translate(-50%, calc(-100% - 18px))",
              minWidth: 200,
            }}
          >
            <div className="font-semibold text-sm">{hover.district}</div>
            <div className="text-white/60">
              {hover.state} · {hover.country}
            </div>
            <div className="mt-1.5 text-white/80">
              {metric.label}:{" "}
              <span className="font-semibold" style={{ color: colorFor(hover.indices[metric.key], metric.high) }}>
                {hover.indices[metric.key]}
              </span>
            </div>
            <div className="text-white/60 mt-0.5">
              {hover.youth_population.toLocaleString()} youth · {hover.mapped_youth} mapped
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="mt-4 flex items-center gap-4 text-xs text-white/60 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-white/40 uppercase tracking-widest">Color</span>
          <div className="flex items-center gap-1">
            <span className="size-2.5 rounded-full" style={{ background: colorFor(10, metric.high) }} />
            <span>{metric.high === "bad" ? "low (good)" : "low"}</span>
          </div>
          <div className="h-1.5 w-32 rounded-full"
            style={{ background: "linear-gradient(90deg, hsl(130,75%,50%), hsl(60,75%,50%), hsl(0,75%,50%))" }} />
          <div className="flex items-center gap-1">
            <span>{metric.high === "bad" ? "high (bad)" : "high"}</span>
            <span className="size-2.5 rounded-full" style={{ background: colorFor(95, metric.high) }} />
          </div>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-white/40 uppercase tracking-widest">Size</span>
          <span>youth population</span>
        </div>
      </div>
    </div>
  );
}
