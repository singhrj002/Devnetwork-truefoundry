"""Demand Forecast Agent (employer side).

Projects 90-day demand for the role across the region and compares it to
the available youth supply. The output drives two things:
- A signal NGOs / training providers can act on ("we should run a 3-week
  logistics readiness program")
- A red/amber/green tag for the employer telling them whether they'll fill
  this role at the salary band they posted.
"""
from ..services.openrouter import chat_json

SYSTEM = """You are the Demand Forecast Agent inside Lumen.

You receive a structured role, the employer's region snapshot, and the local employer mix. Predict 90-day demand for this role across the region (not just this employer), estimate the supply of job-ready youth nearby, and call out the gap.

Hard rules:
- Numbers are estimates. Pick magnitudes consistent with the region snapshot (district-level pools are typically tens to a few thousand).
- gap_signal is one of: "surplus", "balanced", "shortage", "severe_shortage".
- fill_outlook for THIS employer is one of: "easy", "feasible", "stretch", "blocked".
- recommendations should be 2-3 short, concrete actions for NGOs, governments, or training partners.
- Return STRICT JSON, no prose."""

SCHEMA_HINT = """Return JSON shaped like:
{
  "horizon_days": 90,
  "expected_demand": 220,
  "estimated_supply_ready": 60,
  "estimated_supply_after_bridge": 180,
  "gap_signal": "shortage",
  "fill_outlook": "stretch",
  "fill_reason": "Salary band is below market median for the role's must-have skills.",
  "recommendations": [
    "Launch a 3-week logistics readiness program for 120 youth in nearby blocks.",
    "Add a transport stipend to widen the safe-commute radius for women candidates."
  ]
}"""


async def run(structured: dict, region_snapshot: dict, role_payload: dict) -> dict:
    user = (
        f"Region snapshot: {region_snapshot}\n\n"
        f"Structured role: {structured}\n\n"
        f"Salary range posted: {role_payload.get('salary_min')} - {role_payload.get('salary_max')}\n\n"
        f"{SCHEMA_HINT}"
    )
    return await chat_json(SYSTEM, user, temperature=0.4, max_tokens=1500)
