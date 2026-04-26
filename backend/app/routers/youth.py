"""Youth-side endpoints: list regions, list youth, intake (streamed agent run),
and the live bridge-course generator."""
import asyncio
import json
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models import Youth, Region, Employer, TrainingProvider
from ..schemas import YouthIntake, YouthProfileOut, RegionOut
from ..agents.orchestrator import run_youth_pipeline
from ..agents import course_generator

router = APIRouter(prefix="/api/youth", tags=["youth"])


@router.get("/regions", response_model=list[RegionOut])
async def list_regions(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(Region).order_by(Region.district))).scalars().all()
    return rows


@router.get("/list", response_model=list[YouthProfileOut])
async def list_youth(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(Youth).order_by(Youth.created_at.desc()))).scalars().all()
    return rows


@router.get("/{youth_id}", response_model=YouthProfileOut)
async def get_youth(youth_id: int, db: AsyncSession = Depends(get_db)):
    obj = (await db.execute(select(Youth).where(Youth.id == youth_id))).scalar_one_or_none()
    if not obj:
        raise HTTPException(404, "Youth not found")
    return obj


async def _build_region_snapshot(db: AsyncSession, region: Region | None) -> dict:
    if not region:
        return {"country": "Unknown", "district": "Unknown", "employers": [], "metrics": {}}
    employers = (
        await db.execute(select(Employer).where(Employer.region_id == region.id))
    ).scalars().all()
    return {
        "country": region.country,
        "state": region.state,
        "district": region.district,
        "youth_population": region.youth_population,
        "metrics": region.metrics,
        "employers": [
            {"name": e.name, "industry": e.industry, "trust_score": e.trust_score}
            for e in employers
        ],
    }


@router.post("/intake/stream")
async def intake_stream(payload: YouthIntake, db: AsyncSession = Depends(get_db)):
    """Run the agent pipeline and stream events as Server-Sent Events.

    On success the final 'orchestrator/done' event payload is also persisted
    to the youth row so the profile can be re-loaded later by id.
    """
    region = None
    if payload.region_id:
        region = (
            await db.execute(select(Region).where(Region.id == payload.region_id))
        ).scalar_one_or_none()
    region_label = (
        f"{region.district}, {region.state}, {region.country}" if region else "Unknown"
    )
    currency = (region.metrics.get("currency") if region and region.metrics else None) or "INR"
    snapshot = await _build_region_snapshot(db, region)

    # Pre-create the youth row so we can return its id immediately
    youth = Youth(
        name=payload.name,
        age=payload.age,
        gender=payload.gender,
        region_id=payload.region_id,
        languages=payload.languages,
        raw_intake=payload.intake_text,
    )
    db.add(youth)
    await db.commit()
    await db.refresh(youth)
    youth_id = youth.id

    async def event_stream():
        # Emit the youth_id first so the frontend can navigate immediately.
        yield f"data: {json.dumps({'agent':'system','status':'started','message':'Pipeline started','payload':{'youth_id':youth_id}})}\n\n"

        final_payload = None
        async for evt in run_youth_pipeline(
            intake_text=payload.intake_text,
            languages=payload.languages,
            age=payload.age,
            gender=payload.gender,
            region_label=region_label,
            region_snapshot=snapshot,
            currency=currency,
        ):
            yield evt
            # Capture the final result without re-parsing every event upstream
            try:
                parsed = json.loads(evt.removeprefix("data: ").strip())
                if parsed.get("agent") == "orchestrator" and parsed.get("status") == "done":
                    final_payload = parsed.get("payload") or {}
            except Exception:
                pass

        # Persist results
        if final_payload is not None:
            from ..database import SessionLocal
            async with SessionLocal() as s2:
                obj = (await s2.execute(select(Youth).where(Youth.id == youth_id))).scalar_one()
                obj.skill_dna = final_payload.get("skill_dna", {})
                obj.barriers = final_payload.get("barriers", {})
                obj.routes = final_payload.get("routes", [])
                obj.work_readiness = float(
                    (obj.skill_dna or {}).get("work_readiness") or 0.0
                )
                await s2.commit()

    return StreamingResponse(event_stream(), media_type="text/event-stream")


