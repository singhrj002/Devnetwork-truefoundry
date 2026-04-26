"""Employer Trust Agent (employer side).

Computes a youth-facing trust score for an employer + role pair. Inputs are
the employer record, the role payload, and the cleaned role. The score
breakdown is designed to be shown to youth (not just to the employer) so
they understand whether a role is worth pursuing.

This agent is deterministic-leaning (no LLM call): trust scores need to be
predictable, defensible, and not invented. We seed from the employer's
existing trust_score and adjust based on observable signals.
"""
from typing import Any


def _grade(score: float) -> str:
    if score >= 85:
        return "A — strong"
    if score >= 70:
        return "B — good"
    if score >= 55:
        return "C — fair"
    return "D — caution"


async def run(employer: dict, role_payload: dict, structured: dict, bias: dict) -> dict:
    base = float(employer.get("trust_score") or 70.0)

    salary_min = int(role_payload.get("salary_min") or 0)
    salary_max = int(role_payload.get("salary_max") or 0)

    flexibility = employer.get("flexibility") or {}

    breakdown: list[dict[str, Any]] = []

    salary_clarity = bool(salary_min and salary_max and salary_max >= salary_min)
    breakdown.append({
        "factor": "Salary transparency",
        "delta": +6 if salary_clarity else -8,
        "note": "Range disclosed" if salary_clarity else "Salary range missing or invalid",
    })

    accepts_no_degree = bool(flexibility.get("accepts_no_degree"))
    breakdown.append({
        "factor": "Accepts non-degree candidates",
        "delta": +5 if accepts_no_degree else 0,
        "note": "Open to verified-skill candidates" if accepts_no_degree else "Degree-only filter still in place",
    })

    trains = bool(flexibility.get("provides_training"))
    breakdown.append({
        "factor": "Provides on-the-job training",
        "delta": +4 if trains else 0,
        "note": "Training pathway exists" if trains else "No structured training",
    })

    relaxed_high = sum(
        1 for b in (bias.get("bias_warnings") or []) if b.get("impact") == "high"
    )
    if relaxed_high:
        breakdown.append({
            "factor": "Over-filtering reduces accessibility",
            "delta": -3 * relaxed_high,
            "note": f"{relaxed_high} high-impact filters could be relaxed",
        })

    capability_blocks = (structured or {}).get("capability_blocks") or []
    breakdown.append({
        "factor": "Role clarity",
        "delta": +3 if len(capability_blocks) >= 4 else -3,
        "note": (
            f"{len(capability_blocks)} capability blocks documented"
            if len(capability_blocks) >= 4
            else "Role tasks under-specified"
        ),
    })

    score = base + sum(item["delta"] for item in breakdown)
    score = max(0.0, min(100.0, round(score, 1)))

    return {
        "score": score,
        "grade": _grade(score),
        "base": base,
        "breakdown": breakdown,
        "youth_summary": (
            f"{employer.get('name', 'This employer')} is graded {_grade(score)} "
            f"for youth-friendly hiring on this role."
        ),
    }
