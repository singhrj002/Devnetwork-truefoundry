// Minimal API client. All requests go to the same origin and Next.js
// rewrites /api/* to the FastAPI backend on :8000.

export type Region = {
  id: number;
  country: string;
  state: string;
  district: string;
  lat: number;
  lng: number;
  youth_population: number;
  metrics: Record<string, any>;
};

export type Employer = {
  id: number;
  name: string;
  industry: string;
  region?: Region | null;
  trust_score: number;
  flexibility: Record<string, any>;
};

export type Role = {
  id: number;
  employer_id: number;
  title: string;
  raw_description: string;
  structured: Record<string, any>;
  salary_min: number;
  salary_max: number;
  must_have_skills: any[];
  trainable_skills: any[];
  languages: string[];
  bias_warnings: any[];
  pool_lift: Record<string, any>;
  created_at: string;
};

export type CandidateMatch = {
  youth_id: number;
  name: string;
  age: number;
  region: string;
  direct_match: number;
  bridge_match: number;
  bridge_days: number;
  missing_skills: string[];
  why: string;
};

export type HeatmapRow = {
  region_id: number;
  country: string;
  state: string;
  district: string;
  lat: number;
  lng: number;
  youth_population: number;
  mapped_youth: number;
  metrics: Record<string, any>;
  indices: {
    opportunity_gap_index: number;
    talent_waste_index: number;
    youth_friction_score: number;
    skill_to_economy_conversion: number;
    regional_equity_score: number;
    employer_absorption: number;
    automation_risk: number;
    human_potential_unlock_score: number;
    potential: number;
    opportunity_access: number;
  };
};

async function j<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json() as Promise<T>;
}

export const api = {
  regions: () => j<Region[]>("/api/youth/regions"),
  youthList: () => j<any[]>("/api/youth/list"),
  youth: (id: number) => j<any>(`/api/youth/${id}`),
  employers: () => j<Employer[]>("/api/employer/list"),
  roles: () => j<Role[]>("/api/employer/roles"),
  role: (id: number) => j<Role>(`/api/employer/roles/${id}`),
  postRole: (body: any) =>
    j<Role>("/api/employer/roles", { method: "POST", body: JSON.stringify(body) }),
  matches: (roleId: number) => j<CandidateMatch[]>(`/api/match/role/${roleId}`),
  matchesForYouth: (youthId: number) => j<any>(`/api/match/youth/${youthId}`),
  heatmap: () => j<HeatmapRow[]>("/api/intel/heatmap"),
  skillDemand: () => j<any>("/api/intel/skill-demand"),
  globalSummary: () => j<any>("/api/intel/global"),
  simulate: (body: any) =>
    j<any>("/api/intel/simulate", { method: "POST", body: JSON.stringify(body) }),
  ttsUrl: "/api/voice/tts",
  sttUrl: "/api/voice/stt",
  translate: (texts: string[], target_lang: string) =>
    j<{ translations: string[] }>("/api/voice/translate", {
      method: "POST",
      body: JSON.stringify({ texts, target_lang }),
    }),
  intakeStreamUrl: "/api/youth/intake/stream",
  employerCouncilStreamUrl: "/api/employer/roles/council/stream",
};
