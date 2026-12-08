from fastapi import APIRouter

from app.models.agent_team_schemas import (
    AgentTeamRequest,
    AgentTeamResponse,
    AssistantChatRequest,
    AssistantChatResponse,
)
from app.services.agent_team_service import execute_agent_team, execute_assistant_chat
from app.services.llm_service import get_provider_status

router = APIRouter()


@router.post("/agent-team/execute", response_model=AgentTeamResponse)
async def run_agent_team(request: AgentTeamRequest) -> AgentTeamResponse:
    """Execute the guarded hierarchical agent workflow for one project."""
    return await execute_agent_team(request)


@router.post("/agent-team/chat", response_model=AssistantChatResponse)
async def run_agent_chat(request: AssistantChatRequest) -> AssistantChatResponse:
    """Handle one contextual project partner chat turn."""
    return await execute_assistant_chat(request)


@router.get("/agent-team/provider-status")
async def agent_provider_status() -> dict:
    """Expose non-sensitive AI provider diagnostics."""
    return get_provider_status()
