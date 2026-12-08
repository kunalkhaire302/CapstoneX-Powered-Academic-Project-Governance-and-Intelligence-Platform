"""Tests for upgraded Team Formation, Risk Score semantics, and Advisor LLM fallback."""
import asyncio

from app.services import llm_service, risk_service, team_service


def test_deterministic_team_formation_respects_bounds_and_missing_profiles():
    students = [
        {"id": "1", "name": "A", "department": "CS", "skills": ["React", "TypeScript"], "interests": ["AI"]},
        {"id": "2", "name": "B", "department": "IT", "skills": ["Python", "SQL"], "interests": ["AI"]},
        {"id": "3", "name": "C", "department": "CS", "skills": [], "interests": []},
        {"id": "4", "name": "D", "department": "IT", "skills": ["Docker"], "interests": ["Cloud"]},
    ]
    res = asyncio.run(team_service.form_teams(students, team_size=2, constraints={"min_size": 2, "max_size": 2, "department_rule": "cross_department"}))
    assert res["num_teams"] == 2
    assert res["unassigned_students"] == []
    assert all(t["valid"] for t in res["teams"])
    assigned = [m["id"] for t in res["teams"] for m in t["members"]]
    assert len(set(assigned)) == 4
    assert any(t["skills_missing_count"] == 1 for t in res["teams"])


def test_risk_score_is_monotonic_with_adverse_indicators(monkeypatch):
    monkeypatch.setattr(risk_service, "risk_pipeline", None)
    low_risk = asyncio.run(risk_service.predict_risk("g1", {"submission_rate": 0.95, "evaluation_score_avg": 85, "total_logbooks": 6, "total_meetings": 4}))
    high_risk = asyncio.run(risk_service.predict_risk("g2", {"submission_rate": 0.1, "evaluation_score_avg": 30, "total_logbooks": 0, "total_meetings": 0}))
    assert low_risk["risk_label"] == "low"
    assert high_risk["risk_label"] == "high"
    assert high_risk["risk_score"] > low_risk["risk_score"]
    assert "risk_index" in high_risk["score_semantics"]


def test_generate_ai_suggestions_deterministic_fallback(monkeypatch):
    async def no_llm(*_args, **_kwargs):
        return None

    monkeypatch.setattr(llm_service, "generate_structured_response", no_llm)
    out = asyncio.run(
        llm_service.generate_ai_suggestions(
            title="Smart Clinic Triage",
            problem_statement="Patients wait long hours",
            description="",
            domain="Healthcare",
            tech_stack=["React"],
        )
    )
    assert out["model_mode"] == "deterministic_checks"
    assert len(out["missing_features"]) >= 1
    assert "problem_statement_rewrite" in out
