"use client";

import { useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Tooltip,
  Popup,
  ZoomControl,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { HeatmapRow } from "../lib/api";

type Employer = {
  id: number;
  name: string;
  industry: string;
  color: string;
  open_positions: number;
  skills: string[];
  trust_score: number;
  lat: number;
  lng: number;
  region: { id: number; district: string; country: string };
};

type RegionDemand = {
  region_id: number;
  district: string;
  country: string;
  lat: number;
  lng: number;
  total_demand: number;
  top_skill: string;
  top_skill_demand: number;
  skill_breakdown: { skill: string; demand: number }[];
};

type DemandData = {
  employers: Employer[];
  regions: RegionDemand[];
  top_gaps?: { skill: string; demand: number; supply: number; gap: number; coverage: number }[];
};

// Metrics from the heatmap indices
const INDEX_METRICS: {
  key: keyof HeatmapRow["indices"];
  label: string;
  high: "good" | "bad";
}[] = [
  { key: "opportunity_gap_index", label: "Opportunity Gap", high: "bad" },
  { key: "talent_waste_index", label: "Talent Waste", high: "bad" },
  { key: "youth_friction_score", label: "Youth Friction", high: "bad" },
  { key: "human_potential_unlock_score", label: "Human Potential Unlock", high: "good" },
  { key: "skill_to_economy_conversion", label: "Skill→Economy Conversion", high: "good" },
  { key: "regional_equity_score", label: "Regional Equity", high: "good" },
  { key: "employer_absorption", label: "Employer Absorption", high: "good" },
  { key: "automation_risk", label: "Automation Risk", high: "bad" },
];

// Demand-driven metrics (require demand data to compute per region)
const DEMAND_METRIC_KEYS = {
  total_demand: "total_demand",
  skill_gap: "skill_gap",
} as const;

type DemandMetricKey = keyof typeof DEMAND_METRIC_KEYS;

const DEMAND_METRICS: { key: DemandMetricKey; label: string; high: "good" | "bad" }[] = [
  { key: "total_demand", label: "Employer Demand (live openings)", high: "good" },
  { key: "skill_gap", label: "Skill-Gap Intensity", high: "bad" },
];

const colorFor = (norm01: number, mode: "good" | "bad") => {
  const score = mode === "bad" ? norm01 : 1 - norm01;
  const hue = 130 - score * 130;
  return `hsl(${hue}, 75%, 50%)`;
};

const radiusFor = (population: number) =>
  6 + Math.sqrt(Math.max(population, 1) / 12000);

function FlyToSelected({ selected }: { selected: HeatmapRow | null }) {
  const map = useMap();
  if (selected) {
    map.flyTo([selected.lat, selected.lng], Math.max(map.getZoom(), 5), {
      duration: 0.8,
    });
  }
  return null;
}

export default function WorldMapLeaflet({
  rows,
  onSelect,
  selectedId,
  demandData,
}: {
  rows: HeatmapRow[];
  onSelect?: (r: HeatmapRow) => void;
  selectedId?: number | null;
  demandData?: DemandData | null;
}) {
  type AnyMetric =
    | { kind: "index"; key: keyof HeatmapRow["indices"]; label: string; high: "good" | "bad" }
    | { kind: "demand"; key: DemandMetricKey; label: string; high: "good" | "bad" };

  const allMetrics: AnyMetric[] = useMemo(() => {
    const list: AnyMetric[] = INDEX_METRICS.map((m) => ({ kind: "index", ...m }));
    if (demandData?.regions?.length) {
      for (const m of DEMAND_METRICS) list.push({ kind: "demand", ...m });
    }
    return list;
  }, [demandData]);

  const [metric, setMetric] = useState<AnyMetric>(allMetrics[0]);
  const [showEmployers, setShowEmployers] = useState(true);
  const [showTalentWaste, setShowTalentWaste] = useState(true);

  // If demand data arrives later and we're using the default first option,
  // keep the metric in sync. (Otherwise leave the user's choice alone.)
  if (allMetrics[0] && metric.label !== allMetrics[0].label && metric.kind === "index" && metric.key !== INDEX_METRICS[0].key) {
    // no-op: respect user choice
  }

  // Build per-region demand lookup
  const demandByRegion = useMemo(() => {
    const m = new Map<number, RegionDemand>();
    for (const r of demandData?.regions || []) m.set(r.region_id, r);
    return m;
  }, [demandData]);

  // Per-region top gap (region's top demanded skill where coverage is poor)
  const gapByRegion = useMemo(() => {
    const out = new Map<number, { skill: string; demand: number; supply: number; gap: number; coverage: number }>();
    if (!demandData) return out;
    const supplyMap = new Map<string, number>();
    for (const g of demandData.top_gaps || []) supplyMap.set(g.skill, g.supply);
    for (const r of demandData.regions || []) {
      // Pick the worst-covered demanded skill in that region
      let worst: { skill: string; demand: number; supply: number; gap: number; coverage: number } | null = null;
      for (const sb of r.skill_breakdown) {
        const supply = supplyMap.get(sb.skill) ?? 0;
        const cov = sb.demand ? supply / sb.demand : 1;
        if (!worst || cov < worst.coverage) {
          worst = {
            skill: sb.skill,
            demand: sb.demand,
            supply,
            gap: Math.max(0, sb.demand - supply),
            coverage: cov,
          };
        }
      }
      if (worst) out.set(r.region_id, worst);
    }
    return out;
  }, [demandData]);

  // Pre-compute the maxima for normalising demand-driven metrics
  const maxDemand = useMemo(() => {
    let m = 1;
    for (const r of demandData?.regions || []) m = Math.max(m, r.total_demand);
    return m;
  }, [demandData]);

  const maxGap = useMemo(() => {
    let m = 1;
    for (const v of gapByRegion.values()) m = Math.max(m, v.gap);
    return m;
  }, [gapByRegion]);

  const valueForRow = (r: HeatmapRow): { v: number; norm: number; display: string | number } => {
    if (metric.kind === "index") {
      const v = r.indices[metric.key];
      return { v, norm: Math.max(0, Math.min(100, v)) / 100, display: v };
    }
    if (metric.key === "total_demand") {
      const d = demandByRegion.get(r.region_id);
      const v = d?.total_demand ?? 0;
      return { v, norm: Math.min(1, v / Math.max(maxDemand, 1)), display: v };
    }
    // skill_gap
    const g = gapByRegion.get(r.region_id);
    const v = g?.gap ?? 0;
    return { v, norm: Math.min(1, v / Math.max(maxGap, 1)), display: v };
  };

  const sorted = useMemo(
    () =>
      [...rows].sort(
        (a, b) => radiusFor(b.youth_population) - radiusFor(a.youth_population)
      ),
    [rows]
  );

  // -------- Talent-Waste heatmap intensity per region --------
  // Underserved = lots of youth / mapped supply but few employer openings.
  // Combines the seeded Talent Waste Index (skill density × low-access) with
  // the live demand shortfall, then normalises 0–1 across regions.
  const heatmap = useMemo(() => {
    if (!rows.length) return [] as { row: HeatmapRow; intensity: number; raw: number }[];
    const scored = rows.map((r) => {
      const m = (r.metrics || {}) as any;
      const youthPool = Number(m.youth_pool || r.youth_population || 0);
      const skillDensity = Number(m.skill_density || 0.5);
      const accessScore = Number(m.access_score || 0.5);
      const supplyPressure = (youthPool / 1000) * skillDensity * (1.5 - accessScore);
      const liveDemand = demandByRegion.get(r.region_id)?.total_demand ?? 0;
      const demandRelief = liveDemand * 1.6 + (m.employer_demand || 0) / 800;
      const raw = Math.max(0, supplyPressure - demandRelief);
      return { row: r, raw };
    });
    const maxRaw = scored.reduce((m, s) => Math.max(m, s.raw), 1);
    return scored.map(({ row, raw }) => ({
      row,
      raw,
      intensity: Math.min(1, raw / maxRaw),
    }));
  }, [rows, demandByRegion]);

  const selectedRow = useMemo(
    () => rows.find((r) => r.region_id === selectedId) || null,
    [rows, selectedId]
  );

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div>
          <div className="text-sm uppercase tracking-widest text-white/40">World Opportunity Map</div>
          <div className="text-xs text-white/50 mt-0.5">
            Bubble size = youth population · color = {metric.label.toLowerCase()}
            {showEmployers && demandData?.employers?.length ? " · live employer dots overlaid" : ""}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            className="select max-w-xs"
            value={metric.label}
            onChange={(e) => {
              const next = allMetrics.find((m) => m.label === e.target.value);
              if (next) setMetric(next);
            }}
          >
            <optgroup label="Region indices">
              {INDEX_METRICS.map((m) => (
                <option key={m.label} value={m.label}>
                  {m.label}
                </option>
              ))}
            </optgroup>
            {demandData?.regions?.length ? (
              <optgroup label="Live demand">
                {DEMAND_METRICS.map((m) => (
                  <option key={m.label} value={m.label}>
                    {m.label}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
          {demandData?.employers?.length ? (
            <button
              onClick={() => setShowEmployers((v) => !v)}
              className={
                "btn-ghost !py-1.5 !px-3 !text-xs " +
                (showEmployers ? "!border-accent/40" : "")
              }
            >
              {showEmployers ? "Hide employers" : "Show employers"}
            </button>
          ) : null}
          <button
            onClick={() => setShowTalentWaste((v) => !v)}
            className={
              "btn-ghost !py-1.5 !px-3 !text-xs " +
              (showTalentWaste ? "!border-danger/40 !text-danger" : "")
            }
          >
            {showTalentWaste ? "Hide talent waste" : "Talent waste 🔥"}
          </button>
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden border border-white/10" style={{ height: 540 }}>
        <MapContainer
          center={[20, 30]}
          zoom={2}
          minZoom={2}
          maxZoom={9}
          worldCopyJump
          scrollWheelZoom
          zoomControl={false}
          style={{ height: "100%", width: "100%", background: "#0b1220" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            subdomains="abcd"
            maxZoom={19}
          />
          <ZoomControl position="topright" />
          <FlyToSelected selected={selectedRow} />

          {/* Talent-waste red heatmap blobs (rendered first so other layers
              sit on top). Each blob is 4 stacked CircleMarkers with rising
              opacity to fake a soft gradient without an external lib. */}
          {showTalentWaste &&
            heatmap.flatMap(({ row: r, intensity }) => {
              if (intensity < 0.05) return [];
              const baseRadius = 30 + intensity * 110; // 30–140 px
              return [
                { mult: 1.0, opacity: 0.07 + intensity * 0.05 },
                { mult: 0.78, opacity: 0.10 + intensity * 0.08 },
                { mult: 0.55, opacity: 0.16 + intensity * 0.12 },
                { mult: 0.32, opacity: 0.24 + intensity * 0.18 },
              ].map((ring, i) => (
                <CircleMarker
                  key={`heat-${r.region_id}-${i}`}
                  center={[r.lat, r.lng]}
                  radius={baseRadius * ring.mult}
                  pathOptions={{
                    stroke: false,
                    fillColor: "#ef4444",
                    fillOpacity: ring.opacity,
                    interactive: false,
                  }}
                />
              ));
            })}

          {/* Region bubbles */}
          {sorted.map((r) => {
            const { v, norm, display } = valueForRow(r);
            const radius = radiusFor(r.youth_population);
            const color = colorFor(norm, metric.high);
            const isSelected = r.region_id === selectedId;
            const demand = demandByRegion.get(r.region_id);
            const gap = gapByRegion.get(r.region_id);
            return (
              <CircleMarker
                key={r.region_id}
                center={[r.lat, r.lng]}
                radius={radius}
                pathOptions={{
                  color: isSelected ? "#ffffff" : color,
                  weight: isSelected ? 3 : 1.5,
                  fillColor: color,
                  fillOpacity: 0.78,
                }}
                eventHandlers={{
                  click: () => onSelect?.(r),
                }}
              >
                <Tooltip direction="top" offset={[0, -radius]} opacity={0.95}>
                  <div style={{ minWidth: 200 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{r.district}</div>
                    <div style={{ color: "#475569", fontSize: 11 }}>
                      {r.state} · {r.country}
                    </div>
                    <div style={{ marginTop: 4, fontSize: 12 }}>
                      {metric.label}:{" "}
                      <span style={{ fontWeight: 600, color }}>{display}</span>
                    </div>
                    {demand && (
                      <div style={{ color: "#cbd5e1", fontSize: 11, marginTop: 2 }}>
                        🔥 {demand.total_demand} live openings
                      </div>
                    )}
                    {gap && (
                      <div style={{ color: "#fca5a5", fontSize: 11, marginTop: 2 }}>
                        Top gap: <b>{gap.skill}</b> ({gap.gap} unfilled)
                      </div>
                    )}
                    <div style={{ color: "#64748b", fontSize: 11, marginTop: 2 }}>
                      {r.youth_population.toLocaleString()} youth · {r.mapped_youth} mapped
                    </div>
                  </div>
                </Tooltip>
                <Popup minWidth={240} closeButton>
                  <div style={{ minWidth: 220 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{r.district}</div>
                    <div style={{ color: "#475569", fontSize: 11, marginBottom: 6 }}>
                      {r.state} · {r.country}
                    </div>
                    <PopupRow label="Opportunity Gap" v={r.indices.opportunity_gap_index} />
                    <PopupRow label="Talent Waste" v={r.indices.talent_waste_index} />
                    <PopupRow label="Youth Friction" v={r.indices.youth_friction_score} />
                    <PopupRow label="Human Potential" v={r.indices.human_potential_unlock_score} />
                    <PopupRow label="Equity" v={r.indices.regional_equity_score} />

                    {demand && (
                      <>
                        <div style={{
                          marginTop: 10,
                          paddingTop: 8,
                          borderTop: "1px solid rgba(255,255,255,0.08)",
                          fontSize: 10,
                          textTransform: "uppercase",
                          letterSpacing: 1.5,
                          color: "#94a3b8",
                        }}>
                          Live demand
                        </div>
                        <PopupRow
                          label="Open positions"
                          v={demand.total_demand}
                          color="#7c5cff"
                        />
                        <div style={{ fontSize: 11, color: "#cbd5e1", marginTop: 4 }}>
                          Top demanded: <b style={{ color: "#7c5cff" }}>{demand.top_skill}</b>{" "}
                          ({demand.top_skill_demand})
                        </div>
                        {gap && gap.gap > 0 && (
                          <div
                            style={{
                              marginTop: 6,
                              padding: "6px 8px",
                              borderRadius: 8,
                              background: "rgba(239, 68, 68, 0.08)",
                              border: "1px solid rgba(239, 68, 68, 0.25)",
                            }}
                          >
                            <div style={{ fontSize: 10, color: "#fca5a5", textTransform: "uppercase", letterSpacing: 1.5 }}>
                              Worst-covered skill
                            </div>
                            <div style={{ fontSize: 12, color: "#fff", marginTop: 2 }}>
                              <b>{gap.skill}</b>
                            </div>
                            <div style={{ fontSize: 11, color: "#fda4af", marginTop: 2 }}>
                              {gap.demand} demand · {gap.supply} supply · {gap.gap} unfilled
                            </div>
                            <div
                              style={{
                                marginTop: 4,
                                height: 4,
                                borderRadius: 999,
                                background: "rgba(255,255,255,0.08)",
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  height: "100%",
                                  width: `${Math.round(gap.coverage * 100)}%`,
                                  background: "#ef4444",
                                }}
                              />
                            </div>
                            <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 2 }}>
                              coverage: {Math.round(gap.coverage * 100)}%
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    <div style={{ marginTop: 8, fontSize: 11, color: "#64748b" }}>
                      {r.youth_population.toLocaleString()} youth · {r.mapped_youth} mapped
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}

          {/* Employer overlay — small color-coded dots per employer */}
          {showEmployers &&
            demandData?.employers?.map((e) => {
              const radius = 3 + Math.sqrt(Math.max(e.open_positions, 1)) * 0.55;
              return (
                <CircleMarker
                  key={`emp-${e.id}`}
                  center={[e.lat, e.lng]}
                  radius={radius}
                  pathOptions={{
                    color: e.color,
                    weight: 1,
                    fillColor: e.color,
                    fillOpacity: 0.85,
                  }}
                >
                  <Tooltip direction="top">
                    <div style={{ minWidth: 200 }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{e.name}</div>
                      <div style={{ color: "#94a3b8", fontSize: 11 }}>
                        {e.industry} · {e.region.district}
                      </div>
                      <div style={{ fontSize: 12, marginTop: 3 }}>
                        Open: <b>{e.open_positions}</b> · Trust {Math.round(e.trust_score)}
                      </div>
                    </div>
                  </Tooltip>
                </CircleMarker>
              );
            })}
        </MapContainer>
      </div>

      <div className="mt-4 flex items-center gap-4 text-xs text-white/60 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-white/40 uppercase tracking-widest">Color</span>
          <div className="flex items-center gap-1">
            <span className="size-2.5 rounded-full" style={{ background: colorFor(0.1, metric.high) }} />
            <span>{metric.high === "bad" ? "low (good)" : "low"}</span>
          </div>
          <div
            className="h-1.5 w-32 rounded-full"
            style={{
              background:
                "linear-gradient(90deg, hsl(130,75%,50%), hsl(60,75%,50%), hsl(0,75%,50%))",
            }}
          />
          <div className="flex items-center gap-1">
            <span>{metric.high === "bad" ? "high (bad)" : "high"}</span>
            <span className="size-2.5 rounded-full" style={{ background: colorFor(0.95, metric.high) }} />
          </div>
        </div>
        {showEmployers && demandData?.employers?.length ? (
          <div className="flex items-center gap-2">
            <span className="text-white/40 uppercase tracking-widest">Dots</span>
            <span>employers (color = industry, size = open positions)</span>
          </div>
        ) : null}
        {showTalentWaste && (
          <div className="flex items-center gap-2">
            <span className="text-white/40 uppercase tracking-widest">Red glow</span>
            <span className="text-danger">talent waste — youth supply ≫ employer demand</span>
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-white/40 uppercase tracking-widest">Size</span>
          <span>youth population</span>
        </div>
        <div className="text-white/40 w-full sm:w-auto">Click a bubble to drill in · scroll to zoom</div>
      </div>
    </div>
  );
}

function PopupRow({ label, v, color }: { label: string; v: number; color?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "1px 0" }}>
      <span style={{ color: "#475569" }}>{label}</span>
      <span style={{ fontWeight: 600, color: color || undefined }}>{v}</span>
    </div>
  );
}
