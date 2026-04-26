"""Distance calculation underpins the youth dashboard's local-first ranking.

`_haversine_km` returns kilometres between two lat/lng points. The matching
endpoint then maps that distance to a steep penalty curve so local roles
beat distant ones decisively.
"""
import math

from app.routers.matching import _haversine_km


# Reference points (district centres from the seed)
LUCKNOW = (26.8467, 80.9462)
SITAPUR = (27.5677, 80.6826)        # 84 km away
PATNA = (25.5941, 85.1376)          # ~441 km away
BENGALURU = (12.9716, 77.5946)      # ~1620 km
NAIROBI = (-1.2921, 36.8219)        # ~5660 km
MANCHESTER = (53.4808, -2.2426)     # ~7200 km


def test_distance_to_self_is_zero():
    assert _haversine_km(*LUCKNOW, *LUCKNOW) == 0.0


def test_distance_lucknow_to_sitapur_under_100km():
    d = _haversine_km(*LUCKNOW, *SITAPUR)
    assert 50 < d < 100


def test_distance_lucknow_to_patna_around_400km():
    d = _haversine_km(*LUCKNOW, *PATNA)
    assert 350 < d < 500


def test_distance_lucknow_to_bengaluru_around_1600km():
    d = _haversine_km(*LUCKNOW, *BENGALURU)
    assert 1500 < d < 1800


def test_distance_lucknow_to_nairobi_thousands_of_km():
    d = _haversine_km(*LUCKNOW, *NAIROBI)
    assert 5000 < d < 6500


def test_distance_is_symmetric():
    a_to_b = _haversine_km(*LUCKNOW, *MANCHESTER)
    b_to_a = _haversine_km(*MANCHESTER, *LUCKNOW)
    # Floating-point round-trip should be exact for haversine
    assert math.isclose(a_to_b, b_to_a, rel_tol=1e-9)


def test_distance_returns_positive_for_any_distinct_points():
    # Random pair on opposite sides of the equator
    d = _haversine_km(10, 20, -10, -20)
    assert d > 0


def test_distance_handles_extreme_latitudes():
    # North pole to south pole ≈ 20,015 km (half Earth's circumference)
    d = _haversine_km(90, 0, -90, 0)
    assert 19000 < d < 21000
