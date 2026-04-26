"""Employer Council Orchestrator.

Sequence:
  JD Cleaner
    -> Role Decomposition
        -> [Bias Lens || Bridge Planner]   (parallel, both depend on decomposition)
        -> [Employer Trust]                 (deterministic, depends on bias)
        -> [Demand Forecast]                (depends on cleaned role + region)

Emits SSE-formatted events the frontend renders as the Employer Agent
Council.
"""
import asyncio
import json
from typing import AsyncGenerator

from . import (
    jd_cleaner,
    role_decomposition,
    bias_lens,
    bridge_planner,
    employer_trust,
    demand_forecast,
)


def _evt(agent: str, status: str, message: str, payload=None) -> str:
    data = {"agent": agent, "status": status, "message": message, "payload": payload}
    return f"data: {json.dumps(data)}\n\n"


async def run_employer_council(
    *,
    raw_description: str,
    title: str,
    region_label: str,
    region_snapshot: dict,
    role_payload: dict,
    employer: dict,
    providers: list,
) -> AsyncGenerator[str, None]:
    """Yields SSE events; final event is agent='orchestrator' status='done' with full result."""

    # 1. JD Cleaner
    yield _evt("JD Cleaner", "running", "Cleaning the raw role posting...")
    try:
        cleaned = await jd_cleaner.run(raw_description, title, region_label)
    except Exception as e:
        yield _evt("JD Cleaner", "error", str(e))
        return
    yield _evt("JD Cleaner", "done", "Role structured.", cleaned)

    # 2. Role Decomposition
    yield _evt("Role Decomposition", "running", "Breaking the role into real day-one tasks...")
    try:
        decomposed = await role_decomposition.run(cleaned, title, region_label)
    except Exception as e:
        yield _evt("Role Decomposition", "error", str(e))
        decomposed = {"task_graph": [], "must_have_skills": [], "trainable_skills": []}
    yield _evt("Role Decomposition", "done", "Task graph built.", decomposed)

    must_have = decomposed.get("must_have_skills", [])
    trainable = decomposed.get("trainable_skills", [])

    # 3 & 4 in parallel: Bias Lens + Bridge Planner
    yield _evt("Bias Lens", "running", "Checking which filters are actually load-bearing...")
    yield _evt("Bridge Planner", "running", "Designing a bridge-to-hire program...")
    bias_task = asyncio.create_task(
        bias_lens.run(cleaned.get("raw_filters", []), decomposed.get("task_graph", []), region_label)
    )
    bridge_task = asyncio.create_task(
        bridge_planner.run(must_have, trainable, providers, region_label)
    )

    try:
        bias = await bias_task
    except Exception as e:
        yield _evt("Bias Lens", "error", str(e))
        bias = {"bias_warnings": [], "filters_to_keep": [], "pool_lift": {}}
    yield _evt("Bias Lens", "done", "Bias filters reviewed.", bias)

    try:
        bridge = await bridge_task
    except Exception as e:
        yield _evt("Bridge Planner", "error", str(e))
        bridge = {"modules": [], "proof_tasks": [], "total_days": 0, "expected_match_lift": 0}
    yield _evt("Bridge Planner", "done", "Bridge plan ready.", bridge)

    # 5. Employer Trust (deterministic, fast)
    yield _evt("Employer Trust", "running", "Scoring this role for youth-friendliness...")
    try:
        trust = await employer_trust.run(employer, role_payload, cleaned, bias)
    except Exception as e:
        yield _evt("Employer Trust", "error", str(e))
        trust = {"score": 70.0, "grade": "B — good", "breakdown": []}
    yield _evt("Employer Trust", "done", "Trust score computed.", trust)

    # 6. Demand Forecast
    yield _evt("Demand Forecast", "running", "Forecasting 90-day local demand vs supply...")
    try:
        forecast = await demand_forecast.run(cleaned, region_snapshot, role_payload)
    except Exception as e:
        yield _evt("Demand Forecast", "error", str(e))
        forecast = {"horizon_days": 90, "gap_signal": "balanced", "fill_outlook": "feasible"}
    yield _evt("Demand Forecast", "done", "Forecast ready.", forecast)

    # Final
    structured = {
        "clean_title": cleaned.get("clean_title") or title,
        "summary": cleaned.get("summary"),
        "capability_blocks": cleaned.get("capability_blocks", []),
        "raw_filters": cleaned.get("raw_filters", []),
        "languages_likely_used": cleaned.get("languages_likely_used", []),
        "task_graph": decomposed.get("task_graph", []),
        "bridge_plan": bridge,
        "trust_breakdown": trust,
        "demand_forecast": forecast,
    }

    final = {
        "structured": structured,
        "must_have_skills": must_have,
        "trainable_skills": trainable,
        "languages": cleaned.get("languages_likely_used", []),
        "bias_warnings": bias.get("bias_warnings", []),
        "pool_lift": bias.get("pool_lift", {}),
    }
    yield _evt("orchestrator", "done", "Employer council complete.", final)
