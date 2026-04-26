"""Matching endpoints: rank candidates for a role, and rank employers for a youth.

Deterministic scoring + LLM rationale per top candidate. The reverse direction
(/youth/{id}) is used by the youth dashboard's interactive 3D map.
"""
import asyncio
import math
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models import Employer, Role, Youth
from ..schemas import CandidateMatch
from ..agents.matching import score_candidate, explain

router = APIRouter(prefix="/api/match", tags=["matching"])


@router.get("/role/{role_id}", response_model=list[CandidateMatch])
async def matches_for_role(role_id: int, top_k: int = 6, db: AsyncSession = Depends(get_db)):
    role = (await db.execute(select(Role).where(Role.id == role_id))).scalar_one_or_none()
    if not role:
        raise HTTPException(404, "Role not found")

    youth_rows = (await db.execute(select(Youth))).scalars().all()
    scored = []
    for y in youth_rows:
        if not y.skill_dna:
            continue
        s = score_candidate(role.must_have_skills, role.trainable_skills, y.skill_dna)
        scored.append((y, s))

    # Sort by bridge_match desc, tiebreak direct_match
    scored.sort(key=lambda t: (t[1]["bridge_match"], t[1]["direct_match"]), reverse=True)
    top = scored[:top_k]

    # Generate rationales in parallel
    async def build(y, s):
        why = await explain(role.title, y.name, s, y.skill_dna)
        return CandidateMatch(
            youth_id=y.id,
            name=y.name,
            age=y.age,
            region=(y.region.district if y.region else "Unknown"),
            direct_match=s["direct_match"],
            bridge_match=s["bridge_match"],
            bridge_days=s["bridge_days"],
            missing_skills=s["missing_skills"],
            why=why,
        )

    results = await asyncio.gather(*[build(y, s) for y, s in top])
    return results


def _haversine_km(a_lat: float, a_lng: float, b_lat: float, b_lng: float) -> float:
    R = 6371.0
    dlat = math.radians(b_lat - a_lat)
    dlng = math.radians(b_lng - a_lng)
    h = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(a_lat)) * math.cos(math.radians(b_lat)) * math.sin(dlng / 2) ** 2
    )
    return 2 * R * math.asin(math.sqrt(h))


def _industry_alignment(industry: str, youth_skill_dna: dict) -> float:
    """Cheap heuristic when an employer has no posted roles: token overlap
    between industry words and the youth's detected skills + invisible-skill
    formal labels. Caps at 0.65 so it never beats a real role match."""
    if not industry or not youth_skill_dna:
        return 0.0
    indy_tokens = {w.strip(".,/").lower() for w in industry.replace("/", " ").split() if len(w) > 2}
    skill_tokens: set[str] = set()
    for s in (youth_skill_dna.get("detected") or []):
        for k in ("skill", "formal_label"):
            v = s.get(k)
            if isinstance(v, str):
                for w in v.replace("/", " ").split():
                    if len(w) > 2:
                        skill_tokens.add(w.strip(".,/").lower())
    for tr in (youth_skill_dna.get("invisible_translation") or []):
        for f in tr.get("formal", []) or []:
            for w in str(f).replace("/", " ").split():
                if len(w) > 2:
                    skill_tokens.add(w.strip(".,/").lower())
    if not indy_tokens or not skill_tokens:
        return 0.0
    overlap = len(indy_tokens & skill_tokens)
    return min(0.3 + overlap * 0.12, 0.65)


