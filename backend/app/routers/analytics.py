"""Development Intelligence endpoints.

Computes the signature metrics (Opportunity Gap Index, Talent Waste Index,
Youth Friction, Skill-to-Economy Conversion, Equity Score) per region from
the seeded metrics + the live youth/role tables, plus a What-If simulator
and a skill-demand vs skill-supply gap analyzer for the government view.
"""
import re
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models import Employer, Region, Youth, Role
from ..agents.policy_council import run_policy_council


router = APIRouter(prefix="/api/intel", tags=["intelligence"])


def _compute_indices(m: dict, mapped_youth: int, placed_youth: int) -> dict:
    """Compute the signature indices from a region metrics blob.

    The seeded metrics give base supply/demand numbers; we layer live counts on top.
    """
    youth_pool = max(int(m.get("youth_pool", mapped_youth)), 1)
    employer_demand = max(int(m.get("employer_demand", 0)), 0)
    skill_density = float(m.get("skill_density", 0.5))      # 0-1 informal skill richness
    access_score = float(m.get("access_score", 0.5))         # 0-1 transport/internet/language
    safety_score = float(m.get("safety_score", 0.6))
    automation_exposure = float(m.get("automation_exposure", 0.3))  # 0-1
    training_capacity = float(m.get("training_capacity", 0.4))      # 0-1

    potential = round(skill_density * 100)
    opportunity_access = round(((employer_demand / youth_pool) * 0.6 + access_score * 0.4) * 100)
    opportunity_access = min(opportunity_access, 100)
    ogi = max(potential - opportunity_access, 0)               # Opportunity Gap Index
    twi = round(skill_density * (1 - access_score) * 100)       # Talent Waste Index
    friction = round((1 - access_score) * 60 + (1 - safety_score) * 40)
    secr = round((placed_youth / max(mapped_youth, 1)) * 100) if mapped_youth else 0
    equity = round((access_score * 0.5 + safety_score * 0.5) * 100)
    absorption = round(min(employer_demand / max(youth_pool * 0.1, 1), 1) * 100)
    auto_risk = round(automation_exposure * 100)

    hpus = round(
        skill_density * 40 + access_score * 30 + (1 - automation_exposure) * 20 + training_capacity * 10
    )

    return {
        "opportunity_gap_index": ogi,
        "talent_waste_index": twi,
        "youth_friction_score": friction,
        "skill_to_economy_conversion": secr,
        "regional_equity_score": equity,
        "employer_absorption": absorption,
        "automation_risk": auto_risk,
        "human_potential_unlock_score": hpus,
        "potential": potential,
        "opportunity_access": opportunity_access,
    }


@router.get("/heatmap")
async def heatmap(db: AsyncSession = Depends(get_db)):
    regions = (await db.execute(select(Region))).scalars().all()
    youth_counts = dict(
        (
            await db.execute(
                select(Youth.region_id, func.count(Youth.id)).group_by(Youth.region_id)
            )
        ).all()
    )
    out = []
    for r in regions:
        mapped = int(youth_counts.get(r.id, 0))
        placed = int(r.metrics.get("placed_youth", 0)) if r.metrics else 0
        idx = _compute_indices(r.metrics or {}, mapped, placed)
        out.append({
            "region_id": r.id,
            "country": r.country,
            "state": r.state,
            "district": r.district,
            "lat": r.lat,
            "lng": r.lng,
            "youth_population": r.youth_population,
            "mapped_youth": mapped,
            "metrics": r.metrics,
            "indices": idx,
        })
    return out


