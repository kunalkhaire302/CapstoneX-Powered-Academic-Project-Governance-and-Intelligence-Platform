# Governance release decision · 8 December 2026

**Hold university production rollout.** The local implementation has exercised multi-institution governance against a real PostgreSQL database and a built Next.js application. The backend coverage command exits unsuccessfully. Hosted staging, production-scale capacity, model quality on representative university data and operational recovery targets still require evidence.

## Review branches

| Branch | Scope |
|---|---|
| `codex/governance-audit` at `bd8e094` | Source inventory, frozen migration baseline and bootstrap |
| `codex/governance-controls` at `e5981ee` | Scoped academic contracts, concurrent writes, session handling, async analysis and initial authenticated gates |
| `codex/university-governance` at `4b16aae` | Academic structure, enrollment, deadlines, capacity, assessment records and project workspaces |
| `codex/governance-release-gates` | Review delegation, registrar invitations, archival protections, real browser journeys, observability, release workflow and portfolio |

Each branch includes the preceding branch. To inspect the complete file manifest, run `git diff --name-status 03e6542..codex/governance-release-gates`. For the last increment, replace `03e6542` with `4b16aae`.

## Release gates

| Check | Local result | Boundary |
|---|---|---|
| Backend lint | Passed | ESLint on backend/src |
| Frontend lint | Passed with 51 warnings and zero errors | Remaining hook and pre-existing presentation diagnostics need review |
| Type checking and build | Standalone TypeScript check passed. Next.js 16.3.5 compiled the production frontend, checked TypeScript and generated 41 static pages | No hosted build or deployment |
| Migration | Fresh PostgreSQL schema, latest migration undone then reapplied, populated database bootstrapped again | Baseline rollback requires restoring a backup. Old mixed-ownership installations need a rehearsal on a protected copy |
| Backend integration and coverage | 38 tests passed in 10 suites, including 13 signed-session PostgreSQL scenarios. Statements 58.49%, branches 40.53%, functions 54.78%, lines 61.65% | Coverage thresholds are 75%, 50%, 50%, 80% respectively. Jest exits 1 |
| AI service | 12 offline Python tests passed with four warnings, including pipeline and runtime contract tests | Local Python 3.12 required an isolated dependency overlay with NumPy 1.26.4 and httpx 0.27.2. This run does not establish prediction accuracy or provider reliability |
| Authenticated browser | Chromium passed mobile student and desktop mentor/admin journeys, keyboard sign-in, enrollment, team finalization, proposal approval, rubric scoring, publication and archival. Verified downloaded XLSX/PDF bytes | Password authentication and live API/database on localhost |
| Recovery and notification UI | Existing Python Playwright test passed on a 390-pixel viewport against its mock API | Password form, submitted payload, notification read action and overflow. Authenticated institution journeys above use the real API |
| Demo provisioning | Fresh private database, one institution, three successful role logins, zero groups and topics. Second provisioning attempt refused | Docker is absent on the verification host. The full Compose startup remains unverified |
| Backup and recovery | Cold restore into a separate PostgreSQL instance, 37 tables and 1,251 rows matched, including 17 archives and 31 evaluations. Elapsed time 13.82 s | Snapshot includes all migrations through the profile bio column. No hosted PITR, offsite copy or contractual RTO measurement |
| Observability | PostgreSQL integration verifies protected metrics, request ID and traceparent. API logs and AI peer instrumentation emit correlated IDs | Collector retention, live alert routing and paging remain unverified |

Account settings now loads profile details from the authenticated API. The database persists the bio and the UI removes the old role-wide profile cache on access. Browser verification saved a registrar bio, reloaded the application and read it back. The PostgreSQL test checks identity scope, bounds and the audit field list.

## Phase status

