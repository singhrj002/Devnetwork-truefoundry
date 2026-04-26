"use client";

/**
 * AgentNetwork — interactive DAG visualisation for the Employer Council.
 *
 * Six agent nodes in a vertical flowchart:
 *
 *               JD Cleaner
 *                    │
 *             Role Decomposition
 *                ╱        ╲
 *         Bias Lens     Bridge Planner
 *                ╲        ╱
 *             Employer Trust
 *                    │
 *             Demand Forecast
 *
 * - Each node glows with its current state (idle / running / done / error).
 * - Edges where data is "flowing" animate dashed offsets and emit moving
 *   particles, so judges literally see the council passing data.
 * - Click any node to inspect its output payload in the side panel.
 */

import { useEffect, useMemo, useState } from "react";
import type { AgentEvent } from "./AgentCouncil";

type NodeKey =
  | "JD Cleaner"
  | "Role Decomposition"
  | "Bias Lens"
  | "Bridge Planner"
  | "Employer Trust"
  | "Demand Forecast";

type AgentNode = {
  key: NodeKey;
  label: string;
  icon: string;
  desc: string;
  x: number;
  y: number;
  color: string;
};

const W = 600;
const H = 720;

const NODES: AgentNode[] = [
  { key: "JD Cleaner",         label: "JD Cleaner",         icon: "🧹", desc: "Cleans the raw role posting",       x: 300, y: 70,  color: "#7c5cff" },
  { key: "Role Decomposition", label: "Role Decomposition", icon: "🧩", desc: "Breaks role into day-one tasks",     x: 300, y: 215, color: "#22d3ee" },
  { key: "Bias Lens",          label: "Bias Lens",          icon: "🔍", desc: "Flags filters that aren't load-bearing", x: 150, y: 360, color: "#f59e0b" },
  { key: "Bridge Planner",     label: "Bridge Planner",     icon: "🛠️", desc: "Designs a bridge-to-hire program",  x: 450, y: 360, color: "#10b981" },
  { key: "Employer Trust",     label: "Employer Trust",     icon: "🛡️", desc: "Scores youth-friendliness",         x: 300, y: 505, color: "#ec4899" },
  { key: "Demand Forecast",    label: "Demand Forecast",    icon: "📈", desc: "90-day demand vs supply gap",        x: 300, y: 645, color: "#a855f7" },
];

const EDGES: { from: NodeKey; to: NodeKey }[] = [
  { from: "JD Cleaner", to: "Role Decomposition" },
  { from: "Role Decomposition", to: "Bias Lens" },
  { from: "Role Decomposition", to: "Bridge Planner" },
  { from: "Bias Lens", to: "Employer Trust" },
  { from: "Bridge Planner", to: "Employer Trust" },
  { from: "Employer Trust", to: "Demand Forecast" },
];

type NodeStatus = "idle" | "running" | "done" | "error";