@router.get("/global")
async def global_summary(db: AsyncSession = Depends(get_db)):
    """National roll-up of indices for hero numbers on the dashboard."""
    regions = (await db.execute(select(Region))).scalars().all()
    youth_total = (await db.execute(select(func.count(Youth.id)))).scalar() or 0
    roles_total = (await db.execute(select(func.count(Role.id)))).scalar() or 0
    if not regions:
        return {"hpus": 0, "ogi": 0, "twi": 0, "regions": 0, "mapped_youth": youth_total, "live_roles": roles_total}

    weights, hpus, ogi, twi = 0, 0, 0, 0
    for r in regions:
        m = r.metrics or {}
        idx = _compute_indices(m, 0, 0)
        w = max(r.youth_population, 1)
        weights += w
        hpus += idx["human_potential_unlock_score"] * w
        ogi += idx["opportunity_gap_index"] * w
        twi += idx["talent_waste_index"] * w
    return {
        "hpus": round(hpus / weights),
        "ogi": round(ogi / weights),
        "twi": round(twi / weights),
        "regions": len(regions),
        "mapped_youth": youth_total,
        "live_roles": roles_total,
    }


class SimRequest(BaseModel):
    region_id: int
    remove_degree_filter: bool = False
    transport_voucher: bool = False
    bridge_program: bool = False
    language_support: bool = False


@router.post("/simulate")
async def simulate(req: SimRequest, db: AsyncSession = Depends(get_db)):
    """What-If Policy Simulator. Returns before vs after metrics."""
    region = (await db.execute(select(Region).where(Region.id == req.region_id))).scalar_one_or_none()
    if not region:
        return {"error": "Region not found"}
    base = dict(region.metrics or {})
    after = dict(base)

    notes = []
    if req.remove_degree_filter:
        after["employer_demand"] = int(after.get("employer_demand", 0) * 1.6)
        notes.append("Removing degree filter expands eligible pool ~60%.")
    if req.transport_voucher:
        after["access_score"] = min(float(after.get("access_score", 0.5)) + 0.15, 1.0)
        notes.append("Transport voucher lifts access by 15 points.")
    if req.bridge_program:
        after["training_capacity"] = min(float(after.get("training_capacity", 0.4)) + 0.2, 1.0)
        after["placed_youth"] = int(after.get("placed_youth", 0)) + int(region.youth_population * 0.05)
        notes.append("14-day bridge program lifts placements ~5% of youth pool.")
    if req.language_support:
        after["access_score"] = min(float(after.get("access_score", 0.5)) + 0.08, 1.0)
        notes.append("Language layer adds ~8 access points.")

    youth_counts = (await db.execute(
        select(func.count(Youth.id)).where(Youth.region_id == region.id)
    )).scalar() or 0
    before = _compute_indices(base, youth_counts, int(base.get("placed_youth", 0)))
    after_idx = _compute_indices(after, youth_counts, int(after.get("placed_youth", 0)))

    return {
        "region": {"id": region.id, "district": region.district},
        "before": before,
        "after": after_idx,
        "notes": notes,
    }


# ---------------------- Employer Demand & Skill Gap ------------------------
#
# Mock demand profile per employer industry. Drives the government-view skill
# heatmap and gap analysis. In production this would be sourced from the live
# job-board data feed; here it's the demo's deterministic mock layer.

