"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { api, HeatmapRow } from "../../lib/api";
import { Heatmap } from "../../components/Heatmap";
import { SkillDemandPanel } from "../../components/SkillDemandPanel";
import { PolicyCouncil } from "../../components/PolicyCouncil";

const WorldMap = dynamic(() => import("../../components/WorldMapLeaflet"), {
  ssr: false,
  loading: () => (
    <div className="card text-white/60 text-sm" style={{ minHeight: 540 }}>
      Loading interactive world map…
    </div>
  ),
});

const EmployerDemandMap = dynamic(() => import("../../components/EmployerDemandMap"), {
  ssr: false,
  loading: () => (
    <div className="card text-white/60 text-sm" style={{ minHeight: 480 }}>
      Loading employer demand map…
    </div>
  ),
});

export default function IntelligencePage() {
  const [rows, setRows] = useState<HeatmapRow[]>([]);
  const [summary, setSummary] = useState<any | null>(null);
  const [demand, setDemand] = useState<any | null>(null);
  const [highlightedSkill, setHighlightedSkill] = useState<string | null>(null);
  const [selected, setSelected] = useState<HeatmapRow | null>(null);
  const [sim, setSim] = useState<any | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [opts, setOpts] = useState({
    remove_degree_filter: false,
    transport_voucher: false,
    bridge_program: false,
    language_support: false,
  });
  const [councilOpen, setCouncilOpen] = useState(false);
  const [councilCountry, setCouncilCountry] = useState<string>("");

  useEffect(() => {
    api.heatmap().then((r) => { setRows(r); setSelected(r[0] || null); }).catch(() => {});
    api.globalSummary().then(setSummary).catch(() => {});
    api.skillDemand().then(setDemand).catch(() => {});
  }, []);

  const runSim = async () => {
    if (!selected) return;
    setSimLoading(true);
    try {
      const out = await api.simulate({ region_id: selected.region_id, ...opts });
      setSim(out);
    } finally {
      setSimLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <span className="tag">Development Intelligence</span>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight mt-3">
          Where is human potential being wasted?
        </h1>
        <p className="muted mt-2 max-w-2xl">
          Signature indices computed from the live opportunity graph: gaps, friction, equity, and absorption — across regions.
        </p>
      </div>

      {summary && (
        <div className="grid md:grid-cols-4 gap-4">
          <SummaryCard label="Human Potential Unlock" value={summary.hpus} sub="weighted average" tone="good" />
          <SummaryCard label="Opportunity Gap Index" value={summary.ogi} sub="lower is better" tone="bad" />
          <SummaryCard label="Talent Waste Index" value={summary.twi} sub="lower is better" tone="bad" />
          <SummaryCard label="Mapped youth · live roles" value={`${summary.mapped_youth} · ${summary.live_roles}`} sub={`${summary.regions} regions`} />
        </div>
      )}

      <div className="card flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="text-xs uppercase tracking-widest text-warn">🏛️ Policy Council</div>
          <div className="text-base font-semibold mt-0.5">
            Run the AI policy council for an action plan.
          </div>
          <p className="text-sm text-white/65 mt-0.5 max-w-xl">
            Three agents analyse the data live: Diagnosis → Interventions → Funding & Equity audit.
            Output is a fundable plan with ROI estimates and scheme alignment.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            className="select max-w-xs"
            value={councilCountry}
            onChange={(e) => setCouncilCountry(e.target.value)}
          >
            <option value="">All countries</option>
            <option value="India">India</option>
            <option value="Kenya">Kenya</option>
            <option value="United Kingdom">United Kingdom</option>
          </select>
          <button
            className="btn-primary"
            onClick={() => setCouncilOpen((v) => !v)}
          >
            {councilOpen ? "Hide policy council" : "Run policy council →"}
          </button>
        </div>
      </div>

      {councilOpen && (
        <PolicyCouncil
          key={councilCountry || "all"}
          country={councilCountry || null}
          onClose={() => setCouncilOpen(false)}
        />
      )}

      <WorldMap
        rows={rows}
        onSelect={setSelected}
        selectedId={selected?.region_id}
        demandData={demand}
      />

      {demand && (
        <section className="space-y-5">
          <div>
            <span className="tag">Employer demand & skill gap</span>
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight mt-2">
              Where is the work, and who can do it?
            </h2>
            <p className="text-sm text-white/60 mt-1 max-w-2xl">
              Open positions aggregated from every employer's industry demand profile.
              Click any skill below to see exactly which regions and employers need it.
            </p>
          </div>

          <EmployerDemandMap
            employers={demand.employers || []}
            regions={demand.regions || []}
            highlightedSkill={highlightedSkill}
          />

          <SkillDemandPanel
            topDemand={demand.top_demand || []}
            topGaps={demand.top_gaps || []}
            industries={demand.industries || []}
            totals={demand.totals || { open_positions: 0, active_employers: 0, skills_tracked: 0, mapped_youth: 0 }}
            selectedSkill={highlightedSkill}
            onSelectSkill={setHighlightedSkill}
          />
        </section>
      )}

      <Heatmap rows={rows} onSelect={setSelected} />

      {selected && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="card">
            <div className="text-xs uppercase tracking-widest text-white/40">Region</div>
            <div className="text-2xl font-semibold tracking-tight">{selected.district}</div>
            <div className="text-sm muted">{selected.state} · {selected.country}</div>

            <div className="grid grid-cols-2 gap-3 mt-5">
              {Object.entries(selected.indices).map(([k, v]) => (
                <div key={k} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <div className="text-[11px] uppercase tracking-widest text-white/40">
                    {k.replaceAll("_", " ")}
                  </div>
                  <div className="text-2xl font-semibold">{v}</div>
                </div>
              ))}
            </div>

            {Array.isArray(selected.metrics?.top_sectors) && (
              <div className="mt-5">
                <div className="text-xs uppercase tracking-widest text-white/40 mb-1.5">Top local sectors</div>
                <div className="flex flex-wrap gap-1.5">
                  {selected.metrics.top_sectors.map((s: string, i: number) => <span key={i} className="tag">{s}</span>)}
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <div className="text-xs uppercase tracking-widest text-white/40 mb-3">What-If Policy Simulator</div>
            <div className="space-y-2 text-sm">
              <Toggle
                label="Remove degree filter for entry-level roles"
                value={opts.remove_degree_filter}
                onChange={(v) => setOpts({ ...opts, remove_degree_filter: v })}
              />
              <Toggle
                label="Transport voucher for women-safe commute"
                value={opts.transport_voucher}
                onChange={(v) => setOpts({ ...opts, transport_voucher: v })}
              />
              <Toggle
                label="14-day bridge program"
                value={opts.bridge_program}
                onChange={(v) => setOpts({ ...opts, bridge_program: v })}
              />
              <Toggle
                label="Local-language support layer"
                value={opts.language_support}
                onChange={(v) => setOpts({ ...opts, language_support: v })}
              />
            </div>
            <button onClick={runSim} className="btn-primary mt-4" disabled={simLoading}>
              {simLoading ? "Simulating..." : "Run simulation"}
            </button>

            {sim && sim.before && sim.after && (
              <div className="mt-5 space-y-3">
                <div className="text-xs uppercase tracking-widest text-white/40">Predicted impact</div>
                <Compare before={sim.before} after={sim.after} k="opportunity_gap_index" label="Opportunity Gap" />
                <Compare before={sim.before} after={sim.after} k="talent_waste_index" label="Talent Waste" />
                <Compare before={sim.before} after={sim.after} k="youth_friction_score" label="Youth Friction" />
                <Compare before={sim.before} after={sim.after} k="skill_to_economy_conversion" label="Skill→Economy Conversion" />
                <Compare before={sim.before} after={sim.after} k="human_potential_unlock_score" label="Human Potential Unlock" />
                {sim.notes?.length > 0 && (
                  <ul className="text-sm text-white/70 list-disc list-inside pt-2">
                    {sim.notes.map((n: string, i: number) => <li key={i}>{n}</li>)}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value, sub, tone }: { label: string; value: any; sub: string; tone?: "good" | "bad" }) {
  return (
    <div className="card">
      <div className="text-xs uppercase tracking-widest text-white/40">{label}</div>
      <div className={"metric mt-1 " + (tone === "good" ? "text-good" : tone === "bad" ? "text-warn" : "")}>
        {value}
      </div>
      <div className="text-xs muted mt-1">{sub}</div>
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 cursor-pointer">
      <span>{label}</span>
      <button
        type="button"
        onClick={() => onChange(!value)}
        className={"relative inline-flex h-6 w-11 items-center rounded-full transition " + (value ? "bg-accent" : "bg-white/15")}
      >
        <span className={"inline-block h-5 w-5 transform rounded-full bg-white transition " + (value ? "translate-x-5" : "translate-x-0.5")} />
      </button>
    </label>
  );
}

function Compare({ before, after, k, label }: { before: any; after: any; k: string; label: string }) {
  const b = before[k];
  const a = after[k];
  const delta = a - b;
  const positive = ["skill_to_economy_conversion", "human_potential_unlock_score", "regional_equity_score", "employer_absorption", "opportunity_access", "potential"].includes(k);
  const good = positive ? delta > 0 : delta < 0;
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-white/70">{label}</span>
      <span className="text-sm">
        {b} → <span className="font-semibold">{a}</span>{" "}
        <span className={"ml-2 text-xs " + (good ? "text-good" : delta === 0 ? "text-white/40" : "text-danger")}>
          {delta >= 0 ? "+" : ""}{delta}
        </span>
      </span>
    </div>
  );
}