# ----- Bridge course generator --------------------------------------------

# Country-pack scheme registry. Hardcoded for the demo — in a real deployment
# this would live in the country pack the admin uploads.
COUNTRY_SCHEMES: dict[str, list[dict]] = {
    "India": [
        {
            "name": "PMKVY (Pradhan Mantri Kaushal Vikas Yojana)",
            "agency": "NSDC",
            "covers": "Free skill training + ₹8k stipend on certification",
            "url": "https://www.pmkvyofficial.org/",
            "tags": ["free", "stipend", "certification"],
        },
        {
            "name": "Skill India Digital Hub",
            "agency": "Ministry of Skill Development",
            "covers": "Free online modules + skill certificates",
            "url": "https://www.skillindiadigital.gov.in/",
            "tags": ["free", "online", "certification"],
        },
        {
            "name": "National Apprenticeship Promotion Scheme (NAPS)",
            "agency": "Ministry of Skill Development",
            "covers": "Apprentice stipend co-funded by government",
            "url": "https://www.apprenticeshipindia.gov.in/",
            "tags": ["stipend", "apprenticeship"],
        },
    ],
    "Kenya": [
        {
            "name": "Ajira Digital Programme",
            "agency": "Ministry of ICT",
            "covers": "Free online digital-work training + remote-job placement",
            "url": "https://ajiradigital.go.ke/",
            "tags": ["free", "online", "remote"],
        },
        {
            "name": "Hustler Fund",
            "agency": "Government of Kenya",
            "covers": "Micro-loan for skill investment & micro-business setup",
            "url": "https://hustlerfund.go.ke/",
            "tags": ["loan", "micro-business"],
        },
        {
            "name": "Kenya National Industrial Training Authority (NITA)",
            "agency": "Ministry of Labour",
            "covers": "Subsidised TVET placements + apprenticeship grants",
            "url": "https://www.nita.go.ke/",
            "tags": ["subsidy", "TVET", "apprenticeship"],
        },
    ],
    "United Kingdom": [
        {
            "name": "Apprenticeship Levy programmes",
            "agency": "DfE / Local Authority",
            "covers": "Fully funded apprenticeship places (16–24)",
            "url": "https://www.gov.uk/apply-apprenticeship",
            "tags": ["free", "apprenticeship"],
        },
        {
            "name": "Adult Skills Fund",
            "agency": "Department for Education",
            "covers": "Free Level 2 training in priority sectors",
            "url": "https://www.gov.uk/career-skills-and-training",
            "tags": ["free", "Level 2"],
        },
        {
            "name": "Sector-Based Work Academy (SWAP)",
            "agency": "DWP / Jobcentre Plus",
            "covers": "Pre-employment training + guaranteed interview",
            "url": "https://www.gov.uk/job-search-programme-providers",
            "tags": ["free", "interview-guarantee"],
        },
    ],
}


class BridgeCourseRequest(BaseModel):
    route_title: str
    missing_skills: list[str] = []
    bridge_steps: list[str] = []


def _sse(payload: dict) -> str:
    return f"data: {json.dumps(payload)}\n\n"


def _provider_skill_match(
    provider: TrainingProvider, missing_skills: list[str]
) -> tuple[float, list[str]]:
    """Return (overlap_ratio, matched_skills). Token-level lowercase compare."""
    skills_offered = [str(s).lower() for s in (provider.skills_offered or [])]
    matched: list[str] = []
    for ms in missing_skills:
        ms_low = str(ms).lower()
        ms_tokens = set(ms_low.split())
        for so in skills_offered:
            so_tokens = set(so.split())
            if ms_low in so or so in ms_low or (ms_tokens & so_tokens):
                matched.append(str(ms))
                break
    if not missing_skills:
        return (0.0, [])
    return (len(matched) / len(missing_skills), matched)