INDUSTRY_DEMAND_PROFILE: dict[str, dict] = {
    "E-commerce": {
        "skills": ["Excel reporting", "Inventory software", "Order tracking",
                   "Customer handling", "WhatsApp commerce", "Catalogue ops"],
        "openings_per_employer": 14,
        "color": "#7c5cff",
    },
    "Logistics": {
        "skills": ["Route knowledge", "Dispatch tools", "Excel reporting",
                   "Customer handling", "Last-mile dispatch", "Stock control"],
        "openings_per_employer": 18,
        "color": "#22d3ee",
    },
    "Logistics / warehousing": {
        "skills": ["Forklift operation", "Stock control", "Warehouse safety",
                   "Excel reporting", "Documentation"],
        "openings_per_employer": 22,
        "color": "#22d3ee",
    },
    "Healthcare support": {
        "skills": ["Patient handling", "Hindi clinical communication",
                   "Hygiene basics", "Empathy / conversation",
                   "Reporting cadence"],
        "openings_per_employer": 12,
        "color": "#10b981",
    },
    "Healthcare": {
        "skills": ["Patient handling", "Care planning basics", "Safeguarding",
                   "Reporting cadence"],
        "openings_per_employer": 10,
        "color": "#10b981",
    },
    "Health & social care": {
        "skills": ["Patient handling", "Care planning", "Safeguarding",
                   "Empathy / conversation"],
        "openings_per_employer": 24,
        "color": "#10b981",
    },
    "Solar / Green tech": {
        "skills": ["Solar panel basics", "EV battery diagnostics",
                   "Field safety", "Electrical wiring"],
        "openings_per_employer": 8,
        "color": "#f59e0b",
    },
    "Food / D2C": {
        "skills": ["Customer handling", "Order tracking", "Cash handling",
                   "Inventory tracking"],
        "openings_per_employer": 10,
        "color": "#ec4899",
    },
    "Agri-logistics": {
        "skills": ["Inventory tracking", "Vendor coordination",
                   "Mobile data entry", "Cash handling"],
        "openings_per_employer": 9,
        "color": "#84cc16",
    },
    "Garment / D2C": {
        "skills": ["Pattern making", "Catalogue ops", "Basic Excel",
                   "Short-form editing"],
        "openings_per_employer": 11,
        "color": "#ec4899",
    },
    "AI data operations": {
        "skills": ["Annotation QA", "English writing", "Workflow tools",
                   "Quality review"],
        "openings_per_employer": 16,
        "color": "#a855f7",
    },
    "Last-mile delivery": {
        "skills": ["Route knowledge", "App fluency", "Excel basics",
                   "Customer handling"],
        "openings_per_employer": 26,
        "color": "#22d3ee",
    },
    "Customer support": {
        "skills": ["English voice", "CRM basics", "Complaint handling",
                   "Multilingual communication"],
        "openings_per_employer": 20,
        "color": "#06b6d4",
    },
    "Creative / content": {
        "skills": ["Short-form editing", "Brand content",
                   "Content calendar", "Visual communication"],
        "openings_per_employer": 7,
        "color": "#d946ef",
    },
    "Hospitality": {
        "skills": ["Front-desk software", "Email tone", "Service basics",
                   "Multilingual communication"],
        "openings_per_employer": 14,
        "color": "#fb923c",
    },
    "Fashion / e-commerce": {
        "skills": ["Catalogue ops", "Brand content", "Short-form editing",
                   "Shipping logistics"],
        "openings_per_employer": 9,
        "color": "#ec4899",
    },
    "Retail": {
        "skills": ["POS basics", "Inventory tracking", "Customer handling",
                   "Cash handling"],
        "openings_per_employer": 16,
        "color": "#fb923c",
    },
    "Print / digital services": {
        "skills": ["Document workflows", "POS basics", "Customer handling"],
        "openings_per_employer": 6,
        "color": "#94a3b8",
    },
    "Electronics manufacturing": {
        "skills": ["Hardware assembly", "Quality checks", "Tooling",
                   "Site safety"],
        "openings_per_employer": 18,
        "color": "#0ea5e9",
    },
    "Pharma support": {
        "skills": ["GMP basics", "Cold-chain handling", "Pharma packaging",
                   "Quality checks"],
        "openings_per_employer": 14,
        "color": "#10b981",
    },
    "Mobile money ops": {
        "skills": ["KYC basics", "Reconciliation", "Customer handling",
                   "Cash handling"],
        "openings_per_employer": 15,
        "color": "#10b981",
    },
    "BPO / call centre": {
        "skills": ["English voice", "CRM basics", "Complaint handling",
                   "Email writing"],
        "openings_per_employer": 28,
        "color": "#06b6d4",
    },
    "Port logistics": {
        "skills": ["Port-ops basics", "Documentation", "Site safety"],
        "openings_per_employer": 13,
        "color": "#0ea5e9",
    },
    "Welding / fabrication": {
        "skills": ["Welding TVET cert", "Blueprint reading", "Site safety",
                   "Workshop safety"],
        "openings_per_employer": 11,
        "color": "#f59e0b",
    },
    "Agri-trade": {
        "skills": ["Inventory tracking", "Vendor coordination",
                   "Cash handling"],
        "openings_per_employer": 8,
        "color": "#84cc16",
    },
    "Tech apprenticeships": {
        "skills": ["IT fundamentals", "Spreadsheet basics", "Customer service",
                   "Self-directed learning"],
        "openings_per_employer": 12,
        "color": "#a855f7",
    },
    "Financial services back-office": {
        "skills": ["Excel reporting", "Reconciliation",
                   "Customer email tone", "Documentation"],
        "openings_per_employer": 18,
        "color": "#06b6d4",
    },
}

