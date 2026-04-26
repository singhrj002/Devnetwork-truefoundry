"""Shared fixtures for the backend test suite.

These tests cover the deterministic logic only — the LLM-driven paths are
tested through their hand-written synthesizer fallbacks (which are what
runs when no API key is configured), so the suite is hermetic and fast.
"""
import pytest


@pytest.fixture
def asha_skill_dna() -> dict:
    """A realistic Skill DNA for testing matching against role must-haves.
    Mirrors the seeded Asha Verma profile: WhatsApp commerce, customer
    handling, photography, cash handling, retail-shop helper.
    """
    return {
        "detected": [
            {
                "skill": "WhatsApp commerce",
                "confidence": 0.92,
                "evidence": "Takes WhatsApp orders daily",
                "formal_label": "Digital sales",
            },
            {
                "skill": "Customer handling",
                "confidence": 0.9,
                "evidence": "Replies to customers all day",
                "formal_label": "Retail customer service",
            },
            {
                "skill": "Product photography",
                "confidence": 0.78,
                "evidence": "Clicks and edits product photos",
                "formal_label": "E-commerce content",
            },
            {
                "skill": "Cash handling",
                "confidence": 0.8,
                "evidence": "Manages payments",
                "formal_label": "Basic accounting",
            },
        ],
        "invisible_translation": [
            {
                "informal": "Helps mother with tailoring business",
                "formal": ["Retail operations", "Local sales", "Trust-based commerce"],
                "business_value": "Live commerce experience.",
            }
        ],
        "summary": (
            "Asha demonstrates strong digital commerce, customer handling, "
            "and content creation experience."
        ),
        "work_readiness": 0.78,
    }


@pytest.fixture
def lucknow_region_metrics() -> dict:
    """Region.metrics for Lucknow, used by route synthesis + analytics."""
    return {
        "currency": "INR",
        "youth_pool": 420000,
        "employer_demand": 38000,
        "placed_youth": 9200,
        "skill_density": 0.62,
        "access_score": 0.55,
        "safety_score": 0.58,
        "automation_exposure": 0.32,
        "training_capacity": 0.5,
        "top_sectors": [
            "E-commerce operations",
            "Healthcare support",
            "Logistics",
        ],
    }
