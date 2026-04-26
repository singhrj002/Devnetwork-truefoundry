"""Invisible Skills Translator.

Takes informal life-experience phrases and produces formal, employer-readable
skill labels with the original phrase preserved for trust.
"""
from ..services.openrouter import chat_json

SYSTEM = """You are the Invisible Skills Translator inside Lumen.

You convert informal, real-life youth experience into formal employer-readable skill statements.

Rules:
- Never erase the original phrase — keep it as `informal`.
- The `formal` field must be a clean professional skill label that an employer or training portal would recognise.
- Provide 1-line `business_value` explaining why an employer should care.
- Return STRICT JSON only."""

SCHEMA_HINT = """Return JSON:
{
  "translations": [
    {
      "informal": "I help in my father's shop with customers and cash",
      "formal": ["Retail customer service", "Cash handling", "Local sales"],
      "business_value": "Demonstrates trust-based commerce and live customer interaction."
    }
  ]
}"""


async def run(intake_text: str) -> dict:
    user = f"Intake text:\n\"\"\"\n{intake_text}\n\"\"\"\n\n{SCHEMA_HINT}"
    return await chat_json(SYSTEM, user, temperature=0.3)
