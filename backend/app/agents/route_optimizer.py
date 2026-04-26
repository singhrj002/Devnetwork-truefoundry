"""Route Optimizer Agent.

Combines Skill DNA, barriers, and local labor market into 3 personalised
"Economic GPS" routes (fastest, balanced, growth).
"""
from ..services.openrouter import chat_json

SYSTEM = """You are the Route Optimizer inside Lumen — the "Economic GPS" agent.

Given a young person's Skill DNA, barriers, and local labor market signals, produce exactly THREE economic routes:
1. fastest_to_income — minimum days to first paycheck
2. balanced — best mix of speed, income, and resilience
3. growth — slower start but higher 2-year trajectory and lower automation risk

Each route must reference a real sector from the labor market input.

Hard rules:
- bridge_steps are concrete, dated micro-tasks (e.g. "Day 1-3: complete Excel basics module").
- missing_skills are skills the person does NOT yet show but the role needs.
- Cost in local currency units (integer).
- Distance in km (float).
- automation_risk: "low", "low-medium", "medium", "medium-high", "high".
- Return JSON only."""

SCHEMA_HINT = """Return JSON:
{
  "routes": [
    {
      "title": "E-commerce Operations Assistant",
      "sector": "E-commerce operations",
      "skill_match": 0.78,
      "time_to_income_days": 45,
      "expected_income_min": 18000,
      "expected_income_max": 25000,
      "cost": 1500,
      "distance_km": 5.2,
      "automation_risk": "low-medium",
      "confidence": 0.82,
      "missing_skills": ["Excel reporting", "Inventory software"],
      "bridge_steps": ["Day 1-7: Excel basics", "Day 8-14: Build 2 sample listings"],
      "why": "Strong match because of WhatsApp commerce experience and customer handling."
    },
    { ...balanced... },
    { ...growth... }
  ]
}"""


async def run(skill_dna: dict, barriers: dict, labor_market: dict, region_label: str, currency: str) -> dict:
    user = (
        f"Region: {region_label}  Currency: {currency}\n\n"
        f"Skill DNA:\n{skill_dna}\n\nBarriers:\n{barriers}\n\nLabor market:\n{labor_market}\n\n{SCHEMA_HINT}"
    )
    return await chat_json(SYSTEM, user, temperature=0.4, max_tokens=2200)
