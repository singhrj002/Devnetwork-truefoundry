"use client";

import { useEffect, useState } from "react";

export type AgentEvent = {
  agent: string;
  status: "running" | "done" | "error" | "started";
  message: string;
  payload?: any;
};

const YOUTH_AGENT_ORDER = [
  "Skill Mapper",
  "Invisible Translator",
  "Barrier Agent",
  "Labor Market Agent",
  "Route Optimizer",
];

export const EMPLOYER_AGENT_ORDER = [
  "JD Cleaner",
  "Role Decomposition",
  "Bias Lens",
  "Bridge Planner",
  "Employer Trust",
  "Demand Forecast",
];

export function AgentCouncil({
  events,
  agents = YOUTH_AGENT_ORDER,
  title = "Agent Council",
}: {
  events: AgentEvent[];
  agents?: string[];
  title?: string;
}) {
  const status = (name: string) => {
    const last = [...events].reverse().find((e) => e.agent === name);
    return last?.status ?? "pending";
  };
  return (
    <div className="card">
      <div className="text-sm uppercase tracking-widest text-white/40 mb-4">{title}</div>
      <ul className="space-y-3">
        {agents.map((name) => {
          const s = status(name);
          return (
            <li key={name} className="flex items-center gap-3 text-sm">
              <span
                className={
                  "size-2.5 rounded-full " +
                  (s === "running"
                    ? "bg-accent dot-pulse"
                    : s === "done"
                    ? "bg-good"
                    : s === "error"
                    ? "bg-danger"
                    : "bg-white/20")
                }
              />
              <span className="font-medium w-44">{name}</span>
              <span className="text-white/60 truncate">
                {[...events].reverse().find((e) => e.agent === name)?.message ?? "queued"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function useAgentStream(url: string, body: any, start: boolean) {
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [done, setDone] = useState(false);
  const [final, setFinal] = useState<any | null>(null);
  const [youthId, setYouthId] = useState<number | null>(null);
  const [roleId, setRoleId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!start) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok || !res.body) {
          setError(`HTTP ${res.status}`);
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (!cancelled) {
          const { value, done: streamDone } = await reader.read();
          if (streamDone) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() || "";
          for (const chunk of chunks) {
            const line = chunk.replace(/^data:\s*/, "").trim();
            if (!line) continue;
            try {
              const evt: AgentEvent = JSON.parse(line);
              setEvents((prev) => [...prev, evt]);
              if (evt.agent === "system" && evt.payload?.youth_id) {
                setYouthId(evt.payload.youth_id);
              }
              if (evt.agent === "system" && evt.payload?.role_id) {
                setRoleId(evt.payload.role_id);
              }
              if (evt.agent === "orchestrator" && evt.status === "done") {
                setFinal(evt.payload);
                setDone(true);
              }
            } catch {
              // ignore non-JSON keep-alives
            }
          }
        }
      } catch (e: any) {
        setError(String(e?.message || e));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start]);

  return { events, done, final, youthId, roleId, error };
}
