"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

type Globals = { hpus: number; ogi: number; twi: number; regions: number; mapped_youth: number; live_roles: number };

export default function Landing() {
  const [globals, setGlobals] = useState<Globals | null>(null);

  useEffect(() => {
    api.globalSummary().then(setGlobals).catch(() => {});
  }, []);

  return (
    <div className="space-y-24">
      <Hero globals={globals} />
      <StatsStrip globals={globals} />
      <Pillars />
      <Personas />
      <FlowLoop />
      <AgentCouncilPreview />
      <SignatureMetrics />
      <CountryPacks />
      <FinalCTA />
    </div>
  );
}

/* --------------------------------- HERO --------------------------------- */

function Hero({ globals }: { globals: Globals | null }) {
  return (
    <section className="relative pt-4">
      <div className="absolute -top-32 left-1/4 size-[420px] rounded-full bg-accent/30 blur-[140px] pointer-events-none" />
      <div className="absolute top-10 right-0 size-[360px] rounded-full bg-accent2/25 blur-[140px] pointer-events-none" />
      <div className="absolute -bottom-20 left-0 size-[320px] rounded-full bg-good/20 blur-[140px] pointer-events-none" />

      <div className="grid lg:grid-cols-[1.2fr_1fr] gap-10 items-center relative">
        <div className="space-y-6">
          <span className="tag">
            <span className="size-1.5 rounded-full bg-accent dot-pulse mr-1.5" />
            Opportunity infrastructure for youth
          </span>
          <h1 className="text-5xl md:text-7xl font-semibold tracking-[-0.02em] leading-[1.02]">
            Young people are not unskilled.
            <br />
            <span className="bg-gradient-to-r from-accent via-accent2 to-good bg-clip-text text-transparent">
              Their skills are hidden.
            </span>
          </h1>
          <p className="text-white/70 max-w-xl text-lg leading-relaxed">
            <span className="text-white">Lumen</span> is the missing protocol between human potential
            and economic opportunity. One graph, four stakeholders, six countries — turning hidden
            skills into routed income.
          </p>
          <div className="flex gap-3 flex-wrap">
            <Link href="/youth/login" className="btn-primary glow">
              Sign in as a youth →
            </Link>
            <Link href="/employer/post" className="btn-ghost">
              Post a role
            </Link>
            <Link href="/intelligence" className="btn-ghost">
              Government view
            </Link>
          </div>
          <div className="flex items-center gap-4 text-xs text-white/50 pt-2">
            <span>Live demo · {globals?.regions ?? "—"} regions seeded · India · Kenya · UK</span>
          </div>
        </div>

        <HeroVisual />
      </div>
    </section>
  );
}

