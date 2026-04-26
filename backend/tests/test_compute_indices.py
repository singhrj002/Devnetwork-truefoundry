"""Tests for the signature-index computation used by the Government view.

`_compute_indices` reduces a region's seeded metrics + live youth/role
counts into the 8 indices the heatmap and policy council reason about.
"""
from app.routers.analytics import _compute_indices, _tokens


def test_compute_indices_returns_all_eight_indices(lucknow_region_metrics):
    out = _compute_indices(lucknow_region_metrics, mapped_youth=10, placed_youth=4)
    expected = {
        "opportunity_gap_index",
        "talent_waste_index",
        "youth_friction_score",
        "skill_to_economy_conversion",
        "regional_equity_score",
        "employer_absorption",
        "automation_risk",
        "human_potential_unlock_score",
        "potential",
        "opportunity_access",
    }
    assert expected.issubset(out.keys())


def test_indices_in_zero_to_hundred_range(lucknow_region_metrics):
    out = _compute_indices(lucknow_region_metrics, 10, 4)
    for key, value in out.items():
        assert 0 <= value <= 100, f"{key}={value} out of [0,100]"


def test_secr_uses_placed_over_mapped(lucknow_region_metrics):
    out = _compute_indices(lucknow_region_metrics, mapped_youth=100, placed_youth=25)
    assert out["skill_to_economy_conversion"] == 25  # 25/100 = 25%


def test_secr_zero_when_no_mapped_youth(lucknow_region_metrics):
    out = _compute_indices(lucknow_region_metrics, mapped_youth=0, placed_youth=0)
    assert out["skill_to_economy_conversion"] == 0


def test_high_skill_density_high_potential():
    metrics = {
        "youth_pool": 100000,
        "skill_density": 0.9,
        "access_score": 0.5,
        "safety_score": 0.5,
        "automation_exposure": 0.3,
        "training_capacity": 0.5,
        "employer_demand": 5000,
    }
    out = _compute_indices(metrics, 10, 0)
    assert out["potential"] == 90  # 0.9 × 100


def test_low_access_high_friction():
    metrics_low_access = {
        "youth_pool": 100000,
        "skill_density": 0.5,
        "access_score": 0.1,  # very poor access
        "safety_score": 0.5,
        "automation_exposure": 0.3,
        "training_capacity": 0.5,
        "employer_demand": 5000,
    }
    metrics_high_access = {**metrics_low_access, "access_score": 0.9}
    low = _compute_indices(metrics_low_access, 10, 0)
    high = _compute_indices(metrics_high_access, 10, 0)
    assert low["youth_friction_score"] > high["youth_friction_score"]


def test_ogi_is_zero_when_potential_below_access():
    metrics = {
        "youth_pool": 100000,
        "skill_density": 0.1,  # low potential
        "access_score": 0.9,   # high access
        "safety_score": 0.9,
        "automation_exposure": 0.3,
        "training_capacity": 0.5,
        "employer_demand": 100000,
    }
    out = _compute_indices(metrics, 10, 0)
    # Opportunity Gap can't be negative — clamped to 0
    assert out["opportunity_gap_index"] == 0


def test_hpus_combines_density_access_automation_training():
    metrics = {
        "youth_pool": 100000,
        "skill_density": 1.0,
        "access_score": 1.0,
        "safety_score": 0.5,
        "automation_exposure": 0.0,  # no risk
        "training_capacity": 1.0,
        "employer_demand": 5000,
    }
    out = _compute_indices(metrics, 10, 0)
    # 1.0*40 + 1.0*30 + (1-0)*20 + 1.0*10 = 100
    assert out["human_potential_unlock_score"] == 100


def test_handles_empty_metrics_dict_gracefully():
    out = _compute_indices({}, 0, 0)
    # Should still return all keys without crashing
    for key in (
        "opportunity_gap_index", "talent_waste_index", "youth_friction_score",
        "skill_to_economy_conversion", "regional_equity_score",
        "employer_absorption", "automation_risk", "human_potential_unlock_score",
    ):
        assert key in out


def test_tokens_basic_extraction():
    assert _tokens("Customer handling") == {"customer", "handling"}


def test_tokens_handles_none_input():
    assert _tokens(None) == set()  # type: ignore[arg-type]


def test_tokens_drops_short_words():
    out = _tokens("a or be cab")
    assert "cab" in out
    assert "or" not in out
