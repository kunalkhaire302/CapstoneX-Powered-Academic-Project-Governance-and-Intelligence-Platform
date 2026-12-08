# AI Governance

CapstoneX AI output is advisory. Official grades, approvals, mentor allocation, and academic decisions require authorized human action.

## Enforced principles

- Protected AI operations pass through Express authorization, institution scoping, and group access checks (`backend/src/services/agentTeamService.js`, `backend/src/services/aiToolRegistry.js`).
- Backend-to-FastAPI calls use an internal token (`X-Internal-Token`).
- Agent context is retrieved directly from verified PostgreSQL records (`backend/src/services/projectContextService.js`), tagged cleanly as `verified_db` vs `user_supplied` vs `missing_information`, version-hashed (`context_version`), and sanitized for prompt-injection patterns.
- All 9 specialist roles (`head_agent`, `project_analyst`, `technical_reviewer`, `research_agent`, `documentation_agent`, `progress_monitor`, `recommendation_agent`, `communication_agent`, `quality_auditor`) preserve strict evidence-ID citation invariants (`evidence_ids <= known_evidence_ids`) and withhold uncalibrated numeric confidence or quality pass scores in `deterministic_checks` mode.
- Typed tool invocations (`aiToolRegistry`) verify caller RBAC roles independently, execute state-changing writes inside Sequelize transactions (`Notification`, `Meeting`, `LogbookFeedback`, `ProjectIntelligenceMemory`, `AuditLog`), log inputs/outputs to `ai_tool_executions`, and reject consequential approvals with `409 STALE_CONTEXT_APPROVAL` when `context_version` has changed.
- Durable agent runs use `claim_token`, `lease_expires_at`, periodic heartbeats, cancellation fencing, `idempotency_key` deduplication, per-project concurrency caps, and stage timeline logging (`agent_execution_events`).
- LLM wrapper (`ai-service/app/services/llm_service.py`) uses jittered backoff, fallback model rotation (`OPENAI_FALLBACK_MODEL`), and a consecutive-failure circuit breaker returning cleanly to deterministic project checks without masking errors.
- AI Team runs, tasks, execution events, conversations, action proposals, project memory, proactive alerts, tool logs, and approvals are persisted in PostgreSQL and auditable.
- Synthetic scenario verification lives in `ai-service/evaluate_ai_team.py` and `ai-service/data/eval_scenarios.json` (`test_agent_team_3.py`, `backend/__tests__/agentTeam3.test.js`); the [release report](GOVERNANCE_RELEASE.md) documents observed test boundaries and remaining open governance work.

## Open governance work

Complete a formal privacy impact assessment, retention policy, bias/error review on faculty-labeled university cohorts, model/data inventory ownership, incident escalation, user appeal process, and live hosted monitoring before promoting AI workflows to autonomous institutional decisions. Never promote heuristic or deterministic fallback checks as verified human academic judgments.
