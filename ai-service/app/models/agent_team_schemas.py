from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


WorkflowKey = Literal[
    "proposal_review",
    "progress_review",
    "technical_review",
    "complete_health_review",
    "project_planning",
    "milestone_planning",
    "risk_analysis",
    "requirements_analysis",
    "documentation_review",
    "research_novelty_review",
    "architecture_review",
    "weekly_logbook_analysis",
    "mentor_feedback_drafting",
    "review_preparation",
    "final_submission_readiness",
    "rubric_coverage_review",
    "quick_assistant",
]


class AgentTeamRequest(BaseModel):
    run_id: Optional[str] = None
    project_id: Optional[str] = None
    workflow: WorkflowKey = "proposal_review"
    objective: str = Field(min_length=5, max_length=4000)
    context: Dict[str, Any] = Field(default_factory=dict)
    constraints: List[str] = Field(default_factory=list)
    selected_agents: List[str] = Field(default_factory=list)
    max_revisions: int = Field(default=1, ge=0, le=2)


class Evidence(BaseModel):
    id: str
    type: Literal["project_context", "provided_source", "derived_check", "missing_evidence"]
    title: str
    detail: str
    source_url: Optional[str] = None
    record_type: Optional[str] = None
    record_id: Optional[str] = None


class Finding(BaseModel):
    title: str
    detail: str
    severity: Literal["low", "medium", "high", "critical"] = "medium"
    evidence_ids: List[str] = Field(default_factory=list)


class ActionProposal(BaseModel):
    title: str
    reason: str
    priority: Literal["low", "medium", "high", "critical"] = "medium"
    action_type: str = "recommendation"
    responsible_role: Literal["student", "mentor", "admin"] = "student"
    expected_outcome: Optional[str] = None
    requires_approval: bool = False
    payload: Dict[str, Any] = Field(default_factory=dict)
    evidence_ids: List[str] = Field(default_factory=list)


class WorkerResult(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    agent: str
    role: str
    status: Literal["completed", "failed", "skipped"] = "completed"
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    summary: str
    findings: List[Finding] = Field(default_factory=list)
    recommendations: List[str] = Field(default_factory=list)
    proposed_actions: List[ActionProposal] = Field(default_factory=list)
    evidence: List[Evidence] = Field(default_factory=list)
    missing_evidence: List[str] = Field(default_factory=list)
    requires_human_review: bool = True
    model_source: Literal["llm", "deterministic_fallback"] = "deterministic_fallback"
    usage: Dict[str, int] = Field(default_factory=dict)
    latency_ms: int = 0
    error: Optional[str] = None


class QualityReport(BaseModel):
    passed: bool
    score: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    evidence_coverage: float = Field(ge=0.0, le=1.0)
    issues: List[str] = Field(default_factory=list)
    revision_count: int = 0
    requires_revision: bool = False


class FinalReport(BaseModel):
    executive_summary: str
    decision: str
    strengths: List[str] = Field(default_factory=list)
    risks: List[str] = Field(default_factory=list)
    prioritized_actions: List[str] = Field(default_factory=list)
    recommended_actions: List[ActionProposal] = Field(default_factory=list)
    needs_attention: List[str] = Field(default_factory=list)
    missing_evidence: List[str] = Field(default_factory=list)
    evidence_ids: List[str] = Field(default_factory=list)
    human_review_notes: str = "Final approval and execution decisions remain with the human mentor/admin."


class AgentTeamResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    status: Literal["completed", "failed"] = "completed"
    run_id: Optional[str] = None
    workflow: str
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    requires_human_approval: bool = True
    model_mode: Literal["model_backed", "deterministic_checks", "partial"] = "deterministic_checks"
    plan: List[str] = Field(default_factory=list)
    tasks: List[WorkerResult] = Field(default_factory=list)
    quality: QualityReport
    final_report: FinalReport
    usage: Dict[str, int] = Field(default_factory=dict)
    estimated_cost: float = 0.0
    error: Optional[str] = None


class ChatMessageInput(BaseModel):
    role: Literal["user", "assistant", "system"] = "user"
    content: str = Field(min_length=1, max_length=4000)


class AssistantChatRequest(BaseModel):
    project_id: Optional[str] = None
    user_role: Literal["student", "mentor", "admin"] = "student"
    message: str = Field(min_length=1, max_length=4000)
    workflow: WorkflowKey = "quick_assistant"
    context: Dict[str, Any] = Field(default_factory=dict)
    history: List[ChatMessageInput] = Field(default_factory=list)


class AssistantChatResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    reply: str
    workflow_used: str
    model_mode: Literal["model_backed", "deterministic_checks"] = "deterministic_checks"
    citations: List[Dict[str, Any]] = Field(default_factory=list)
    missing_information: List[str] = Field(default_factory=list)
    proposed_actions: List[ActionProposal] = Field(default_factory=list)
    usage: Dict[str, int] = Field(default_factory=dict)
