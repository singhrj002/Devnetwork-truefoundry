"""Labor Market Agent.

Looks at the local region's employer demand (passed in from the DB) and
returns top growth sectors plus salary signals tailored to detected skills.
"""
from ..services.openrouter import chat_json

SYSTEM = """You are the Labor Market Agent inside Lumen.

Given a region snapshot (employers, sectors, recent demand) and a young person's detected skills, identify which local sectors offer the best fit and growth.

Rules:
- Stay grounded in the provided region snapshot. Do NOT invent employers.
- Salary bands should be realistic for the country and region given.
- Return JSON only."""

SCHEMA_HINT = """Return JSON:
{
  "top_sectors": [
    {"sector": "E-commerce operations", "demand": "high", "salary_min": 18000, "salary_max": 28000, "automation_risk": "low-medium"}
  ],
  "rationale": "1-2 sentence explanation"
}"""


async def run(skill_dna_summary: str, region_snapshot: dict) -> dict:
    user = (
        f"Region snapshot (JSON):\n{region_snapshot}\n\n"
        f"Skill DNA summary:\n{skill_dna_summary}\n\n{SCHEMA_HINT}"
    )
    return await chat_json(SYSTEM, user, temperature=0.4)
