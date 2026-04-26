"""Tests for the deterministic fallbacks of the three Government Policy
Council agents. These run when the LLM is unreachable and *must* still
produce a structurally-complete plan — otherwise the demo's policy-council
section silently breaks.
"""
from app.agents.policy_diagnosis import _fallback as diagnose_fallback
from app.agents.intervention_designer import _fallback as design_fallback
from app.agents.funding_equity import _fallback as fund_fallback


# ----------------------- Policy Diagnosis fallback -----------------------

def _heatmap_row(district: str, twi: int = 50, ogi: int = 50, friction: int = 40, hpus: int = 40, youth_pop: int = 100_000):
    """Minimal heatmap row shape consumed by the diagnosis fallback."""
    return {
        "district": district,
        "youth_population": youth_pop,
        "indices": {
            "talent_waste_index": twi,
            "opportunity_gap_index": ogi,
            "youth_friction_score": friction,
            "human_potential_unlock_score": hpus,
        },
    }


def test_diagnosis_fallback_returns_three_problems():
    heatmap = [
        _heatmap_row("Sitapur", twi=74, ogi=68),
        _heatmap_row("Patna", twi=70, ogi=72),
        _heatmap_row("Kisumu", twi=66, ogi=64),
        _heatmap_row("Lucknow", twi=40, ogi=30),
    ]
    demand = {"top_gaps": [{"skill": "Excel", "demand": 100, "supply": 10, "gap": 90}]}
    out = diagnose_fallback(heatmap, demand, "India")
    assert len(out["problems"]) == 3


def test_diagnosis_problems_have_evidence_arrays():
    heatmap = [_heatmap_row("X", twi=80)]
    out = diagnose_fallback(heatmap, {"top_gaps": []}, "India")
    for p in out["problems"]:
        assert "evidence" in p
        assert isinstance(p["evidence"], list)


def test_diagnosis_includes_headline_metric():
    heatmap = [_heatmap_row("X", hpus=50, youth_pop=100_000)]
    out = diagnose_fallback(heatmap, {"top_gaps": []}, "India")
    assert "HPUS" in out["headline_metric"]


def test_diagnosis_handles_empty_top_gaps_gracefully():
    heatmap = [_heatmap_row("X")]
    out = diagnose_fallback(heatmap, {"top_gaps": []}, "India")
    # Should not crash; should still produce 3 problems
    assert len(out["problems"]) == 3


def test_diagnosis_severity_is_recognised_value():
    heatmap = [_heatmap_row("X", twi=80)]
    out = diagnose_fallback(heatmap, {"top_gaps": []}, "India")
    valid = {"low", "med", "high", "critical"}
    for p in out["problems"]:
        assert p["severity"] in valid


# --------------------- Intervention Designer fallback --------------------

def _diagnosis_with_problems(num_problems: int = 3):
    return {
        "problems": [
            {
                "title": f"Problem {i}",
                "regions_affected": ["Sitapur", "Patna"],
            }
            for i in range(num_problems)
        ]
    }


def test_design_fallback_returns_five_interventions():
    out = design_fallback(_diagnosis_with_problems(), {"top_gaps": []}, "INR")
    assert len(out["interventions"]) == 5


def test_intervention_fields_are_complete():
    out = design_fallback(_diagnosis_with_problems(), {"top_gaps": []}, "INR")
    required = {
        "title", "type", "target_population", "regions",
        "summary", "delivery", "cost_local", "cost_currency",
        "timeframe_months", "expected_impact", "kpis", "risk", "roi_score",
    }
    for it in out["interventions"]:
        assert required.issubset(it.keys()), f"Missing keys in intervention {it.get('title')}"


def test_intervention_costs_match_currency():
    inr = design_fallback(_diagnosis_with_problems(), {"top_gaps": []}, "INR")
    kes = design_fallback(_diagnosis_with_problems(), {"top_gaps": []}, "KES")
    gbp = design_fallback(_diagnosis_with_problems(), {"top_gaps": []}, "GBP")
    assert inr["interventions"][0]["cost_currency"] == "INR"
    assert kes["interventions"][0]["cost_currency"] == "KES"
    assert gbp["interventions"][0]["cost_currency"] == "GBP"
    # Currencies use different magnitudes
    assert inr["interventions"][0]["cost_local"] != gbp["interventions"][0]["cost_local"]


def test_intervention_roi_in_valid_range():
    out = design_fallback(_diagnosis_with_problems(), {"top_gaps": []}, "INR")
    for it in out["interventions"]:
        assert 1 <= it["roi_score"] <= 10


def test_intervention_timeframe_in_valid_range():
    out = design_fallback(_diagnosis_with_problems(), {"top_gaps": []}, "INR")
    for it in out["interventions"]:
        assert 3 <= it["timeframe_months"] <= 24


def test_design_handles_zero_problems():
    out = design_fallback({"problems": []}, {"top_gaps": []}, "INR")
    # Should still return a default plan, not crash
    assert len(out["interventions"]) == 5


# ----------------------- Funding & Equity fallback -----------------------

def _interventions(n: int = 4, base_cost: int = 10_000_000):
    return [
        {
            "title": f"Intervention {i}",
            "type": ["training", "subsidy", "infrastructure", "policy_reform"][i % 4],
            "cost_local": base_cost,
            "roi_score": 8 - i,
        }
        for i in range(n)
    ]


def test_funding_fallback_returns_zero_when_no_interventions():
    out = fund_fallback([], "India", "INR")
    assert out["total_spend"] == 0
    assert out["allocation"] == []


def test_funding_allocations_sum_close_to_one_hundred():
    out = fund_fallback(_interventions(4), "India", "INR")
    total_pct = sum(a["share_pct"] for a in out["allocation"])
    # Rounding can lose 1–2 percent, but should be roughly 100
    assert 95 <= total_pct <= 105


def test_funding_allocates_more_to_higher_roi():
    interventions = [
        {"title": "high-roi", "type": "training", "cost_local": 100, "roi_score": 10},
        {"title": "low-roi", "type": "training", "cost_local": 100, "roi_score": 1},
    ]
    out = fund_fallback(interventions, "India", "INR")
    high = next(a for a in out["allocation"] if a["title"] == "high-roi")
    low = next(a for a in out["allocation"] if a["title"] == "low-roi")
    assert high["share_pct"] > low["share_pct"]


def test_funding_includes_equity_audit():
    out = fund_fallback(_interventions(2), "India", "INR")
    assert len(out["equity_audit"]) >= 2
    for risk in out["equity_audit"]:
        assert "risk" in risk
        assert "severity" in risk
        assert "mitigation" in risk


def test_funding_aligns_to_country_specific_schemes():
    india = fund_fallback(_interventions(2), "India", "INR")
    kenya = fund_fallback(_interventions(2), "Kenya", "KES")
    uk = fund_fallback(_interventions(2), "United Kingdom", "GBP")

    india_schemes = {s for a in india["scheme_alignment"] for s in a["schemes"]}
    kenya_schemes = {s for a in kenya["scheme_alignment"] for s in a["schemes"]}
    uk_schemes = {s for a in uk["scheme_alignment"] for s in a["schemes"]}

    assert any("PMKVY" in s or "Skill India" in s for s in india_schemes)
    assert any("Ajira" in s or "NITA" in s or "Hustler" in s for s in kenya_schemes)
    assert any("Apprenticeship" in s or "Adult Skills" in s or "SWAP" in s for s in uk_schemes)


def test_funding_summary_mentions_equity():
    out = fund_fallback(_interventions(2), "India", "INR")
    assert "equity" in out["summary"].lower() or "transport" in out["summary"].lower()
