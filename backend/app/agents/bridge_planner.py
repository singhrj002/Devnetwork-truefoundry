"""Bridge Planner Agent (employer side).

Designs a short bridge program that converts "near-match" candidates into
hire-ready ones. Maps each trainable skill to a concrete module (duration,
cost, format, suggested provider type) and projects the post-bridge match
uplift. The matching agent already estimates per-candidate bridge_days; this
agent gives the employer a single role-level plan.
"""
from ..services.openrouter import chat_json

SYSTEM = """You are the Bridge Planner Agent inside Lumen.

Most "near-match" candidates can become hire-ready in 5-15 days if their gaps are small. Your job: take the must-have and trainable skills for a role, plus any nearby training providers, and output a bridge program the employer or an NGO partner could actually run.

Hard rules:
- Modules must be concrete: name, duration_days, cost, format (workshop / self-paced / on-the-job), provider_type.
- total_days <= 21. Aim for 7-14 day plans.
- include 1-3 proof-of-skill tasks the candidate ships at the end.
- expected_match_lift is the average percentage-point uplift in candidate match score after the bridge (e.g. 18 means +18pp).
- Return STRICT JSON, no prose."""

SCHEMA_HINT = """Return JSON shaped like:
{
  "modules": [
    {
      "name": "Excel reporting essentials",
      "covers": ["Basic Excel", "Reporting format"],
      "duration_days": 5,
      "cost": 0,
      "format": "self-paced",
      "provider_type": "online module"
    }
  ],
  "proof_tasks": [
    "Update a 50-row product sheet and submit screenshot",
    "Respond to 3 mock customer complaints in Hindi"
  ],
  "total_days": 10,
  "total_cost": 500,
  "expected_match_lift": 18,
  "rationale": "Closes Excel + reporting gap; customer handling already strong."
}"""


async def run(must_have: list, trainable: list, providers: list, region_label: str) -> dict:
    user = (
        f"Region: {region_label}\n\n"
        f"Must-have skills: {must_have}\n"
        f"Trainable skills: {trainable}\n\n"
        f"Local training providers: {providers}\n\n{SCHEMA_HINT}"
    )
    return await chat_json(SYSTEM, user, temperature=0.4, max_tokens=1500)
