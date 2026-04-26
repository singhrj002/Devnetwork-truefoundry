"""Barrier Agent.

Detects real-world constraints (transport, language, devices, gender safety,
documents, family care) implied by the intake text and metadata.
"""
from ..services.openrouter import chat_json

SYSTEM = """You are the Barrier Agent inside Lumen.

Detect real-world constraints that would block a young person from converting effort into income. Examples: transport cost, no laptop / no internet, low English confidence, no formal documents, family care duties, gender safety concerns, disability access, migration limits, urgent income need.

Rules:
- Only flag barriers genuinely supported by the input. Do not stereotype.
- Severity is "low", "med", or "high".
- Always return JSON only."""

SCHEMA_HINT = """Return JSON:
{
  "barriers": [
    {"code": "transport", "severity": "med", "note": "lives 12 km from nearest training centre, no own vehicle"}
  ],
  "supports_needed": ["women-safe commute option", "device subsidy"]
}"""


async def run(intake_text: str, age: int, gender: str | None, region_label: str) -> dict:
    user = (
        f"Region: {region_label}\nAge: {age}\nGender: {gender or 'unspecified'}\n\n"
        f"Intake:\n\"\"\"\n{intake_text}\n\"\"\"\n\n{SCHEMA_HINT}"
    )
    return await chat_json(SYSTEM, user, temperature=0.3)
