"use client";

import { useEffect, useState } from "react";

type Status = {
  gateway: "truefoundry" | "openrouter";
  base_url: string;
  key_configured: boolean;
  model: string;
  chaos_rate: number;
};

/**
 * Header-mounted resilience indicator. Reads /api/health and shows:
 *   - 🛡 Which gateway is live (TrueFoundry vs direct OpenRouter)
 *   - ⚡ Chaos-mode rate (if > 0) — proves resilience demo is real
 *   - 🧬 Active model id
 *
 * Auto-refreshes every 15s so flipping `LUMEN_CHAOS_MODE` between requests
 * updates the badge live during a demo.
 */
export function GatewayStatus() {
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fetchStatus = async () => {
      try {
        const r = await fetch("/api/health", { cache: "no-store" });
        if (!r.ok) return;
        const data = await r.json();
        if (!cancelled && data?.llm) setStatus(data.llm);
      } catch {
        // health endpoint unreachable — leave existing status
      }
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 15_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  if (!status) return null;

  const isTFY = status.gateway === "truefoundry";
  const chaosOn = status.chaos_rate > 0;
  const modelShort = status.model.split("/").pop() || status.model;

  return (
    <div className="flex items-center gap-1.5">
      <span
        className={
          "hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium " +
          (isTFY
            ? "border-good/40 bg-good/10 text-good"
            : "border-accent/30 bg-accent/10 text-accent")
        }
        title={`LLM gateway · ${status.base_url}`}
      >
        🛡 {isTFY ? "TrueFoundry Gateway" : "OpenRouter"}
      </span>

      <span
        className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-white/65"
        title="Active model id"
      >
        🧬 {modelShort}
      </span>

      {chaosOn && (
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-warn/40 bg-warn/15 px-2 py-0.5 text-[10px] font-semibold text-warn dot-pulse"
          title={`Chaos mode active: ${Math.round(status.chaos_rate * 100)}% of LLM calls will fail. Deterministic fallbacks take over.`}
        >
          ⚡ CHAOS {Math.round(status.chaos_rate * 100)}%
        </span>
      )}
    </div>
  );
}
