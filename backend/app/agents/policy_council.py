"""Policy Council Orchestrator (government side).

Runs the policy-side agents in sequence and emits SSE events:
  Policy Diagnosis    -> top systemic problems with evidence
  Intervention Designer -> 4–6 concrete interventions with ROI
  Funding & Equity    -> budget allocation + equity audit + scheme alignment
  orchestrator/done   -> bundled action plan

The frontend renders each event as it arrives.
"""
import asyncio
import json
from typing import AsyncGenerator

from . import policy_diagnosis, intervention_designer, funding_equity


def _sse(payload: dict) -> str:
    return f"data: {json.dumps(payload)}\n\n"


async def run_policy_council(
    *,
    country: str | None,
    currency: str,
    heatmap_summary: list[dict],
    demand_summary: dict,
) -> AsyncGenerator[str, None]:
    yield _sse({"type": "system", "status": "starting", "msg": "Convening the Policy Council…"})

    # 1. Diagnosis
    yield _sse({"type": "agent", "agent": "Policy Diagnosis", "status": "running",
                "msg": "Analysing regional indices and demand signals…"})
    try:
        diagnosis = await policy_diagnosis.run(
            country=country,
            heatmap_summary=heatmap_summary,
            demand_summary=demand_summary,
        )
    except Exception as e:
        yield _sse({"type": "error", "msg": f"Diagnosis failed: {e}"})
        return
    yield _sse({"type": "agent", "agent": "Policy Diagnosis", "status": "done",
                "msg": f"{len(diagnosis.get('problems', []))} systemic problems identified.",
                "payload": diagnosis})
    await asyncio.sleep(0.2)

    # 2. Intervention design
    yield _sse({"type": "agent", "agent": "Intervention Designer", "status": "running",
                "msg": "Designing concrete interventions for each problem…"})
    try:
        plan = await intervention_designer.run(
            diagnosis=diagnosis,
            demand_summary=demand_summary,
            currency=currency,
        )
    except Exception as e:
        yield _sse({"type": "error", "msg": f"Intervention design failed: {e}"})
        return
    interventions = plan.get("interventions", [])
    yield _sse({"type": "agent", "agent": "Intervention Designer", "status": "done",
                "msg": f"{len(interventions)} interventions proposed.",
                "payload": plan})
    await asyncio.sleep(0.2)

    # 3. Funding + equity
    yield _sse({"type": "agent", "agent": "Funding & Equity", "status": "running",
                "msg": "Allocating budget and running the equity audit…"})
    try:
        funding = await funding_equity.run(
            interventions=interventions,
            country=country,
            currency=currency,
        )
    except Exception as e:
        yield _sse({"type": "error", "msg": f"Funding/equity failed: {e}"})
        funding = {}
    yield _sse({"type": "agent", "agent": "Funding & Equity", "status": "done",
                "msg": "Budget split + equity audit complete.",
                "payload": funding})

    yield _sse({"type": "orchestrator", "status": "done",
                "payload": {
                    "diagnosis": diagnosis,
                    "interventions": plan,
                    "funding": funding,
                }})
