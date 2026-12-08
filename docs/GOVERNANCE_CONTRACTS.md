# CapstoneX contract inventory

Baseline static inventory of the web pages, shared components, Express handlers and Python routers in this checkout. Paths and verbs below are source expressions. Runtime gates and their coverage appear in GOVERNANCE_RELEASE.md.

## Governance workflows added after the baseline

Routes below use the Express `/api` prefix. G denotes the signed-session PostgreSQL suite in `backend/__tests__/governance.integration.test.js`. B denotes Chromium in `backend/src/scripts/verifyWorkspace.js`. Each row describes the capability exercised. UI coverage for an action is narrower than API and database coverage.

| UI and action | HTTP contract | Authority and persisted operation | Verification |
|---|---|---|---|
| Account settings edits name and bio | GET /auth/profile, PUT /users/profile | Authenticated owner. Validated, persisted user fields and audit field names | G, B after reload |
| Admin academic settings issues invitation, applicant joins from dashboard | POST /academic/invitations, POST /auth/enroll | Registrar issues an email-bound expiring grant in their institution. Student consumes the digest and rotates sessions in one transaction | G, B |
| Admin builds campus, department, program, term and cohort | GET /academic, POST /academic/units | Administrator of owning institution. Typed composite foreign keys in academic_units | G hierarchy and invalid parents, B campus creation |
| Admin enrolls student, sets mentor capacity and weekly deadline | POST /academic/enrollments, PUT /academic/mentors/:id/capacity, PUT /academic/groups/:id/deadlines | Institution-owned users, units and groups. Writes cohort_enrollments, users and logbook_deadlines | G |
| Admin sets the team formation policy | PUT /academic/team-policy | Owning institution settings and transactional audit event. Minimum and capacity are copied into future group records | G isolated policy and snapshot, B settings form |
| Student creates, joins and finalizes team | POST /groups, POST /groups/join, POST /groups/:id/lock | Active institution, compatible cohort, locked roster, accepted leader and snapshotted team minimum to finalize | G, B join/finalize |
| Admin allocates mentor | POST /groups/:id/allocate-mentor | Same-institution active mentor with available capacity. Writes groups.mentor_id | G |
| Admin grants and revokes proposal review, mentor opens inbox | POST /academic/review-assignments, DELETE /academic/review-assignments/:id, GET /topics/review-inbox | Institution-limited grant to a mentor for one unit and descendants. Extends proposal review only. Uses review_assignments, academic_units, groups and topics | G grant, revoke, decision, denial and grade boundary, B grant/revoke |
| Student submits or revises, reviewer approves or returns | POST /topics, PUT /topics/:id/revise, PUT /topics/:id/approve or reject | Accepted students submit to locked group. Primary mentor, delegated reviewer or admin decides. Atomic topic, group and audit writes. Revision queues new analysis | G racing decisions, B submit and approve |
| Three role workspaces display proposals, timeline, deadlines, reviews and grades | GET /groups, GET /groups/:id/workspace | Roster membership, primary mentor or institutional administrator. Reads scoped record, audit events, meetings and released grades | G, B |
| Mentor calendar schedules review | GET /meetings?from=…&to=…, POST /meetings | Mentor, same institution and assigned group. Persists meetings, serializes overlapping bookings | G, B |
| Logbook submission, revision and review | POST /logbooks, PUT /logbooks/:id, PUT /logbooks/:id/submit, POST /logbooks/:id/feedback | Student-owned drafts, assigned mentor feedback, UTC deadline lookup, group and logbook locks | G submission deadline and competition |
| Admin creates rubric version, mentor scores group or member | GET and POST /assessment/rubrics, POST /evaluations | Same institution, current mentor, accepted target, bounded marks. Persists immutable rubric and evaluation score snapshot | G, B |
| Admin releases grade and closes project | POST /assessment/evaluations/:id/publish, POST /assessment/groups/:id/archive | Admin of group institution. Validates project and final result coverage. Creates immutable project_archives record | G, B publication and archival |
| Mentor exports assignment, admin exports institution | GET /export/groups/excel, GET /export/groups/pdf | Tenant and assignment filters on roster. Reads PostgreSQL, streams workbook or negotiates PDF | G contents, B real files |
| Landing and release walkthrough | GET / and /tour assets | Public recording from isolated accounts. No academic database reads | B 390px viewport, video metadata |