export function AgentNetwork({ events }: { events: AgentEvent[] }) {
  const statusByAgent = useMemo(() => {
    const m: Record<string, NodeStatus> = {};
    for (const e of events) {
      if (e.status === "running") m[e.agent] = "running";
      else if (e.status === "done") m[e.agent] = "done";
      else if (e.status === "error") m[e.agent] = "error";
    }
    return m;
  }, [events]);

  const payloadByAgent = useMemo(() => {
    const m: Record<string, any> = {};
    for (const e of events) {
      if (e.status === "done" && e.payload) m[e.agent] = e.payload;
    }
    return m;
  }, [events]);

  const messageByAgent = useMemo(() => {
    const m: Record<string, string> = {};
    for (const e of events) {
      if (e.message) m[e.agent] = e.message;
    }
    return m;
  }, [events]);

  // Auto-select the latest interesting agent: most-recent running, else most-recent done
  const latest = useMemo(() => {
    const running = [...events].reverse().find((e) => e.status === "running" && NODES.some((n) => n.key === e.agent));
    if (running) return running.agent;
    const done = [...events].reverse().find((e) => e.status === "done" && NODES.some((n) => n.key === e.agent));
    return done?.agent ?? null;
  }, [events]);

  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (latest) setSelected(latest);
  }, [latest]);

  const nodeStatus = (k: string): NodeStatus => statusByAgent[k] || "idle";

  const isEdgeActive = (e: { from: NodeKey; to: NodeKey }) => {
    const fs = nodeStatus(e.from);
    const ts = nodeStatus(e.to);
    // Edge is "flowing" while target is running OR while source just finished and target hasn't started yet
    if (fs === "done" && ts === "running") return true;
    if (fs === "done" && ts === "idle" && hasAnyRunning(statusByAgent, NODES) === false) return false;
    return false;
  };

  const isEdgeDone = (e: { from: NodeKey; to: NodeKey }) => {
    return nodeStatus(e.from) === "done" && nodeStatus(e.to) === "done";
  };

  const selectedAgent = NODES.find((n) => n.key === selected) || null;
  const selectedPayload = selected ? payloadByAgent[selected] : null;
  const selectedMessage = selected ? messageByAgent[selected] : null;
  const selectedStatus = selected ? nodeStatus(selected) : "idle";

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
      <div className="card relative overflow-hidden">
        <div className="absolute -top-24 -right-24 size-72 rounded-full bg-accent/15 blur-[120px] pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 size-72 rounded-full bg-accent2/15 blur-[120px] pointer-events-none" />

        <div className="relative">
          <div className="flex items-baseline justify-between gap-3 mb-2">
            <div>
              <div className="text-xs uppercase tracking-widest text-white/40">Agent Network</div>
              <div className="text-sm text-white/65">
                Six specialised agents passing data live
              </div>
            </div>
            <ProgressDots events={events} />
          </div>

          <div className="relative w-full" style={{ paddingTop: `${(H / W) * 100}%` }}>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="absolute inset-0 w-full h-full"
              style={{ overflow: "visible" }}
            >
              <defs>
                <radialGradient id="grid" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.04)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                </radialGradient>
                {NODES.map((n) => (
                  <radialGradient key={`g-${n.key}`} id={`grad-${n.key.replace(/\s/g, "")}`} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={n.color} stopOpacity="0.95" />
                    <stop offset="100%" stopColor={n.color} stopOpacity="0.4" />
                  </radialGradient>
                ))}
                <style>
                  {`@keyframes dashflow { to { stroke-dashoffset: -36; } }
                    .edge-active { animation: dashflow 0.9s linear infinite; }
                    @keyframes pulse-ring { 0% { r: 30; opacity: 0.55; } 100% { r: 56; opacity: 0; } }
                    .pulse-ring { animation: pulse-ring 1.6s ease-out infinite; }`}
                </style>
              </defs>

              {/* background subtle grid */}
              <rect x="0" y="0" width={W} height={H} fill="url(#grid)" />

              {/* edges */}
              {EDGES.map((e, i) => {
                const a = NODES.find((n) => n.key === e.from)!;
                const b = NODES.find((n) => n.key === e.to)!;
                const path = bezierPath(a.x, a.y, b.x, b.y);
                const active = isEdgeActive(e);
                const done = isEdgeDone(e);
                const stroke = done ? "#22c55e" : active ? a.color : "rgba(255,255,255,0.13)";
                const strokeOpacity = done ? 0.55 : active ? 0.9 : 1;
                const dash = active ? "8 6" : done ? "0" : "4 6";
                return (
                  <g key={`edge-${i}`}>
                    <path
                      d={path}
                      fill="none"
                      stroke={stroke}
                      strokeOpacity={strokeOpacity}
                      strokeWidth={active ? 2.5 : 1.5}
                      strokeDasharray={dash}
                      className={active ? "edge-active" : ""}
                      strokeLinecap="round"
                    />
                    {active && (
                      <>
                        <circle r="4" fill={a.color}>
                          <animateMotion dur="1.4s" repeatCount="indefinite" path={path} />
                        </circle>
                        <circle r="3" fill={a.color} opacity="0.7">
                          <animateMotion dur="1.4s" repeatCount="indefinite" begin="0.5s" path={path} />
                        </circle>
                      </>
                    )}
                  </g>
                );
              })}

              {/* nodes */}
              {NODES.map((n) => {
                const s = nodeStatus(n.key);
                const isSel = selected === n.key;
                const r = isSel ? 38 : 34;
                const stroke = s === "running" ? n.color : s === "done" ? "#22c55e" : s === "error" ? "#ef4444" : "rgba(255,255,255,0.25)";
                return (
                  <g
                    key={n.key}
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelected(n.key)}
                  >
                    {s === "running" && (
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={30}
                        fill="none"
                        stroke={n.color}
                        strokeOpacity="0.7"
                        strokeWidth="2"
                        className="pulse-ring"
                      />
                    )}
                    {/* Outer halo */}
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={r + 8}
                      fill={n.color}
                      opacity={s === "idle" ? 0 : 0.18}
                    />
                    {/* Main disc */}
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={r}
                      fill={`url(#grad-${n.key.replace(/\s/g, "")})`}
                      opacity={s === "idle" ? 0.45 : 1}
                      stroke={stroke}
                      strokeWidth={isSel ? 3 : 1.6}
                    />
                    {/* Status badge in corner */}
                    {s === "done" && (
                      <g>
                        <circle cx={n.x + r - 6} cy={n.y - r + 6} r="9" fill="#22c55e" stroke="#0b0b0f" strokeWidth="2" />
                        <text x={n.x + r - 6} y={n.y - r + 10} textAnchor="middle" fontSize="11" fill="#0b0b0f" fontWeight="700">
                          ✓
                        </text>
                      </g>
                    )}
                    {s === "error" && (
                      <g>
                        <circle cx={n.x + r - 6} cy={n.y - r + 6} r="9" fill="#ef4444" stroke="#0b0b0f" strokeWidth="2" />
                        <text x={n.x + r - 6} y={n.y - r + 10} textAnchor="middle" fontSize="11" fill="#0b0b0f" fontWeight="700">
                          !
                        </text>
                      </g>
                    )}
                    {/* Icon */}
                    <text
                      x={n.x}
                      y={n.y + 10}
                      textAnchor="middle"
                      fontSize={r}
                      style={{ pointerEvents: "none" }}
                    >
                      {n.icon}
                    </text>
                    {/* Name label */}
                    <text
                      x={n.x}
                      y={n.y + r + 22}
                      textAnchor="middle"
                      fontSize="13"
                      fill="white"
                      fontWeight="600"
                      style={{ pointerEvents: "none" }}
                    >
                      {n.label}
                    </text>
                    <text
                      x={n.x}
                      y={n.y + r + 38}
                      textAnchor="middle"
                      fontSize="10"
                      fill="rgba(255,255,255,0.55)"
                      style={{ pointerEvents: "none" }}
                    >
                      {n.desc}
                    </text>
                    {/* Status text */}
                    {s !== "idle" && (
                      <text
                        x={n.x}
                        y={n.y - r - 12}
                        textAnchor="middle"
                        fontSize="10"
                        fill={s === "running" ? n.color : s === "done" ? "#22c55e" : "#ef4444"}
                        fontWeight="600"
                        style={{ pointerEvents: "none" }}
                      >
                        {s.toUpperCase()}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      <AgentDetailPanel
        node={selectedAgent}
        status={selectedStatus}
        message={selectedMessage}
        payload={selectedPayload}
      />
    </div>
  );
}

function ProgressDots({ events }: { events: AgentEvent[] }) {
  return (
    <div className="flex items-center gap-1.5">
      {NODES.map((n) => {
        const last = [...events].reverse().find((e) => e.agent === n.key);
        const s = (last?.status as NodeStatus) || "idle";
        const cls =
          s === "running"
            ? "bg-accent dot-pulse"
            : s === "done"
            ? "bg-good"
            : s === "error"
            ? "bg-danger"
            : "bg-white/15";
        return (
          <span
            key={n.key}
            className={"size-2 rounded-full " + cls}
            title={n.label}
          />
        );
      })}
    </div>
  );
}

function AgentDetailPanel({
  node,
  status,
  message,
  payload,
}: {
  node: AgentNode | null;
  status: NodeStatus;
  message: string | null;
  payload: any;
}) {
  if (!node) {
    return (
      <aside className="card text-sm text-white/55 self-start">
        <div className="text-xs uppercase tracking-widest text-white/40 mb-2">Agent inspector</div>
        Click any node to inspect what that agent produced. The view auto-selects the
        currently-running agent as the council streams.
      </aside>
    );
  }

  const tone =
    status === "running"
      ? "border-accent/50 ring-accent/30"
      : status === "done"
      ? "border-good/50 ring-good/30"
      : status === "error"
      ? "border-danger/50 ring-danger/30"
      : "border-white/15";

  return (
    <aside className={"card self-start space-y-3 ring-1 transition " + tone}>
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-center gap-2">
          <div
            className="size-9 rounded-xl flex items-center justify-center text-xl"
            style={{ background: `${node.color}22`, border: `1px solid ${node.color}55` }}
          >
            {node.icon}
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-white/40">Agent</div>
            <div className="text-sm font-semibold">{node.label}</div>
          </div>
        </div>
        <StatusBadge status={status} />
      </div>

      {message && (
        <div className="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2 text-xs text-white/80 leading-relaxed">
          {message}
        </div>
      )}

      {payload ? (
        <PayloadView agent={node.key} payload={payload} />
      ) : (
        <div className="text-xs text-white/55">
          {status === "running"
            ? "Running… output will appear when this agent finishes."
            : status === "done"
            ? "No output captured."
            : "Idle. Run the council to populate this view."}
        </div>
      )}
    </aside>
  );
}

function StatusBadge({ status }: { status: NodeStatus }) {
  if (status === "running") {
    return (
      <span className="text-[10px] font-semibold uppercase tracking-widest text-accent flex items-center gap-1.5">
        <span className="size-1.5 rounded-full bg-accent dot-pulse" />
        Running
      </span>
    );
  }
  if (status === "done") {
    return <span className="text-[10px] font-semibold uppercase tracking-widest text-good">Done ✓</span>;
  }
  if (status === "error") {
    return <span className="text-[10px] font-semibold uppercase tracking-widest text-danger">Error</span>;
  }
  return <span className="text-[10px] font-semibold uppercase tracking-widest text-white/45">Queued</span>;
}

function PayloadView({ agent, payload }: { agent: string; payload: any }) {
  // Render a friendly summary based on the agent
  if (agent === "JD Cleaner") {
    return (
      <div className="space-y-2 text-xs">
        <Field label="Cleaned title" value={payload.clean_title} />
        {Array.isArray(payload.capability_blocks) && (
          <Tags label="Capability blocks" items={payload.capability_blocks} />
        )}
        {Array.isArray(payload.raw_filters) && payload.raw_filters.length > 0 && (
          <div>
            <Label>Raw filters detected</Label>
            <ul className="list-disc pl-4 text-white/70 space-y-0.5">
              {payload.raw_filters.map((f: any, i: number) => (
                <li key={i}>
                  {f.value || f.type}
                  {f.type ? <span className="text-white/40"> · {f.type}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }
  if (agent === "Role Decomposition") {
    const tg = payload.task_graph || [];
    return (
      <div className="space-y-2 text-xs">
        <Tags label="Must-have" items={payload.must_have_skills || []} />
        <Tags label="Trainable" items={payload.trainable_skills || []} tone="accent" />
        {tg.length > 0 && (
          <div>
            <Label>Task graph ({tg.length} blocks)</Label>
            <ul className="space-y-1">
              {tg.slice(0, 3).map((g: any, i: number) => (
                <li key={i} className="text-white/80">
                  <span className="text-white/45">▸</span> {g.block}{" "}
                  <span className="text-white/45">({(g.tasks || []).length} tasks)</span>
                </li>
              ))}
              {tg.length > 3 && (
                <li className="text-white/45">+ {tg.length - 3} more blocks</li>
              )}
            </ul>
          </div>
        )}
      </div>
    );
  }
  if (agent === "Bias Lens") {
    const lift = payload.pool_lift || {};
    return (
      <div className="space-y-2 text-xs">
        {Array.isArray(payload.bias_warnings) && payload.bias_warnings.length > 0 && (
          <div>
            <Label tone="warn">Bias filters detected</Label>
            <ul className="space-y-1.5">
              {payload.bias_warnings.slice(0, 3).map((b: any, i: number) => (
                <li key={i} className="rounded-lg border border-warn/25 bg-warn/[0.05] px-2 py-1.5">
                  <div className="text-white/90">{b.filter}</div>
                  <div className="text-white/55 text-[11px]">{b.reason}</div>
                </li>
              ))}
            </ul>
          </div>
        )}
        {(lift.before_eligible || lift.after_relaxed) && (
          <div className="rounded-lg border border-accent/30 bg-accent/[0.06] px-2 py-1.5">
            <Label tone="accent">Pool lift</Label>
            <div className="text-white/85">
              {lift.before_eligible} → <span className="font-semibold">{lift.after_relaxed}</span>{" "}
              <span className="text-accent">({lift.multiplier}×)</span>
            </div>
          </div>
        )}
      </div>
    );
  }
  if (agent === "Bridge Planner") {
    const modules = payload.modules || [];
    return (
      <div className="space-y-2 text-xs">
        <div className="flex items-center gap-3">
          <Stat label="Total" value={`${payload.total_days ?? "—"}d`} />
          <Stat label="Cost" value={`${payload.total_cost ?? 0}`} />
          <Stat label="Lift" value={`+${payload.expected_match_lift ?? 0}pp`} tone="good" />
        </div>
        {modules.length > 0 && (
          <div>
            <Label tone="good">Modules</Label>
            <ul className="space-y-0.5 text-white/80">
              {modules.slice(0, 4).map((m: any, i: number) => (
                <li key={i}>
                  <span className="text-white/45">▸</span> {m.name}{" "}
                  <span className="text-white/45">· {m.duration_days}d</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }
  if (agent === "Employer Trust") {
    const tone =
      payload.score >= 85 ? "text-good" : payload.score >= 70 ? "text-accent" : payload.score >= 55 ? "text-warn" : "text-danger";
    return (
      <div className="space-y-2 text-xs">
        <div className="flex items-baseline gap-3">
          <div className={"text-3xl font-semibold " + tone}>{payload.score}</div>
          <div className="text-white/60">{payload.grade}</div>
        </div>
        {Array.isArray(payload.breakdown) && (
          <ul className="space-y-0.5 text-[11px]">
            {payload.breakdown.slice(0, 5).map((b: any, i: number) => (
              <li key={i} className="flex items-center justify-between border-b border-white/5 py-0.5">
                <span className="text-white/70">{b.factor}</span>
                <span className={
                  "font-mono " + (b.delta > 0 ? "text-good" : b.delta < 0 ? "text-danger" : "text-white/40")
                }>
                  {b.delta > 0 ? "+" : ""}
                  {b.delta}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  if (agent === "Demand Forecast") {
    const tone =
      payload.gap_signal === "surplus" ? "text-good"
      : payload.gap_signal === "balanced" ? "text-accent"
      : payload.gap_signal === "shortage" ? "text-warn"
      : "text-danger";
    return (
      <div className="space-y-2 text-xs">
        <div className="flex items-center gap-3">
          <Stat label="90d demand" value={payload.expected_demand} />
          <Stat label="Ready" value={payload.estimated_supply_ready} />
          <Stat label="After bridge" value={payload.estimated_supply_after_bridge} tone="good" />
        </div>
        <div className="flex items-center gap-3">
          <span className={"text-[10px] uppercase tracking-widest " + tone}>{payload.gap_signal}</span>
          <span className="text-[10px] uppercase tracking-widest text-white/55">{payload.fill_outlook}</span>
        </div>
        {payload.fill_reason && (
          <p className="text-white/65 leading-relaxed">{payload.fill_reason}</p>
        )}
        {Array.isArray(payload.recommendations) && payload.recommendations.length > 0 && (
          <div>
            <Label>Recommendations</Label>
            <ul className="list-disc pl-4 text-white/75 space-y-0.5">
              {payload.recommendations.slice(0, 3).map((r: string, i: number) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }
  return (
    <pre className="text-[10px] text-white/65 max-h-48 overflow-auto rounded-md bg-black/30 p-2">
      {JSON.stringify(payload, null, 2)}
    </pre>
  );
}

function Field({ label, value }: { label: string; value: any }) {
  if (!value) return null;
  return (
    <div>
      <Label>{label}</Label>
      <div className="text-white/85">{value}</div>
    </div>
  );
}

function Tags({ label, items, tone }: { label: string; items: any[]; tone?: string }) {
  if (!items?.length) return null;
  const cls = tone === "accent" ? "border-accent/30 bg-accent/[0.06] text-accent" : "border-white/15 bg-white/[0.04] text-white/85";
  return (
    <div>
      <Label tone={tone}>{label}</Label>
      <div className="flex flex-wrap gap-1">
        {items.slice(0, 6).map((t: any, i: number) => (
          <span key={i} className={"text-[10px] px-1.5 py-0.5 rounded-full border " + cls}>
            {typeof t === "string" ? t : t.skill || t.name || JSON.stringify(t)}
          </span>
        ))}
      </div>
    </div>
  );
}

function Label({ children, tone }: { children: React.ReactNode; tone?: string }) {
  const cls =
    tone === "accent" ? "text-accent" :
    tone === "good" ? "text-good" :
    tone === "warn" ? "text-warn" :
    "text-white/40";
  return <div className={"text-[10px] uppercase tracking-widest mb-0.5 " + cls}>{children}</div>;
}

function Stat({ label, value, tone }: { label: string; value: any; tone?: string }) {
  const cls = tone === "good" ? "text-good" : tone === "accent" ? "text-accent" : "text-white";
  return (
    <div className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 flex-1">
      <div className="text-[9px] uppercase tracking-widest text-white/40">{label}</div>
      <div className={"text-xs font-semibold " + cls}>{value}</div>
    </div>
  );
}

function bezierPath(x1: number, y1: number, x2: number, y2: number) {
  const dy = (y2 - y1) * 0.5;
  return `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`;
}

function hasAnyRunning(statusByAgent: Record<string, NodeStatus>, nodes: AgentNode[]): boolean {
  return nodes.some((n) => statusByAgent[n.key] === "running");
}
