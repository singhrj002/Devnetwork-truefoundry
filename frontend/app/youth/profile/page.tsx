"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "../../../lib/api";
import { SkillDNA } from "../../../components/SkillDNA";
import { speak } from "../../../components/VoiceRecorder";
import { OpportunityGraph } from "../../../components/OpportunityGraph";
import { HiddenSkillReveal } from "../../../components/HiddenSkillReveal";
import { EconomicGPS } from "../../../components/EconomicGPS";
import { OpportunityBlocker } from "../../../components/OpportunityBlocker";

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="text-white/60">Loading profile…</div>}>
      <ProfilePageInner />
    </Suspense>
  );
}

function ProfilePageInner() {
  const params = useSearchParams();
  const id = params.get("id");
  const [profile, setProfile] = useState<any | null>(null);
  const [list, setList] = useState<any[]>([]);

  useEffect(() => {
    api.youthList().then(setList).catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    api.youth(Number(id)).then(setProfile).catch(() => {});
  }, [id]);

  if (!id) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Mapped youth</h1>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((y) => (
            <a key={y.id} href={`/youth/profile?id=${y.id}`} className="card hover:border-accent/40">
              <div className="text-xs text-white/50">{y.region?.district || "Unknown"} · age {y.age}</div>
              <div className="text-lg font-medium">{y.name}</div>
              <div className="text-sm text-white/70 mt-1">
                Work readiness: {Math.round((y.work_readiness || 0) * 100)}%
              </div>
            </a>
          ))}
        </div>
      </div>
    );
  }

  if (!profile) return <div className="text-white/60">Loading profile…</div>;

  const intro = `${profile.name}, ${profile.age}, from ${profile.region?.district || "your region"}. ` +
    (profile.skill_dna?.summary || "");

  const currency = profile.region?.metrics?.currency || "INR";

  return (
    <div className="space-y-8">
      <div className="flex items-baseline justify-between flex-wrap gap-3">
        <div>
          <span className="tag">Skill Passport</span>
          <h1 className="text-3xl font-semibold tracking-tight mt-2">{profile.name}</h1>
          <div className="muted text-sm">
            {profile.age} · {profile.region?.district || "Unknown"} · {profile.languages?.join(", ")}
          </div>
        </div>
        <button className="btn-ghost" onClick={() => speak(intro)}>Listen (ElevenLabs)</button>
      </div>

      <HiddenSkillReveal
        name={profile.name}
        skill_dna={profile.skill_dna}
        routes={profile.routes || []}
        currency={currency}
      />

      <EconomicGPS routes={profile.routes || []} currency={currency} />

      <OpportunityBlocker
        routes={profile.routes || []}
        barriers={profile.barriers?.barriers || []}
        youthId={profile.id}
        currency={currency}
      />

      <OpportunityGraph
        name={profile.name}
        region={profile.region?.district}
        skills={profile.skill_dna?.detected || []}
        routes={profile.routes || []}
        barriers={profile.barriers?.barriers || []}
      />

      <div className="grid lg:grid-cols-2 gap-6">
        <SkillDNA dna={profile.skill_dna} />
        <BarriersCard barriers={profile.barriers} />
      </div>
    </div>
  );
}

function BarriersCard({ barriers }: { barriers: any }) {
  const items = barriers?.barriers || [];
  return (
    <div className="card">
      <div className="text-sm uppercase tracking-widest text-white/40 mb-3">Barriers detected</div>
      {items.length === 0 ? (
        <div className="muted text-sm">No major barriers flagged.</div>
      ) : (
        <ul className="space-y-2">
          {items.map((b: any, i: number) => (
            <li key={i} className="rounded-xl bg-white/[0.02] border border-white/10 p-3">
              <div className="flex items-center justify-between">
                <div className="font-medium capitalize">{b.code}</div>
                <span className={
                  "text-xs rounded-full px-2 py-0.5 border " +
                  (b.severity === "high"
                    ? "bg-danger/15 text-danger border-danger/30"
                    : b.severity === "med"
                    ? "bg-warn/15 text-warn border-warn/30"
                    : "bg-good/15 text-good border-good/30")
                }>{b.severity}</span>
              </div>
              <div className="text-sm text-white/70 mt-1">{b.note}</div>
            </li>
          ))}
        </ul>
      )}
      {Array.isArray(barriers?.supports_needed) && barriers.supports_needed.length > 0 && (
        <div className="mt-4">
          <div className="text-xs uppercase tracking-widest text-white/40 mb-1.5">Supports needed</div>
          <div className="flex flex-wrap gap-1.5">
            {barriers.supports_needed.map((s: string, i: number) => <span key={i} className="tag">{s}</span>)}
          </div>
        </div>
      )}
    </div>
  );
}
