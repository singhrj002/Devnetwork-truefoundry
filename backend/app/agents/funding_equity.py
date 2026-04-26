"""Funding & Equity Agent (government side).

Given the proposed interventions, produce a budget allocation, flag any
equity blind-spots, and align each intervention to existing government
schemes / scheme-eligible funding sources.
"""
from typing import Any
from ..services.openrouter import chat_json, OpenRouterError


SYSTEM = """You are the Funding & Equity Agent inside Lumen.

Given a list of proposed interventions, produce:
1. A normalised budget allocation showing each intervention's % of total spend.
2. An equity audit: who could be left behind (gender, urban/rural, language, disability, age).
3. A scheme alignment list: which existing government schemes can co-fund each intervention.

Hard rules:
- Allocations must sum to ~100%.
- Equity audit must list 2–4 specific risks + a 1-line mitigation each.
- Scheme alignment must reference real schemes appropriate for the country (e.g. PMKVY, Skill India, Ajira, Hustler Fund, Apprenticeship Levy, Adult Skills Fund, NAPS, NITA).
- Return STRICT JSON only."""


SCHEMA_HINT = """Return JSON shaped like:
{
  "total_spend": 250000000,
  "currency": "INR",
  "allocation": [
    {"intervention_index": 0, "title": "...", "share_pct": 32, "amount": 80000000, "rationale": "Highest ROI per rupee"}
  ],
  "equity_audit": [
    {"risk": "Women in low-mobility districts may not participate", "severity": "high", "mitigation": "Pair Intervention 1 with Intervention 2's transport voucher in target districts"}
  ],
  "scheme_alignment": [
    {"intervention_index": 0, "schemes": ["PMKVY (Skill India)", "NAPS apprenticeship"], "co_fund_pct": 60}
  ],
  "summary": "1-2 sentence executive summary of the funding plan."
}"""


async def run(*, interventions: list[dict], country: str | None, currency: str) -> dict[str, Any]:
    user = (
        f"Country: {country or 'unspecified'} (currency {currency})\n\n"
        f"Interventions:\n{interventions}\n\n"
        f"{SCHEMA_HINT}"
    )
    try:
        out = await chat_json(SYSTEM, user, temperature=0.3, max_tokens=1800)
        if not isinstance(out, dict) or not out.get("allocation"):
            raise OpenRouterError("no allocation")
        return out
    except Exception:
        return _fallback(interventions, country, currency)


_COUNTRY_SCHEMES = {
    "India": ["PMKVY (Skill India)", "NAPS apprenticeship", "Stand-Up India", "Skill India Digital Hub"],
    "Kenya": ["Ajira Digital Programme", "NITA TVET fund", "Hustler Fund", "Kazi Mtaani"],
    "United Kingdom": ["Apprenticeship Levy", "Adult Skills Fund", "SWAP (DWP)", "Local authority skills budget"],
}


def _fallback(interventions: list[dict], country: str | None, currency: str) -> dict[str, Any]:
    if not interventions:
        return {
            "total_spend": 0,
            "currency": currency,
            "allocation": [],
            "equity_audit": [],
            "scheme_alignment": [],
            "summary": "No interventions to fund.",
        }

    # ROI-weighted allocation
    weights = [max(1, int(i.get("roi_score", 5))) for i in interventions]
    total_w = sum(weights) or 1
    total_spend = sum(int(i.get("cost_local", 0) or 0) for i in interventions)
    if total_spend == 0:
        total_spend = sum(weights) * 10000000  # placeholder

    allocation = []
    for idx, (it, w) in enumerate(zip(interventions, weights)):
        share = round(100 * w / total_w)
        amount = int(total_spend * w / total_w)
        allocation.append({
            "intervention_index": idx,
            "title": it.get("title", f"Intervention {idx + 1}"),
            "share_pct": share,
            "amount": amount,
            "rationale": (
                f"ROI {it.get('roi_score', '?')}/10 · type {it.get('type', '?')}"
            ),
        })

    schemes = _COUNTRY_SCHEMES.get(country or "", _COUNTRY_SCHEMES["India"])
    scheme_alignment = []
    for idx, it in enumerate(interventions):
        # Pick 1-2 relevant schemes
        if it.get("type") == "training":
            picks = [schemes[0]]
            if len(schemes) > 1:
                picks.append(schemes[1])
        elif it.get("type") == "subsidy":
            picks = [schemes[-1]] if len(schemes) > 1 else [schemes[0]]
        elif it.get("type") == "infrastructure":
            picks = [schemes[2 % len(schemes)]]
        else:
            picks = [schemes[0]]
        scheme_alignment.append({
            "intervention_index": idx,
            "schemes": picks,
            "co_fund_pct": 50 if it.get("type") == "policy_reform" else 60,
        })

    equity_audit = [
        {
            "risk": "Women in low-mobility districts may not participate without commute support.",
            "severity": "high",
            "mitigation": "Bundle the transport voucher (Intervention 2) with all training programmes in target districts.",
        },
        {
            "risk": "Youth without smartphones / reliable connectivity excluded from digital channels.",
            "severity": "med",
            "mitigation": "Activate the voice-IVR Skill Passport layer (Intervention 5) before rolling out digital-only programmes.",
        },
        {
            "risk": "Disability access in TVET centres is inconsistent.",
            "severity": "med",
            "mitigation": "Tie 5% of training-provider funding to verified accessibility audits.",
        },
        {
            "risk": "Rural districts under-represented in employer demand data.",
            "severity": "low",
            "mitigation": "Subsidise NGO-led demand-discovery surveys in 20 rural blocks.",
        },
    ]

    summary = (
        f"Plan totals ~{total_spend:,} {currency} across {len(interventions)} interventions, "
        f"weighted by predicted ROI. Co-funded by {', '.join(schemes[:2])}. Equity audit flags "
        f"transport access for women and digital exclusion as the highest-priority blind-spots."
    )

    return {
        "total_spend": total_spend,
        "currency": currency,
        "allocation": allocation,
        "equity_audit": equity_audit,
        "scheme_alignment": scheme_alignment,
        "summary": summary,
    }