## Web application

The call-site column lists direct network calls. Shared components below the page list own additional actions such as profile loading, notifications and AI review.

| Route or shared component | Network calls |
|---|---|
| /forgot-password | `fetch ${apiBaseUrl}/auth/forgot-password` |
| /login | Navigation or local UI |
| /register | `POST /auth/register` |
| /reset-password | `POST /auth/reset-password` |
| /admin/ai-team | Uses AgentTeamWorkspace |
| /admin/analytics | `GET /analytics/system` |
| /admin/audit | `GET /audit-logs` |
| /admin/models | `GET /ai/health/detailed` |
| /admin/notifications | `GET /notifications`, `POST /notifications/broadcast`, `PUT /notifications/read-all` |
| /admin | `GET /export/groups/${type}`, `GET /analytics/system` |
| /admin/risk | `GET /ai/risk-scores`, `GET /groups` |
| /admin/teams | `GET /users`, `POST /ai/teams/form` |
| /admin/topics | `GET /topics`, `PUT /topics/${topic.id}/${action}` |
| /admin/users | `GET /users`, `PUT /users/${editUser.id}`, `DELETE /users/${deleteUser.id}`, `POST /users/admin-create` |
| /mentor/ai-team | Uses AgentTeamWorkspace |
| /mentor/evaluations | `GET /evaluations`, `GET /groups`, `POST /evaluations` |
| /mentor/groups | `GET /groups` |
| /mentor/logbook-review | `GET /logbooks`, `POST /logbooks/${selected.id}/feedback` |
| /mentor/notifications | Uses DashboardLayout, NotificationInbox |
| /mentor | `GET /groups`, `GET /logbooks`, `GET /evaluations` |
| /mentor/reports | `GET /export/groups/${format}` |
| /mentor/risk | `GET /ai/risk-scores` |
| /mentor/schedule | `GET /meetings`, `GET /groups`, `POST /meetings` |
| /student/ai-team | Uses AgentTeamWorkspace |
| /student/groups | `GET /groups`, `POST /groups/join`, `POST /groups` |
| /student/logbook | `GET /logbooks`, `GET /groups`, `POST /logbooks` |
| /student/marks | `GET /evaluations` |
| /student/notifications | Uses DashboardLayout, NotificationInbox |
| /student | Navigation or local UI |
| /student/recommendations | `POST /recommend`, `POST /problem/draft`, `POST /problem/improve` |
| /student/topics | `GET /groups`, `GET /topics?group_id=${myGroup.id}`, `POST /topics` |
| / | Navigation or local UI |
| `frontend/components/agent-team/AgentTeamWorkspace.tsx` (modularized with `ProjectContextPanel`, `ProjectOverviewTab`, `AIChatTab`, `WorkflowsTab`, `ActionCenterTab`, `HistoryAndMemoryTab`) | `GET /groups`, `GET /agent-team/catalog`, `GET /agent-team/status?detailed=1`, `GET /agent-team/projects/:groupId/context`, `GET /agent-team/runs`, `POST /agent-team/runs`, `GET /agent-team/runs/:id`, `GET /agent-team/runs/:id/stream`, `GET /agent-team/runs/:id/export`, `POST /agent-team/runs/:id/cancel`, `POST /agent-team/runs/:id/retry`, `POST /agent-team/runs/:id/review`, `POST /agent-team/assistant/chat`, `GET /agent-team/conversations`, `GET /agent-team/actions`, `POST /agent-team/actions/:id/transition`, `GET/PUT/DELETE /agent-team/memory`, `POST /agent-team/alerts/:id/acknowledge`, `GET /agent-team/diagnostics` |
| frontend/components/layout/DashboardLayout.tsx | `GET /auth/profile` |
| frontend/components/layout/Sidebar.tsx | `POST /auth/logout` |
| frontend/components/layout/Topbar.tsx | `POST /auth/logout` |
| frontend/components/notifications/NotificationInbox.tsx | `GET /notifications`, `PUT /notifications/${id}/read`, `PUT /notifications/read-all` |
| frontend/components/ui/SettingsModal.tsx | `PUT /users/profile` |
| frontend/lib/api.ts | `POST /auth/refresh` |

