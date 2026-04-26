"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import MapGL, { Marker, Popup, Source, Layer, NavigationControl } from "react-map-gl/maplibre";
import type { MapRef } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";

export type EmployerMatch = {
  employer_id: number;
  name: string;
  industry: string;
  region: { id: number; district: string; state: string; country: string; lat: number; lng: number };
  trust_score: number;
  flexibility: Record<string, any>;
  fit_score: number;
  distance_km: number;
  fit_reason: string;
  matched_roles: any[];
  same_region: boolean;
};

export type YouthLocation = {
  id: number;
  name: string;
  region?: { lat: number; lng: number; district: string } | null;
};

const RASTER_STYLE: any = {
  version: 8,
  sources: {
    "carto-dark": {
      type: "raster",
      tiles: [
        "https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
        "https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
        "https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
        "https://d.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
      ],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors © CARTO",
    },
  },
  layers: [
    {
      id: "carto-dark",
      type: "raster",
      source: "carto-dark",
      minzoom: 0,
      maxzoom: 20,
    },
  ],
};

const fitColor = (score: number) => {
  // 0-1 → red→yellow→green
  const norm = Math.max(0, Math.min(1, score));
  const hue = norm * 130; // 0=red 130=green
  return `hsl(${hue}, 75%, 50%)`;
};

