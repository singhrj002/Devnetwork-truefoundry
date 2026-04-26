"""Tests for `synthesize_routes` — the offline route generator that
produces the youth's Economic GPS lanes when the LLM Route Optimizer
hasn't been run (or to backfill seeded youth at startup).
"""
from app.services.seed import (
    SECTOR_ROUTE_TEMPLATES,
    _extract_skill_keywords,
    _generic_template,
    synthesize_routes,
)


def test_extract_keywords_lowercases_and_filters():
    dna = {
        "detected": [
            {"skill": "Customer Handling", "formal_label": "Retail Service"}
        ]
    }
    keywords = _extract_skill_keywords(dna)
    assert "customer" in keywords
    assert "handling" in keywords
    assert "retail" in keywords


def test_extract_keywords_includes_invisible_translations():
    dna = {
        "detected": [],
        "invisible_translation": [
            {"formal": ["Retail operations", "Trust-based commerce"]}
        ],
    }
    keywords = _extract_skill_keywords(dna)
    assert "retail" in keywords
    assert "operations" in keywords
    assert "commerce" in keywords


def test_extract_keywords_empty_input():
    assert _extract_skill_keywords({}) == set()
    assert _extract_skill_keywords(None) == set()


def test_synthesize_routes_returns_empty_without_metrics():
    out = synthesize_routes({}, {}, 0.5)
    assert out == []


def test_synthesize_routes_returns_three_routes_when_three_sectors(asha_skill_dna, lucknow_region_metrics):
    out = synthesize_routes(asha_skill_dna, lucknow_region_metrics, 0.78)
    assert len(out) == 3


def test_synthesize_routes_each_route_has_required_keys(asha_skill_dna, lucknow_region_metrics):
    out = synthesize_routes(asha_skill_dna, lucknow_region_metrics, 0.78)
    required = {
        "title", "sector", "skill_match", "time_to_income_days",
        "expected_income_min", "expected_income_max", "cost",
        "distance_km", "automation_risk", "confidence",
        "missing_skills", "bridge_steps", "why",
    }
    for route in out:
        assert required.issubset(route.keys()), f"Missing keys in {route['title']}"


def test_skill_match_within_bounds(asha_skill_dna, lucknow_region_metrics):
    out = synthesize_routes(asha_skill_dna, lucknow_region_metrics, 0.78)
    for route in out:
        assert 0.30 <= route["skill_match"] <= 0.95


def test_route_skill_match_higher_with_strong_signal_overlap(lucknow_region_metrics):
    # Asha-style profile (matches E-commerce ops template tokens)
    matching_dna = {
        "detected": [
            {"skill": "WhatsApp commerce", "formal_label": "Digital sales"},
            {"skill": "Customer handling", "formal_label": "Retail customer service"},
            {"skill": "Product photography", "formal_label": "E-commerce content"},
        ],
    }
    # Profile with no relevant tokens
    sparse_dna = {
        "detected": [
            {"skill": "Calligraphy", "formal_label": "Calligraphy"},
        ],
    }
    matching_out = synthesize_routes(matching_dna, lucknow_region_metrics, 0.7)
    sparse_out = synthesize_routes(sparse_dna, lucknow_region_metrics, 0.7)

    # E-commerce route should score notably higher for the matching profile
    matching_ecom = next(r for r in matching_out if "E-commerce" in r["sector"])
    sparse_ecom = next(r for r in sparse_out if "E-commerce" in r["sector"])
    assert matching_ecom["skill_match"] > sparse_ecom["skill_match"]


def test_high_match_reduces_missing_skills(asha_skill_dna, lucknow_region_metrics):
    out = synthesize_routes(asha_skill_dna, lucknow_region_metrics, 0.85)
    # Strong-overlap routes should expose fewer missing skills
    for route in out:
        if route["skill_match"] >= 0.85:
            assert len(route["missing_skills"]) <= 1


def test_bridge_steps_are_concrete_strings(asha_skill_dna, lucknow_region_metrics):
    out = synthesize_routes(asha_skill_dna, lucknow_region_metrics, 0.78)
    for route in out:
        for step in route["bridge_steps"]:
            assert isinstance(step, str) and len(step) > 5


def test_caps_at_top_three_sectors():
    metrics = {
        "currency": "INR",
        "top_sectors": [
            "E-commerce operations", "Healthcare support",
            "Logistics", "Solar technician", "Customer support",
        ],
    }
    out = synthesize_routes({}, metrics, 0.5)
    assert len(out) == 3


def test_unknown_sector_falls_back_to_generic_template():
    metrics = {"top_sectors": ["Made-up exotic sector"]}
    out = synthesize_routes({}, metrics, 0.5)
    assert len(out) == 1
    assert "Trainee" in out[0]["title"]


def test_generic_template_returns_safe_defaults():
    tpl = _generic_template("Whatever")
    assert tpl["income_min"] > 0
    assert tpl["income_max"] > tpl["income_min"]
    assert tpl["base_time"] > 0


def test_sector_route_templates_keys_are_complete():
    """Catch a future contributor adding a sector template that's missing
    fields the route synthesizer expects."""
    required_keys = {
        "title", "skills_signal", "must_skills",
        "income_min", "income_max", "automation_risk",
        "base_time", "cost", "distance", "why",
    }
    for sector, tpl in SECTOR_ROUTE_TEMPLATES.items():
        missing = required_keys - tpl.keys()
        assert not missing, f"Sector '{sector}' template missing: {missing}"