DEFAULT_PROFILE = {
    "skills": ["Customer handling", "Documentation", "Reporting cadence"],
    "openings_per_employer": 6,
    "color": "#94a3b8",
}


_TOKEN_RE = re.compile(r"[a-z0-9]{3,}")


def _tokens(text: str) -> set[str]:
    return set(_TOKEN_RE.findall((text or "").lower()))


@router.get("/skill-demand")
async def skill_demand(db: AsyncSession = Depends(get_db)):
    """Aggregate skill demand from employer industries vs skill supply from
    mapped youth, and compute the gap per skill. Also returns every employer
    with lat/lng so the government dashboard can plot them."""
    employers = (await db.execute(select(Employer))).scalars().all()
    regions_all = (await db.execute(select(Region))).scalars().all()
    region_map = {r.id: r for r in regions_all}
    youth_rows = (await db.execute(select(Youth))).scalars().all()

    # ----- Demand: count openings per skill across all employers -----
    demand_counts: dict[str, int] = {}
    industry_totals: dict[str, dict] = {}
    employer_payload: list[dict] = []
    region_demand: dict[int, dict[str, int]] = {}  # region_id -> skill -> count

    for e in employers:
        prof = INDUSTRY_DEMAND_PROFILE.get(e.industry, DEFAULT_PROFILE)
        openings = prof["openings_per_employer"]
        skills = prof["skills"]
        # Industry totals
        agg = industry_totals.setdefault(e.industry, {"openings": 0, "employer_count": 0, "color": prof.get("color", "#94a3b8")})
        agg["openings"] += openings
        agg["employer_count"] += 1
        # Per-skill demand
        for sk in skills:
            demand_counts[sk] = demand_counts.get(sk, 0) + openings
            if e.region_id:
                rd = region_demand.setdefault(e.region_id, {})
                rd[sk] = rd.get(sk, 0) + openings
        # Per-employer payload for the map
        region = region_map.get(e.region_id) if e.region_id else None
        if region:
            employer_payload.append({
                "id": e.id,
                "name": e.name,
                "industry": e.industry,
                "color": prof.get("color", "#94a3b8"),
                "open_positions": openings,
                "skills": skills,
                "trust_score": e.trust_score,
                "lat": region.lat,
                "lng": region.lng,
                "region": {
                    "id": region.id,
                    "district": region.district,
                    "country": region.country,
                },
            })

    # ----- Supply: count youth that have each skill (token-overlap) -----
    youth_skill_corpora: list[set[str]] = []
    for y in youth_rows:
        corp: set[str] = set()
        for s in (y.skill_dna or {}).get("detected", []) or []:
            for k in ("skill", "formal_label", "evidence"):
                corp |= _tokens(s.get(k, ""))
        for tr in (y.skill_dna or {}).get("invisible_translation", []) or []:
            for f in tr.get("formal", []) or []:
                if isinstance(f, str):
                    corp |= _tokens(f)
        youth_skill_corpora.append(corp)

    def supply_for(skill: str) -> int:
        skill_toks = _tokens(skill)
        if not skill_toks:
            return 0
        # Drop stopwordy tokens
        skill_toks -= {"the", "and", "for", "with", "basic", "basics"}
        if not skill_toks:
            return 0
        return sum(1 for corp in youth_skill_corpora if skill_toks & corp)

    # ----- Build per-skill analysis -----
    skills_analysis = []
    for skill, demand in demand_counts.items():
        supply = supply_for(skill)
        gap = demand - supply
        coverage = (supply / demand) if demand else 0.0
        skills_analysis.append({
            "skill": skill,
            "demand": demand,
            "supply": supply,
            "gap": max(gap, 0),
            "coverage": round(coverage, 2),
        })

    # ----- Per-region top demanded skill -----
    region_payload = []
    for rid, skill_counts in region_demand.items():
        region = region_map.get(rid)
        if not region:
            continue
        top_skill = max(skill_counts.items(), key=lambda x: x[1])
        total_demand = sum(skill_counts.values())
        region_payload.append({
            "region_id": rid,
            "district": region.district,
            "country": region.country,
            "lat": region.lat,
            "lng": region.lng,
            "total_demand": total_demand,
            "top_skill": top_skill[0],
            "top_skill_demand": top_skill[1],
            "skill_breakdown": sorted(
                ({"skill": k, "demand": v} for k, v in skill_counts.items()),
                key=lambda x: -x["demand"],
            )[:5],
        })

    industries_payload = sorted(
        ({"industry": k, **v} for k, v in industry_totals.items()),
        key=lambda x: -x["openings"],
    )

    top_demand = sorted(skills_analysis, key=lambda x: -x["demand"])[:8]
    top_gaps = sorted(skills_analysis, key=lambda x: -x["gap"])[:8]
    top_supply = sorted(skills_analysis, key=lambda x: -x["supply"])[:8]

    return {
        "totals": {
            "open_positions": sum(demand_counts.values()),
            "active_employers": len(employer_payload),
            "skills_tracked": len(demand_counts),
            "mapped_youth": len(youth_rows),
        },
        "top_demand": top_demand,
        "top_gaps": top_gaps,
        "top_supply": top_supply,
        "industries": industries_payload,
        "employers": employer_payload,
        "regions": region_payload,
    }


