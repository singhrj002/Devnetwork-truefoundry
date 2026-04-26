"use client";

export function SkillDNA({ dna }: { dna: any }) {
  if (!dna || !dna.detected) return null;
  return (
    <div className="card">
      <div className="flex items-baseline justify-between mb-4">
        <div className="text-sm uppercase tracking-widest text-white/40">Skill DNA</div>
        <div className="text-sm text-white/60">
          Work readiness:{" "}
          <span className="text-white font-medium">
            {Math.round((dna.work_readiness || 0) * 100)}%
          </span>
        </div>
      </div>
      <p className="text-white/80 mb-5">{dna.summary}</p>
      <div className="space-y-3">
        {dna.detected.map((s: any, i: number) => (
          <div key={i} className="rounded-xl bg-white/[0.02] border border-white/10 p-3.5">
            <div className="flex items-center justify-between mb-1.5">
              <div className="font-medium">{s.skill}</div>
              <div className="text-xs text-white/50">conf {Math.round(s.confidence * 100)}%</div>
            </div>
            <div className="text-sm text-white/70">"{s.evidence}"</div>
            {s.formal_label && (
              <div className="mt-2 text-xs">
                <span className="tag">Formal: {s.formal_label}</span>
              </div>
            )}
          </div>
        ))}
      </div>
      {Array.isArray(dna.invisible_translation) && dna.invisible_translation.length > 0 && (
        <div className="mt-6">
          <div className="text-sm uppercase tracking-widest text-white/40 mb-3">
            Invisible Skills, Translated
          </div>
          <div className="space-y-3">
            {dna.invisible_translation.map((t: any, i: number) => (
              <div key={i} className="rounded-xl bg-white/[0.02] border border-white/10 p-3.5">
                <div className="text-sm text-white/60 italic">"{t.informal}"</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(t.formal || []).map((f: string, j: number) => (
                    <span key={j} className="tag">{f}</span>
                  ))}
                </div>
                {t.business_value && (
                  <div className="mt-2 text-sm text-white/80">{t.business_value}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
