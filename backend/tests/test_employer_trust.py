"""Tests for the deterministic Employer Trust agent.

Trust scoring is intentionally rule-based (not LLM) so the score is
defensible and reproducible. These tests pin every rule so behavioural
changes are explicit, not accidental.
"""
import pytest

from app.agents import employer_trust


def _employer(trust_score: float = 70.0, **flex_flags) -> dict:
    return {
        "id": 1,
        "name": "Test Co.",
        "industry": "E-commerce",
        "trust_score": trust_score,
        "flexibility": flex_flags,
    }


def _role(salary_min: int = 18000, salary_max: int = 28000) -> dict:
    return {"salary_min": salary_min, "salary_max": salary_max}


def _structured(blocks: int = 5) -> dict:
    return {"capability_blocks": [f"block-{i}" for i in range(blocks)]}


def _bias(high_warnings: int = 0) -> dict:
    return {
        "bias_warnings": [{"impact": "high"} for _ in range(high_warnings)]
        + [{"impact": "low"}]  # one low to ensure low isn't penalised
    }


@pytest.mark.asyncio
async def test_grade_thresholds_cover_all_bands():
    # Manually craft scenarios that hit each grade transition.
    high = await employer_trust.run(
        _employer(90, accepts_no_degree=True, provides_training=True),
        _role(), _structured(5), _bias(0),
    )
    assert high["grade"].startswith("A")
    assert high["score"] >= 85

    medium = await employer_trust.run(
        _employer(70, accepts_no_degree=True),
        _role(), _structured(5), _bias(0),
    )
    assert medium["grade"].startswith("B")

    low = await employer_trust.run(
        _employer(45),  # low base, no flex
        _role(0, 0),  # no salary clarity
        _structured(2),  # under-specified
        _bias(2),  # 2 high-impact warnings
    )
    assert low["score"] < 55
    assert low["grade"].startswith("D")


@pytest.mark.asyncio
async def test_salary_clarity_bonus_is_plus_six():
    out = await employer_trust.run(
        _employer(70), _role(15000, 25000), _structured(5), _bias(0),
    )
    salary_row = next(b for b in out["breakdown"] if b["factor"] == "Salary transparency")
    assert salary_row["delta"] == 6


@pytest.mark.asyncio
async def test_missing_salary_penalty_is_minus_eight():
    out = await employer_trust.run(
        _employer(70), _role(0, 0), _structured(5), _bias(0),
    )
    salary_row = next(b for b in out["breakdown"] if b["factor"] == "Salary transparency")
    assert salary_row["delta"] == -8


@pytest.mark.asyncio
async def test_inverted_salary_range_treated_as_invalid():
    # max < min isn't a valid range
    out = await employer_trust.run(
        _employer(70), _role(30000, 10000), _structured(5), _bias(0),
    )
    salary_row = next(b for b in out["breakdown"] if b["factor"] == "Salary transparency")
    assert salary_row["delta"] == -8


@pytest.mark.asyncio
async def test_non_degree_friendly_flag_adds_five():
    out = await employer_trust.run(
        _employer(70, accepts_no_degree=True),
        _role(), _structured(5), _bias(0),
    )
    nd_row = next(b for b in out["breakdown"] if "non-degree" in b["factor"].lower())
    assert nd_row["delta"] == 5


@pytest.mark.asyncio
async def test_provides_training_flag_adds_four():
    out = await employer_trust.run(
        _employer(70, provides_training=True),
        _role(), _structured(5), _bias(0),
    )
    train_row = next(b for b in out["breakdown"] if "training" in b["factor"].lower())
    assert train_row["delta"] == 4


@pytest.mark.asyncio
async def test_high_impact_bias_warnings_penalise_score():
    no_bias = await employer_trust.run(
        _employer(70), _role(), _structured(5), _bias(0),
    )
    with_bias = await employer_trust.run(
        _employer(70), _role(), _structured(5), _bias(2),
    )
    # 2 high-impact warnings = -3 each = -6
    assert no_bias["score"] - with_bias["score"] == 6


@pytest.mark.asyncio
async def test_role_clarity_adds_or_penalises():
    clear = await employer_trust.run(
        _employer(70), _role(), _structured(5), _bias(0),
    )
    vague = await employer_trust.run(
        _employer(70), _role(), _structured(2), _bias(0),
    )
    clear_row = next(b for b in clear["breakdown"] if "clarity" in b["factor"].lower())
    vague_row = next(b for b in vague["breakdown"] if "clarity" in b["factor"].lower())
    assert clear_row["delta"] == 3
    assert vague_row["delta"] == -3


@pytest.mark.asyncio
async def test_score_clamped_to_0_100():
    # Push the score very high
    out_high = await employer_trust.run(
        _employer(99, accepts_no_degree=True, provides_training=True),
        _role(), _structured(10), _bias(0),
    )
    assert 0.0 <= out_high["score"] <= 100.0

    # Push very low
    out_low = await employer_trust.run(
        _employer(0), _role(0, 0), _structured(0), _bias(10),
    )
    assert out_low["score"] >= 0.0


@pytest.mark.asyncio
async def test_missing_flexibility_dict_does_not_crash():
    out = await employer_trust.run(
        {"id": 1, "name": "X", "trust_score": 70, "flexibility": None},
        _role(), _structured(5), _bias(0),
    )
    assert "score" in out


@pytest.mark.asyncio
async def test_youth_summary_is_present_and_branded():
    out = await employer_trust.run(
        _employer(80, accepts_no_degree=True), _role(), _structured(5), _bias(0),
    )
    assert "Test Co." in out["youth_summary"]
    assert "youth-friendly" in out["youth_summary"].lower()