## Express API

Mounts come from backend/src/app.js. Role checks below are route guards. Ownership checks, transaction scopes and conditional updates live in the named handlers. Operations are extracted from the handler body and omit service-internal calls.

| HTTP contract | Authentication and role guard | Handler | Direct persistence calls |
|---|---|---|
| `GET /api/agent-team/catalog` | authenticated | agentTeamController.getCatalog | Returns AGENT_CATALOG, WORKFLOW_CATALOG, tool catalog |
| `GET /api/agent-team/status` | authenticated | agentTeamController.getStatus | Readiness and optional provider diagnostics (`detailed=1`) |
| `GET /api/agent-team/diagnostics` | admin | agentTeamController.getDiagnostics | AgentRun, AIToolExecution aggregated operational metrics |
| `GET /api/agent-team/projects/:groupId/context` | authenticated (group-scoped) | agentTeamController.getProjectContext | Reads verified DB records, syncs `ai_proactive_alerts` |
| `POST /api/agent-team/assistant/chat` | authenticated (group-scoped) | agentTeamController.assistantChat | AIConversation, AIConversationMessage, grounded FastAPI/fallback chat |
| `GET /api/agent-team/conversations`, `GET /api/agent-team/conversations/:id` | authenticated (owner + group-scoped) | agentTeamController.listConversations / getConversation | AIConversation, AIConversationMessage |
| `GET /api/agent-team/actions`, `POST /api/agent-team/actions/:id/transition` | authenticated (faculty gate on approve_and_execute/reject) | agentTeamController.listActions / transitionAction | AIActionProposal, `aiToolRegistry` transactional writes, AuditLog, stale check |
| `GET /api/agent-team/memory`, `PUT/DELETE /api/agent-team/memory/:id` | authenticated (group-scoped) | agentTeamController.listMemory / updateMemory / deleteMemory | ProjectIntelligenceMemory |
| `POST /api/agent-team/alerts/:id/acknowledge` | authenticated (group-scoped) | agentTeamController.acknowledgeAlert | AIProactiveAlert cooldown acknowledgement |
| `GET /api/agent-team/runs` | authenticated | agentTeamController.listRuns | AgentRun, Group, GroupMember (`accepted`/`active`) |
| `POST /api/agent-team/runs` | authenticated | agentTeamController.createRun | AgentRun, AgentTask, `idempotency_key`, per-project cap |
| `GET /api/agent-team/runs/:id`, `GET /api/agent-team/runs/:id/stream` | authenticated | agentTeamController.getRun / streamRun | AgentRun, AgentExecutionEvent SSE stream |
| `GET /api/agent-team/runs/:id/export` | authenticated | agentTeamController.exportRunReport | Exports verified Markdown / RFC 4180 CSV / JSON |
| `POST /api/agent-team/runs/:id/cancel` | authenticated | agentTeamController.cancelRun | AgentTask.update, run.update, AgentExecutionEvent |
| `POST /api/agent-team/runs/:id/retry` | authenticated | agentTeamController.retryRun | AgentTask.update, run.update, AgentExecutionEvent |
| `POST /api/agent-team/runs/:id/review` | mentor, admin | agentTeamController.reviewRun | AgentApproval.create, run.update, stale check |
| `GET /api/ai/health/detailed` | authenticated | aiController.checkDetailedHealth | See handler and service |
| `POST /api/ai/recommend` | student | aiController.getRecommendations | AiReport.create |
| `POST /api/ai/problem/analyze` | student, mentor | aiController.analyzeProblemStatement | AiReport.create |
| `POST /api/ai/plagiarism/check` | mentor, admin | aiRoutes.inline | See handler and service |
| `POST /api/ai/risk-score` | mentor, admin | aiController.getRiskScore | Group.findOne, RiskScore.create |
| `GET /api/ai/risk-scores` | mentor, admin | aiController.listRiskScores | Group.findAll, RiskScore.findAll |
| `POST /api/ai/feedback/analyze` | mentor | aiController.analyzeFeedback | AiReport.create |
| `POST /api/ai/teams/form` | admin | aiRoutes.inline | See handler and service |
| `POST /api/ai/reports/department/pdf` | admin | aiController.generateDepartmentReport | See handler and service |
| `POST /api/ai/reports/accreditation` | admin | aiController.generateAccreditationReport | See handler and service |
| `GET /api/ai/risk/center`, `GET /api/ai/risk/groups/:groupId` | mentor, admin | riskController.listCenter / getGroupDetail | Group, RiskScore, RiskIntervention, deterministic indicator breakdown |
| `POST /api/ai/risk/groups/:groupId/assess` | mentor, admin | riskController.refreshAssessment | Persists RiskScore with monotonic index, `model_version`, and `context_version` |
| `POST /api/ai/risk/interventions`, `PATCH /api/ai/risk/interventions/:id` | mentor, admin | riskController.createIntervention / updateIntervention | RiskIntervention, AuditLog |
| `GET /api/ai/teams/overview`, `GET /api/ai/teams/roster` | admin | teamFormationController.overview / roster | Eligible active students, `teamPolicy`, server pagination (>50) |
| `GET/POST /api/ai/teams/drafts`, `GET/PUT /api/ai/teams/drafts/:id`, `POST /api/ai/teams/drafts/:id/finalize`, `GET /api/ai/teams/drafts/:id/export` | admin | teamFormationController.* | TeamFormationDraft, transactional `Group` + `GroupMember` creation, AuditLog, safe CSV |
| `GET /api/analytics/system` | admin | analyticsController.getSystemAnalytics | Filtered aggregations + `metricDictionary` + null missing rates |
| `GET /api/analytics/department` | mentor, admin | analyticsController.getDepartmentAnalytics | Group.findAll |
| `GET /api/audit-logs`, `GET /api/audit-logs/export` | admin | auditLogController.listAuditLogs / exportAuditLogs | Scoped summary counts across dataset, redacted metadata, formula-safe CSV |
| `GET /api/student/advisor-context`, `POST /api/student/advisor/discover`, `DELETE /api/problem/draft/:id`, `POST /api/problem/:id/convert-proposal` | student | recommendationController.* | User, Group, GroupMember, ProblemStatement, Recommendation, RecommendationHistory, Topic |
| `POST /api/auth/register` | public | authController.register | User.create, User.findOne |
| `POST /api/auth/admin/register` | admin | authController.register | User.create, User.findOne |
| `POST /api/auth/login` | public | authController.login | User.create, User.findOne, user.update |
| `POST /api/auth/refresh` | public | authController.refreshToken | User.findByPk |
| `POST /api/auth/forgot-password` | public | authController.forgotPassword | PasswordResetToken.create, PasswordResetToken.update, User.findOne |
| `POST /api/auth/reset-password` | public | authController.resetPassword | PasswordResetToken.findOne, PasswordResetToken.update, User.findByPk, user.update |
| `GET /api/auth/profile` | authenticated | authController.getProfile | User.findByPk |
| `POST /api/auth/logout` | authenticated | authController.logout | User.update |
| `POST /api/evaluations` | mentor | evaluationController.createEvaluation | Evaluation.create, Group.findOne, GroupMember.findOne |
| `GET /api/evaluations` | authenticated | evaluationController.listEvaluations | Evaluation.findAndCountAll |
| `PUT /api/evaluations/:id` | mentor | evaluationController.updateEvaluation | Evaluation.findByPk, Group.findOne, evaluation.update |
| `GET /api/export/groups/pdf` | mentor, admin | exportController.exportGroupsPDF | See handler and service |
| `GET /api/export/groups/excel` | mentor, admin | exportController.exportGroupsExcel | See handler and service |
| `POST /api/groups` | student, admin, mentor | groupController.createGroup | Group.create, GroupMember.create |
| `POST /api/groups/join` | student | groupController.joinGroup | See handler and service |
| `POST /api/groups/:id/invite` | student, admin | groupController.inviteMember | GroupMember.findOne |
| `POST /api/groups/invitations/:invite_id/respond` | student | groupController.respondToInvite | GroupMember.findOne, invitation.update |
| `POST /api/groups/:id/lock` | student, admin | groupController.lockGroup | GroupMember.count, GroupMember.findOne, GroupMember.update, target.update |
| `POST /api/groups/:id/allocate-mentor` | admin | groupController.allocateMentor | Group.findOne, User.findOne, group.update |
| `GET /api/groups` | authenticated | groupController.listGroups | Group.findAndCountAll, GroupMember.findAll |
| `GET /api/groups/:id` | authenticated | groupController.getGroup | Group.findOne |
| `PUT /api/groups/:id` | admin, mentor | groupController.updateGroup | Group.findOne, User.findOne, group.update |
| `POST /api/logbooks` | student | logbookController.createLogbook | GroupMember.findOne, Logbook.create |
| `GET /api/logbooks` | authenticated | logbookController.listLogbooks | Group.findAll, Logbook.findAndCountAll |
| `PUT /api/logbooks/:id` | student | logbookController.updateLogbook | Logbook.findByPk, logbook.update |
| `PUT /api/logbooks/:id/submit` | student | logbookController.submitLogbook | Logbook.findByPk, logbook.update |
| `POST /api/logbooks/:id/feedback` | mentor | logbookController.addFeedback | Group.findByPk, Logbook.findByPk, LogbookFeedback.create, logbook.update |
| `GET /api/meetings` | mentor | meetingRoutes.inline | Meeting.findAll |
| `POST /api/meetings` | mentor | meetingRoutes.inline | Group.findOne, Meeting.create, User.findByPk |
| `GET /api/notifications` | authenticated | notificationController.listNotifications | Notification.count, Notification.findAndCountAll |
| `PUT /api/notifications/:id/read` | authenticated | notificationController.markAsRead | Notification.findByPk, notification.update |
| `PUT /api/notifications/read-all` | authenticated | notificationController.markAllAsRead | Notification.update |
| `POST /api/notifications/broadcast` | admin | notificationController.broadcast | Notification.bulkCreate, User.findAll |
| `POST /api/recommend` | student | recommendationController.analyzeProblem | GroupMember.findOne, ProblemStatement.create, ProblemStatement.findOne, Recommendation.create, Recommendation.findOne, RecommendationHistory.create, existingRec.update, problemStmt.update |
| `POST /api/problem/analyze` | student | recommendationController.analyzeProblem | GroupMember.findOne, ProblemStatement.create, ProblemStatement.findOne, Recommendation.create, Recommendation.findOne, RecommendationHistory.create, existingRec.update, problemStmt.update |
| `POST /api/problem/rescore` | student | recommendationController.rescoreProblem | See handler and service |
| `POST /api/problem/improve` | student | recommendationController.improveProblem | RecommendationHistory.create |
| `POST /api/problem/draft` | student | recommendationRoutes.inline | See handler and service |
| `GET /api/problem/similar/:id` | student, mentor | recommendationController.getProblemSimilar | Recommendation.findOne |
| `GET /api/recommendation/:id` | student, mentor | recommendationController.getRecommendation | Recommendation.findOne |
| `GET /api/student/recommendations` | student | recommendationController.getStudentRecommendations | Recommendation.findAll |
| `POST /api/topics` | student | topicController.submitTopic | GroupMember.findOne, Topic.bulkCreate, Topic.count, group.update |
| `GET /api/topics` | authenticated | topicController.listTopics | GroupMember.findAll, Topic.findAndCountAll |
| `PUT /api/topics/:id/approve` | mentor, admin | topicController.approveTopic | Topic.findByPk, Topic.update, group.update, row.update |
| `PUT /api/topics/:id/reject` | mentor, admin | topicController.rejectTopic | Topic.findByPk, Topic.update, group.update, row.update |
| `GET /api/users/dashboard/student` | student | dashboardController.getStudentDashboard | Evaluation.count, Evaluation.findAll, GroupMember.count, Logbook.count, Notification.findAll |
| `PUT /api/users/profile` | authenticated | userController.updateProfile | User.findByPk, user.update |
| `GET /api/users` | admin, mentor | userController.listUsers | User.findAndCountAll |
| `GET /api/users/:id` | authenticated | userController.getUser | User.findOne |
| `POST /api/users/admin-create` | admin | userController.adminCreateUser | User.create, User.findOne |
| `PUT /api/users/:id` | admin | userController.updateUser | User.findOne, user.update |
| `DELETE /api/users/:id` | admin | userController.deleteUser | User.findOne, user.update |
| `POST /api/users/bulk-import` | admin | userController.bulkImport | User.create, User.findOne |

