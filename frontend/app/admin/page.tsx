"use client";

import { useEffect, useMemo, useState } from "react";
import { api, HeatmapRow } from "../../lib/api";

type GlobalSummary = {
  hpus: number;
  ogi: number;
  twi: number;
  regions: number;
  mapped_youth: number;
  live_roles: number;
};

const COUNTRY_PACK_DETAILS: Record<string, {
  flag: string;
  taxonomy: string;
  languages: string[];
  schemes: string[];
  notes: string;
}> = {
  India: {
    flag: "🇮🇳",
    taxonomy: "NSDC-aligned skill taxonomy",
    languages: ["Hindi", "English", "Tamil", "Telugu", "Marathi", "Bengali"],
    schemes: ["Skill India", "Apprenticeship", "PMKVY", "Stand-Up India"],
    notes: "District-level safety + transport scoring. Women-safe commute weighted in routing.",
  },
  Kenya: {
    flag: "🇰🇪",
    taxonomy: "TVET taxonomy",
    languages: ["Swahili", "English", "Luo"],
    schemes: ["Ajira Digital Hub", "Kazi Mtaani", "Hustler Fund"],
    notes: "Mobile-money / M-Pesa signals are first-class skill evidence.",
  },
  "United Kingdom": {
    flag: "🇬🇧",
    taxonomy: "Apprenticeship standards",
    languages: ["English"],
    schemes: ["Kickstart", "Local Authority funded apprenticeships"],
    notes: "Health & social care + tech apprenticeships prioritised; degree filters minimised.",
  },
};

export default function AdminPage() {
  const [rows, setRows] = useState<HeatmapRow[]>([]);
  const [summary, setSummary] = useState<GlobalSummary | null>(null);

  useEffect(() => {
    api.heatmap().then(setRows).catch(() => {});
    api.globalSummary().then(setSummary).catch(() => {});
  }, []);

  const byCountry = useMemo(() => {
    const map = new Map<string, HeatmapRow[]>();
    for (const r of rows) {
      const list = map.get(r.country) || [];
      list.push(r);
      map.set(r.country, list);
    }
    return map;
  }, [rows]);

  return (
    <div className="space-y-8">
      <div>
        <span className="tag">Country pack admin</span>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight mt-3">
          One protocol. Every country.
        </h1>
        <p className="muted mt-2 max-w-2xl">
          Each country defines opportunity through its own data: taxonomy, wages, schemes, mobility,
          credential rules. The agents recalibrate; the surface stays the same.
        </p>
      </div>

      {summary && (
        <div className="grid md:grid-cols-4 gap-4">
          <Stat label="Active country packs" value={byCountry.size} />
          <Stat label="Regions configured" value={summary.regions} />
          <Stat label="Mapped youth" value={summary.mapped_youth} />
          <Stat label="HPUS · weighted" value={summary.hpus} suffix="/100" tone="good" />
        </div>
      )}

      <section className="space-y-4">
        <div className="text-sm uppercase tracking-widest text-white/40">Country packs</div>
        <div className="grid lg:grid-cols-3 gap-4">
          {Array.from(byCountry.entries()).map(([country, regions]) => (
            <CountryPackCard key={country} country={country} regions={regions} />
          ))}
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-6">
        <div className="card space-y-3">
          <div className="text-sm uppercase tracking-widest text-white/40">Agent calibration</div>
          <p className="text-sm text-white/70">
            Each agent has knobs that admins tune per region. The defaults are what the demo runs with;
            production deployments override them via the country pack.
          </p>
          <ul className="space-y-2 text-sm">
            <Knob label="Skill Mapper · informal-skill weight" value="1.4×" />
            <Knob label="Barrier · transport weight" value="0.6" />
            <Knob label="Barrier · women-safe weight" value="0.7" />
            <Knob label="Route Optimizer · time-to-income weight" value="0.4" />
            <Knob label="Bias Lens · pool-lift floor" value="2.0×" />
            <Knob label="Demand Forecast · horizon" value="90 days" />
          </ul>
        </div>

        <div className="card space-y-3">
          <div className="text-sm uppercase tracking-widest text-white/40">System health</div>
          <ul className="space-y-2 text-sm">
            <Health label="Postgres" value="healthy" tone="good" />
            <Health label="OpenRouter LLM" value="connected" tone="good" />
            <Health label="ElevenLabs voice" value="connected" tone="good" />
            <Health label="Web Speech (browser)" value="primary STT" tone="accent" />
            <Health label="Bias-detection drift" value="within tolerance" tone="good" />
            <Health label="Unverified employers" value="0" tone="good" />
          </ul>
          <div className="text-xs text-white/45 border-t border-white/10 pt-3">
            Demo build: knobs are read-only. The live deployment exposes them via /api/admin/config.
          </div>
        </div>
      </section>

      <section className="card space-y-3">
        <div className="text-sm uppercase tracking-widest text-white/40">Add a country pack (roadmap)</div>
        <ol className="text-sm text-white/85 list-decimal list-inside space-y-1.5">
          <li>Upload labor-market data (sector demand, wage bands, employer registry).</li>
          <li>Map local education routes to the canonical skill taxonomy.</li>
          <li>Configure language pack, mobility radii, women-safe rules.</li>
          <li>Connect government scheme registry + credential validation.</li>
          <li>Calibrate agent weights for the region.</li>
          <li>Open the protocol — youth, employers, NGOs, government plug in.</li>
        </ol>
      </section>
    </div>
  );
}

