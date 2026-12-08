# AI Governance

CapstoneX AI output is advisory. Official grades, approvals, mentor allocation, and academic decisions require authorized human action.

## Enforced principles

- Protected AI operations pass through Express authorization and project access checks.
- Backend-to-FastAPI calls use an internal token.
- Agent context is bounded and sanitized for prompt-injection patterns.
- Specialist findings retain references to supplied evidence. The review screen reports citation coverage and completion. Model confidence remains unset without calibration data.
- AI Team runs/tasks/approvals are persisted and auditable.
- Deterministic fallback is labelled and requires faculty review. The [release report](GOVERNANCE_RELEASE.md) records the offline tests and the retrieval evaluation protocol.

## Open governance work

Complete a privacy impact assessment, retention policy, bias/error review, model/data inventory ownership, incident escalation, user appeal process, and production monitoring. Never promote heuristic or fallback results as verified facts.
