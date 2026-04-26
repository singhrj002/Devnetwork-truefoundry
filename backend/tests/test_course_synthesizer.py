"""Tests for `course_generator.synthesize` — the deterministic fallback
that produces a complete course when the LLM is unreachable. Without it,
the Bridge Course UI would render an empty state on every demo where the
API key isn't configured.
"""
from app.agents.course_generator import synthesize, _action_for, _module_for_skill


def test_synthesize_returns_required_top_level_keys():
    course = synthesize(
        youth_name="Asha",
        route_title="E-commerce Operations Assistant",
        languages=["English"],
        missing_skills=["Excel reporting", "Inventory tools"],
        bridge_steps=[],
    )
    expected = {"title", "tagline", "total_days", "estimated_cost", "modules", "final_proof_task"}
    assert expected.issubset(course.keys())


def test_synthesize_creates_one_module_per_missing_skill():
    course = synthesize(
        youth_name="Asha",
        route_title="X",
        languages=["English"],
        missing_skills=["A", "B", "C"],
        bridge_steps=[],
    )
    assert len(course["modules"]) == 3


def test_synthesize_caps_at_four_modules():
    course = synthesize(
        youth_name="Asha",
        route_title="X",
        languages=["English"],
        missing_skills=["A", "B", "C", "D", "E", "F"],
        bridge_steps=[],
    )
    assert len(course["modules"]) <= 4


def test_synthesize_handles_empty_missing_skills():
    course = synthesize(
        youth_name="Asha",
        route_title="X",
        languages=["English"],
        missing_skills=[],
        bridge_steps=[],
    )
    # Falls back to a single placeholder module
    assert len(course["modules"]) >= 1


def test_synthesize_modules_have_full_shape():
    course = synthesize(
        youth_name="Raj",
        route_title="Logistics Coordinator",
        languages=["Hindi"],
        missing_skills=["Excel reporting"],
        bridge_steps=[],
    )
    module = course["modules"][0]
    expected_keys = {
        "name", "covers", "duration_days", "summary",
        "learning_outcomes", "prerequisites", "key_concepts",
        "lessons", "exercises", "quiz",
    }
    assert expected_keys.issubset(module.keys())


def test_lesson_content_is_substantive():
    course = synthesize(
        youth_name="Asha", route_title="X",
        languages=["English"], missing_skills=["Inventory tools"], bridge_steps=[],
    )
    lesson = course["modules"][0]["lessons"][0]
    assert {"title", "duration_min", "summary", "key_points", "worked_example", "practice_question"}.issubset(lesson.keys())
    assert len(lesson["summary"]) > 50  # actual prose, not a placeholder


def test_exercise_steps_are_concrete():
    course = synthesize(
        youth_name="X", route_title="Y",
        languages=["English"], missing_skills=["Excel reporting"], bridge_steps=[],
    )
    exercise = course["modules"][0]["exercises"][0]
    assert {"title", "objective", "time_estimate", "setup", "steps",
            "expected_output", "rubric", "deliverable"}.issubset(exercise.keys())
    assert len(exercise["steps"]) >= 3


def test_quiz_has_three_questions_with_options():
    course = synthesize(
        youth_name="X", route_title="Y",
        languages=["English"], missing_skills=["Customer handling"], bridge_steps=[],
    )
    quiz = course["modules"][0]["quiz"]
    assert len(quiz) == 3
    for q in quiz:
        assert "q" in q
        assert isinstance(q["options"], list) and len(q["options"]) == 3
        assert 0 <= q["answer"] < 3


def test_total_days_scales_with_missing_skills():
    short = synthesize(
        youth_name="X", route_title="Y",
        languages=["English"], missing_skills=["A"], bridge_steps=[],
    )
    long = synthesize(
        youth_name="X", route_title="Y",
        languages=["English"], missing_skills=["A", "B", "C", "D"], bridge_steps=[],
    )
    assert long["total_days"] >= short["total_days"]


def test_total_days_floor_is_seven():
    course = synthesize(
        youth_name="X", route_title="Y",
        languages=["English"], missing_skills=["one"], bridge_steps=[],
    )
    assert course["total_days"] >= 7


def test_estimated_cost_zero_for_free_program():
    course = synthesize(
        youth_name="X", route_title="Y",
        languages=["English"], missing_skills=["A"], bridge_steps=[],
    )
    assert course["estimated_cost"] == 0


def test_action_for_recognises_excel():
    text = _action_for("excel reporting")
    assert "track" in text or "calculate" in text or "report" in text


def test_action_for_recognises_customer():
    assert "customer" in _action_for("customer handling")


def test_action_for_falls_back_for_unknown_skill():
    text = _action_for("knitting")
    assert "task" in text  # generic fallback mentions doing the task end-to-end


def test_module_for_skill_includes_route_context():
    module = _module_for_skill("Excel reporting", "Logistics Coordinator", "English")
    # Route name should appear somewhere in the body so the lesson feels tailored
    full_text = str(module)
    assert "logistics coordinator" in full_text.lower() or "Logistics Coordinator" in full_text
