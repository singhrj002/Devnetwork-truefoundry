"""Employer-side endpoints: list employers, post a role (runs Role Reality Check),
and stream the full Employer Council pipeline as SSE."""
import json
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models import Employer, Role, Region, TrainingProvider
from ..schemas import RolePost, RoleOut, EmployerOut
from ..agents import role_reality_check
from ..agents.employer_council import run_employer_council

router = APIRouter(prefix="/api/employer", tags=["employer"])


@router.get("/list", response_model=list[EmployerOut])
async def list_employers(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(Employer).order_by(Employer.name))).scalars().all()
    return rows


@router.get("/roles", response_model=list[RoleOut])
async def list_roles(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(Role).order_by(Role.created_at.desc()))).scalars().all()
    return rows


@router.get("/roles/{role_id}", response_model=RoleOut)
async def get_role(role_id: int, db: AsyncSession = Depends(get_db)):
    obj = (await db.execute(select(Role).where(Role.id == role_id))).scalar_one_or_none()
    if not obj:
        raise HTTPException(404, "Role not found")
    return obj


@router.post("/roles", response_model=RoleOut)
async def post_role(payload: RolePost, db: AsyncSession = Depends(get_db)):
    employer = (
        await db.execute(select(Employer).where(Employer.id == payload.employer_id))
    ).scalar_one_or_none()
    if not employer:
        raise HTTPException(404, "Employer not found")

    region_label = "Unknown"
    if employer.region_id:
        region = (
            await db.execute(select(Region).where(Region.id == employer.region_id))
        ).scalar_one_or_none()
        if region:
            region_label = f"{region.district}, {region.state}, {region.country}"

    rrc = await role_reality_check.run(payload.raw_description, payload.title, region_label)

    role = Role(
        employer_id=employer.id,
        title=payload.title,
        raw_description=payload.raw_description,
        structured=rrc.get("structured_role", {}),
        salary_min=payload.salary_min,
        salary_max=payload.salary_max,
        must_have_skills=rrc.get("must_have_skills", []),
        trainable_skills=rrc.get("trainable_skills", []),
        languages=rrc.get("languages", []),
        bias_warnings=rrc.get("bias_warnings", []),
        pool_lift=rrc.get("pool_lift", {}),
    )
    db.add(role)
    await db.commit()
    await db.refresh(role)
    return role


async def _build_employer_context(db: AsyncSession, employer: Employer) -> tuple[str, dict, list]:
    region_label = "Unknown"
    region_snapshot: dict = {}
    providers: list = []

    if employer.region_id:
        region = (
            await db.execute(select(Region).where(Region.id == employer.region_id))
        ).scalar_one_or_none()
        if region:
            region_label = f"{region.district}, {region.state}, {region.country}"
            local_employers = (
                await db.execute(select(Employer).where(Employer.region_id == region.id))
            ).scalars().all()
            region_snapshot = {
                "country": region.country,
                "state": region.state,
                "district": region.district,
                "youth_population": region.youth_population,
                "metrics": region.metrics,
                "employers": [
                    {"name": e.name, "industry": e.industry, "trust_score": e.trust_score}
                    for e in local_employers
                ],
            }
            provider_rows = (
                await db.execute(
                    select(TrainingProvider).where(TrainingProvider.region_id == region.id)
                )
            ).scalars().all()
            providers = [
                {
                    "name": p.name,
                    "skills_offered": p.skills_offered,
                    "duration_days": p.duration_days,
                    "cost": p.cost,
                    "placement_rate": p.placement_rate,
                }
                for p in provider_rows
            ]

    return region_label, region_snapshot, providers


@router.post("/roles/council/stream")
async def post_role_council_stream(payload: RolePost, db: AsyncSession = Depends(get_db)):
    """Run the Employer Council and stream agent events as SSE.

    On `orchestrator/done` the role is persisted and a final `system/saved`
    event is emitted with the new role_id so the frontend can fetch matches.
    """
    employer = (
        await db.execute(select(Employer).where(Employer.id == payload.employer_id))
    ).scalar_one_or_none()
    if not employer:
        raise HTTPException(404, "Employer not found")

    region_label, region_snapshot, providers = await _build_employer_context(db, employer)
    employer_dict = {
        "id": employer.id,
        "name": employer.name,
        "industry": employer.industry,
        "trust_score": employer.trust_score,
        "flexibility": employer.flexibility,
    }
    role_payload = payload.model_dump()
    employer_id = employer.id

    async def event_stream():
        yield f"data: {json.dumps({'agent':'system','status':'started','message':'Employer council starting'})}\n\n"

        final_payload = None
        async for evt in run_employer_council(
            raw_description=payload.raw_description,
            title=payload.title,
            region_label=region_label,
            region_snapshot=region_snapshot,
            role_payload=role_payload,
            employer=employer_dict,
            providers=providers,
        ):
            yield evt
            try:
                parsed = json.loads(evt.removeprefix("data: ").strip())
                if parsed.get("agent") == "orchestrator" and parsed.get("status") == "done":
                    final_payload = parsed.get("payload") or {}
            except Exception:
                pass

        if final_payload is not None:
            from ..database import SessionLocal
            async with SessionLocal() as s2:
                role = Role(
                    employer_id=employer_id,
                    title=payload.title,
                    raw_description=payload.raw_description,
                    structured=final_payload.get("structured", {}),
                    salary_min=payload.salary_min,
                    salary_max=payload.salary_max,
                    must_have_skills=final_payload.get("must_have_skills", []),
                    trainable_skills=final_payload.get("trainable_skills", []),
                    languages=final_payload.get("languages", []),
                    bias_warnings=final_payload.get("bias_warnings", []),
                    pool_lift=final_payload.get("pool_lift", {}),
                )
                s2.add(role)
                await s2.commit()
                await s2.refresh(role)
                yield f"data: {json.dumps({'agent':'system','status':'saved','message':'Role saved','payload':{'role_id': role.id}})}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")