function CountryPackCard({ country, regions }: { country: string; regions: HeatmapRow[] }) {
  const meta = COUNTRY_PACK_DETAILS[country];
  const flag = meta?.flag || "🌍";
  const youthTotal = regions.reduce((acc, r) => acc + r.youth_population, 0);
  const sectorPool = Array.from(
    new Set(regions.flatMap((r) => (r.metrics?.top_sectors as string[]) || []))
  ).slice(0, 6);

  return (
    <div className="card relative overflow-hidden">
      <div className="absolute -top-12 -right-12 size-44 rounded-full bg-accent/20 blur-3xl" />
      <div className="relative space-y-3">
        <div className="flex items-center gap-3">
          <div className="text-3xl">{flag}</div>
          <div>
            <div className="text-lg font-semibold">{country}</div>
            <div className="text-xs text-white/60">
              {regions.length} regions · {youthTotal.toLocaleString()} youth
            </div>
          </div>
        </div>

        {meta && (
          <>
            <div className="text-xs uppercase tracking-widest text-white/40 mt-1">Taxonomy</div>
            <div className="text-sm text-white/80">{meta.taxonomy}</div>

            <div className="text-xs uppercase tracking-widest text-white/40 mt-2">Languages</div>
            <div className="flex flex-wrap gap-1">
              {meta.languages.map((l) => (
                <span key={l} className="tag !text-[11px] !px-2 !py-0.5">{l}</span>
              ))}
            </div>

            <div className="text-xs uppercase tracking-widest text-white/40 mt-2">Schemes</div>
            <div className="flex flex-wrap gap-1">
              {meta.schemes.map((s) => (
                <span key={s} className="tag !text-[11px] !px-2 !py-0.5">{s}</span>
              ))}
            </div>
          </>
        )}

        <div className="text-xs uppercase tracking-widest text-white/40 mt-2">Top sectors</div>
        <div className="flex flex-wrap gap-1">
          {sectorPool.length === 0 ? (
            <span className="text-xs text-white/40">—</span>
          ) : (
            sectorPool.map((s) => (
              <span key={s} className="tag !text-[11px] !px-2 !py-0.5">{s}</span>
            ))
          )}
        </div>

        {meta?.notes && (
          <div className="text-xs text-white/55 border-t border-white/10 pt-2 leading-relaxed">
            {meta.notes}
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, suffix, tone }: { label: string; value: any; suffix?: string; tone?: string }) {
  const cls = tone === "good" ? "text-good" : tone === "accent" ? "text-accent" : "";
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

function Knob({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
      <span className="text-white/80">{label}</span>
      <span className="font-mono text-xs text-accent">{value}</span>
    </li>
  );
}

function Health({ label, value, tone }: { label: string; value: string; tone: string }) {
  const cls = tone === "good" ? "text-good" : tone === "accent" ? "text-accent" : "text-warn";
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
      <span className="text-white/80">{label}</span>
      <span className={"text-xs " + cls}>{value}</span>
    </li>
  );
}
