"""Comprehensive unit & ASGI tests for CapstoneX AI Team 3.0 orchestration & LLM resilience."""
import asyncio
import json

import httpx

from app.agent_main import app
from app.models.agent_team_schemas import AgentTeamRequest, AssistantChatRequest
from app.services import agent_team_service, llm_service


def test_workflow_selective_routing_and_db_grounding(monkeypatch):
    async def offline_llm(prompt, schema):
        return None

    monkeypatch.setattr(agent_team_service, "generate_structured_response", offline_llm)
    req = AgentTeamRequest(
        run_id="run-risk-1",
        project_id="grp-1",
        workflow="risk_analysis",
        objective="Diagnose overdue deadlines and missing mentor assignment.",
        context={
            "verified_db": {
                "group": {"id": "grp-1", "name": "Alpha", "status": "active", "member_count": 3, "mentor": None},
                "topics": [],
                "logbooks_summary": {"total_submitted": 0, "approved_count": 0, "rejected_count": 0, "feedback_count": 0},
                "deadlines": {"overdue_weeks": [{"week_number": 1}, {"week_number": 2}]},
                "evaluations": [],
                "risk_scores": [{"risk_level": "high", "score": 79}],
                "meetings": [],
            },
            "evidence_manifest": [
                {"id": "db-group-grp-1", "title": "Group Alpha", "detail": "Mentor unassigned"},
                {"id": "db-deadline-overdue", "title": "Overdue Weeks 1-2", "detail": "2 overdue weeks"},
            ],
            "missing_information": ["No weekly logbooks recorded"],
        },
    )

    result = asyncio.run(agent_team_service.execute_agent_team(req))
    assert result.model_mode == "deterministic_checks"
    assert result.confidence is None
    assert result.quality.score is None
    assert result.quality.evidence_coverage == 1.0
    assert {t.agent for t in result.tasks} == {
        "head_agent",
        "progress_monitor",
        "technical_reviewer",
        "recommendation_agent",
        "quality_auditor",
    }
    action_titles = [a.title.lower() for a in result.final_report.recommended_actions]
    assert any("overdue" in t for t in action_titles)
    assert any("mentor" in t for t in action_titles)


def test_assistant_chat_deterministic_db_grounding(monkeypatch):
    async def offline_chat(*_args, **_kwargs):
        return None

    monkeypatch.setattr(agent_team_service, "generate_chat_response", offline_chat)
    req = AssistantChatRequest(
        project_id="grp-1",
        user_role="student",
        message="What should we fix before this week's mentor review?",
        workflow="progress_review",
        context={
            "verified_db": {
                "group": {"name": "VisionNav", "status": "active", "member_count": 2, "mentor": {"name": "Prof. Mehta"}},
                "topics": [{"title": "Indoor AR Wayfinding", "status": "approved"}],
                "logbooks_summary": {"total_submitted": 2, "approved_count": 1, "feedback_count": 1},
                "deadlines": {"overdue_weeks": [{"week_number": 3}]},
            },
            "evidence_manifest": [
                {"id": "db-group-1", "title": "Group VisionNav", "detail": "Mentor Prof. Mehta"},
                {"id": "db-deadline-w3", "title": "Overdue Week 3", "detail": "Submission missing"},
            ],
            "missing_information": ["Missing test report"],
        },
    )
    resp = asyncio.run(agent_team_service.execute_assistant_chat(req))
    assert resp.model_mode == "deterministic_checks"
    assert "VisionNav" in resp.reply
    assert "Week 3" in resp.reply
    assert len(resp.citations) >= 1
    assert any("week 3" in a.title.lower() for a in resp.proposed_actions)


def test_llm_circuit_breaker_and_fallback_model_rotation(monkeypatch):
    llm_service.reset_circuit_breaker()
    monkeypatch.setenv("LLM_PROVIDER", "openai")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test-fake")
    monkeypatch.setenv("OPENAI_MODEL", "primary-model")
    monkeypatch.setenv("OPENAI_FALLBACK_MODEL", "secondary-model")
    monkeypatch.setenv("OPENAI_MAX_RETRIES", "0")
    monkeypatch.setenv("LLM_CIRCUIT_THRESHOLD", "2")
    monkeypatch.setattr(llm_service, "OPENAI_AVAILABLE", True)

    calls = []

    class FakeCompletions:
        async def create(self, **kwargs):
            calls.append(kwargs["model"])
            if kwargs["model"] == "primary-model":
                raise RuntimeError("primary overloaded")
            return type(
                "Resp",
                (),
                {
                    "choices": [type("Choice", (), {"message": type("Msg", (), {"content": json.dumps({"summary": "ok"})})()})()],
                    "usage": type("Usage", (), {"prompt_tokens": 10, "completion_tokens": 5, "total_tokens": 15})(),
                },
            )()

    class FakeClient:
        chat = type("Chat", (), {"completions": FakeCompletions()})()

    monkeypatch.setattr(llm_service, "_build_client", lambda _key: FakeClient())
    res = asyncio.run(llm_service.generate_structured_response("prompt", {"type": "object"}))
    assert res is not None
    assert res["summary"] == "ok"
    assert calls == ["primary-model", "secondary-model"]

    # Now make all models fail twice to open the circuit breaker
    class FailingCompletions:
        async def create(self, **kwargs):
            raise RuntimeError("upstream down")

    monkeypatch.setattr(llm_service, "_build_client", lambda _key: type("C", (), {"chat": type("Ch", (), {"completions": FailingCompletions()})()})())
    assert asyncio.run(llm_service.generate_structured_response("p1", {"type": "object"})) is None
    assert asyncio.run(llm_service.generate_structured_response("p2", {"type": "object"})) is None
    status = llm_service.get_provider_status()
    assert status["circuit_state"] == "open"
    assert status["mode"] == "deterministic_checks"
    llm_service.reset_circuit_breaker()


def test_agent_runtime_endpoints_with_asgi_transport(monkeypatch):
    async def run_http():
        monkeypatch.setenv("RENDER_GIT_COMMIT", "b" * 40)
        monkeypatch.setattr("app.dependencies.AI_INTERNAL_SECRET", "secret-token-32-chars-minimum-ok")
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            health = await client.get("/api/ai/health")
            assert health.status_code == 200
            assert health.json()["revision"] == "b" * 40
            assert "provider_status" in health.json()

            unauth = await client.post("/api/ai/agent-team/chat", json={"message": "hello"})
            assert unauth.status_code in (401, 403, 500)

            authed = await client.post(
                "/api/ai/agent-team/chat",
                headers={"X-Internal-Token": "secret-token-32-chars-minimum-ok"},
                json={"message": "Summarize risks", "user_role": "mentor", "context": {}},
            )
            assert authed.status_code == 200
            body = authed.json()
            assert body["model_mode"] == "deterministic_checks"
            assert "reply" in body

    asyncio.run(run_http())
