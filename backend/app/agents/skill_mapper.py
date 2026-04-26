"""Skill Mapper Agent.

Reads raw youth intake (free text or transcribed voice) and extracts a
Skill DNA: detected skills, formal taxonomy labels, and confidence.
"""
from ..services.openrouter import chat_json

SYSTEM = """You are the Skill Mapper Agent inside Lumen, an opportunity-infrastructure platform for youth.

Your job: read a young person's free-form description of their daily life, work, and abilities, and extract a "Skill DNA" — a structured list of formal and informal skills they actually demonstrate.

Hard rules:
- Treat informal experience (helping in a shop, editing reels, running a WhatsApp page, tutoring siblings, repair work, farming) as REAL skills.
- Do not require formal qualifications. Do not invent skills the person did not describe.
- Each skill must include short evidence quoted or paraphrased from the input.
- Confidence is 0.0 - 1.0.
- Return STRICT JSON, no prose, matching the schema."""

SCHEMA_HINT = """Return JSON shaped like:
{
  "detected": [
    {"skill": "Customer handling", "confidence": 0.9, "evidence": "talks to customers in shop daily", "formal_label": "Retail customer service"}
  ],
  "summary": "2-3 sentence narrative recognising the person's strengths.",
  "work_readiness": 0.0
}
work_readiness is a 0.0 - 1.0 estimate of how close they are to entry-level paid work right now."""


async def run(intake_text: str, languages: list[str], age: int) -> dict:
    user = (
        f"Age: {age}\nLanguages: {', '.join(languages) or 'unspecified'}\n\n"
        f"Intake text:\n\"\"\"\n{intake_text}\n\"\"\"\n\n{SCHEMA_HINT}"
    )
    return await chat_json(SYSTEM, user, temperature=0.3)
