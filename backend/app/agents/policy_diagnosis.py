"""Policy Diagnosis Agent (government side).

Given a country's regional heatmap (signature indices) and the live skill
demand vs supply gap, identify the top 3 systemic problems policymakers
should focus on. Each problem cites concrete evidence from the data.
"""
from typing import Any
from ..services.openrouter import chat_json, OpenRouterError


SYSTEM = """You are the Policy Diagnosis Agent inside Lumen.

Given a country's regional heatmap (signature indices like Opportunity Gap
Index, Talent Waste Index, Youth Friction, Human Potential Unlock Score)
and the live employer-demand vs youth-supply gap, identify the top 3
systemic problems policymakers should focus on this year.

Hard rules:
- Each problem must be specific (not "improve youth employment").
- Each problem must cite actual numbers from the data as evidence.
- Severity tag is one of: low, med, high, critical.
- regions_affected lists 2–5 specific districts where this problem is worst.
- affected_population is a realistic estimate.
- Return STRICT JSON only."""


SCHEMA_HINT = """Return JSON shaped exactly like:
{
  "diagnosis_summary": "1-2 sentence framing of the country's central challenge.",
  "headline_metric": "HPUS: 41/100 — significant unlock potential remaining",
  "problems": [
    {
      "title": "Severe talent-waste in semi-urban districts",
      "severity": "critical",
      "affected_population": 690000,
      "root_cause": "High informal skill density meets low employer absorption capacity",
      "evidence": ["TWI 74 in Sitapur", "Only 6% skill-to-economy conversion in Sitapur", "Employer demand 6.2k vs youth pool 180k"],
      "regions_affected": ["Sitapur", "Patna", "Kisumu"],
      "primary_index": "Talent Waste Index"
    }
  ]
}"""


async def run(*, country: str | None, heatmap_summary: list[dict], demand_summary: dict) -> dict[str, Any]:
    user = (
        f"Country focus: {country or 'all'}\n\n"
        f"Regional heatmap (top 8 by Talent Waste / Opportunity Gap):\n{heatmap_summary}\n\n"
        f"Skill demand summary:\n{demand_summary}\n\n"
        f"{SCHEMA_HINT}"
    )
    try:
        out = await chat_json(SYSTEM, user, temperature=0.3, max_tokens=1800)
        if not isinstance(out, dict) or not out.get("problems"):
            raise OpenRouterError("no problems")
        return out
    except Exception:
        return _fallback(heatmap_summary, demand_summary, country)


def _fallback(heatmap: list[dict], demand: dict, country: str | None) -> dict[str, Any]:
    # Pick top 3 regions by Talent Waste, Opportunity Gap, and Youth Friction.
    by_twi = sorted(heatmap, key=lambda r: -r["indices"]["talent_waste_index"])[:5]
    by_ogi = sorted(heatmap, key=lambda r: -r["indices"]["opportunity_gap_index"])[:5]
    top_gaps = (demand or {}).get("top_gaps", [])[:5]
    top_gap_names = ", ".join(g["skill"] for g in top_gaps[:3]) or "core operational skills"

    weighted_hpus = round(
        sum(r["indices"]["human_potential_unlock_score"] * r["youth_population"] for r in heatmap)
        / max(sum(r["youth_population"] for r in heatmap), 1)
    )

    return {
        "diagnosis_summary": (
            f"Talent is being created faster than the local economy can absorb it. "
            f"Concentrated talent-waste in semi-urban districts is the headline issue."
        ),
        "headline_metric": f"HPUS (weighted): {weighted_hpus}/100",
        "problems": [
            {
                "title": "Talent-waste in semi-urban districts",
                "severity": "critical",
                "affected_population": int(sum(r["youth_population"] for r in by_twi[:3]) * 0.4),
                "root_cause": "High informal skill density meets low employer absorption.",
                "evidence": [
                    f"TWI {r['indices']['talent_waste_index']} in {r['district']}"
                    for r in by_twi[:3]
                ],
                "regions_affected": [r["district"] for r in by_twi[:5]],
                "primary_index": "Talent Waste Index",
            },
            {
                "title": "Skill mix doesn't match employer demand",
                "severity": "high",
                "affected_population": int(sum(g.get("gap", 0) for g in top_gaps) * 50),
                "root_cause": (
                    f"Largest unfilled skills ({top_gap_names}) aren't covered by current "
                    f"training-provider capacity."
                ),
                "evidence": [
                    f"{g['skill']}: demand {g['demand']} vs supply {g['supply']}"
                    for g in top_gaps[:3]
                ],
                "regions_affected": [r["district"] for r in by_twi[:3]],
                "primary_index": "Skill Demand Gap",
            },
            {
                "title": "Friction blocking access in low-mobility districts",
                "severity": "high",
                "affected_population": int(sum(r["youth_population"] for r in by_ogi[:3]) * 0.3),
                "root_cause": (
                    "Transport, language, and documentation barriers gate otherwise-ready youth "
                    "from the few accessible jobs."
                ),
                "evidence": [
                    f"Youth Friction {r['indices']['youth_friction_score']} in {r['district']}"
                    for r in by_ogi[:3]
                ],
                "regions_affected": [r["district"] for r in by_ogi[:5]],
                "primary_index": "Youth Friction Score",
            },
        ],
    }
