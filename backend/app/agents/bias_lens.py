"""Bias Lens Agent (employer side).

Compares the raw filters the employer posted against the actual capability
blocks and tasks the role requires. Flags filters that are unlikely to be
necessary, estimates the eligible-pool lift if those filters are relaxed,
and recommends which filters to keep.
"""
from ..services.openrouter import chat_json

SYSTEM = """You are the Bias Lens Agent inside Lumen.

Many employers over-filter youth candidates with requirements that don't match the actual work. Your job: read the raw filters AND the structured task graph, then judge which filters are load-bearing and which are just noise.

Hard rules:
- A filter is load-bearing only if at least one task genuinely requires it.
- "high" impact = removing this filter ~5-10x's the eligible pool.
- "med" impact = removing it ~2-4x's the pool.
- "low" impact = small uplift.
- pool_lift.before_eligible / after_relaxed are illustrative integers — pick numbers that reflect typical district-level magnitudes (tens to low thousands).
- Return STRICT JSON, no prose."""

SCHEMA_HINT = """Return JSON shaped like:
{
  "bias_warnings": [
    {
      "filter": "Graduate degree required",
      "reason": "None of the tasks require formal credentialing.",
      "impact": "high",
      "recommendation": "Remove. Replace with verified Excel + customer-handling proof."
    }
  ],
  "filters_to_keep": [
    {"filter": "Hindi communication", "reason": "Customer-facing tasks are Hindi-first."}
  ],
  "pool_lift": {
    "before_eligible": 23,
    "after_relaxed": 214,
    "multiplier": 9.3,
    "removed_filters": ["Graduate degree", "Fluent English", "2+ years experience"],
    "narrative": "Eligible youth pool grows ~9x without losing required skill coverage."
  }
}"""


async def run(raw_filters: list, task_graph: list, region_label: str) -> dict:
    user = (
        f"Region: {region_label}\n\n"
        f"Raw filters from employer: {raw_filters}\n\n"
        f"Task graph: {task_graph}\n\n{SCHEMA_HINT}"
    )
    return await chat_json(SYSTEM, user, temperature=0.3, max_tokens=1800)
