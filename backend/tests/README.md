# Lumen — backend test suite

Hermetic unit tests for the deterministic core of the platform. The
LLM-driven paths are tested through their hand-written synthesizer
fallbacks (which is also what runs when no API key is set), so the suite
needs **no network, no API keys, and no Postgres**.

## Running

From `backend/`:

```bash
# install dev extras (one-time)
pip install -e ".[dev]"

# run the whole suite
pytest

# verbose
pytest -v

# one file
pytest tests/test_matching.py -v

# pattern
pytest -k "haversine"
```

## Coverage

| File | What it pins down |
|---|---|
| [`test_matching.py`](test_matching.py) | Token-level scoring · evidence-text inclusion · bridge-skill coverage · missing-skill listing · bridge-day floor |
| [`test_employer_trust.py`](test_employer_trust.py) | Salary-clarity bonus · flexibility flags · bias warnings penalty · grade thresholds · score clamping |
| [`test_haversine_distance.py`](test_haversine_distance.py) | Real district-to-district distances · symmetry · zero / extreme cases |
| [`test_industry_alignment.py`](test_industry_alignment.py) | Token overlap heuristic · 0.65 cap · short-token filtering · invisible-translation contribution |
| [`test_compute_indices.py`](test_compute_indices.py) | The 8 signature indices · bounds · HPUS formula · empty-input safety |
| [`test_route_synthesis.py`](test_route_synthesis.py) | Per-skill template completeness · skill-match scaling with overlap · top-3 sector cap · generic fallback |
| [`test_course_synthesizer.py`](test_course_synthesizer.py) | Course shape · lesson substance · exercise concreteness · quiz format · day-count floor |
| [`test_provider_match.py`](test_provider_match.py) | Exact / substring / token-overlap match · de-duplication · case-insensitivity |
| [`test_policy_fallbacks.py`](test_policy_fallbacks.py) | 3 problems · 5 interventions · ROI-weighted allocation · country-specific scheme alignment · equity audit |

## Conventions

- One file per module / agent under test.
- Every test name reads like a behavioural assertion (e.g.
  `test_score_candidate_bridge_covers_via_trainable`).
- Async tests use `pytest-asyncio` (auto-mode is configured in
  `pyproject.toml`).
- Shared fixtures (`asha_skill_dna`, `lucknow_region_metrics`) live in
  [`conftest.py`](conftest.py).
- No mocks, no monkey-patching of the LLM client — we test what the
  fallback produces, which is the same shape the LLM is asked to emit.
