"use client";

import { useEffect, useState } from "react";

type Props = {
  name: string;
  skill_dna: any;
  routes: any[];
  matchedEmployerCount?: number;
  currency?: string;
};

/**
 * "You are not unskilled — your skills were hidden." — dramatic before/after card.
 *
 * Left:   what the world saw (no degree, no CV, no formal experience)
 * Right:  what Lumen found (counts cascade in)
 * Below:  invisible-skill translations (informal life → formal business label)
 */
export function HiddenSkillReveal({ name, skill_dna, routes, matchedEmployerCount, currency = "INR" }: Props) {
  const detected = (skill_dna?.detected || []) as any[];
  const translations = (skill_dna?.invisible_translation || []) as any[];

  const skillCount = detected.length;
  const routeCount = routes?.length || 0;
  const bridgeNeeded = (routes || []).filter((r: any) => (r.skill_match ?? 1) < 0.95).length;
  const incomeMin = routes?.length ? Math.min(...routes.map((r: any) => r.expected_income_min || 0)) : 0;
  const incomeMax = routes?.length ? Math.max(...routes.map((r: any) => r.expected_income_max || 0)) : 0;
  const fmt = currencyFormatter(currency);

  // Staggered reveal animation
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 80);
    return () => clearTimeout(t);
  }, []);

  return (
    <section className="card relative overflow-hidden">
      <div className="absolute -top-24 -right-24 size-72 rounded-full bg-accent/30 blur-[120px]" />
      <div className="absolute -bottom-24 -left-24 size-72 rounded-full bg-good/25 blur-[120px]" />

      <div className="relative space-y-6">
        <div className="flex items-baseline justify-between flex-wrap gap-2">
          <div>
            <div className="text-xs uppercase tracking-widest text-white/40">Hidden Skill Reveal</div>
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight mt-1">
              {name}, you are <span className="text-white/40 line-through">unskilled</span>{" "}
              <span className="bg-gradient-to-r from-accent via-accent2 to-good bg-clip-text text-transparent">
                hidden in plain sight.
              </span>
            </h2>
          </div>
          <div className="text-xs text-white/50">Lumen scan complete</div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <BeforeCard />
          <AfterCard
            show={show}
            skillCount={skillCount}
            routeCount={routeCount}
            employerCount={matchedEmployerCount}
            bridgeNeeded={bridgeNeeded}
            incomeRange={[incomeMin, incomeMax]}
            fmt={fmt}
          />
        </div>

        {translations.length > 0 && (
          <div className="space-y-3">
            <div className="text-xs uppercase tracking-widest text-white/40">
              We found skills in your daily life
            </div>
            <ul className="space-y-2">
              {translations.map((t: any, i: number) => (
                <TranslationRow key={i} t={t} delay={i * 90} show={show} />
              ))}
            </ul>
          </div>
        )}

        {detected.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs uppercase tracking-widest text-white/40">
              All {detected.length} skills detected
            </div>
            <div className="flex flex-wrap gap-1.5">
              {detected.map((s: any, i: number) => (
                <span
                  key={i}
                  className={
                    "tag transition-all duration-500 " +
                    (show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1")
                  }
                  style={{ transitionDelay: `${300 + i * 40}ms` }}
                >
                  {s.skill}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function BeforeCard() {
  const items = ["No degree", "No formal CV", "No work experience", '"Not skilled enough"'];
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
      <div className="text-xs uppercase tracking-widest text-white/40 mb-3">Before Lumen</div>
      <ul className="space-y-2 text-white/55">
        {items.map((i) => (
          <li key={i} className="flex items-center gap-2 text-sm">
            <span className="size-1.5 rounded-full bg-white/30" />
            <span className="line-through">{i}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 text-xs text-white/40 italic leading-relaxed">
        How systems usually see young people: by what's missing.
      </div>
    </div>
  );
}

function AfterCard({
  show,
  skillCount,
  routeCount,
  employerCount,
  bridgeNeeded,
  incomeRange,
  fmt,
}: {
  show: boolean;
  skillCount: number;
  routeCount: number;
  employerCount?: number;
  bridgeNeeded: number;
  incomeRange: [number, number];
  fmt: (n: number) => string;
}) {
  const stats = [
    { label: "hidden skills detected", value: skillCount, tone: "text-accent" },
    { label: "income routes unlocked", value: routeCount, tone: "text-accent2" },
    ...(employerCount != null
      ? [{ label: "employers nearby", value: employerCount, tone: "text-good" }]
      : []),
    { label: "bridge plan needed", value: bridgeNeeded, tone: "text-warn" },
  ];

  return (
    <div className="rounded-2xl border border-good/30 bg-good/5 p-5 relative overflow-hidden">
      <div className="absolute -top-12 -right-12 size-36 rounded-full bg-good/20 blur-3xl" />
      <div className="relative">
        <div className="text-xs uppercase tracking-widest text-good/90 mb-3">After Lumen</div>
        <ul className="space-y-2.5 text-sm">
          {stats.map((s, i) => (
            <li
              key={s.label}
              className={
                "flex items-baseline gap-3 transition-all duration-500 " +
                (show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1")
              }
              style={{ transitionDelay: `${i * 110}ms` }}
            >
              <CountUp value={s.value} className={"text-3xl font-semibold tabular-nums " + s.tone} />
              <span className="text-white/70">{s.label}</span>
            </li>
          ))}
        </ul>
        {incomeRange[1] > 0 && (
          <div
            className={
              "mt-4 rounded-xl border border-good/30 bg-good/10 p-3 transition-all duration-500 " +
              (show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1")
            }
            style={{ transitionDelay: `${500}ms` }}
          >
            <div className="text-xs uppercase tracking-widest text-good/90">Income potential</div>
            <div className="text-xl font-semibold mt-0.5">
              {fmt(incomeRange[0])} – {fmt(incomeRange[1])}{" "}
              <span className="text-xs text-white/60 font-normal">/ month</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function TranslationRow({ t, delay, show }: { t: any; delay: number; show: boolean }) {
  const formal = Array.isArray(t.formal) ? t.formal.join(" · ") : t.formal;
  return (
    <li
      className={
        "rounded-xl border border-white/10 bg-white/[0.03] p-3 flex flex-col md:flex-row md:items-center gap-2 md:gap-4 transition-all duration-500 " +
        (show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1")
      }
      style={{ transitionDelay: `${200 + delay}ms` }}
    >
      <div className="text-sm text-white/85 italic md:w-[42%]">"{t.informal}"</div>
      <span className="text-accent shrink-0">→</span>
      <div className="flex flex-wrap gap-1.5 flex-1">
        {(Array.isArray(t.formal) ? t.formal : [formal]).filter(Boolean).map((f: string, i: number) => (
          <span key={i} className="tag bg-accent/10 border-accent/30 text-accent">{f}</span>
        ))}
      </div>
      {t.business_value && (
        <div className="text-[11px] text-white/45 italic md:max-w-[26%]">{t.business_value}</div>
      )}
    </li>
  );
}

function CountUp({ value, className }: { value: number; className: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (value === 0) return;
    const duration = 700;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setN(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className={className}>{n}</span>;
}

function currencyFormatter(currency: string): (n: number) => string {
  const symbol = currency === "INR" ? "₹" : currency === "KES" ? "KSh " : currency === "GBP" ? "£" : "$";
  return (n: number) => {
    if (!n) return `${symbol}0`;
    if (n >= 100000) return `${symbol}${Math.round(n / 1000)}k`;
    if (n >= 1000) return `${symbol}${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
    return `${symbol}${n}`;
  };
}