export default function EmployerMap3D({
  youth,
  employers,
  selectedId,
  onSelect,
}: {
  youth: YouthLocation;
  employers: EmployerMatch[];
  selectedId?: number | null;
  onSelect?: (e: EmployerMatch | null) => void;
}) {
  const mapRef = useRef<MapRef | null>(null);
  const [hoverId, setHoverId] = useState<number | null>(null);

  const center = useMemo(() => {
    if (youth.region) return [youth.region.lng, youth.region.lat] as [number, number];
    if (employers[0]) return [employers[0].region.lng, employers[0].region.lat] as [number, number];
    return [78.9629, 22.5937] as [number, number];
  }, [youth, employers]);

  // Employers from the same region share the SAME region.lat/lng (they only
  // have a region_id; no individual coordinates). Spread overlapping markers
  // in a deterministic ring around their region centre so they're all
  // clickable and the map doesn't look like one pin per district.
  const positioned = useMemo(() => {
    type Pos = EmployerMatch & { _lng: number; _lat: number };
    const buckets = new Map<string, EmployerMatch[]>();
    for (const e of employers) {
      const key = `${e.region.lat.toFixed(4)},${e.region.lng.toFixed(4)}`;
      const arr = buckets.get(key) || [];
      arr.push(e);
      buckets.set(key, arr);
    }
    const out: Pos[] = [];
    for (const arr of buckets.values()) {
      if (arr.length === 1) {
        const e = arr[0];
        out.push({ ...e, _lng: e.region.lng, _lat: e.region.lat });
        continue;
      }
      // Sort by fit so the best match sits at the top of the ring.
      arr.sort((a, b) => b.fit_score - a.fit_score);
      const radius = 0.18; // ~20 km in mid-latitudes
      arr.forEach((e, i) => {
        const angle = (i / arr.length) * 2 * Math.PI - Math.PI / 2;
        out.push({
          ...e,
          _lng: e.region.lng + radius * Math.cos(angle) / Math.cos((e.region.lat * Math.PI) / 180),
          _lat: e.region.lat + radius * Math.sin(angle),
        });
      });
    }
    return out;
  }, [employers]);

  const positionedById = useMemo(() => {
    const m = new Map<number, (typeof positioned)[number]>();
    for (const p of positioned) m.set(p.employer_id, p);
    return m;
  }, [positioned]);

  // GeoJSON for the connecting lines from youth → each (jittered) employer
  const linesGeoJson = useMemo(() => {
    if (!youth.region) {
      return { type: "FeatureCollection" as const, features: [] };
    }
    const features = positioned.map((e) => ({
      type: "Feature" as const,
      properties: {
        employer_id: e.employer_id,
        fit_score: e.fit_score,
      },
      geometry: {
        type: "LineString" as const,
        coordinates: [
          [youth.region!.lng, youth.region!.lat],
          [e._lng, e._lat],
        ],
      },
    }));
    return { type: "FeatureCollection" as const, features };
  }, [youth, positioned]);

  // Extruded radius polygons around each employer for the 3D feel.
  const ringsGeoJson = useMemo(() => {
    const features = positioned.map((e) =>
      circlePolygon(e._lng, e._lat, 4 + e.fit_score * 14, 32, e)
    );
    return { type: "FeatureCollection" as const, features };
  }, [positioned]);

  // Fly to selected employer (using jittered position so popup lands on marker)
  useEffect(() => {
    if (!mapRef.current || selectedId == null) return;
    const target = positionedById.get(selectedId);
    if (!target) return;
    mapRef.current.flyTo({
      center: [target._lng, target._lat],
      zoom: 9,
      pitch: 60,
      bearing: -20,
      duration: 1000,
    });
  }, [selectedId, positionedById]);

  const selected = selectedId != null ? positionedById.get(selectedId) || null : null;

  return (
    <div className="rounded-2xl overflow-hidden border border-white/10" style={{ height: 600, position: "relative" }}>
      <MapGL
        ref={mapRef}
        mapStyle={RASTER_STYLE}
        initialViewState={{
          longitude: center[0],
          latitude: center[1],
          zoom: 5.5,
          pitch: 55,
          bearing: -18,
        }}
        maxPitch={75}
        attributionControl={false}
      >
        <NavigationControl position="top-right" visualizePitch />

        {/* extruded rings under markers */}
        <Source id="rings" type="geojson" data={ringsGeoJson}>
          <Layer
            id="rings-fill"
            type="fill-extrusion"
            paint={{
              "fill-extrusion-color": [
                "interpolate",
                ["linear"],
                ["get", "fit_score"],
                0,
                "#ef4444",
                0.5,
                "#facc15",
                1,
                "#22c55e",
              ],
              "fill-extrusion-height": ["*", ["get", "fit_score"], 90000],
              "fill-extrusion-base": 0,
              "fill-extrusion-opacity": 0.55,
            }}
          />
        </Source>

        {/* connection lines */}
        <Source id="connections" type="geojson" data={linesGeoJson}>
          <Layer
            id="connections-line"
            type="line"
            paint={{
              "line-color": [
                "interpolate",
                ["linear"],
                ["get", "fit_score"],
                0,
                "#475569",
                0.5,
                "#facc15",
                1,
                "#22c55e",
              ],
              "line-width": ["+", 0.6, ["*", ["get", "fit_score"], 1.6]],
              "line-opacity": 0.55,
              "line-dasharray": [2, 2],
            }}
          />
        </Source>

        {/* youth "home" marker */}
        {youth.region && (
          <Marker longitude={youth.region.lng} latitude={youth.region.lat} anchor="center">
            <div className="relative" style={{ pointerEvents: "none" }}>
              <span className="absolute inset-0 rounded-full bg-accent/40 animate-ping" />
              <span className="relative flex items-center justify-center size-8 rounded-full bg-accent text-white text-sm shadow-lg ring-2 ring-white/70">
                🏠
              </span>
              <div className="absolute left-1/2 -translate-x-1/2 mt-2 whitespace-nowrap text-[11px] font-medium px-2 py-0.5 rounded bg-black/70 border border-white/15 text-white">
                {youth.name} · {youth.region.district}
              </div>
            </div>
          </Marker>
        )}

        {/* employer markers */}
        {positioned.map((e) => {
          const isSel = e.employer_id === selectedId;
          const isHover = e.employer_id === hoverId;
          const color = fitColor(e.fit_score);
          const size = 22 + Math.round(e.fit_score * 18);
          return (
            <Marker
              key={e.employer_id}
              longitude={e._lng}
              latitude={e._lat}
              anchor="bottom"
              onClick={(ev) => {
                ev.originalEvent.stopPropagation();
                onSelect?.(e);
              }}
            >
              <div
                onMouseEnter={() => setHoverId(e.employer_id)}
                onMouseLeave={() => setHoverId(null)}
                style={{ cursor: "pointer", transform: "translateY(-4px)" }}
              >
                <div className="relative flex flex-col items-center">
                  {(isSel || isHover) && (
                    <span
                      className="absolute -inset-2 rounded-full opacity-50 animate-ping"
                      style={{ background: color }}
                    />
                  )}
                  <span
                    className={"relative rounded-full font-semibold shadow-lg ring-2 transition flex items-center justify-center "}
                    style={{
                      background: color,
                      color: "#0b0b0f",
                      width: size,
                      height: size,
                      fontSize: 10,
                      boxShadow: `0 0 18px ${color}`,
                      borderColor: isSel ? "white" : "rgba(255,255,255,0.4)",
                    }}
                  >
                    {Math.round(e.fit_score * 100)}
                  </span>
                  <span
                    className="mt-1 max-w-[140px] truncate text-[11px] font-medium px-1.5 py-0.5 rounded bg-black/70 border border-white/10 text-white"
                  >
                    {e.name}
                  </span>
                </div>
              </div>
            </Marker>
          );
        })}

        {selected && (
          <Popup
            longitude={selected._lng}
            latitude={selected._lat}
            anchor="bottom"
            offset={42}
            closeOnClick={false}
            onClose={() => onSelect?.(null)}
            maxWidth="340px"
          >
            <EmployerPopupCard employer={selected} />
          </Popup>
        )}
      </MapGL>

      <div className="absolute bottom-2 left-2 text-[10px] text-white/50">
        © OpenStreetMap · CARTO · Interactive 3D map
      </div>
    </div>
  );
}