# -------------------------- Policy Council ---------------------------------


class PolicyCouncilRequest(BaseModel):
    country: str | None = None  # if set, narrow the analysis


@router.post("/policy-council/stream")
async def policy_council_stream(
    payload: PolicyCouncilRequest,
    db: AsyncSession = Depends(get_db),
):
    """Stream the Government Policy Council: Diagnosis → Interventions → Funding."""
    regions = (await db.execute(select(Region))).scalars().all()
    youth_counts = dict(
        (
            await db.execute(
                select(Youth.region_id, func.count(Youth.id)).group_by(Youth.region_id)
            )
        ).all()
    )

    # Build a compact per-region snapshot for the agents
    heatmap_summary: list[dict] = []
    for r in regions:
        if payload.country and r.country.lower() != payload.country.lower():
            continue
        mapped = int(youth_counts.get(r.id, 0))
        placed = int(r.metrics.get("placed_youth", 0)) if r.metrics else 0
        idx = _compute_indices(r.metrics or {}, mapped, placed)
        heatmap_summary.append({
            "region_id": r.id,
            "country": r.country,
            "state": r.state,
            "district": r.district,
            "youth_population": r.youth_population,
            "mapped_youth": mapped,
            "metrics": r.metrics,
            "indices": idx,
        })

    # Trim to the most pressing 8 regions to keep the LLM prompt small
    heatmap_summary.sort(
        key=lambda r: -(r["indices"]["talent_waste_index"] + r["indices"]["opportunity_gap_index"])
    )
    heatmap_summary = heatmap_summary[:10]

    # Reuse the skill-demand aggregator
    demand = await skill_demand(db)

    # Pick currency from the country
    if payload.country and payload.country.lower() == "kenya":
        currency = "KES"
    elif payload.country and payload.country.lower() == "united kingdom":
        currency = "GBP"
    else:
        currency = "INR"

    async def event_stream():
        async for evt in run_policy_council(
            country=payload.country,
            currency=currency,
            heatmap_summary=heatmap_summary,
            demand_summary={
                "totals": demand.get("totals", {}),
                "top_demand": demand.get("top_demand", [])[:6],
                "top_gaps": demand.get("top_gaps", [])[:6],
                "top_supply": demand.get("top_supply", [])[:6],
            },
        ):
            yield evt

    return StreamingResponse(event_stream(), media_type="text/event-stream")