@router.get("/youth/{youth_id}")
async def matches_for_youth(youth_id: int, top_k: int = 12, db: AsyncSession = Depends(get_db)):
    """Rank employers by fit for a given youth.

    Scoring per employer:
      - If they have posted roles: max bridge_match across their roles.
      - Else: industry-vs-skill token heuristic (capped at 0.65).
      - Distance factor: 1.0 if same region; otherwise smooth decay to 0.5.
      - Trust bonus from employer.trust_score; small flexibility bonuses for
        women-safe / accepts-no-degree alignment.
    """
    youth = (
        await db.execute(select(Youth).where(Youth.id == youth_id))
    ).scalar_one_or_none()
    if not youth:
        raise HTTPException(404, "Youth not found")

    employers = (await db.execute(select(Employer))).scalars().all()
    out = []
    for e in employers:
        region = e.region
        if not region:
            continue

        # Per-role scoring (if any)
        roles = (
            await db.execute(select(Role).where(Role.employer_id == e.id))
        ).scalars().all()
        matched_roles = []
        max_bridge = 0.0
        for role in roles:
            s = score_candidate(role.must_have_skills, role.trainable_skills, youth.skill_dna or {})
            matched_roles.append({
                "role_id": role.id,
                "title": role.title,
                "direct_match": s["direct_match"],
                "bridge_match": s["bridge_match"],
                "bridge_days": s["bridge_days"],
                "missing_skills": s["missing_skills"],
                "salary_min": role.salary_min,
                "salary_max": role.salary_max,
            })
            if s["bridge_match"] > max_bridge:
                max_bridge = s["bridge_match"]

        if not matched_roles:
            max_bridge = _industry_alignment(e.industry or "", youth.skill_dna or {})

        # Distance factor — local roles beat distant ones decisively.
        distance_km = 0.0
        same_region = bool(youth.region and youth.region_id == region.id)
        if youth.region:
            distance_km = _haversine_km(youth.region.lat, youth.region.lng, region.lat, region.lng)
        if same_region:
            distance_factor = 1.0
        elif distance_km < 80:
            distance_factor = 0.85
        elif distance_km < 250:
            distance_factor = 0.65
        elif distance_km < 800:
            distance_factor = 0.45
        else:
            distance_factor = 0.25

        # Trust + flexibility bonuses
        trust_bonus = (float(e.trust_score or 70.0) / 100.0) * 0.08
        flex = e.flexibility or {}
        flex_bonus = 0.0
        if youth.gender == "female" and flex.get("women_safe"):
            flex_bonus += 0.05
        if flex.get("accepts_no_degree") and (youth.work_readiness or 0) < 0.75:
            flex_bonus += 0.04
        if flex.get("provides_training") and not matched_roles:
            flex_bonus += 0.03

        fit = min(1.0, max_bridge * distance_factor + trust_bonus + flex_bonus)

        # Reason string
        reasons: list[str] = []
        if same_region:
            reasons.append("same district")
        elif distance_km < 80:
            reasons.append("nearby")
        if matched_roles:
            reasons.append(f"{len(matched_roles)} matching role{'s' if len(matched_roles) > 1 else ''}")
        if youth.gender == "female" and flex.get("women_safe"):
            reasons.append("women-safe")
        if flex.get("accepts_no_degree"):
            reasons.append("non-degree friendly")
        if not reasons:
            reasons.append("industry alignment")

        out.append({
            "employer_id": e.id,
            "name": e.name,
            "industry": e.industry,
            "region": {
                "id": region.id,
                "district": region.district,
                "state": region.state,
                "country": region.country,
                "lat": region.lat,
                "lng": region.lng,
            },
            "trust_score": e.trust_score,
            "flexibility": flex,
            "fit_score": round(fit, 2),
            "distance_km": round(distance_km, 1),
            "fit_reason": " · ".join(reasons),
            "matched_roles": sorted(matched_roles, key=lambda x: -x["bridge_match"])[:3],
            "same_region": same_region,
        })

    out.sort(key=lambda r: r["fit_score"], reverse=True)
    return {
        "youth": {
            "id": youth.id,
            "name": youth.name,
            "age": youth.age,
            "gender": youth.gender,
            "region": (
                {
                    "id": youth.region.id,
                    "district": youth.region.district,
                    "state": youth.region.state,
                    "country": youth.region.country,
                    "lat": youth.region.lat,
                    "lng": youth.region.lng,
                }
                if youth.region
                else None
            ),
            "languages": youth.languages,
            "work_readiness": youth.work_readiness,
            "skill_dna": youth.skill_dna,
        },
        "employers": out[:top_k],
    }