## FastAPI registrations

| Router source | Endpoint declarations |
|---|---|
| ai-service/app/agent_main.py | `GET /api/ai/health` |
| ai-service/app/main.py | `GET /api/ai/health`, `GET /api/ai/health/detailed` |
| ai-service/app/routers/agent_team.py | `POST /agent-team/execute` |
| ai-service/app/routers/feedback.py | `POST /generate-feedback` |
| ai-service/app/routers/plagiarism.py | `POST /plagiarism/check`, `POST /plagiarism/quick-check` |
| ai-service/app/routers/problem_recommend.py | `POST /problem/analyze`, `GET /problem/similar/{project_id}`, `POST /problem/improve`, `POST /problem/rescore` |
| ai-service/app/routers/recommend.py | `POST /recommend` |
| ai-service/app/routers/reports.py | `POST /reports/department/pdf`, `POST /reports/accreditation` |
| ai-service/app/routers/risk.py | `POST /risk-score` |
| ai-service/app/routers/team.py | `POST /teams/form` |
| ai-service/app/routers/teams.py | `POST /form-teams` |

## Data and operations

Sequelize models in backend/src/models/index.js include institutions, users, groups, group_members, topics, logbooks, logbook_feedback, evaluations, notifications, audit_logs, ai_reports, risk_scores, meetings, password_reset_tokens, problem_statements, recommendations, previous_projects, recommendation_history, model_registry, experiment_logs, plagiarism_reports, model_training_runs, feature_store, ai_notifications, project_embeddings, semester_snapshots, agent_runs, agent_tasks, agent_approvals.

