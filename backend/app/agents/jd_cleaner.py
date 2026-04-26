"""JD Cleaner Agent (employer side).

Reads a raw, often messy job description and returns a structured role:
clean title, capability blocks (the actual day-to-day tasks), and the raw
filters detected in the original text (degree / experience / language).
The downstream Bias Lens uses those raw filters to decide what's actually
needed.
"""
from ..services.openrouter import chat_json

SYSTEM = """You are the JD Cleaner Agent inside Lumen.

Employers often write job descriptions that mash up real tasks with arbitrary filters (degree, fluent English, years of experience). Your job is to clean it up into a structured role definition WITHOUT yet judging which filters are necessary.

Hard rules:
- Capability blocks must describe the actual work, not the requirements.
- 4-8 capability blocks. Each is a short noun phrase a candidate would recognise.
- raw_filters must list every filter the description imposes verbatim or near-verbatim.
- Return STRICT JSON, no prose."""

SCHEMA_HINT = """Return JSON shaped like:
{
  "clean_title": "E-commerce Operations Assistant",
  "summary": "1-sentence plain-language description of the actual work.",
  "capability_blocks": [
    "Product listing and catalog hygiene",
    "Inventory updates",
    "WhatsApp customer support",
    "Order tracking",
    "Daily reporting"
  ],
  "raw_filters": [
    {"type": "degree", "value": "Graduate degree required"},
    {"type": "language", "value": "Fluent English"},
    {"type": "experience", "value": "2+ years experience"}
  ],
  "languages_likely_used": ["Hindi", "Basic English"]
}"""


async def run(raw_description: str, title: str, region_label: str) -> dict:
    user = (
        f"Region: {region_label}\nTitle as posted: {title}\n\n"
        f"Raw description:\n\"\"\"\n{raw_description}\n\"\"\"\n\n{SCHEMA_HINT}"
    )
    return await chat_json(SYSTEM, user, temperature=0.2, max_tokens=1500)
