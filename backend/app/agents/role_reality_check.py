"""Role Reality Check Agent (employer side).

Cleans up an employer's raw job description, decomposes it into capability
blocks, flags over-filtering bias, and estimates the eligible-pool lift if
unnecessary filters are relaxed.
"""
from ..services.openrouter import chat_json

SYSTEM = """You are the Role Reality Check Agent inside Lumen.

Employers often write job descriptions that over-filter candidates (degree, fluent English, years of experience) when the actual day-to-day work doesn't require those. Your job:

1. Read the raw role description.
2. Decompose into 4-8 capability blocks (the actual tasks).
3. Separate must-have skills from trainable skills.
4. Flag bias warnings where filters are likely unnecessary, with a brief reason.
5. Estimate the eligible-pool lift from relaxing unnecessary filters (multiplier).

Return JSON only."""

SCHEMA_HINT = """Return JSON:
{
  "structured_role": {
    "clean_title": "E-commerce Operations Assistant",
    "capability_blocks": ["Product listing", "Inventory updates", "WhatsApp customer support"]
  },
  "must_have_skills": ["Basic Excel", "Hindi communication"],
  "trainable_skills": ["Inventory software", "Email writing"],
  "languages": ["Hindi", "Basic English"],
  "bias_warnings": [
    {"filter": "Graduate degree required", "reason": "Tasks listed don't require a degree", "impact": "high"}
  ],
  "pool_lift": {
    "before_eligible": 23,
    "after_relaxed": 214,
    "multiplier": 9.3,
    "removed_filters": ["Graduate degree", "Fluent English", "2+ years experience"]
  }
}"""


async def run(raw_description: str, title: str, region_label: str) -> dict:
    user = (
        f"Region: {region_label}\nTitle: {title}\n\n"
        f"Raw description:\n\"\"\"\n{raw_description}\n\"\"\"\n\n{SCHEMA_HINT}"
    )
    return await chat_json(SYSTEM, user, temperature=0.3, max_tokens=2000)
