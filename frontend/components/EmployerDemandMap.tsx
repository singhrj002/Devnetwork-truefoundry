"use client";

import { useMemo, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Tooltip, Popup, ZoomControl } from "react-leaflet";
import "leaflet/dist/leaflet.css";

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

const tone = (cov: number) =>
  cov < 0.15
    ? "#ef4444"
    : cov < 0.35
    ? "#f59e0b"
    : cov < 0.6
    ? "#facc15"
    : "#22c55e";

export default function EmployerDemandMap({
  employers,
  regions,
  highlightedSkill,
}: {
  employers: Employer[];
  regions: RegionDemand[];
  highlightedSkill?: string | null;
}) {
  const [layer, setLayer] = useState<"both" | "employers" | "regions">("both");

  const regionMaxDemand = useMemo(
    () => regions.reduce((m, r) => Math.max(m, r.total_demand), 1),
    [regions]
  );

  // When a skill is highlighted, recompute per-region demand for THAT skill so
  // the region bubbles can resize/recolor.
  const regionsWithSkill = useMemo(() => {
    if (!highlightedSkill) return regions;
    return regions.map((r) => {
      const found = r.skill_breakdown.find(
        (s) => s.skill.toLowerCase() === highlightedSkill.toLowerCase()
      );
      return { ...r, _skillDemand: found?.demand ?? 0 };
    });
  }, [regions, highlightedSkill]);

  return (
    <div className="card relative overflow-hidden">
      <div className="flex items-center justify-between mb-3 gap-3 flex-wrap">
        <div>
          <div className="text-sm uppercase tracking-widest text-white/40">
            Employer Demand Map
          </div>
          <div className="text-xs text-white/55 mt-0.5">
            {employers.length} employers · {regions.length} regions ·{" "}
            {employers.reduce((s, e) => s + e.open_positions, 0)} open positions
            {highlightedSkill ? ` · highlighting: ${highlightedSkill}` : ""}
          </div>
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-0.5 text-xs">
          {(["both", "employers", "regions"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setLayer(k)}
              className={
                "px-2.5 py-1 rounded-lg transition " +
                (layer === k ? "bg-accent text-white" : "text-white/65 hover:text-white")
              }
            >
              {k === "both" ? "All" : k === "employers" ? "Employers" : "Regions"}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden border border-white/10" style={{ height: 480 }}>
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
            attribution='&copy; OpenStreetMap &copy; CARTO'
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            subdomains="abcd"
          />
          <ZoomControl position="topright" />

          {(layer === "regions" || layer === "both") &&
            regionsWithSkill.map((r) => {
              const value = highlightedSkill ? (r as any)._skillDemand : r.total_demand;
              if (highlightedSkill && value === 0) return null;
              const radius = 8 + Math.sqrt(value / Math.max(highlightedSkill ? 5 : regionMaxDemand, 1)) * 18;
              const fillOpacity = highlightedSkill ? 0.35 : 0.18;
              return (
                <CircleMarker
                  key={`r-${r.region_id}`}
                  center={[r.lat, r.lng]}
                  radius={radius}
                  pathOptions={{
                    color: highlightedSkill ? "#f59e0b" : "#7c5cff",
                    weight: 1,
                    fillColor: highlightedSkill ? "#f59e0b" : "#7c5cff",
                    fillOpacity,
                  }}
                >
                  <Tooltip direction="top">
                    <div style={{ minWidth: 200 }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{r.district}</div>
                      <div style={{ color: "#94a3b8", fontSize: 11 }}>{r.country}</div>
                      <div style={{ marginTop: 4, fontSize: 12 }}>
                        Demand:{" "}
                        <span style={{ fontWeight: 600 }}>
                          {value.toLocaleString()} openings
                        </span>
                      </div>
                      {!highlightedSkill && (
                        <div style={{ fontSize: 11, color: "#cbd5e1", marginTop: 2 }}>
                          Top skill: <b>{r.top_skill}</b> ({r.top_skill_demand})
                        </div>
                      )}
                      {highlightedSkill && (
                        <div style={{ fontSize: 11, color: "#facc15", marginTop: 2 }}>
                          For "{highlightedSkill}": {value} openings
                        </div>
                      )}
                    </div>
                  </Tooltip>
                </CircleMarker>
              );
            })}

          {(layer === "employers" || layer === "both") &&
            employers.map((e) => {
              const radius = 4 + Math.sqrt(e.open_positions) * 0.9;
              const isMatching = highlightedSkill
                ? e.skills.some(
                    (s) => s.toLowerCase() === highlightedSkill.toLowerCase()
                  )
                : true;
              return (
                <CircleMarker
                  key={`e-${e.id}`}
                  center={[e.lat, e.lng]}
                  radius={isMatching ? radius : 3}
                  pathOptions={{
                    color: isMatching ? e.color : "#475569",
                    weight: 1,
                    fillColor: isMatching ? e.color : "#475569",
                    fillOpacity: isMatching ? 0.85 : 0.25,
                  }}
                >
                  <Tooltip direction="top">
                    <div style={{ minWidth: 200 }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{e.name}</div>
                      <div style={{ fontSize: 11, color: "#94a3b8" }}>
                        {e.industry} · {e.region.district}
                      </div>
                      <div style={{ fontSize: 12, marginTop: 3 }}>
                        Open positions: <b>{e.open_positions}</b>
                      </div>
                      <div style={{ fontSize: 11, color: "#cbd5e1", marginTop: 2 }}>
                        Trust: {Math.round(e.trust_score)}/100
                      </div>
                    </div>
                  </Tooltip>
                  <Popup>
                    <div style={{ minWidth: 220 }}>
                      <div style={{ fontWeight: 700 }}>{e.name}</div>
                      <div style={{ fontSize: 11, color: "#94a3b8" }}>
                        {e.industry} · {e.region.district}, {e.region.country}
                      </div>
                      <div style={{ marginTop: 6, fontSize: 12 }}>
                        <b>{e.open_positions}</b> open positions
                      </div>
                      <div style={{ marginTop: 6 }}>
                        <div style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1, color: "#94a3b8" }}>Demanded skills</div>
                        <div style={{ marginTop: 2, display: "flex", flexWrap: "wrap", gap: 4 }}>
                          {e.skills.map((s) => (
                            <span
                              key={s}
                              style={{
                                fontSize: 10,
                                padding: "2px 6px",
                                borderRadius: 999,
                                background:
                                  highlightedSkill?.toLowerCase() === s.toLowerCase()
                                    ? "rgba(245, 158, 11, 0.2)"
                                    : "rgba(255,255,255,0.08)",
                                color:
                                  highlightedSkill?.toLowerCase() === s.toLowerCase()
                                    ? "#facc15"
                                    : "#cbd5e1",
                                border: "1px solid rgba(255,255,255,0.15)",
                              }}
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
        </MapContainer>
      </div>

      <div className="mt-3 text-xs text-white/55 flex items-center gap-3 flex-wrap">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-accent" /> Region demand bubble
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-good" /> Employer (color = industry)
        </span>
        {highlightedSkill && (
          <span className="ml-auto text-warn">
            Filtering for: <b>{highlightedSkill}</b>
          </span>
        )}
      </div>
    </div>
  );
}