@router.post("/{youth_id}/bridge-course/stream")
async def bridge_course_stream(
    youth_id: int,
    payload: BridgeCourseRequest,
    db: AsyncSession = Depends(get_db),
):
    """Stream a personalised bridge course as SSE events.

    Sequence:
      system  starting           → "Designing your bridge course…"
      course-meta                → title, tagline, total_days, estimated_cost
      module                     → one event per module (LLM modules stream in)
      final-proof                → final proof-of-skill task
      providers                  → list of NGO / training providers (DB)
      schemes                    → list of government schemes (country pack)
      done
    """
    youth = (
        await db.execute(select(Youth).where(Youth.id == youth_id))
    ).scalar_one_or_none()
    if not youth:
        raise HTTPException(404, "Youth not found")

    region_label = "Unknown"
    country = "India"
    region_id = youth.region_id
    if youth.region:
        region_label = f"{youth.region.district}, {youth.region.state}, {youth.region.country}"
        country = youth.region.country

    languages = list(youth.languages or [])

    async def event_stream():
        yield _sse({"type": "system", "status": "starting", "msg": "Designing your bridge course…"})

        # 1. Generate the course (LLM, with deterministic fallback)
        try:
            course = await course_generator.run(
                youth_name=youth.name,
                route_title=payload.route_title,
                region_label=region_label,
                languages=languages,
                missing_skills=payload.missing_skills,
                bridge_steps=payload.bridge_steps,
            )
        except Exception as e:
            yield _sse({"type": "error", "msg": f"Course generation failed: {e}"})
            return

        meta = {
            "title": course.get("title", "Bridge Course"),
            "tagline": course.get("tagline", ""),
            "total_days": course.get("total_days"),
            "estimated_cost": course.get("estimated_cost"),
            "module_count": len(course.get("modules", [])),
        }
        yield _sse({"type": "course-meta", "payload": meta})

        # Stream modules with a small delay so the UI can animate them in.
        for module in course.get("modules", []):
            yield _sse({"type": "module", "payload": module})
            await asyncio.sleep(0.25)

        if course.get("final_proof_task"):
            yield _sse({"type": "final-proof", "payload": course["final_proof_task"]})

        # 2. Match local NGO / training providers — use a fresh session because
        # the FastAPI-managed `db` may have been torn down during the long LLM
        # await above. TrainingProvider doesn't have a `region` relationship
        # mapped, so build a region lookup separately.
        from ..database import SessionLocal
        provider_payload: list[dict] = []
        try:
            async with SessionLocal() as s2:
                providers = (await s2.execute(select(TrainingProvider))).scalars().all()
                regions_all = (await s2.execute(select(Region))).scalars().all()
                region_map = {r.id: r for r in regions_all}
                for p in providers:
                    same_region = bool(region_id and p.region_id == region_id)
                    overlap_ratio, matched_skills = _provider_skill_match(p, payload.missing_skills)
                    if not (same_region or overlap_ratio > 0):
                        continue
                    p_region = region_map.get(p.region_id) if p.region_id else None
                    provider_payload.append({
                        "id": p.id,
                        "name": p.name,
                        "region": p_region.district if p_region else None,
                        "country": p_region.country if p_region else None,
                        "skills_offered": p.skills_offered,
                        "duration_days": p.duration_days,
                        "cost": p.cost,
                        "placement_rate": p.placement_rate,
                        "same_region": same_region,
                        "matched_skills": matched_skills,
                        "overlap_ratio": round(overlap_ratio, 2),
                        "match_reason": (
                            "Same district"
                            if same_region and matched_skills
                            else ("Same district (no skill overlap yet)" if same_region
                                  else "Skill overlap")
                        ),
                    })
        except Exception as e:
            yield _sse({"type": "error", "msg": f"Provider lookup failed: {e}"})
            provider_payload = []
        # Sort: same-region first, then highest overlap, then placement rate.
        provider_payload.sort(
            key=lambda r: (
                not r["same_region"],
                -r["overlap_ratio"],
                -float(r.get("placement_rate") or 0),
            )
        )
        yield _sse({"type": "providers", "payload": provider_payload[:6]})

        # 3. Country-pack government schemes
        schemes = COUNTRY_SCHEMES.get(country, [])
        yield _sse({"type": "schemes", "payload": schemes})

        yield _sse({"type": "done"})

    return StreamingResponse(event_stream(), media_type="text/event-stream")