function EmployerPopupCard({ employer }: { employer: EmployerMatch }) {
  const fitPct = Math.round(employer.fit_score * 100);
  const fitTone = fitColor(employer.fit_score);
  const flex = employer.flexibility || {};

  const flagChips = [
    flex.women_safe && { label: "Women-safe", color: "#ec4899" },
    flex.accepts_no_degree && { label: "Non-degree friendly", color: "#7c5cff" },
    flex.provides_training && { label: "Provides training", color: "#10b981" },
    flex.remote_ok && { label: "Remote OK", color: "#22d3ee" },
    flex.non_english_ok && { label: "Local-language", color: "#f59e0b" },
  ].filter(Boolean) as { label: string; color: string }[];

  const bestRole = employer.matched_roles?.[0];

  return (
    <div className="text-white" style={{ minWidth: 280, maxWidth: 320 }}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold text-sm leading-tight">{employer.name}</div>
          <div className="text-[11px] text-white/60 mt-0.5">
            {employer.industry} · {employer.region.district}
          </div>
        </div>
        <div
          className="shrink-0 text-[11px] font-mono px-2 py-1 rounded-md font-semibold"
          style={{ background: fitTone, color: "#0b0b0f" }}
        >
          {fitPct}% fit
        </div>
      </div>

      <div className="text-[11px] text-white/75 mt-2 leading-snug italic">
        "{employer.fit_reason}"
      </div>

      {flagChips.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1">
          {flagChips.map((c) => (
            <span
              key={c.label}
              className="text-[10px] px-1.5 py-0.5 rounded-full border"
              style={{
                color: c.color,
                borderColor: `${c.color}66`,
                background: `${c.color}1a`,
              }}
            >
              {c.label}
            </span>
          ))}
        </div>
      )}

      {Array.isArray(employer.matched_roles) && employer.matched_roles.length > 0 ? (
        <div className="mt-3 border-t border-white/10 pt-2.5">
          <div className="text-[10px] uppercase tracking-widest text-white/40 mb-1.5">
            Matching roles
          </div>
          <ul className="space-y-2">
            {employer.matched_roles.slice(0, 3).map((r: any) => (
              <li key={r.role_id} className="rounded-lg bg-white/[0.04] border border-white/10 p-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium truncate">{r.title}</span>
                  <span className="text-[11px] font-semibold text-good">
                    {Math.round((r.bridge_match || 0) * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1 text-[10px] text-white/55">
                  {r.bridge_days != null && <span>🕐 {r.bridge_days}d bridge</span>}
                  {(r.salary_min || r.salary_max) && (
                    <span>
                      💸 {r.salary_min?.toLocaleString() || "?"}–
                      {r.salary_max?.toLocaleString() || "?"}
                    </span>
                  )}
                </div>
                {Array.isArray(r.missing_skills) && r.missing_skills.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {r.missing_skills.slice(0, 3).map((s: string, i: number) => (
                      <span
                        key={i}
                        className="text-[9px] px-1.5 py-0.5 rounded border border-warn/40 text-warn bg-warn/10"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mt-3 border-t border-white/10 pt-2.5 text-[11px] text-white/55">
          No live role posted — fit comes from industry alignment + employer flexibility.
        </div>
      )}

      <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
        <Stat label="Trust" value={Math.round(employer.trust_score)} suffix="" />
        <Stat label="Distance" value={`${employer.distance_km}`} suffix=" km" />
        <Stat
          label="Region"
          value={employer.same_region ? "✓ same" : "🚌 new"}
          tonal
        />
      </div>

      {bestRole?.role_id != null && (
        <a
          href={`/employer/post`}
          className="mt-3 block text-center text-[11px] py-1.5 rounded-lg bg-accent text-white hover:bg-accent/90 transition"
        >
          View role details →
        </a>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  suffix = "",
  tonal,
}: {
  label: string;
  value: any;
  suffix?: string;
  tonal?: boolean;
}) {
  return (
    <div className="rounded-md bg-white/[0.04] border border-white/10 py-1.5">
      <div className="text-[9px] uppercase tracking-widest text-white/40">{label}</div>
      <div className={"text-[11px] font-semibold " + (tonal ? "text-accent" : "")}>
        {value}
        {suffix}
      </div>
    </div>
  );
}

function circlePolygon(
  lng: number,
  lat: number,
  radiusKm: number,
  steps: number,
  props: Record<string, any>
) {
  const coords: [number, number][] = [];
  const earthRadius = 6378.137;
  const r = (radiusKm / earthRadius) * (180 / Math.PI);
  const rx = r / Math.cos((lat * Math.PI) / 180);
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    coords.push([lng + rx * Math.cos(angle), lat + r * Math.sin(angle)]);
  }
  return {
    type: "Feature" as const,
    properties: {
      employer_id: props.employer_id,
      fit_score: props.fit_score,
    },
    geometry: { type: "Polygon" as const, coordinates: [coords] },
  };
}
