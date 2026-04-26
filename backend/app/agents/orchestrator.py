"""Orchestrator: runs the youth pipeline and streams agent events.

Sequence:
  Skill Mapper -> Invisible Translator -> Barrier -> Labor Market -> Route Optimizer

Emits AgentEvent dicts via an async generator so the frontend can render
the "Agent Council" animation in real time.
"""
import asyncio
import json
from typing import AsyncGenerator

from . import skill_mapper, invisible_translator, barrier, labor_market, route_optimizer


def _evt(agent: str, status: str, message: str, payload=None) -> str:
    data = {"agent": agent, "status": status, "message": message, "payload": payload}
    return f"data: {json.dumps(data)}\n\n"


async def run_youth_pipeline(
    *, intake_text: str, languages: list[str], age: int, gender: str | None,
    region_label: str, region_snapshot: dict, currency: str,
) -> AsyncGenerator[str, None]:
    """Async generator yielding SSE-formatted agent events; the final event
    has agent='orchestrator' status='done' and the full result in payload."""

    # 1. Skill Mapper
    yield _evt("Skill Mapper", "running", "Reading your story and extracting real skills...")
    try:
        skill_dna = await skill_mapper.run(intake_text, languages, age)
    except Exception as e:
        yield _evt("Skill Mapper", "error", str(e))
        return
    yield _evt("Skill Mapper", "done", "Skill DNA extracted.", skill_dna)

    # 2. Invisible Translator
    yield _evt("Invisible Translator", "running", "Translating informal experience into employer language...")
    try:
        translation = await invisible_translator.run(intake_text)
    except Exception as e:
        yield _evt("Invisible Translator", "error", str(e))
        translation = {"translations": []}
    skill_dna["invisible_translation"] = translation.get("translations", [])
    yield _evt("Invisible Translator", "done", "Hidden skills made visible.", translation)

    # 3 & 4 in parallel: Barrier + Labor Market
    yield _evt("Barrier Agent", "running", "Detecting real-world constraints...")
    yield _evt("Labor Market Agent", "running", "Scanning local employer demand...")
    barrier_task = asyncio.create_task(
        barrier.run(intake_text, age, gender, region_label)
    )
    labor_task = asyncio.create_task(
        labor_market.run(skill_dna.get("summary", ""), region_snapshot)
    )
    try:
        barriers = await barrier_task
    except Exception as e:
        yield _evt("Barrier Agent", "error", str(e))
        barriers = {"barriers": [], "supports_needed": []}
    yield _evt("Barrier Agent", "done", "Barriers mapped.", barriers)

    try:
        labor = await labor_task
    except Exception as e:
        yield _evt("Labor Market Agent", "error", str(e))
        labor = {"top_sectors": [], "rationale": ""}
    yield _evt("Labor Market Agent", "done", "Local demand identified.", labor)

    # 5. Route Optimizer
    yield _evt("Route Optimizer", "running", "Building your Economic GPS routes...")
    try:
        routes = await route_optimizer.run(skill_dna, barriers, labor, region_label, currency)
    except Exception as e:
        yield _evt("Route Optimizer", "error", str(e))
        return
    yield _evt("Route Optimizer", "done", "Routes ready.", routes)

    # Final
    final = {
        "skill_dna": skill_dna,
        "barriers": barriers,
        "labor": labor,
        "routes": routes.get("routes", []),
    }
    yield _evt("orchestrator", "done", "Pathway ready.", final)