| Phase | Changed implementation and evidence | Security consideration and remaining acceptance work |
|---|---|---|
| 1 · Audit | [Contract inventory](GOVERNANCE_CONTRACTS.md), baseline SQL under `backend/src/migrations/sql`, bootstrap and historical index migrations. Static source coverage and the local gates above. | Exercise remaining legacy UI actions and external integrations. Rehearse adoption against a representative pre-migration database and reconcile invalid memberships before applying unique indexes. |
| 2 · Correctness and security | `middleware/auth.js`, `utils/authorization.js`, group, topic, logbook, export and evaluation controllers. Verified real concurrent joins, decisions, submissions, report contents and revocation. | Local role/session coverage is strongest for groups and assessment. Validate live Firebase revocation and all legacy analytics, file and recommendation paths before onboarding a university. |
| 3 · Institutional governance | `routes/academicRoutes.js`, `routes/assessmentRoutes.js`, enrollment invitation controller and migrations. Tested hierarchy, scoped review grants, enrollment, snapshotted team minimum and default capacity, mentor capacity, deadlines, versioned rubrics and publication. | Each user belongs to one institution. Delegated permissions cover proposal review. Multi-institution appointments, broader scoped roles, configurable grading rules and registrar reconciliation remain open. Tenant enforcement uses application predicates plus selected database constraints and triggers. |
| 4 · Project lifecycle | `controllers/workspaceController.js`, `services/proposalReview.js`, `components/dashboard/ProjectWorkspace.tsx`, institutional dashboard gate and review inbox. A browser journey admits a second student, finalizes the team, submits a proposal, approves it, records a mark, publishes and archives the project. The API suite also checks retained records. | Exercise institutional exceptions such as term transfers, grade corrections and retention policy with a registrar. |
| 5 · UI and accessibility | Student groups, proposal forms, mentor calendar, review inbox, academic settings, rubric scoring, project workspace and public landing. Real role sessions exercised keyboard focus, small-screen navigation, downloads, invitations and publication. | Additional breakpoints, screen readers, keyboard-only completion of every dashboard action and error recovery across external services remain open. |
| 6 · AI | `services/topicAnalysis.js`, topic migration, external worker and AI pipeline tests. Proposal writes commit independently of inference. Leases, conditional claims, bounded retries, timeout, model version and evidence are persisted. A controlled HTTP contract test verifies retry after 503 and persistence after success. | Review output reports actual citation coverage. Removed the fixed fallback confidence and composite quality percentage. Manual analysis requires a returned model version and bounded scores, then commits the statement, report and history atomically. Worker contract test values are test fixtures. Authoritative academic status requires a human decision. Collect labeled evaluation data with permission, measure by cohort, and verify hosted models, outage handling and backlog behavior. |
| 7 · Operations | CI and deploy workflows, TLS transport policy, protected Prometheus metrics, Express and FastAPI tracing, alert rules, isolated Compose definition, mixed workload runner and recovery fingerprint script. | Exercise provider-backed staging, exact build revision promotion, encrypted and retained backups, live alerts, traces, failover and sustained workload before release. The deployment workflow passes the tested commit SHA to the Render hooks and waits for each service to report that revision before deploying the frontend. Provider execution remains unverified. [Render deploy hooks](https://render.com/docs/deploy-hooks) and [runtime revision variables](https://render.com/docs/environment-variables). |
| 8 · Portfolio | [Case study and architecture diagrams](GOVERNANCE_CASE_STUDY.md), landing, local screenshot, recorded walkthrough, launcher and guarded demo provisioning. | Demo data consists of isolated account fixtures. Academic records in the video were entered in the local browser run. Containerized startup, hosted portfolio isolation and expiration still need independent verification. |

## Authenticated performance measurements

| Local workload | Requests | Duration and throughput | Client latency |
|---|---:|---|---|
| Browser sessions followed by mixed dashboard and export reads | 108, all HTTP 200 | 0.83 s, 130.9 requests/s | p50 44.9 ms, p95 189.8 ms, p99 205.4 ms |
| Separate mixed academic workload | 324, with 252 HTTP 200 and 72 HTTP 201 | 2.64 s, 122.6 requests/s | p50 60.1 ms, p95 133.5 ms, p99 307.6 ms |

The read run used nine concurrent clients sharing three authenticated sessions. The mixed run authenticated nine distinct users across three new institutions, then performed 144 writes and 180 reads. Students created and submitted weekly logbooks, mentors scheduled meetings and opened review lists, and administrators updated deadlines and retrieved analytics and audit records. Setup and login were excluded from latency measurements. The browser and workload used real PostgreSQL writes and the normal Express middleware.

The initial combined run reached the existing limit of 500 API requests per IP in 15 minutes and received HTTP 429. The final workloads each start a separate local API process so one test's traffic does not consume the next test's allowance. The rate limit is unchanged. A campus behind a shared egress IP and multi-instance rate limiting both need staging tests. These short closed-loop runs do not establish sustained university capacity.

## Findings and regression criteria

Use the named scenarios in `backend/__tests__/governance.integration.test.js` against a disposable local database to reproduce the verification. The following checks exercise the corrected contracts.

| Severity | Location and root cause | Remediation | Reproduction and acceptance |
|---|---|---|---|
| Critical | `controllers/exportController.js`, directory and analytics queries had scope gaps | Scope group and institution queries before serialization | Run the reports scenario. Parse actual Excel bytes as a workbook, check allowed and excluded groups, check PDF scope and verify student denial |
| High | `middleware/auth.js` and account handlers trusted valid tokens beyond account state changes | Load current identity, check activation and session version, rotate on logout and deactivation | Run the deactivation scenario. Previously issued tokens fail even after reactivation |
| High | `controllers/groupController.js` counted roster slots independently of writes | Lock group and student, enforce one active membership and cohort agreement | Run concurrent creation and join scenario. One successful allocation, one conflict, correct persisted count |
| High | `controllers/topicController.js` transitioned topic and group separately and depended on synchronous analysis | Group transaction, unique approval, revision audit and queued analysis | Run competing submissions/approvals with inference absent. Exactly one group selection persists |
| High | `routes/academicRoutes.js` and `services/proposalReview.js` require consistent institutional scope and revocation | Typed scoped grants, group/mentor locks and recursive unit coverage | Grant campus review, verify relevant cohort appears, verify grade workspace is denied, revoke, check decision denied and check foreign admin denial |
| High | `controllers/evaluationController.js` and assessment routes permitted invalid or prematurely visible marks | Validate assignment, target, maximum, rubric and publication state. Database trigger protects published records | Run marks and publication scenarios. Invalid marks fail, unpublished result is hidden, published score persists and becomes immutable |
| High | Unassigned academic accounts lacked an explicit institutional boundary | Require institutional membership for protected workspace routes. Redeem email-bound one-use invitation in a transaction and rotate the session | Replace an invitation, attempt with another account, redeem with the intended student, then verify old session denial and new scoped access |
| Medium | `controllers/logbookController.js` used submission state without serialization, and missing deadlines had ambiguous meaning | Lock group and entry, calculate from persisted UTC deadline, write audit within transaction | Submit twice concurrently after the deadline. One submission is marked late, the other receives a conflict |
| Medium | Migration bootstrap depended on runtime model definitions | Install frozen initial DDL or validate legacy columns before applying tracked migrations | Bootstrap a fresh DB, undo and reapply the latest migration, run again, verify history and application logins |
| Medium | `services/topicAnalysis.js` must survive transient model failure without losing the academic transaction | Persist attempt, due time, claim and versioned evidence | Run analysis worker scenario with local HTTP fixture. First attempt requeues, second completes, proposal decision stays submitted |

## Evaluating recommendation retrieval

`ai-service/evaluate_retrieval.py` computes macro recall and mean reciprocal rank at a specified cutoff. Supply two JSON Lines files with identical, unique query IDs. Judgments contain `query_id` and a faculty-reviewed list of `relevant_project_ids`. Reports contain `query_id`, the recorded `model_version` and the ordered `similar_projects` array from inference. Entries with no returned projects count as misses. Keep the judged queries and corpus version fixed for model comparisons.

Run `python evaluate_retrieval.py --judgments judgments.jsonl --reports reports.jsonl --k 5` from the AI service. Metric arithmetic and incomplete-input rejection have regression tests. No faculty-labeled holdout was supplied, so no recommendation quality estimate is reported.

## Running the local gates

Use a new localhost PostgreSQL database named `gate_…`, with its own database credentials, access and refresh signing secrets, `NODE_ENV=test` and `GOVERNANCE_TEST_DB=1`. All commands below refer to the package containing the named file. The browser harness creates run-specific accounts and academic transactions and leaves the database available for restore verification.

1. In `backend`, install the locked dependencies, run `npm run db:bootstrap`, `npm run lint`, then `npm test -- --runInBand`. Review the exit code as well as assertions.
2. In `frontend`, install the locked dependencies, set `NEXT_PUBLIC_API_URL=http://localhost:55039/api`, then run `npm run lint` and `npm run build`. Run `npx --no-install tsc --noEmit` for a separate TypeScript check.
3. Install Playwright Chromium for the backend's locked version or set `CHROMIUM_PATH`. From `backend`, run `node src/scripts/verifyWorkspace.js`. It starts loopback API and web servers on ports 55039 and 31039 and closes both on exit.
4. From `backend`, run `node src/scripts/loadWorkspace.js` using the same isolated settings. It binds an ephemeral loopback port and exercises nine distinct local sessions.
5. For AI verification, run `python -m pytest` in `ai-service` with the runtime dependencies installed and offline model fallback configured for the offline suite.
6. CI defines a PostgreSQL 15 logical dump/restore drill. The local cold-copy drill used an isolated PostgreSQL 19 beta instance. The comparison checks table names, row counts and sorted row-content digests in read-only transactions. It does not benchmark hosted disaster recovery.


## AI Team 3.0 Verification Increment (9 December 2026)

| Check | Local result | Boundary |
|---|---|---|
| Backend syntax & Jest suite | `node -c` passed across all 9 modified/created AI Team modules; 11 test suites passed (37 tests passed, including `agentTeam3.test.js`), 1 skipped (`governance.integration.test.js` without `GOVERNANCE_TEST_DB=1`) | Live PostgreSQL migration `20261209000000-ai-team-3.js` not executed on this machine (PostgreSQL server and Docker are not installed in this environment); controller/tool unit tests use mocked Sequelize models |
| AI service pytest & synthetic evaluation | 10 tests passed in 1.16s (`test_agent_team.py`, `test_agent_benchmark.py`, `test_agent_team_3.py` with ASGI transport); `evaluate_ai_team.py` passed 4/4 synthetic scenarios (1.0 pass rate, 1.0 evidence coverage) | Pre-existing `test_agent_runtime.py` (`TestClient` with `starlette==0.27.0`/`httpx==0.28.1`) and `pandas`/`numpy` pipeline tests fail on global Python 3.12 dependency versions; synthetic evaluation measures structural invariants only, not real-world LLM accuracy |
| Frontend lint, TypeScript & production build | Zero ESLint errors/warnings across all 8 files in `frontend/components/agent-team/`; `npx tsc --noEmit --incremental false` and `npm run build` compiled 41 static routes with exit code 0 | Local Next.js build verified; live hosted deployment unverified |


## Enterprise Five Modules Upgrade Increment (9 December 2026)

| Check | Local result | Boundary |
|---|---|---|
| Backend syntax & Jest suite | `node -c` passed across all 14 modified/created backend modules (`csv.js`, `auditLog.js`, `20261209010000-enterprise-five.js`, `models/index.js`, `teamFormationService.js`, `teamFormationController.js`, `analyticsController.js`, `auditLogController.js`, `auditLogRoutes.js`, `riskCenterService.js`, `riskController.js`, `aiRoutes.js`, `recommendationController.js`, `recommendationRoutes.js`); Jest passed **12 suites (44 tests passed)** including `enterpriseFive.test.js`, 1 skipped (`governance.integration.test.js`) | Migration `20261209010000-enterprise-five.js` and live SQL aggregations against PostgreSQL remain unexecuted locally because PostgreSQL and Docker are not installed on this host |
| AI service pytest | `python -m pytest -q test_agent_team.py test_agent_benchmark.py test_agent_team_3.py test_enterprise_five.py` passed **13 tests** in 2.98s | Pre-existing `test_agent_runtime.py` (`TestClient`) and `pandas`/`numpy` pipeline tests remain subject to global Python 3.12 dependency versions |
| Frontend lint, TypeScript & production build | `npx tsc --noEmit --incremental false`, `npx eslint` (**0 errors, 0 warnings**), and `npm run build` (`41` routes) exited 0 | Local Next.js production build verified |
| Authenticated Playwright UI verification | Verified all 5 upgraded pages (`/admin/teams`, `/admin/analytics`, `/admin/audit`, `/admin/risk`, `/student/recommendations`) at 1440px desktop and 390px mobile with **0 page errors, 0 console errors, 0 horizontal overflow**; captured before/after screenshots | Browser verification used mocked HTTP API responses (`page.route`) for fast deterministic UI testing rather than live PostgreSQL persistence |