Tracked deployment definitions and configuration samples include `docker-compose.yml`, `render.blueprint.example.yaml`, `firebase.json`, `.firebaserc`, `.env.example`, `frontend/.env.local.example`, `backend/Dockerfile`, `frontend/Dockerfile`, `ai-service/Dockerfile`, `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `.github/workflows/retrain.yml`.

The Express application imports the active controllers. The *_backup.js files and models_backup.js are outside the mounted API. The TypeScript client creates an authenticated Axios instance in frontend/lib/api.ts. The login page also uses fetch directly.

## Test evidence index

- `ai-service/test_agent_benchmark.py` test_all_specialists_degrade_without_fabricating_approval
- `ai-service/test_agent_runtime.py` test_health_is_public, test_execute_requires_internal_token
- `ai-service/test_agent_team.py` test_agent_team_returns_guarded_fallback_without_llm, test_context_sanitizer_removes_embedded_instructions
- `ai-service/test_embedding_fallback.py` test_hashing_embeddings_are_deterministic
- `ai-service/test_pipeline.py` test_all
- `backend/__tests__/agentRetry.test.js` AI Team automatic retry classification, does not retry a permanent request error
- `backend/__tests__/agentServiceReadiness.test.js` AI Team service readiness, rejects localhost AI URLs in production without making a request, reports a healthy deployed AI service
- `backend/__tests__/agentTeamService.test.js` agent team catalog, defaults to all nine governed agents, drops unknown agents and preserves catalog order
- `backend/__tests__/aiHealth.test.js` AI health gateway, reports the focused runtime when detailed health is unavailable, uses the dedicated model runtime when configured
- `backend/__tests__/auth.test.js` Auth Middleware, should return 401 if no auth header provided, should return 401 if token is expired, should call next if valid JWT token is provided
- `backend/__tests__/governance.integration.test.js` one active membership and two seats hold under concurrent creation and joins, competing submissions and approvals commit one result without an inference server, reports scope the workbook and the PDF definition to authorized groups, marks require a current assignment, accepted student and bounded score, deactivation, reactivation and logout invalidate older local credentials
- `backend/__tests__/loginLimiter.test.js` blocks repeated failed login attempts with a retry header, blocks repeated password recovery attempts
- `backend/__tests__/passwordResetTransaction.test.js` password reset transaction, locks and consumes the reset token with the password update
- `backend/__tests__/projectContracts.test.js` project request contracts, rejects malformed join codes, preserves the topic array consumed by the controller
- `backend/__tests__/uploadValidation.test.js` Upload Validation Middleware, should call next if no file is uploaded, should reject invalid magic numbers for pdf, should accept valid magic numbers for pdf
- `frontend/tests/recovery_notifications.py` 
