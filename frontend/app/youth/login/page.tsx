"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../../../lib/api";
import { setYouthId } from "../../../lib/auth";

type YouthRow = {
  id: number;
  name: string;
  age: number;
  gender: string | null;
  region?: { district: string; state: string; country: string } | null;
  work_readiness: number;
  skill_dna?: { detected?: { skill: string }[] } | null;
};

export default function YouthLoginPage() {
  const router = useRouter();
  const [list, setList] = useState<YouthRow[]>([]);
  const [q, setQ] = useState("");
  const [country, setCountry] = useState<string>("");

  useEffect(() => {
    api.youthList().then(setList).catch(() => {});
  }, []);

  const countries = useMemo(
    () => Array.from(new Set(list.map((y) => y.region?.country).filter(Boolean))) as string[],
    [list]
  );

  const filtered = useMemo(() => {
    const lower = q.trim().toLowerCase();
    return list.filter((y) => {
      if (country && y.region?.country !== country) return false;
      if (!lower) return true;
      return (
        y.name.toLowerCase().includes(lower) ||
        y.region?.district?.toLowerCase().includes(lower) ||
        (y.skill_dna?.detected || []).some((s) => s.skill.toLowerCase().includes(lower))
      );
    });
  }, [list, q, country]);

  const signInAs = (id: number) => {
    setYouthId(id);
    router.push("/youth/dashboard");
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="tag">Youth login</span>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight mt-3">
          Sign in as a mapped youth
        </h1>
        <p className="muted mt-2 max-w-2xl">
          Pick any seeded profile to view their personal dashboard — matched employers on a 3D map,
          live skill DNA, recommended routes. (Hackathon mode: no password.)
        </p>
      </div>

      <div className="card flex items-center gap-3 flex-wrap">
        <input
          className="input flex-1 min-w-[200px]"
          placeholder="Search by name, district, or skill"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select className="select max-w-xs" value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">All countries</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <a className="btn-ghost" href="/youth/intake">
          + Map a new youth
        </a>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((y) => {
          const topSkills = (y.skill_dna?.detected || []).slice(0, 3).map((s) => s.skill);
          return (
            <button
              key={y.id}
              onClick={() => signInAs(y.id)}
              className="card text-left hover:border-accent/40 transition cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs muted">
                    {y.region?.district || "Unknown"} · age {y.age}
                  </div>
                  <div className="text-lg font-medium mt-0.5">{y.name}</div>
                  <div className="text-xs text-white/50 mt-0.5">
                    {y.region?.country || ""} {y.gender ? `· ${y.gender}` : ""}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] uppercase text-white/40">Readiness</div>
                  <div className="text-2xl font-semibold text-good">
                    {Math.round((y.work_readiness || 0) * 100)}%
                  </div>
                </div>
              </div>
              {topSkills.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {topSkills.map((s, i) => (
                    <span key={i} className="tag">
                      {s}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-3 text-accent text-sm">Sign in →</div>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="card text-white/60 text-sm">
          No youth match your filters.
        </div>
      )}
    </div>
  );
}
