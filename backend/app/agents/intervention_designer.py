"""Intervention Designer Agent (government side).

Given the policy diagnosis, propose 4–6 concrete government interventions
to address the systemic problems. Each intervention has realistic costs,
timeframes, expected impact, and ROI.
"""
from typing import Any
from ..services.openrouter import chat_json, OpenRouterError


SYSTEM = """You are the Intervention Designer Agent inside Lumen.

Given a diagnosis of systemic youth-employment problems, propose 4–6
concrete, fundable government interventions that policymakers can launch
this fiscal year.

Hard rules:
- Each intervention must be specific and executable, not vague.
- Each intervention must include realistic costs in local currency.
- timeframe_months must be 3–24.
- expected_impact must be a measurable, quantified delta (e.g. "+24% placements in target districts within 6 months").
- target_population is a number.
- Map each intervention to which diagnosis problem it solves (problem_index 0..N).
- Tag each intervention with: type ("training" | "infrastructure" | "subsidy" | "policy_reform" | "program").
- ROI score is 1–10 (10 = highest predicted ROI).
- Return STRICT JSON only."""


SCHEMA_HINT = """Return JSON shaped like:
{
  "interventions": [
    {
      "title": "21-day Excel + Inventory bridge programme in 6 semi-urban districts",
      "type": "training",
      "problem_index": 1,
      "target_population": 12000,
      "regions": ["Sitapur", "Patna", "Kisumu", "Mombasa"],
      "summary": "Free 21-day bridge in Excel reporting, inventory ops, and customer handling — the three most-demanded skills locally.",
      "delivery": "Run via existing NGO/training-provider partners. Co-deliver with district employer councils.",
      "cost_local": 65000000,
      "cost_currency": "INR",
      "timeframe_months": 6,
      "expected_impact": "+24% placement rate in target districts within 6 months; 2,800 new mapped placements.",
      "kpis": ["Skill-to-Economy Conversion Rate", "Mapped placements", "Placement retention at 90 days"],
      "risk": "Low — existing TVET infra can absorb capacity",
      "roi_score": 9
    }
  ]
}"""


async def run(*, diagnosis: dict, demand_summary: dict, currency: str) -> dict[str, Any]:
    user = (
        f"Country currency: {currency}\n\n"
        f"Diagnosis (problems to solve):\n{diagnosis}\n\n"
        f"Skill demand summary (for sizing interventions):\n{demand_summary}\n\n"
        f"{SCHEMA_HINT}"
    )
    try:
        out = await chat_json(SYSTEM, user, temperature=0.45, max_tokens=2400)
        if not isinstance(out, dict) or not out.get("interventions"):
            raise OpenRouterError("no interventions")
        return out
    except Exception:
        return _fallback(diagnosis, demand_summary, currency)


