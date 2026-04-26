"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, Region } from "../../../lib/api";
import { AgentCouncil, useAgentStream } from "../../../components/AgentCouncil";
import { SkillDNA } from "../../../components/SkillDNA";
import { RouteCard } from "../../../components/RouteCard";
import {
  InterviewIntake,
  type InterviewSubmission,
} from "../../../components/InterviewIntake";

export default function IntakePage() {
  const router = useRouter();
  const [regions, setRegions] = useState<Region[]>([]);
  const [submission, setSubmission] = useState<InterviewSubmission | null>(null);

  useEffect(() => {
    api.regions().then(setRegions).catch(() => {});
  }, []);

  const { events, done, final, youthId, error } = useAgentStream(
    api.intakeStreamUrl,
    submission,
    Boolean(submission)
  );

  if (!submission) {
    return (
      <div className="space-y-6">
        <div>
          <span className="tag">Youth intake</span>
          <h1 className="text-3xl md:text-4xl font-semibold tracking-tight mt-3">
            Let's get to know you.
          </h1>
          <p className="muted mt-2 max-w-2xl">
            No resume needed. We'll ask a few questions one by one — answer in your own words, by typing or by voice.
          </p>
        </div>

        <InterviewIntake regions={regions} onSubmit={setSubmission} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Mapping {submission.name}…</h1>
        {youthId && (
          <button
            className="btn-ghost"
            onClick={() => router.push(`/youth/profile?id=${youthId}`)}
          >
            Open profile →
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <AgentCouncil events={events} />
        {final?.skill_dna ? <SkillDNA dna={final.skill_dna} /> : (
          <div className="card text-white/60 text-sm">Skill DNA will appear here when the Skill Mapper finishes…</div>
        )}
      </div>

      {error && <div className="card text-danger text-sm">Stream error: {error}</div>}

      {Array.isArray(final?.routes) && final.routes.length > 0 && (
        <section>
          <div className="text-sm uppercase tracking-widest text-white/40 mb-3">Economic GPS</div>
          <div className="grid lg:grid-cols-3 gap-4">
            {final.routes.map((r: any, i: number) => (
              <RouteCard key={i} route={r} index={i} />
            ))}
          </div>
        </section>
      )}

      {done && (
        <div className="card text-sm text-white/70">
          Pipeline complete. Profile saved to Postgres.
          <a className="ml-2 text-accent hover:underline" href={`/youth/profile?id=${youthId}`}>
            View profile →
          </a>
        </div>
      )}
    </div>
  );
}
