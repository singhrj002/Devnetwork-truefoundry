"use client";

import { useMemo, useState } from "react";

type Skill = { skill: string; confidence?: number; formal_label?: string };
type Route = {
  title?: string;
  sector?: string;
  skill_match?: number;
  time_to_income_days?: number;
  expected_income_min?: number;
  expected_income_max?: number;
  automation_risk?: string;
};
type Barrier = { code: string; severity?: string; note?: string };

type Props = {
  name: string;
  region?: string;
  skills: Skill[];
  routes: Route[];
  barriers?: Barrier[];
};

const W = 760;
const H = 560;
const CX = W / 2;
const CY = H / 2 + 20;

// Ring radii
const SKILL_RADIUS = 150;
const ROUTE_RADIUS = 240;

const placeOnArc = (
  i: number,
  total: number,
  radius: number,
  startDeg = -90,
  spanDeg = 360
) => {
  if (total <= 0) return { x: CX, y: CY };
  const angle = (startDeg + (spanDeg * i) / Math.max(total, 1)) * (Math.PI / 180);
  return { x: CX + radius * Math.cos(angle), y: CY + radius * Math.sin(angle) };
};

const SKILL_COLOR = "#8b5cf6";   // violet
const ROUTE_COLOR = "#22d3ee";   // cyan
const BARRIER_COLOR = "#f59e0b"; // amber
const PERSON_COLOR = "#10b981";  // emerald

const automationTone = (r?: string) =>
  r === "low" ? "#10b981" : r === "high" ? "#ef4444" : "#f59e0b";

