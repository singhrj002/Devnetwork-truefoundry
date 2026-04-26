"""Tests for the industry-token-overlap heuristic used by youth ↔ employer
matching when an employer hasn't posted a Role yet.

`_industry_alignment` returns 0.0–0.65 — capped so the heuristic never
beats a real role-driven match.
"""
from app.routers.matching import _industry_alignment


def _dna(*skills_with_labels):
    """Build a minimal skill_dna dict from (skill, formal_label) tuples."""
    return {
        "detected": [
            {"skill": s, "formal_label": f or s}
            for s, f in skills_with_labels
        ]
    }


def test_empty_industry_returns_zero():
    assert _industry_alignment("", _dna(("Customer handling", "Retail customer service"))) == 0.0


def test_empty_skill_dna_returns_zero():
    assert _industry_alignment("E-commerce", {}) == 0.0


def test_strong_match_via_skill_label():
    # "E-commerce" industry → token "commerce" matches Asha's "WhatsApp commerce"
    score = _industry_alignment(
        "E-commerce",
        _dna(("WhatsApp commerce", "Digital sales")),
    )
    assert score > 0.0


def test_score_capped_at_065():
    # Industry packed with tokens, all matching
    industry = "Retail E-commerce Customer Operations Management"
    dna = _dna(
        ("Retail ops", "Retail operations"),
        ("Customer handling", "Customer service"),
        ("E-commerce", "E-commerce"),
        ("Operations", "Operations"),
        ("Management", "Management"),
    )
    score = _industry_alignment(industry, dna)
    assert score <= 0.65


def test_score_floor_when_no_overlap():
    # The implementation has a 0.3 base floor when both sides have meaningful
    # tokens but none overlap — only truly empty inputs return 0.0.
    score = _industry_alignment(
        "Pharmaceutical manufacturing",
        _dna(("WhatsApp commerce", "Digital sales")),
    )
    assert score == 0.3


def test_truly_empty_skills_returns_zero():
    # Industry alone (no skill tokens to compare) → 0.0
    assert _industry_alignment("E-commerce retail", _dna(("a", "b"))) == 0.0


def test_partial_overlap_scales_with_matches():
    one_match = _industry_alignment(
        "Retail operations",
        _dna(("Retail experience", "Retail")),
    )
    two_match = _industry_alignment(
        "Retail operations",
        _dna(
            ("Retail experience", "Retail"),
            ("Operations", "Operations"),
        ),
    )
    assert two_match >= one_match


def test_short_tokens_filtered_from_industry():
    # "AI" is too short (< 3 chars) to be a useful token; should be ignored
    score = _industry_alignment(
        "AI",
        _dna(("Customer handling", "Customer service")),
    )
    assert score == 0.0  # nothing meaningful overlaps


def test_invisible_translations_contribute_to_overlap():
    dna = {
        "detected": [],
        "invisible_translation": [
            {"formal": ["Retail operations", "Local sales"]}
        ],
    }
    score = _industry_alignment("Retail commerce", dna)
    assert score > 0.0
