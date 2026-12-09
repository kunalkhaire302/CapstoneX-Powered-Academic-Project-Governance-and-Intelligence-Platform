"""Private, stateless academic inference entry point for the public demo host."""
import asyncio
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from app import demo_budget
from app.routers import agent_team, nlp, plagiarism, problem_recommend, recommend, reports, risk, team, teams
from app.services.llm_service import get_provider_status
from app.services.vector_store import initialize_vector_store

active = set()


@asynccontextmanager
async def lifespan(app):
    if len(os.environ.get("DEMO_AI_SIGNING_SECRET", "")) < 32:
        raise RuntimeError("A dedicated demo signing key is required")
    initialize_vector_store()
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def authorize(request: Request, call_next):
    if request.url.path == "/api/ai/health":
        return await call_next(request)
    try:
        ticket = demo_budget.verify_ticket(request.headers.get("X-Internal-Token", ""))
    except (ValueError, KeyError):
        return JSONResponse({"error": "Invalid demo AI session"}, status_code=403)
    if ticket[0] in active:
        return JSONResponse({"error": "Analysis already in progress"}, status_code=429)
    active.add(ticket[0])
    token = demo_budget.visit.set(ticket)
    try:
        return await asyncio.wait_for(call_next(request), timeout=45)
    finally:
        demo_budget.visit.reset(token)
        active.discard(ticket[0])


@app.get("/api/ai/health")
async def health():
    info = get_provider_status()
    return {"status": "healthy", "service": "capstonex-demo-ai", "mode": info["mode"], "provider": info["provider"]}


@app.get("/api/ai/health/detailed")
async def detailed_health():
    from app.services.vector_store import get_total_projects
    from app.services.embedding_service import get_embedding_backend
    return {**await health(), "models": {"embedding_model": get_embedding_backend(),
            "vector_store_projects": get_total_projects(), "risk_model": "See individual assessment method"},
            "infrastructure": {"database": "Sandbox records retrieved by the backend", "cache": "Disabled"}}


for router in [
    agent_team.router, problem_recommend.router, recommend.router, risk.router, team.router,
    teams.router, nlp.feedback_router, plagiarism.router, reports.router,
]:
    app.include_router(router, prefix="/api/ai")