export function OpportunityGraph({ name, region, skills, routes, barriers = [] }: Props) {
  const [hover, setHover] = useState<{ kind: "skill" | "route" | "barrier"; idx: number } | null>(null);

  const skillNodes = useMemo(
    () =>
      (skills || []).slice(0, 8).map((s, i, arr) => ({
        ...s,
        ...placeOnArc(i, arr.length, SKILL_RADIUS, -150, 240),
      })),
    [skills]
  );

  const routeNodes = useMemo(
    () =>
      (routes || []).slice(0, 5).map((r, i, arr) => ({
        ...r,
        ...placeOnArc(i, arr.length, ROUTE_RADIUS, -130, 200),
      })),
    [routes]
  );

  const barrierNodes = useMemo(
    () =>
      (barriers || []).slice(0, 4).map((b, i) => ({
        ...b,
        x: 80,
        y: CY + 130 + i * 56,
      })),
    [barriers]
  );

  return (
    <div className="card">
      <div className="text-sm uppercase tracking-widest text-white/40 mb-3">Opportunity Graph</div>

      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
          <defs>
            <radialGradient id="og-person" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={PERSON_COLOR} stopOpacity={0.95} />
              <stop offset="100%" stopColor={PERSON_COLOR} stopOpacity={0.5} />
            </radialGradient>
            <radialGradient id="og-skill" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={SKILL_COLOR} stopOpacity={0.9} />
              <stop offset="100%" stopColor={SKILL_COLOR} stopOpacity={0.3} />
            </radialGradient>
            <radialGradient id="og-route" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={ROUTE_COLOR} stopOpacity={0.9} />
              <stop offset="100%" stopColor={ROUTE_COLOR} stopOpacity={0.3} />
            </radialGradient>
          </defs>

          {/* Concentric guide rings */}
          <circle cx={CX} cy={CY} r={SKILL_RADIUS} fill="none" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 6" />
          <circle cx={CX} cy={CY} r={ROUTE_RADIUS} fill="none" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 6" />

          {/* Edges: person -> skills */}
          {skillNodes.map((s, i) => (
            <line
              key={`e-skill-${i}`}
              x1={CX}
              y1={CY}
              x2={s.x}
              y2={s.y}
              stroke={SKILL_COLOR}
              strokeOpacity={0.35 + (s.confidence ?? 0.5) * 0.45}
              strokeWidth={1 + (s.confidence ?? 0.5) * 1.2}
            />
          ))}

          {/* Edges: skills -> routes (best-effort: connect every skill to each route) */}
          {routeNodes.map((r, ri) =>
            skillNodes.map((s, si) => {
              const cx = (s.x + r.x) / 2;
              const cy = (s.y + r.y) / 2 - 15;
              return (
                <path
                  key={`e-sr-${ri}-${si}`}
                  d={`M ${s.x} ${s.y} Q ${cx} ${cy} ${r.x} ${r.y}`}
                  stroke={ROUTE_COLOR}
                  strokeOpacity={0.08}
                  fill="none"
                  strokeWidth={0.8}
                />
              );
            })
          )}

          {/* Edges: barriers -> person */}
          {barrierNodes.map((b, i) => (
            <line
              key={`e-bar-${i}`}
              x1={b.x}
              y1={b.y}
              x2={CX}
              y2={CY}
              stroke={BARRIER_COLOR}
              strokeOpacity={0.3}
              strokeWidth={1}
              strokeDasharray="4 4"
            />
          ))}

          {/* Person node (center) */}
          <g>
            <circle cx={CX} cy={CY} r={46} fill="url(#og-person)" stroke="white" strokeWidth={2} />
            <text x={CX} y={CY - 4} textAnchor="middle" fontSize={13} fontWeight={600} fill="white">
              {name}
            </text>
            {region && (
              <text x={CX} y={CY + 12} textAnchor="middle" fontSize={10} fill="rgba(255,255,255,0.75)">
                {region}
              </text>
            )}
          </g>

          {/* Skill nodes */}
          {skillNodes.map((s, i) => {
            const r = 16 + (s.confidence ?? 0.5) * 14;
            const isHover = hover?.kind === "skill" && hover.idx === i;
            return (
              <g
                key={`skill-${i}`}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setHover({ kind: "skill", idx: i })}
                onMouseLeave={() => setHover(null)}
              >
                <circle
                  cx={s.x}
                  cy={s.y}
                  r={r}
                  fill="url(#og-skill)"
                  stroke={isHover ? "white" : "rgba(255,255,255,0.4)"}
                  strokeWidth={isHover ? 2 : 1}
                />
                <text
                  x={s.x}
                  y={s.y + r + 13}
                  textAnchor="middle"
                  fontSize={11}
                  fill="white"
                  style={{ pointerEvents: "none" }}
                >
                  {s.skill}
                </text>
              </g>
            );
          })}

          {/* Route nodes */}
          {routeNodes.map((r, i) => {
            const radius = 22 + (r.skill_match ?? 0.5) * 12;
            const isHover = hover?.kind === "route" && hover.idx === i;
            const tone = automationTone(r.automation_risk);
            return (
              <g
                key={`route-${i}`}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setHover({ kind: "route", idx: i })}
                onMouseLeave={() => setHover(null)}
              >
                <circle
                  cx={r.x}
                  cy={r.y}
                  r={radius + 4}
                  fill={tone}
                  opacity={0.18}
                />
                <circle
                  cx={r.x}
                  cy={r.y}
                  r={radius}
                  fill="url(#og-route)"
                  stroke={isHover ? "white" : tone}
                  strokeWidth={isHover ? 2.5 : 1.5}
                />
                <text
                  x={r.x}
                  y={r.y + 4}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={600}
                  fill="white"
                  style={{ pointerEvents: "none" }}
                >
                  {Math.round((r.skill_match ?? 0) * 100)}%
                </text>
                <text
                  x={r.x}
                  y={r.y + radius + 14}
                  textAnchor="middle"
                  fontSize={11}
                  fill="white"
                  style={{ pointerEvents: "none" }}
                >
                  {r.title?.length && r.title.length > 28 ? r.title.slice(0, 26) + "…" : r.title}
                </text>
              </g>
            );
          })}

          {/* Barrier nodes */}
          {barrierNodes.map((b, i) => {
            const isHover = hover?.kind === "barrier" && hover.idx === i;
            return (
              <g
                key={`bar-${i}`}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setHover({ kind: "barrier", idx: i })}
                onMouseLeave={() => setHover(null)}
              >
                <rect
                  x={b.x - 56}
                  y={b.y - 16}
                  width={112}
                  height={32}
                  rx={16}
                  fill={BARRIER_COLOR}
                  fillOpacity={0.18}
                  stroke={isHover ? "white" : BARRIER_COLOR}
                  strokeWidth={isHover ? 2 : 1}
                />
                <text x={b.x} y={b.y + 4} textAnchor="middle" fontSize={11} fill="white">
                  {b.code}
                </text>
              </g>
            );
          })}

          {/* Layer labels */}
          <text x={CX + ROUTE_RADIUS + 18} y={CY - ROUTE_RADIUS + 10} fontSize={10} fill="rgba(255,255,255,0.4)">
            ECONOMIC ROUTES
          </text>
          <text x={CX + SKILL_RADIUS + 18} y={CY - SKILL_RADIUS + 10} fontSize={10} fill="rgba(255,255,255,0.4)">
            SKILL DNA
          </text>
          {barrierNodes.length > 0 && (
            <text x={28} y={CY + 100} fontSize={10} fill="rgba(255,255,255,0.4)">
              BARRIERS
            </text>
          )}
        </svg>

        {hover && (
          <HoverDetail
            hover={hover}
            skill={hover.kind === "skill" ? skillNodes[hover.idx] : undefined}
            route={hover.kind === "route" ? routeNodes[hover.idx] : undefined}
            barrier={hover.kind === "barrier" ? barrierNodes[hover.idx] : undefined}
          />
        )}
      </div>

      <div className="mt-4 flex items-center gap-4 text-xs text-white/60 flex-wrap">
        <Legend color={PERSON_COLOR} label="You" />
        <Legend color={SKILL_COLOR} label="Skills (size = confidence)" />
        <Legend color={ROUTE_COLOR} label="Economic routes (size = match)" />
        <Legend color={BARRIER_COLOR} label="Barriers" />
      </div>
    </div>
  );
}