def _fallback(diagnosis: dict, demand: dict, currency: str) -> dict[str, Any]:
    problems = diagnosis.get("problems", [])
    top_gaps = (demand or {}).get("top_gaps", [])[:4]
    gap_skills = [g["skill"] for g in top_gaps] or ["Excel reporting", "Customer handling"]
    gap_demand = sum(g.get("gap", 0) for g in top_gaps) or 200

    p0_regions = (problems[0] or {}).get("regions_affected", [])[:4] if problems else ["Sitapur", "Patna"]
    p2_regions = (problems[2] or {}).get("regions_affected", [])[:4] if len(problems) > 2 else p0_regions

    base_cost = {"INR": 65000000, "KES": 40000000, "GBP": 6000000}.get(currency, 65000000)

    return {
        "interventions": [
            {
                "title": f"21-day bridge programme in {len(p0_regions)} semi-urban districts",
                "type": "training",
                "problem_index": 1,
                "target_population": int(gap_demand * 8),
                "regions": p0_regions,
                "summary": (
                    f"Free 21-day bridge covering the four most-demanded skills "
                    f"({', '.join(gap_skills)}). Co-delivered with NGO + training-provider partners."
                ),
                "delivery": "Run via existing TVET / NSDC / NGO partners under PMKVY-style funding.",
                "cost_local": base_cost,
                "cost_currency": currency,
                "timeframe_months": 6,
                "expected_impact": f"+24% placement rate in target districts in 6 months; ~{int(gap_demand * 6)} new placements.",
                "kpis": ["Skill-to-Economy Conversion Rate", "Mapped placements", "90-day retention"],
                "risk": "Low — existing infra can absorb capacity",
                "roi_score": 9,
            },
            {
                "title": "Transport voucher for women within a 10 km radius",
                "type": "subsidy",
                "problem_index": 2,
                "target_population": 35000,
                "regions": p2_regions,
                "summary": (
                    "Daily commute voucher for women under 25 to convert friction-blocked talent "
                    "into the local hospitality / care / retail labour market."
                ),
                "delivery": "Wallet-based voucher tied to the Skill Passport. Redeemable on registered transport apps.",
                "cost_local": int(base_cost * 0.4),
                "cost_currency": currency,
                "timeframe_months": 9,
                "expected_impact": "+21% female participation in target districts; +14 points on Regional Equity Score.",
                "kpis": ["Female placement rate", "Regional Equity Score", "Friction Score"],
                "risk": "Low — wallet infra exists in Skill India / M-Pesa stack",
                "roi_score": 8,
            },
            {
                "title": "Employer 'no-degree-required' incentive for entry-level roles",
                "type": "policy_reform",
                "problem_index": 0,
                "target_population": 90000,
                "regions": ["nationwide"],
                "summary": (
                    "Tax credit / wage subsidy to employers who post entry-level roles without a degree filter and "
                    "who accept verified Skill Passport credentials in lieu of a CV."
                ),
                "delivery": "Notification + tax-credit channel via Ministry of Labour / DfE.",
                "cost_local": int(base_cost * 0.6),
                "cost_currency": currency,
                "timeframe_months": 12,
                "expected_impact": "+240% eligible-pool size for incentivised roles; -17% time-to-hire.",
                "kpis": ["Eligible candidate pool size", "Time-to-hire", "% non-degree placements"],
                "risk": "Med — needs employer engagement to land",
                "roi_score": 9,
            },
            {
                "title": "Bridge-to-employer fast-tracks in priority districts",
                "type": "program",
                "problem_index": 1,
                "target_population": 8000,
                "regions": p0_regions,
                "summary": (
                    "10-day employer-co-designed bridge tasks → guaranteed interview for top 70% completers. "
                    "Aligns directly with each district's top-demanded skill."
                ),
                "delivery": "Co-funded by employers (50%) + government (50%). Outcome-linked.",
                "cost_local": int(base_cost * 0.3),
                "cost_currency": currency,
                "timeframe_months": 4,
                "expected_impact": "+86% post-bridge match rate; ~5,500 placements in 4 months.",
                "kpis": ["Bridge-completion rate", "Interview-to-offer conversion"],
                "risk": "Low — pilots already prove the format",
                "roi_score": 9,
            },
            {
                "title": "Local-language layer + voice-only Skill Passport access",
                "type": "infrastructure",
                "problem_index": 2,
                "target_population": 200000,
                "regions": ["nationwide"],
                "summary": (
                    "Multilingual voice IVR + agent for youth without smartphones or English, so the Skill "
                    "Passport works for the bottom of the access pyramid."
                ),
                "delivery": "Plug into existing Skill India / Ajira / Apprenticeship portals.",
                "cost_local": int(base_cost * 0.2),
                "cost_currency": currency,
                "timeframe_months": 5,
                "expected_impact": "+8 points on Regional Equity; brings ~140k previously-unreachable youth into the system.",
                "kpis": ["Voice-channel Skill Passport activations", "Equity Score"],
                "risk": "Low — Aadhaar-linked auth + ElevenLabs-style voice infra",
                "roi_score": 7,
            },
        ]
    }
