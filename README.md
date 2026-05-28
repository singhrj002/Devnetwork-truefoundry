<div align="center">

# 💡 Lumen

### **Opportunity Infrastructure for Youth**

> *Young people are not unskilled — their skills are hidden. Lumen makes them visible.*

An end-to-end opportunity platform built for the unmapped majority — youth whose skills don't fit a CV template. 18 streaming AI agents · 3 councils · 55+ language voice intake · 12 regions across 3 countries.

---

[TrueFoundry resilience](#-truefoundry-ai-gateway--resilient-agents) · [Architecture](#-architecture) · [Quick start](#-quick-start) · [Features](#-features) · [Agent councils](#-agent-councils) · [API](#-api-surface) · [Country packs](#-country-packs)

</div>

---

## 🛡️ TrueFoundry AI Gateway — Resilient Agents

> **Built for the DevNetwork [AI + ML] Hackathon 2026 "Resilient Agents" track.**

Lumen runs **18 agents across 3 streaming councils**. Any one of them can fail mid-stream — a flaky LLM, a model deprecation, a rate-limit storm — and a fragile pipeline would leave a youth, an employer, or a policy maker staring at a half-rendered dashboard. Lumen does not.

**Two layers of resilience**, both visible live on the UI:

### 1. TrueFoundry AI Gateway (gateway-level failover)
All 18 agents speak the OpenAI-compatible Chat Completions protocol through a single client (`backend/app/services/openrouter.py`). When `TRUEFOUNDRY_API_KEY` + `TRUEFOUNDRY_BASE_URL` are set, every LLM call routes through **TrueFoundry AI Gateway**, which adds:
- **Cross-provider failover** — OpenRouter → Anthropic → Google direct, transparently
- **Automatic retries** with exponential backoff
- **Request-level observability** — every agent call traceable in the TrueFoundry dashboard
- **Caching + rate-limit smoothing**

Switching gateways is **one env var** — no code change, no rebuild of the agent layer.

### 2. Deterministic synthesizer fallback (application-level resilience)
Every LLM agent (`backend/app/agents/*.py`) ships with a hand-tuned `_fallback()` synthesizer. If the gateway raises after retries, the agent yields a structurally-equivalent deterministic output and the SSE stream keeps flowing. **The UI never hangs on a failed model call.**

### 3. Chaos mode — proves it on demand
Set `LUMEN_CHAOS_MODE=on` (or `=0.3`, `=0.5`, etc.) and a configurable fraction of LLM calls **fail on purpose**. The header badge turns into a pulsing amber `⚡ CHAOS 50%`. Run any council — half the agents hit their deterministic fallback, the UX keeps streaming. This is the demo that judges actually see.

```bash
# Resilient gateway path (recommended for the demo)
export TRUEFOUNDRY_API_KEY=tfy-xxxxx
export TRUEFOUNDRY_BASE_URL=https://your-org.truefoundry.cloud/api/llm
export LUMEN_CHAOS_MODE=0.5   # 50% forced LLM failures
docker compose up -d --force-recreate backend
# → header badge: 🛡 TrueFoundry Gateway · 🧬 gemma-4-27b-it · ⚡ CHAOS 50%
```

| Surface | Where to look | Proves |
|---|---|---|
| `GET /api/health` | `llm.gateway` / `llm.chaos_rate` | Which gateway is live, current chaos rate |
| Header chip | top-left, every page | TrueFoundry vs OpenRouter at a glance |
| Council streams | `/employer/post`, `/intelligence` | Deterministic fallbacks rendering when LLM fails |

---

## 🌍 The problem

There are **1.2 billion** young people in the global workforce. The world has built incredible platforms for the half who already fit a CV template — LinkedIn, Indeed, Workday. The other half are the *unmapped majority*: youth running family shops, taking WhatsApp orders, repairing phones, making reels, doing care work — every day building skills that no system on earth recognises.

Lumen is the missing protocol between **hidden human potential** and **local economic opportunity**. It lights up what already exists.

---

## 🧭 Demo at a glance

| Persona | What they give | What they get |
|---|---|---|
| 🧑‍🎓 **Youth** | Voice story · daily life · constraints | Skill DNA · 3 income routes · matched employers · live bridge course |
| 🏢 **Employer** | Raw role posting · hiring needs | Bias-cleaned role · 9× pool lift · ranked candidates · trust score · demand forecast |
| 🎓 **NGO / Training** | Programs · capacity | Skill gap analysis · cohort matching · curriculum alignment · employer linkage |
| 🏛️ **Government** | Policy levers · regional data | World heatmap · skill demand panel · 8 signature indices · streaming policy council |
| ⚙️ **Country-pack admin** | Local taxonomy · schemes · wages | Calibrated agents · system health · country switching |

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph U["👥 Five Personas"]
        Y[🧑‍🎓 Youth]
        E[🏢 Employer]
        N[🎓 NGO]
        G[🏛️ Government]
        A[⚙️ Admin]
    end

    subgraph FE["⚛️ Next.js 14 Frontend"]
        Pages["Pages: /youth/* /employer/* /ngo /intelligence /admin"]
        Comp["Visual components<br/>3D maps · agent DAG · streaming UI"]
        Voice["Multilingual voice intake<br/>(55+ languages)"]
    end

    subgraph BE["🐍 FastAPI Backend"]
        Rt["Routers: youth · employer · voice · matching · analytics"]
        Ag["18 specialised agents<br/>3 streaming councils"]
        Sv["Services: OpenRouter · ElevenLabs"]
    end

    subgraph DB["💾 PostgreSQL 16"]
        T["regions · youth · employers · roles<br/>training_providers · agent_runs"]
    end

    subgraph EXT["🌐 External APIs"]
        OR[OpenRouter · Gemma 4]
        EL[ElevenLabs · TTS + STT]
        OSM[OpenStreetMap · CartoDB tiles]
    end

    U --> Pages --> Rt
    Comp -- raster tiles --> OSM
    Voice -- TTS / STT --> Rt
    Pages -- SSE / REST --> Rt
    Rt --> Ag --> Sv
    Sv --> OR
    Sv --> EL
    Rt --> T
```

---

## 🚀 Quick start

**Prerequisites:** Docker Desktop running.

```bash
# 1. Add your API keys
cp .env.example backend/.env
# edit backend/.env with OPENROUTER_API_KEY and ELEVENLABS_API_KEY

# 2. Boot the whole stack
docker compose up --build
```

Then open:

| URL | What |
|---|---|
| http://localhost:3000 | Lumen frontend (landing page) |
| http://localhost:8000/docs | FastAPI Swagger UI |
| `localhost:5433` | Postgres (user / password / db = `unmapped`) |

If port 3000 is busy on your host:
```bash
FRONTEND_PORT=3001 docker compose up
```

**On first boot**, the backend auto-seeds:
- 12 regions across India · Kenya · United Kingdom
- 35 employers · 21 training providers · 47 youth profiles
- One demo Role per employer (so the matching engine has something to chew on)
- Synthesized routes for every youth (so the Economic GPS / Opportunity Blocker UI populates)

---

## 🎒 Tech stack

| Layer | Tech |
|---|---|
| **Frontend** | Next.js 14 (App Router) · React 18 · TypeScript · Tailwind CSS |
| **Maps** | Leaflet · react-leaflet · MapLibre GL · react-map-gl · CartoDB Dark Matter raster tiles · OpenStreetMap |
| **Voice** | Browser Web Speech API · ElevenLabs (TTS + Scribe STT) |
| **Streaming UI** | Server-Sent Events (`fetch` + ReadableStream parser) |
| **Backend** | FastAPI · Uvicorn · Python 3.11 · async/await |
| **Database** | PostgreSQL 16 · SQLAlchemy 2 · asyncpg |
| **LLM gateway** | **TrueFoundry AI Gateway** (production / resilient path) → OpenRouter (default fallback) — both speak OpenAI-compatible Chat Completions, switched by a single env var |
| **LLM** | Google Gemma 4 (27B for the council, E4B for offline / on-device — configurable) |
| **Agents** | 18 specialised LLM + deterministic agents in 3 streaming councils |
| **Infra** | Docker Compose (3 services) |

---

## ✨ Features

### Youth side

#### 🎙️ Multilingual voice interview
- **55+ languages** (BCP-47 codes) — Hindi, Bengali, Tamil, Swahili, Yoruba, Mandarin, Arabic, Spanish, French, …
- TTS speaks each question; live dictation transcribes the answer word-by-word
- Questions auto-translate at session start; transcript shows in the user's language
- Browser dictation primary, server-side TTS for natural voice; deterministic fallback to typing

#### 💎 Hidden Skill Reveal
Dramatic before/after card on the dashboard / passport:

| Before Lumen | After Lumen |
|---|---|
| ~~No degree~~ | **8** hidden skills detected |
| ~~No formal CV~~ | **3** income routes unlocked |
| ~~No work experience~~ | **12** employers nearby |
| ~~"Not skilled enough"~~ | **₹14k–35k / month** income potential |

Plus *informal → formal* translations: *"Helps mother with tailoring → Retail operations · Local sales · Trust-based commerce"*.

#### 🧭 Economic GPS — three named routes
- 🚀 **Fastest Income** (lowest time-to-paycheque)
- 🌱 **Highest Growth** (highest income ceiling)
- 🛟 **Local Safe Route** (lowest automation risk × closest commute)

Each lane shows match · time · income range · distance · cost · automation risk · confidence · missing skills · bridge plan.

#### 🚧 Opportunity Blocker Scanner — *"Why not yet?"*
- Picks the highest-fit route the youth isn't 100% ready for
- Shows current readiness → projected readiness after unlock
- **What's blocking:** missing skills + real-world barriers
- **Fastest unlock:** clickable bridge-step checklist; ticking each step climbs the live readiness number

#### 📚 Live Bridge Course generator
- Click "Generate live course" → modules stream in via SSE
- Each module has: learning outcomes, key concepts, lessons (with worked examples + practice questions), step-by-step exercises with rubrics, self-check quiz
- Plus matched **local NGO providers** + **government schemes** that co-fund the course

#### 🗺️ 3D MapLibre dashboard
- Camera pitch 55° for a tilted 3D feel
- Employers as bubble markers, sized by open-positions, colored by industry
- Connection lines from "home" to each employer animated
- Click marker → popup with industry, fit reason, matched roles, salary, missing skills, flexibility chips

### Employer side

#### 🤖 Animated 6-agent DAG
The Employer Council renders as an interactive flowchart with:
- **Pulse rings** on the running agent
- **Animated dashed edges** when data is flowing between agents
- **Two particles** moving along each active edge in the source-agent's color
- Click any node → live "Agent Inspector" side-panel renders that agent's payload

```
        🧹 JD Cleaner
              │
        🧩 Role Decomposition
           ╱        ╲
      🔍 Bias    🛠️ Bridge
           ╲        ╱
       🛡️ Employer Trust
              │
        📈 Demand Forecast
```

#### 🔍 Bias Lens — the "9× moment"
Reads raw filters ("Graduate degree required · Fluent English · 2 years experience") against the actual task graph. If no task needs a filter, it's flagged. Output:
> *"Eligible youth pool: 23 → 214 (9.3×) if you relax these 3 filters."*

#### 🛠️ Bridge-to-hire planner
21-day program with concrete proof tasks per missing skill, scoped to local training-provider capacity. Surfaces expected post-bridge match lift in percentage points.

### Government side

#### 🌍 Interactive World Map (Leaflet + CartoDB Dark Matter)
- 12 regions plotted as bubble markers
- Bubble **size** = youth population, **color** = selected metric (8 indices + 2 demand-driven options)
- Hover for tooltip · click for popup with all 8 indices + worst-covered skill in red
- **Toggle layers**: regions · employer dots · 🔥 talent-waste red heatmap (4 stacked CircleMarkers per region for soft glow)
- Cross-filter: click any skill in the demand panel → map highlights regions where that skill is most needed

#### 📊 Skill Demand & Supply Gap analysis
- 4 KPI cards: open positions, active employers, skills tracked, mapped youth (live supply)
- **Demand vs Supply chart** — purple/green stacked bars per skill with coverage %
- **Gap chart** — top 8 skill gaps with red-amber gradient bars
- **Industry strip** — 25 industries split by total openings, colour-coded

#### 🏛️ Streaming Policy Council
Three agents stream in via SSE:
1. **Policy Diagnosis** — 3 systemic problems with severity, evidence cited from data, affected regions
2. **Intervention Designer** — 4–6 concrete interventions with cost · timeframe · target population · KPIs · ROI score
3. **Funding & Equity Audit** — ROI-weighted budget split, equity audit, alignment to real schemes (PMKVY, Ajira, Apprenticeship Levy)

#### 📈 What-If Policy Simulator
Toggle policy levers (remove degree filter · transport voucher · bridge program · language support) → see live before/after deltas on every signature index.

---

## 🤖 Agent councils

```mermaid
flowchart TB
    subgraph YC["🧑‍🎓 Youth Council"]
        SM[Skill Mapper]
        IT[Invisible Translator]
        BA[Barrier Agent]
        LM[Labor Market]
        RO[Route Optimizer]
    end

    subgraph EC["🏢 Employer Council"]
        JD[JD Cleaner]
        RD[Role Decomposition]
        BL[Bias Lens]
        BP[Bridge Planner]
        ET[Employer Trust]
        DF[Demand Forecast]
    end

    subgraph GC["🏛️ Government Council"]
        PD[Policy Diagnosis]
        ID[Intervention Designer]
        FE[Funding & Equity]
    end

    subgraph CC["🔗 Cross-cutting"]
        CG[Course Generator]
        MA[Matching]
        TR[Translation]
    end

    Voice[/"Voice intake<br/>55+ langs"/] --> TR --> SM --> IT
    IT --> BA --> RO
    IT --> LM --> RO
    RO --> Routes[/"3 routes"/]
    Routes --> CG
    Routes --> MA

    JDRaw[/"Raw JD"/] --> JD --> RD
    RD --> BL --> ET
    RD --> BP --> ET --> DF

    Heatmap[(Heatmap aggregator)] --> PD --> ID --> FE
    Routes -. feeds .-> Heatmap
    DF -. feeds .-> Heatmap
```

**18 agents total** — see [AGENTS_AND_FEATURES.md](AGENTS_AND_FEATURES.md) for the full I/O specification of every agent.

| Council | Agents | Endpoint |
|---|---|---|
| **Youth** | Skill Mapper · Invisible Translator · Barrier · Labor Market · Route Optimizer | `POST /api/youth/intake/stream` |
| **Employer** | JD Cleaner · Role Decomposition · Bias Lens · Bridge Planner · Employer Trust · Demand Forecast | `POST /api/employer/roles/council/stream` |
| **Government** | Policy Diagnosis · Intervention Designer · Funding & Equity | `POST /api/intel/policy-council/stream` |
| **Cross-cutting** | Course Generator · Matching · Translation Helper | various |

Every LLM agent has a **deterministic synthesizer fallback** — if the LLM is unavailable, the demo still produces a structurally-equivalent output. The UI never hangs on a failed model call.

---

## 💾 Data model

```mermaid
erDiagram
    REGION ||--o{ YOUTH : "lives in"
    REGION ||--o{ EMPLOYER : "based in"
    REGION ||--o{ TRAINING_PROVIDER : "operates in"
    EMPLOYER ||--o{ ROLE : "posts"
    YOUTH ||--o{ AGENT_RUN : "intake runs"
    ROLE ||--o{ AGENT_RUN : "council runs"

    REGION {
        int id
        string country
        string state
        string district
        float lat
        float lng
        int youth_population
        json metrics
    }
    YOUTH {
        int id
        string name
        int age
        string gender
        json languages
        text raw_intake
        json skill_dna
        json barriers
        json routes
        float work_readiness
    }
    EMPLOYER {
        int id
        string name
        string industry
        float trust_score
        json flexibility
    }
    ROLE {
        int id
        string title
        text raw_description
        json structured
        int salary_min
        int salary_max
        json must_have_skills
        json trainable_skills
        json bias_warnings
        json pool_lift
    }
    TRAINING_PROVIDER {
        int id
        string name
        json skills_offered
        int duration_days
        int cost
        float placement_rate
    }
```

JSON columns let us iterate on agent output schemas without migrations.

---

## 🌐 API surface

### Youth
| Route | Description |
|---|---|
| `GET  /api/youth/regions` | List seeded regions |
| `GET  /api/youth/list` | List mapped youth |
| `GET  /api/youth/{id}` | Full profile (skill DNA, barriers, routes) |
| `POST /api/youth/intake/stream` | SSE: streams agent events, persists final result |
| `POST /api/youth/{id}/bridge-course/stream` | SSE: streams generated course modules + provider/scheme matches |

### Voice
| Route | Description |
|---|---|
| `POST /api/voice/tts` | Text-to-speech (returns mp3) |
| `POST /api/voice/stt` | Speech-to-text |
| `POST /api/voice/translate` | LLM translation for multilingual interview |

### Employer
| Route | Description |
|---|---|
| `GET  /api/employer/list` | List employers |
| `GET  /api/employer/roles` | List posted roles |
| `POST /api/employer/roles` | Post a role (single-shot Reality Check) |
| `POST /api/employer/roles/council/stream` | SSE: streams the 6-agent Employer Council |

### Matching
| Route | Description |
|---|---|
| `GET  /api/match/role/{id}` | Rank candidates for a role |
| `GET  /api/match/youth/{id}` | Rank employers for a youth (powers the dashboard) |

### Intelligence
| Route | Description |
|---|---|
| `GET  /api/intel/heatmap` | Per-region indices |
| `GET  /api/intel/global` | National roll-up |
| `GET  /api/intel/skill-demand` | Aggregated demand vs supply gap with employers + per-skill stats |
| `POST /api/intel/simulate` | What-If Policy Simulator |
| `POST /api/intel/policy-council/stream` | SSE: streams the 3-agent Policy Council |

---

## 🔌 Key request flow

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant FE as Next.js
    participant BE as FastAPI
    participant L as OpenRouter
    participant DB as Postgres

    U->>FE: Click "Run Agent Council"
    FE->>BE: POST /api/youth/intake/stream
    BE->>DB: INSERT youth (placeholder)
    BE-->>FE: data: agent=Skill Mapper status=running
    BE->>L: chat_json(prompt)
    L-->>BE: JSON
    BE-->>FE: data: agent=Skill Mapper status=done payload
    Note over BE,L: Barrier + Labor Market run in parallel
    BE->>L: 2× chat_json
    L-->>BE: 2 results
    BE-->>FE: 2× done events
    BE-->>FE: data: Route Optimizer done
    BE->>DB: UPDATE youth.skill_dna, barriers, routes
    BE-->>FE: data: orchestrator done
    FE-->>U: Render Skill DNA + Routes + animations
```

---

## 📁 Project structure

```
unmapped/
├── docker-compose.yml              # Postgres + backend + frontend
├── README.md                       # this file
├── SYSTEM_DESIGN.md                # 10-section system design with Mermaid
├── AGENTS_AND_FEATURES.md          # per-agent I/O + per-persona journeys
├── backend/
│   ├── Dockerfile
│   ├── pyproject.toml / requirements.txt
│   └── app/
│       ├── main.py                 # FastAPI app
│       ├── config.py               # env + settings
│       ├── database.py             # async SQLAlchemy
│       ├── models.py               # ORM
│       ├── schemas.py              # Pydantic
│       ├── services/
│       │   ├── openrouter.py       # LLM client (chat_json)
│       │   ├── elevenlabs.py       # TTS + Scribe STT
│       │   └── seed.py             # multi-country seed + route synthesizer
│       ├── agents/
│       │   ├── orchestrator.py     # Youth council orchestrator
│       │   ├── employer_council.py # Employer council orchestrator
│       │   ├── policy_council.py   # Government council orchestrator
│       │   ├── skill_mapper.py · invisible_translator.py · barrier.py
│       │   ├── labor_market.py · route_optimizer.py
│       │   ├── jd_cleaner.py · role_decomposition.py · bias_lens.py
│       │   ├── bridge_planner.py · employer_trust.py · demand_forecast.py
│       │   ├── policy_diagnosis.py · intervention_designer.py
│       │   ├── funding_equity.py
│       │   ├── course_generator.py · matching.py · role_reality_check.py
│       └── routers/
│           ├── youth.py · employer.py · voice.py
│           ├── matching.py · analytics.py
└── frontend/
    ├── Dockerfile · package.json · next.config.mjs · tailwind.config.ts
    ├── lib/
    │   ├── api.ts · auth.ts · speech.ts · languages.ts
    └── app/
        ├── page.tsx                # Landing
        ├── youth/
        │   ├── login/page.tsx · intake/page.tsx
        │   ├── dashboard/page.tsx · profile/page.tsx
        ├── employer/post/page.tsx
        ├── ngo/page.tsx
        ├── intelligence/page.tsx
        ├── admin/page.tsx
    └── components/
        ├── HiddenSkillReveal.tsx · EconomicGPS.tsx · OpportunityBlocker.tsx
        ├── BridgeCourse.tsx · OpportunityGraph.tsx
        ├── AgentNetwork.tsx · AgentCouncil.tsx
        ├── WorldMapLeaflet.tsx · EmployerDemandMap.tsx · EmployerMap3D.tsx
        ├── SkillDemandPanel.tsx · PolicyCouncil.tsx · Heatmap.tsx
        ├── InterviewIntake.tsx · VoiceRecorder.tsx
        └── SkillDNA.tsx · RouteCard.tsx
```

---

## ⚙️ Configuration

`backend/.env` (copied from `.env.example`):

| Var | Default | Notes |
|---|---|---|
| `DATABASE_URL` | `postgresql+asyncpg://unmapped:unmapped@postgres:5432/unmapped` | Docker Compose injects this |
| `OPENROUTER_API_KEY` | _(required)_ | from https://openrouter.ai/keys — used when no TrueFoundry key is set |
| `OPENROUTER_MODEL` | `google/gemma-4-27b-it` | swap to any OpenRouter model id · use `google/gemma-4-e4b-it` for the on-device / offline-friendly variant |
| `TRUEFOUNDRY_API_KEY` | _(optional)_ | from your TrueFoundry workspace — enables the resilient gateway path |
| `TRUEFOUNDRY_BASE_URL` | _(optional)_ | e.g. `https://your-org.truefoundry.cloud/api/llm` — required alongside the key |
| `LUMEN_CHAOS_MODE` | `off` | `off` · `on` (=30%) · or a decimal like `0.5` — forces LLM calls to fail to demo the deterministic fallback chain |
| `ELEVENLABS_API_KEY` | _(required for voice)_ | from https://elevenlabs.io |
| `ELEVENLABS_VOICE_ID` | `21m00Tcm4TlvDq8ikWAM` | "Rachel" — replace with any voice |
| `ELEVENLABS_MODEL_ID` | `eleven_turbo_v2_5` | multilingual, auto-detects language |
| `ELEVENLABS_STT_MODEL` | `scribe_v1` | speech-to-text model |

The frontend's `BACKEND_URL` is wired by Docker Compose (`http://backend:8000` over the internal network).

---

## 🌏 Country packs

A "country pack" is the configuration that tells Lumen what opportunity looks like in a region: taxonomy, languages, wages, schemes, mobility. **Three packs ship with the demo**:

| Country | Regions | Currency | Sample sectors |
|---|---|---|---|
| 🇮🇳 India | Lucknow · Sitapur · Bengaluru Urban · Mumbai Suburban · Patna · Hyderabad | ₹ INR | E-commerce ops · Healthcare · Logistics · Solar |
| 🇰🇪 Kenya | Nairobi · Mombasa · Kisumu | KSh KES | M-Pesa ops · BPO · Welding · Agri-trade |
| 🇬🇧 United Kingdom | Manchester · Birmingham · Leeds | £ GBP | Health & social care · Tech apprenticeships · Logistics |

To add a new country pack, edit `backend/app/services/seed.py`:
- Add a new `Region` entry with `metrics` (currency, youth pool, employer demand, skill density, access score, safety score, automation exposure, training capacity, top sectors)
- Add `Employer` and `TrainingProvider` rows for that district
- Restart the backend (`docker compose up -d backend`) — the seed is **idempotent** and refreshes existing seeded youth's skill DNA without wiping user-created profiles.

---

## 🛡️ Resilience patterns

| Pattern | Where |
|---|---|
| **TrueFoundry AI Gateway** | `services/openrouter.py::_gateway_config()` — picks TrueFoundry over OpenRouter when both env vars are set; cross-provider failover handled upstream |
| **Chaos-mode failure injection** | `services/openrouter.py::_chaos_rate()` — `LUMEN_CHAOS_MODE=on` flips a fraction of LLM calls to raise, exercising every fallback path on demand |
| **LLM failure → deterministic fallback** | Every `agents/*.py` `run()` wraps the LLM call; on failure, returns a hand-tuned synthesizer output |
| **Streaming SSE never blocks** | Each agent yields its event before invoking the next; partial pipelines render even on mid-stream failure |
| **Voice fallback chain** | Server-side TTS → browser SpeechSynthesis → text typing |
| **Idempotent seed** | Re-runs match by name; refresh pass updates `skill_dna` for seeded youth without touching user data |
| **DB session isolation** | Long-running SSE generators open a fresh `SessionLocal()` because the FastAPI-managed session may close during multi-second LLM awaits |
| **Hard timeouts** | 25 s on TTS, 60 s default on OpenRouter, 120 s on STT |

---

## 📊 Numbers worth knowing

- **18** specialised agents
- **4** streaming councils (3 LLM + 1 cross-cutting course generator)
- **55+** supported interview languages (BCP-47, batch-translated via LLM)
- **47** seeded youth profiles across **12** regions, **3** countries
- **35** seeded employers · **21** training providers
- **8** signature indices computed live per region
- **2** map technologies: Leaflet (region overview) · MapLibre GL (3D pitched dashboard)
- **6** Postgres tables · all skill outputs stored as JSON for schema-free iteration

---

## 🎤 Demo flow (5 minutes)

1. **Landing** — five-persona showcase + animated feedback loop
2. **Sign in as Asha (Lucknow)** — `/youth/login`
3. **Voice interview** in Hindi or English — `/youth/intake`
4. **Watch the 5-agent youth council stream** — Skill Mapper → Translator → Barrier ‖ Labor Market → Route Optimizer
5. **Hidden Skill Reveal** lands on the dashboard ("3 routes unlocked, 12 employers nearby, ₹14k–35k/month")
6. **Click an employer marker** on the 3D MapLibre map — popup shows fit, missing skills, salary, flexibility
7. **Open Opportunity Blocker** — tick bridge steps; readiness score climbs live
8. **Generate live bridge course** — modules stream in with real exercises + matched NGOs + government schemes
9. **Switch to Employer view** — paste an over-filtered JD, run the 6-agent council, watch the animated DAG
10. **Switch to Government view** — World Map with talent-waste heatmap → run Policy Council → diagnosis · interventions · funding & equity

Full demo script in [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) appendix.

---

## 📚 Further reading

- **[SYSTEM_DESIGN.md](SYSTEM_DESIGN.md)** — full architecture, sequence diagrams, deployment topology, every key request flow
- **[AGENTS_AND_FEATURES.md](AGENTS_AND_FEATURES.md)** — per-agent I/O specs, per-persona journeys, feature → endpoint → agent mapping

Both files have **Mermaid diagrams** that import directly into Excalidraw (Toolbar → More tools → Generate diagram → Mermaid).

---

## 📝 Notes & design choices

- **Token-level skill matching**: `score_candidate` (in `agents/matching.py`) tokenises both role must-haves and the youth's full corpus (skills, evidence, invisible translations, summary) — a must-have is "covered" if it shares any 3+-char token with the youth corpus. So *"Customer service"* matches against evidence *"Replies to customers all day"*.
- **Steep distance penalty** in matching: same district = 1.0 · <80 km = 0.85 · <250 km = 0.65 · <800 km = 0.45 · further = 0.25 — local roles decisively beat distant ones for the youth dashboard.
- **All LLM responses use `response_format: json_object`** and the parser tolerates fenced code blocks.
- **Dynamic imports** (`next/dynamic` with `ssr: false`) wrap every map component because Leaflet / MapLibre touch `window` which Next.js's server renderer can't provide.
- **MapLibre dark popup overrides** in `app/globals.css` use `!important` because the library's stylesheet is loaded *after* globals.css by the dynamically-imported map component.

---

<div align="center">

> *Young people are not unskilled. Their skills are hidden.*
> *Lumen makes them visible.*

</div>
