"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../../../lib/api";
import { clearYouthId, getYouthId } from "../../../lib/auth";
import { SkillDNA } from "../../../components/SkillDNA";
import { HiddenSkillReveal } from "../../../components/HiddenSkillReveal";
import { EconomicGPS } from "../../../components/EconomicGPS";
import { OpportunityBlocker } from "../../../components/OpportunityBlocker";

const EmployerMap3D = dynamic(
  () => import("../../../components/EmployerMap3D"),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-2xl border border-white/10 text-white/60 text-sm flex items-center justify-center" style={{ height: 600 }}>
        Loading 3D map…
      </div>
    ),
  }
);

export default function YouthDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<any | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = getYouthId();
    if (!id) {
      router.replace("/youth/login");
      return;
    }
    setLoading(true);
    Promise.all([api.matchesForYouth(id), api.youth(id)])
      .then(([m, p]) => {
        setData(m);
        setProfile(p);
      })
      .catch((e) => setError(String(e?.message || e)))
      .finally(() => setLoading(false));
  }, [router]);

  const youth = data?.youth;
  const employers = data?.employers || [];
  const routes = profile?.routes || [];
  const barriers = profile?.barriers?.barriers || [];
  const currency = profile?.region?.metrics?.currency || "INR";

  const sortedEmployers = useMemo(
    () => [...employers].sort((a: any, b: any) => b.fit_score - a.fit_score),
    [employers]
  );

  const signOut = () => {
    clearYouthId();
    router.push("/youth/login");
  };

  if (loading) {
    return <div className="card text-white/70 text-sm">Loading your dashboard…</div>;
  }

  if (error) {
    return <div className="card text-danger text-sm">Could not load matches: {error}</div>;
  }

  if (!youth) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <div>
          <span className="tag">My dashboard</span>
          <h1 className="text-3xl md:text-4xl font-semibold tracking-tight mt-3">
            Hey {youth.name}.
          </h1>
          <p className="muted mt-1">
            {employers.length} employers near you, ranked by fit. Click a marker to drill in.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a className="btn-ghost" href={`/youth/profile?id=${youth.id}`}>
            View Skill Passport →
          </a>
          <button className="btn-ghost" onClick={signOut}>
            Sign out
          </button>
        </div>
      </div>

      <HiddenSkillReveal
        name={youth.name}
        skill_dna={youth.skill_dna}
        routes={routes}
        matchedEmployerCount={employers.length}
        currency={currency}
      />

      <div className="grid lg:grid-cols-[1fr_360px] gap-6">
        <EmployerMap3D
          youth={{
            id: youth.id,
            name: youth.name,
            region: youth.region
              ? { lat: youth.region.lat, lng: youth.region.lng, district: youth.region.district }
              : null,
          }}
          employers={employers}
          selectedId={selected}
          onSelect={(e) => setSelected(e?.employer_id ?? null)}
        />

        <ProfileSummary youth={youth} />
      </div>

      {routes.length > 0 && <EconomicGPS routes={routes} currency={currency} />}

      {routes.length > 0 && (
        <OpportunityBlocker
          routes={routes}
          barriers={barriers}
          youthId={youth.id}
          currency={currency}
        />
      )}

      <section>
        <div className="flex items-baseline justify-between mb-3">
          <div className="text-sm uppercase tracking-widest text-white/40">Top matches</div>
          <div className="text-xs text-white/50">Hover or click a card to focus on the map</div>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedEmployers.map((e: any) => (
            <EmployerCard
              key={e.employer_id}
              e={e}
              isSelected={selected === e.employer_id}
              onSelect={() => setSelected(e.employer_id)}
            />
          ))}
        </div>
      </section>

      {Array.isArray(youth.skill_dna?.detected) && (
        <section>
          <div className="text-sm uppercase tracking-widest text-white/40 mb-3">Your Skill DNA</div>
          <SkillDNA dna={youth.skill_dna} />
        </section>
      )}
    </div>
  );
}

function ProfileSummary({ youth }: { youth: any }) {
  const wr = Math.round((youth.work_readiness || 0) * 100);
  const tone = wr >= 80 ? "text-good" : wr >= 60 ? "text-accent" : "text-warn";
  const topSkills = (youth.skill_dna?.detected || []).slice(0, 5);
  return (
    <aside className="card self-start space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs muted">{youth.region?.district}, {youth.region?.country}</div>
          <div className="text-xl font-semibold mt-0.5">{youth.name}</div>
          <div className="text-xs text-white/50 mt-0.5">
            age {youth.age} {youth.gender ? `· ${youth.gender}` : ""}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11px] uppercase text-white/40">Work readiness</div>
          <div className={"text-3xl font-semibold " + tone}>{wr}%</div>
        </div>
      </div>

      {Array.isArray(youth.languages) && youth.languages.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-widest text-white/40 mb-1.5">Languages</div>
          <div className="flex flex-wrap gap-1.5">
            {youth.languages.map((l: string, i: number) => (
              <span key={i} className="tag">{l}</span>
            ))}
          </div>
        </div>
      )}

      {topSkills.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-widest text-white/40 mb-1.5">Top skills</div>
          <div className="flex flex-wrap gap-1.5">
            {topSkills.map((s: any, i: number) => (
              <span key={i} className="tag">{s.skill}</span>
            ))}
          </div>
        </div>
      )}

      {youth.skill_dna?.summary && (
        <p className="text-sm text-white/75 border-t border-white/10 pt-3">
          {youth.skill_dna.summary}
        </p>
      )}
    </aside>
  );
}

function EmployerCard({
  e,
  isSelected,
  onSelect,
}: {
  e: any;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const fitPct = Math.round(e.fit_score * 100);
  const tone = fitPct >= 80 ? "good" : fitPct >= 60 ? "accent" : fitPct >= 40 ? "warn" : "danger";
  return (
    <button
      onClick={onSelect}
      className={
        "card text-left transition cursor-pointer " +
        (isSelected ? "border-accent/60 ring-1 ring-accent/40" : "hover:border-accent/40")
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs muted">{e.industry}</div>
          <div className="text-base font-medium mt-0.5">{e.name}</div>
          <div className="text-xs text-white/50">{e.region.district} · {e.distance_km} km</div>
        </div>
        <div className="text-right">
          <div className="text-[11px] uppercase text-white/40">Fit</div>
          <div className={"text-2xl font-semibold text-" + tone}>{fitPct}%</div>
        </div>
      </div>
      <div className="text-xs text-white/70 mt-2">{e.fit_reason}</div>
      {Array.isArray(e.matched_roles) && e.matched_roles.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs">
          {e.matched_roles.map((r: any) => (
            <li key={r.role_id} className="flex items-center justify-between gap-2 border-b border-white/5 pb-1">
              <span className="truncate text-white/80">{r.title}</span>
              <span className="text-good font-semibold">
                {Math.round((r.bridge_match || 0) * 100)}%
              </span>
            </li>
          ))}
        </ul>
      )}
    </button>
  );
}