function HeroVisual() {
  return (
    <div className="card relative overflow-hidden" style={{ minHeight: 420 }}>
      <div className="absolute -top-16 -right-16 size-72 rounded-full bg-accent/30 blur-3xl" />
      <div className="absolute -bottom-16 -left-16 size-72 rounded-full bg-accent2/30 blur-3xl" />
      <div className="relative space-y-5">
        <div className="flex items-center justify-between">
          <div className="text-sm uppercase tracking-widest text-white/40">Live Skill DNA</div>
          <div className="text-[11px] text-white/40">streaming</div>
        </div>

        <div className="rounded-xl border border-white/10 bg-black/30 p-3.5">
          <div className="text-xs text-white/50 mb-1">Asha · 19 · Lucknow · Hindi/English</div>
          <div className="text-sm text-white/85 italic leading-relaxed">
            "I help my mother's tailoring business — take WhatsApp orders, click photos, manage payments..."
          </div>
        </div>

        <div className="space-y-2">
          {[
            { label: "WhatsApp commerce", v: 0.92, ev: "Daily orders" },
            { label: "Customer handling", v: 0.9, ev: "Replies all day" },
            { label: "Product photography", v: 0.78, ev: "Edits on phone" },
            { label: "Cash handling", v: 0.8, ev: "Manages payments" },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-3 text-sm">
              <div className="w-44 truncate">{s.label}</div>
              <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-accent to-good transition-all"
                  style={{ width: `${s.v * 100}%` }}
                />
              </div>
              <div className="text-xs text-white/40 w-10 text-right">{Math.round(s.v * 100)}%</div>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-white/10">
          <div className="text-xs uppercase tracking-widest text-white/40 mb-1.5">Recommended route</div>
          <div className="rounded-xl border border-good/30 bg-good/10 p-3">
            <div className="font-medium">E-commerce Operations Assistant</div>
            <div className="text-xs text-white/70 mt-1">
              78% match · 45 days to income · ₹18k–25k/mo · 5.2 km away
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ STATS STRIP ------------------------------ */

function StatsStrip({ globals }: { globals: Globals | null }) {
  const stats = [
    { label: "Mapped youth", value: globals?.mapped_youth ?? 0, suffix: "" },
    { label: "Live employer roles", value: globals?.live_roles ?? 0, suffix: "" },
    { label: "Regions across 3 countries", value: globals?.regions ?? 0, suffix: "" },
    { label: "Human Potential Unlock", value: globals?.hpus ?? 0, suffix: "/100", tone: "good" },
  ];
  return (
    <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {stats.map((s) => (
        <div key={s.label} className="card text-center">
          <div className={"metric " + (s.tone === "good" ? "text-good" : "")}>
            {s.value}
            <span className="text-base text-white/40">{s.suffix}</span>
          </div>
          <div className="text-xs muted mt-1">{s.label}</div>
        </div>
      ))}
    </section>
  );
}

/* ------------------------------ THREE PILLARS ----------------------------- */

function Pillars() {
  return (
    <section className="grid md:grid-cols-3 gap-5">
      <Pillar
        kicker="Discover"
        title="Hidden skills become visible"
        body="Voice intake, invisible-skills translator, and a Skill DNA card that recognises informal experience as real ability."
        accent="from-accent/40"
      />
      <Pillar
        kicker="Route"
        title="Realistic paths to income"
        body="Economic GPS routes ranked by match, time-to-income, distance, automation risk, and barriers — not job-board keywords."
        accent="from-accent2/40"
      />
      <Pillar
        kicker="Allocate"
        title="Governments see where it's broken"
        body="Eight signature indices, regional heatmaps, and a What-If Policy Simulator that scores intervention ROI."
        accent="from-good/40"
      />
    </section>
  );
}

function Pillar({ kicker, title, body, accent }: { kicker: string; title: string; body: string; accent: string }) {
  return (
    <div className="card relative overflow-hidden">
      <div className={"absolute -top-20 -right-20 size-44 rounded-full blur-3xl bg-gradient-to-br " + accent} />
      <div className="relative">
        <div className="text-[11px] uppercase tracking-widest text-white/40">{kicker}</div>
        <div className="text-xl font-medium mt-1.5">{title}</div>
        <p className="text-white/70 text-sm mt-2 leading-relaxed">{body}</p>
      </div>
    </div>
  );
}

/* -------------------------------- PERSONAS -------------------------------- */

function Personas() {
  const items: PersonaProps[] = [
    {
      icon: "🧑‍🎓",
      role: "Youth",
      tagline: "Skills, not credentials.",
      gives: ["Voice story", "Daily life", "Constraints"],
      gets: ["Skill DNA", "Routes to income", "Skill passport", "Employer matches"],
      href: "/youth/login",
      cta: "Sign in as a youth",
      tone: "from-accent/30",
    },
    {
      icon: "🏢",
      role: "Employer",
      tagline: "Hire on ability.",
      gives: ["Role posting", "Hiring needs", "Salary band"],
      gets: ["Bias-cleaned role", "Ranked candidates", "Bridge plan", "Demand forecast"],
      href: "/employer/post",
      cta: "Run the council",
      tone: "from-accent2/30",
    },
    {
      icon: "🎓",
      role: "NGO / Training",
      tagline: "Train what's actually needed.",
      gives: ["Programs", "Capacity", "Coverage"],
      gets: ["Skill gaps", "Cohort matching", "Employer linkage", "Impact metrics"],
      href: "/ngo",
      cta: "See gaps",
      tone: "from-good/30",
    },
    {
      icon: "🏛️",
      role: "Government",
      tagline: "Allocate where it matters.",
      gives: ["Policy levers", "Regional data", "Schemes"],
      gets: ["Heatmap", "8 indices", "ROI simulator", "Intervention recs"],
      href: "/intelligence",
      cta: "Open dashboard",
      tone: "from-warn/30",
    },
    {
      icon: "⚙️",
      role: "Country pack",
      tagline: "One protocol, every country.",
      gives: ["Local taxonomy", "Wages", "Schemes"],
      gets: ["Calibrated agents", "Custom rules", "Localised metrics"],
      href: "/admin",
      cta: "Configure",
      tone: "from-danger/25",
    },
  ];

  return (
    <section className="space-y-6">
      <SectionHeading
        kicker="Five lenses, one infrastructure"
        title="Every user is a different view of the same opportunity graph."
        sub="Each gives signals, each gets intelligence — the same agents, different surface."
      />
      <div className="grid lg:grid-cols-5 md:grid-cols-2 gap-4">
        {items.map((it) => (
          <Persona key={it.role} {...it} />
        ))}
      </div>
    </section>
  );
}

type PersonaProps = {
  icon: string;
  role: string;
  tagline: string;
  gives: string[];
  gets: string[];
  href: string;
  cta: string;
  tone: string;
};

function Persona(props: PersonaProps) {
  return (
    <Link
      href={props.href}
      className="card relative overflow-hidden hover:border-accent/40 transition group flex flex-col"
    >
      <div className={"absolute -top-16 -right-16 size-40 rounded-full blur-3xl bg-gradient-to-br " + props.tone} />
      <div className="relative space-y-4 flex-1 flex flex-col">
        <div className="flex items-center gap-3">
          <div className="size-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-2xl">
            {props.icon}
          </div>
          <div>
            <div className="text-base font-semibold">{props.role}</div>
            <div className="text-xs text-white/60">{props.tagline}</div>
          </div>
        </div>

        <div className="space-y-2 flex-1">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Gives</div>
            <div className="flex flex-wrap gap-1">
              {props.gives.map((g) => (
                <span key={g} className="tag !text-[11px] !px-2 !py-0.5">{g}</span>
              ))}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest text-good/80 mb-1">Gets</div>
            <ul className="text-xs text-white/85 space-y-0.5">
              {props.gets.map((g) => (
                <li key={g} className="flex gap-1.5"><span className="text-good">→</span>{g}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 text-accent text-sm group-hover:translate-x-0.5 transition">
          {props.cta} →
        </div>
      </div>
    </Link>
  );
}

/* ------------------------------- FLOW LOOP -------------------------------- */

function FlowLoop() {
  return (
    <section className="space-y-6">
      <SectionHeading
        kicker="The feedback loop"
        title="Signals from each user feed the next."
        sub="Youth reveal hidden skills. Employers reveal real demand. Trainers bridge the gap. Governments see where the system is failing."
      />
      <div className="card relative overflow-hidden" style={{ minHeight: 480 }}>
        <FlowSVG />
      </div>
    </section>
  );
}

function FlowSVG() {
  // 4 corners: youth (top-left), employer (top-right), gov (bottom-right), ngo (bottom-left)
  // Center: opportunity graph
  return (
    <svg viewBox="0 0 1000 480" className="w-full h-auto" style={{ maxHeight: 520 }}>
      <defs>
        <radialGradient id="center-grad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#7c5cff" stopOpacity={0.95} />
          <stop offset="100%" stopColor="#7c5cff" stopOpacity={0.5} />
        </radialGradient>
        <linearGradient id="flow-1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7c5cff" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
        <linearGradient id="flow-2" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>
        <marker id="arrowhead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="rgba(255,255,255,0.6)" />
        </marker>
        <style>
          {`@keyframes dash { to { stroke-dashoffset: -40; } }
            .flow-line { stroke-dasharray: 6 6; animation: dash 2s linear infinite; }`}
        </style>
      </defs>

      {/* connection paths between nodes (clockwise) */}
      <FlowEdge x1={250} y1={120} x2={520} y2={210} label="Skills mapped" cls="flow-1" />
      <FlowEdge x1={750} y1={120} x2={580} y2={210} label="Demand cleaned" cls="flow-1" />
      <FlowEdge x1={750} y1={360} x2={580} y2={270} label="ROI signals" cls="flow-2" />
      <FlowEdge x1={250} y1={360} x2={520} y2={270} label="Cohorts ready" cls="flow-2" />

      {/* between corners */}
      <FlowArrow x1={350} y1={130} x2={650} y2={130} label="candidate matches" />
      <FlowArrow x1={750} y1={170} x2={750} y2={310} label="hiring data" />
      <FlowArrow x1={650} y1={350} x2={350} y2={350} label="intervention ROI" />
      <FlowArrow x1={250} y1={310} x2={250} y2={170} label="training demand" />

      {/* center */}
      <g transform="translate(550 240)">
        <circle r="64" fill="url(#center-grad)" stroke="rgba(255,255,255,0.5)" strokeWidth={1.5} />
        <text textAnchor="middle" y={-6} fill="white" fontSize={14} fontWeight={700}>
          Opportunity
        </text>
        <text textAnchor="middle" y={11} fill="white" fontSize={14} fontWeight={700}>
          Graph
        </text>
        <text textAnchor="middle" y={28} fill="rgba(255,255,255,0.6)" fontSize={9}>
          (12 regions · 47 youth)
        </text>
      </g>

      {/* corner nodes */}
      <FlowNode x={200} y={120} icon="🧑‍🎓" title="Youth" sub="skills, story, barriers" tone="#7c5cff" />
      <FlowNode x={800} y={120} icon="🏢" title="Employer" sub="roles, hiring demand" tone="#22d3ee" />
      <FlowNode x={800} y={360} icon="🏛️" title="Government" sub="policy, ROI" tone="#f59e0b" />
      <FlowNode x={200} y={360} icon="🎓" title="NGO / Training" sub="programs, capacity" tone="#10b981" />
    </svg>
  );
}

function FlowEdge({ x1, y1, x2, y2, label, cls }: { x1: number; y1: number; x2: number; y2: number; label: string; cls: string }) {
  return (
    <g>
      <path d={`M ${x1} ${y1} L ${x2} ${y2}`} stroke={`url(#${cls})`} strokeWidth={2} fill="none" className="flow-line" />
    </g>
  );
}

function FlowArrow({ x1, y1, x2, y2, label }: { x1: number; y1: number; x2: number; y2: number; label: string }) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  return (
    <g>
      <path
        d={`M ${x1} ${y1} L ${x2} ${y2}`}
        stroke="rgba(255,255,255,0.18)"
        strokeWidth={1}
        strokeDasharray="3 5"
        markerEnd="url(#arrowhead)"
      />
      <text x={mx} y={my - 6} textAnchor="middle" fontSize={10} fill="rgba(255,255,255,0.5)">
        {label}
      </text>
    </g>
  );
}

function FlowNode({ x, y, icon, title, sub, tone }: { x: number; y: number; icon: string; title: string; sub: string; tone: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="50" fill="rgba(255,255,255,0.04)" stroke={tone} strokeWidth={1.5} />
      <text textAnchor="middle" fontSize={26} y={-6}>
        {icon}
      </text>
      <text textAnchor="middle" fontSize={13} y={18} fill="white" fontWeight={600}>
        {title}
      </text>
      <text textAnchor="middle" fontSize={9.5} y={34} fill="rgba(255,255,255,0.55)">
        {sub}
      </text>
    </g>
  );
}

/* --------------------------- AGENT COUNCIL PREVIEW ------------------------ */

function AgentCouncilPreview() {
  return (
    <section className="grid lg:grid-cols-2 gap-6 items-start">
      <div className="space-y-5">
        <SectionHeading
          kicker="Multi-agent council"
          title="Eleven specialised agents working in concert."
          sub="Each agent owns a slice of the protocol: youth-side mapping, employer-side cleaning, intelligence-side scoring."
          inline
        />
        <ul className="card space-y-2.5 text-sm">
          <Agent dot="bg-accent" name="Skill Mapper" desc="Extracts real abilities from voice / text" />
          <Agent dot="bg-accent2" name="Invisible Translator" desc="Informal experience → employer language" />
          <Agent dot="bg-good" name="Barrier Agent" desc="Travel, language, safety, documents, internet" />
          <Agent dot="bg-warn" name="Labor Market Agent" desc="Live local sectoral demand" />
          <Agent dot="bg-danger" name="Route Optimizer" desc="Ranks Economic GPS routes" />
          <Agent dot="bg-accent" name="JD Cleaner · Decomposition · Bias Lens" desc="Employer side" />
          <Agent dot="bg-accent2" name="Bridge Planner · Trust · Demand Forecast" desc="Hire-to-bridge plans" />
        </ul>
      </div>

      <div className="card relative overflow-hidden" style={{ minHeight: 380 }}>
        <div className="absolute -top-16 -right-16 size-60 rounded-full bg-accent/30 blur-3xl" />
        <div className="absolute -bottom-16 -left-16 size-60 rounded-full bg-accent2/20 blur-3xl" />
        <div className="relative space-y-4">
          <div className="text-sm uppercase tracking-widest text-white/40">Stream sample</div>
          <div className="space-y-2 text-sm">
            <Stream agent="Skill Mapper" status="done" msg="Skill DNA extracted — 5 skills, work readiness 78%" />
            <Stream agent="Invisible Translator" status="done" msg="Hidden skills made visible — 1 informal block translated" />
            <Stream agent="Barrier Agent" status="done" msg="2 barriers found: transport (med), language (low)" />
            <Stream agent="Labor Market Agent" status="done" msg="Top sectors: e-commerce ops, retail, healthcare" />
            <Stream agent="Route Optimizer" status="running" msg="Building 3 personalised routes…" />
          </div>
          <Link href="/youth/intake" className="btn-primary mt-2">Try the live intake →</Link>
        </div>
      </div>
    </section>
  );
}

function Agent({ dot, name, desc }: { dot: string; name: string; desc: string }) {
  return (
    <li className="flex items-center gap-3">
      <span className={"size-2 rounded-full " + dot} />
      <span className="font-medium w-64">{name}</span>
      <span className="text-white/60 truncate">{desc}</span>
    </li>
  );
}

function Stream({ agent, status, msg }: { agent: string; status: "done" | "running"; msg: string }) {
  const tone = status === "done" ? "bg-good" : "bg-accent dot-pulse";
  return (
    <div className="flex gap-3 items-center">
      <span className={"size-2.5 rounded-full " + tone} />
      <span className="font-medium w-52">{agent}</span>
      <span className="text-white/70 text-xs">{msg}</span>
    </div>
  );
}

/* --------------------------- SIGNATURE METRICS ---------------------------- */

function SignatureMetrics() {
  const items = [
    { name: "Opportunity Gap Index", short: "OGI", desc: "Potential vs accessible opportunity" },
    { name: "Talent Waste Index", short: "TWI", desc: "Capability not converting to income" },
    { name: "Youth Friction Score", short: "YFS", desc: "Transport · language · documents · safety" },
    { name: "Skill→Economy Conversion", short: "SECR", desc: "Mapped skill → real placement rate" },
    { name: "Regional Equity Score", short: "ROES", desc: "Distribution of opportunity across districts" },
    { name: "Employer Absorption", short: "EAC", desc: "Local economy's capacity to absorb talent" },
    { name: "Automation Risk", short: "ATR", desc: "Workforce exposure to disruption" },
    { name: "Human Potential Unlock", short: "HPUS", desc: "Headline — how well a country unlocks youth" },
  ];
  return (
    <section className="space-y-6">
      <SectionHeading
        kicker="Signature metrics"
        title="Eight indices, computed live across every district."
        sub="The same metrics power individual decisions, employer reality checks, and policy simulations."
      />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((m) => (
          <div key={m.short} className="card">
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-widest text-white/40">{m.name}</div>
              <span className="font-mono text-[10px] text-white/40">{m.short}</span>
            </div>
            <div className="text-sm text-white/75 mt-2 leading-relaxed">{m.desc}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------ COUNTRY PACKS ----------------------------- */

function CountryPacks() {
  const packs = [
    {
      flag: "🇮🇳",
      country: "India",
      details: "6 districts · NSDC taxonomy · Hindi/English/Tamil/Telugu/Marathi",
      sectors: ["E-commerce ops", "Healthcare", "Solar / EV", "Logistics"],
    },
    {
      flag: "🇰🇪",
      country: "Kenya",
      details: "3 counties · TVET taxonomy · Swahili/English/Luo",
      sectors: ["Mobile money / M-Pesa", "BPO", "Welding / fabrication"],
    },
    {
      flag: "🇬🇧",
      country: "United Kingdom",
      details: "3 cities · Apprenticeship standards · regional wage bands",
      sectors: ["Health & social care", "Logistics / forklift", "Tech apprenticeships"],
    },
  ];

  return (
    <section className="space-y-6">
      <SectionHeading
        kicker="Country pack configurable"
        title="One protocol, every country."
        sub="Each region defines opportunity through its own data: taxonomy, wages, safety, schemes. The agents recalibrate; the surface stays the same."
      />
      <div className="grid md:grid-cols-3 gap-4">
        {packs.map((p) => (
          <div key={p.country} className="card">
            <div className="flex items-center gap-3">
              <div className="text-3xl">{p.flag}</div>
              <div>
                <div className="text-lg font-semibold">{p.country}</div>
                <div className="text-xs text-white/60">{p.details}</div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {p.sectors.map((s) => (
                <span key={s} className="tag">{s}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* -------------------------------- FINAL CTA ------------------------------- */

function FinalCTA() {
  const ctas = [
    { href: "/youth/login", label: "Sign in as a youth", icon: "🧑‍🎓" },
    { href: "/employer/post", label: "Post a role", icon: "🏢" },
    { href: "/ngo", label: "NGO / Training view", icon: "🎓" },
    { href: "/intelligence", label: "Government dashboard", icon: "🏛️" },
    { href: "/admin", label: "Country pack admin", icon: "⚙️" },
  ];
  return (
    <section className="card text-center py-16 relative overflow-hidden">
      <div className="absolute -top-24 -left-24 size-72 rounded-full bg-accent/30 blur-3xl" />
      <div className="absolute -bottom-24 -right-24 size-72 rounded-full bg-accent2/30 blur-3xl" />
      <div className="relative space-y-6">
        <div className="text-xs uppercase tracking-widest text-white/40">See it live</div>
        <h2 className="text-3xl md:text-5xl font-semibold tracking-tight">
          Walk the loop yourself.
        </h2>
        <p className="text-white/65 max-w-xl mx-auto">
          Every persona is wired to live agents and live data. Pick a lens and follow it through the graph.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {ctas.map((c) => (
            <Link key={c.href} href={c.href} className="btn-ghost">
              <span className="mr-2">{c.icon}</span>
              {c.label}
            </Link>
          ))}
        </div>
        <div className="text-xs text-white/40 pt-4 italic">
          Young people are not unskilled — their skills are hidden. Lumen makes them visible.
        </div>
      </div>
    </section>
  );
}

/* ----------------------------- SECTION HEADING ---------------------------- */

function SectionHeading({
  kicker,
  title,
  sub,
  inline,
}: {
  kicker: string;
  title: string;
  sub?: string;
  inline?: boolean;
}) {
  return (
    <div className={inline ? "" : "text-center max-w-2xl mx-auto"}>
      <div className="text-xs uppercase tracking-widest text-white/40">{kicker}</div>
      <h2 className="text-2xl md:text-3xl font-semibold tracking-tight mt-2">{title}</h2>
      {sub && <p className="text-white/65 mt-2 text-sm md:text-base">{sub}</p>}
    </div>
  );
}
