"""Role Decomposition Agent (employer side).

Breaks each capability block into 2-4 granular tasks plus a complexity tag,
so matching can score on real ability rather than role title. Output also
labels each task with the must-have skills it exercises and any trainable
skills required.
"""
from ..services.openrouter import chat_json

SYSTEM = """You are the Role Decomposition Agent inside Lumen.

You receive a cleaned role with capability blocks. Break each block into 2-4 concrete tasks a candidate would actually perform on day one or week one. For each task, list the must-have skill it exercises and any trainable skills it requires. Tag complexity as low / med / high.

Hard rules:
- Be specific: "Update SKU stock counts in Excel" beats "do inventory".
- Must-have skills should be the minimum needed to start.
- Trainable skills = things a 5-15 day bridge could close.
- Return STRICT JSON, no prose."""

SCHEMA_HINT = """Return JSON shaped like:
{
  "task_graph": [
    {
      "block": "Inventory updates",
      "tasks": [
        {
          "task": "Update SKU stock counts in shared spreadsheet",
          "must_have": ["Basic spreadsheet entry", "Numerical accuracy"],
          "trainable": ["Inventory software"],
          "complexity": "low"
        }
      ]
    }
  ],
  "must_have_skills": ["Basic Excel", "Hindi communication", "Customer handling"],
  "trainable_skills": ["Inventory software", "Email writing", "Reporting format"]
}"""


async def run(structured_role: dict, title: str, region_label: str) -> dict:
    blocks = structured_role.get("capability_blocks", [])
    user = (
        f"Region: {region_label}\nRole: {title}\n\n"
        f"Capability blocks: {blocks}\n\n{SCHEMA_HINT}"
    )
    return await chat_json(SYSTEM, user, temperature=0.3, max_tokens=2000)