function HoverDetail({
  hover,
  skill,
  route,
  barrier,
}: {
  hover: { kind: "skill" | "route" | "barrier"; idx: number };
  skill?: any;
  route?: any;
  barrier?: any;
}) {
  return (
    <div className="absolute right-2 top-2 max-w-[240px] rounded-xl border border-white/15 bg-black/85 px-3 py-2 text-xs shadow-lg pointer-events-none">
      {hover.kind === "skill" && skill && (
        <>
          <div className="font-semibold text-sm">{skill.skill}</div>
          {skill.formal_label && <div className="text-white/60">{skill.formal_label}</div>}
          {skill.confidence != null && (
            <div className="text-white/80 mt-1">
              Confidence: <span className="font-semibold">{Math.round(skill.confidence * 100)}%</span>
            </div>
          )}
        </>
      )}
      {hover.kind === "route" && route && (
        <>
          <div className="font-semibold text-sm">{route.title}</div>
          {route.sector && <div className="text-white/60">{route.sector}</div>}
          {route.skill_match != null && (
            <div className="text-white/80 mt-1">
              Match: <span className="font-semibold">{Math.round(route.skill_match * 100)}%</span>
            </div>
          )}
          {route.time_to_income_days != null && (
            <div className="text-white/60">~{route.time_to_income_days}d to income</div>
          )}
          {route.automation_risk && (
            <div className="text-white/60">automation: {route.automation_risk}</div>
          )}
        </>
      )}
      {hover.kind === "barrier" && barrier && (
        <>
          <div className="font-semibold text-sm capitalize">{barrier.code}</div>
          {barrier.severity && <div className="text-white/60">severity: {barrier.severity}</div>}
          {barrier.note && <div className="text-white/80 mt-1">{barrier.note}</div>}
        </>
      )}
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-full" style={{ background: color }} />
      <span>{label}</span>
    </div>
  );
}
