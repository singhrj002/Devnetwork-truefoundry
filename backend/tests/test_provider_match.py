"""Tests for the training-provider skill matcher used by the Bridge Course
endpoint. It scores how well an NGO's catalogue covers a youth's specific
missing skills.
"""
from types import SimpleNamespace

from app.routers.youth import _provider_skill_match


def _provider(skills_offered: list[str]):
    """Minimal stand-in for a TrainingProvider ORM row."""
    return SimpleNamespace(skills_offered=skills_offered)


def test_no_missing_skills_returns_zero_overlap():
    p = _provider(["Excel reporting", "Inventory software"])
    ratio, matched = _provider_skill_match(p, [])
    assert ratio == 0.0
    assert matched == []


def test_no_skills_offered_returns_zero():
    p = _provider([])
    ratio, matched = _provider_skill_match(p, ["Excel reporting"])
    assert ratio == 0.0
    assert matched == []


def test_exact_skill_match():
    p = _provider(["Excel reporting"])
    ratio, matched = _provider_skill_match(p, ["Excel reporting"])
    assert ratio == 1.0
    assert matched == ["Excel reporting"]


def test_substring_match_works_either_direction():
    p = _provider(["Excel"])  # provider offers shorter version
    ratio, matched = _provider_skill_match(p, ["Excel reporting"])
    assert ratio == 1.0
    assert matched == ["Excel reporting"]


def test_token_overlap_match():
    p = _provider(["Inventory software basics"])
    ratio, matched = _provider_skill_match(p, ["Inventory tools"])
    # "inventory" overlaps as a token
    assert ratio == 1.0


def test_partial_coverage_returns_correct_ratio():
    p = _provider(["Excel reporting", "Order tracking"])
    ratio, matched = _provider_skill_match(
        p,
        ["Excel reporting", "Inventory software", "Customer handling"],
    )
    # 1/3 covered
    assert abs(ratio - 1 / 3) < 0.01
    assert matched == ["Excel reporting"]


def test_case_insensitive_match():
    p = _provider(["EXCEL REPORTING"])
    ratio, matched = _provider_skill_match(p, ["Excel reporting"])
    assert ratio == 1.0


def test_skill_only_matches_once_even_if_provider_lists_twice():
    p = _provider(["Excel basics", "Excel reporting"])
    ratio, matched = _provider_skill_match(p, ["Excel reporting"])
    assert ratio == 1.0
    assert matched == ["Excel reporting"]  # still just one entry in matched


def test_unrelated_skills_return_zero():
    p = _provider(["Welding TVET cert", "Forklift operation"])
    ratio, matched = _provider_skill_match(p, ["English voice", "CRM basics"])
    assert ratio == 0.0
    assert matched == []
