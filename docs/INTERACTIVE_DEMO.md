# Interactive demo

## Source audit and page inventory

The local portfolio provisioner refuses a populated database, requires a generated password and creates only three users. The development seeder predates academic governance and uses shared credentials. Neither is a public session service. The Python seed catalog describes prior projects for retrieval. It contains no enrollment or project governance history. Keep the existing private provisioning workflow separate.

| Application pages | Required database records | Operations |
|---|---|---|
| Landing, login, demo, register, forgot/reset password | Public content, demo capacity, ordinary account and recovery services | Choose a temporary role, sign in or recover an ordinary account |
| Student dashboard, groups | Accepted memberships, mentor assignments, open seats, recent submissions | Inspect project, create, join or finalize a group |
| Student topics | Finalized team, multiple proposal candidates, reviewer decision | Submit proposals and read decisions |
| Student recommendations | Skills, interests, ideas, saved statements, prior analyses and similar projects | Discover, analyse, improve, save and convert ideas |
| Student logbook, marks | Weekly deadlines, own submissions, feedback, published grades | Draft, submit and inspect feedback and results |
| Student, mentor and admin workspace | Group, proposals, deadlines, logbooks, meetings, assessments, archive and activity | Inspect project, revise, review, publish and archive with appropriate authority |
| All three notification pages | Recipient-specific notifications | Read, mark read and administer broadcasts |
| All three AI Team pages | Authorized group, evidence, conversations, runs, tasks, findings and approvals | Ask questions, run workflows, review evidence and act on findings |
| Mentor dashboard, groups and review inbox | Assigned groups, grant scope, outstanding proposals | Inspect teams and decide proposals |
| Mentor logbook review and evaluations | Assigned submissions, students, rubrics and marks | Review entries, give feedback and score work |
| Mentor schedule and reports | Group meetings, due dates, scoped submissions and marks | Schedule meetings and export records |
| Admin dashboard and analytics | Enrollment, proposal lifecycle, evaluations, activity, risk and AI records | Inspect aggregates and download reports |
| Admin academics and users | Campus, departments, programs, terms, cohorts, capacity, policies, deadlines and users | Manage hierarchy, enrollments, assignments and policies |
| Admin teams | Available students, skills, current teams, mentor capacity and formation drafts | Configure, generate, adjust, save and finalize teams |
| Admin topics | Group proposals and decisions | Inspect submissions and decisions |
| Mentor and admin risk | Assigned or institution-wide project evidence, risk scores and interventions | Assess, investigate, assign and resolve interventions |
| Admin models | Model service readiness and actual model registry | Inspect configured service health |
| Admin audit | Institution-scoped lifecycle events | Filter, search and export audit history |

The original schema stores deadlines and weekly evidence but lacks a persistent project milestone or document collection. The project workspace is the shared entry point for these records.

## Run the demo locally

Install backend and frontend dependencies with `npm ci` in each directory. The native launcher needs Node.js, PostgreSQL server tools including `initdb` and `pg_ctl`, and an available local port for each service. Install the AI service requirements in a Python environment to enable the private FastAPI service. From the repository root, run these commands in PowerShell.

```powershell
# Set PG_BIN when the PostgreSQL bin directory is outside PATH.
$env:DEMO_AI_PYTHON = (Get-Command python).Source
node backend/scripts/localDemo.js
```

Open [the local demo](http://localhost:3096/demo). The launcher creates a fresh cluster in the OS temporary directory, migrates the template, binds services to loopback and prints the cluster path. Ctrl+C stops its services and removes the cluster directory it created. An abrupt OS termination can leave that temporary directory behind. Omit `DEMO_AI_PYTHON` to run the application with its local deterministic checks. Use `DEMO_SIZE=small` for quick iteration, `standard` for a visitor demonstration and `large` for pagination.

## Deploy a dedicated installation

Use the dedicated Compose project on a host with Docker Compose, separate storage and a TLS reverse proxy. Set `DEMO_DB_PASSWORD` to a newly generated database secret. Set `DEMO_AI_INTERNAL_SECRET` to a separate random secret of at least 32 characters. Route the demo frontend origin to loopback port 3096 and its API to loopback port 5096. The API path includes `/api`. Set environment values before building the frontend.

```sh
export DEMO_FRONTEND_ORIGIN=https://demo.example.org
export DEMO_PUBLIC_API=https://demo-api.example.org/api
export DEMO_AI_SERVICE_URL=http://inference:8000
docker compose -f ops/compose.demo.yml --profile ai up --build -d
docker compose -f ops/compose.demo.yml logs gateway inference
```

For a separate institution frontend offering the demo, set its build-time `NEXT_PUBLIC_DEMO_API_URL` to the demo API and configure the gateway's `FRONTEND_URL` for that frontend origin. Its ordinary `NEXT_PUBLIC_API_URL` remains its own institution API. The demo Compose web container is a dedicated demo frontend. Database and inference ports stay on the private container network. Run one gateway per dedicated cluster and one inference process per instance. The native launcher was exercised on Windows. The Compose topology requires validation on the target Docker host.

| Setting | Behavior |
|---|---|
| `DEMO_CAPACITY` | Four concurrent workspaces by default, configurable up to 24 |
| `DEMO_TTL_MINUTES` | 45 minutes by default, maximum 120. Reset preserves the expiry |
| `DEMO_SIZE`, `DEMO_REFERENCE_DATE` | Eight, 32 or 48 teams. Defaults to standard size and the current date. Use an ISO UTC date for repeatable scenarios |
| `TRUST_PROXY_HOPS` | Zero by default. Configure to match the trusted reverse-proxy path for client rate limiting |
| `DEMO_AI_SERVICE_URL`, `DEMO_AI_INTERNAL_SECRET` | Private inference address and key used by the gateway to issue expiring per-visit tickets |
| `DEMO_DB_HOST`, `DEMO_DB_PORT`, `DEMO_DB_PASSWORD` | Dedicated demo PostgreSQL connection. The registry and migrated template must exist |
| `DEMO_DB_PORT`, `DEMO_API_PORT`, `DEMO_WEB_PORT`, `DEMO_AI_PORT` | Native launch ports default to 54977, 5096, 3096 and 8096 |

## Workspace lifecycle

The gateway acquires an exclusive PostgreSQL advisory lock, registers each lease in `demo_control`, and creates a new database from `demo_template_v1` with a separate database login. The worker creates and validates `academic-v1` records before the gateway issues the first token. The schema comes from the normal application migrations. To update an installation, stop admission and let current sessions finish, apply migrations to the dedicated template, then restart the gateway.

Each database has its own Express worker, JWT signing key and authenticated loopback listener. Switching roles issues a new token for a selectable identity in that database and revokes the prior token. Reset creates a replacement from the template and retires the original worker, database and login. The gateway rejects expired tokens immediately, checks for expired workers every 15 seconds and recovers abandoned database leases on startup. Restarting the gateway ends existing sessions.

The gateway bounds each visit to 250 write requests, 12 analysis requests and two resets. It limits creation and reset requests to 16 per IP per hour and API traffic to 240 requests per minute per IP. It accepts bounded JSON, blocks public invitation and account recovery operations and suppresses external email. Project documents are synthetic records stored with the workspace. Exports use the signed-in user's normal academic scope.

Use `GET /api/health` for available workspace slots, the registry for outstanding leases, and gateway logs for provisioning failures, dataset counts and cleanup errors. On an occupied installation, a capacity response is expected. Investigate repeated setup failures, growing storage after expiry and sustained quota errors before increasing limits.

## Dataset and AI provenance

The standard fixture produced 160 students, 20 mentors, 32 teams including two archived teams, 75 proposals, 388 weekly logbooks, 136 milestones, 68 evaluations, 192 notifications, 117 historical AI runs, 64 recommendation reports and 1,123 audit events. The generator uses four departments, two academic years, reserved example addresses and dated project evidence. Group size, approval authority, archive scope, rubric scores, mentor capacity, membership and fixture provenance are checked during provisioning.

Historical AI reviews are labeled fixtures. New requests run the existing project context, orchestration, advisor and persistence paths. The supplied service defaults to deterministic execution and a local catalog. Open projects also carry an evidence-linked historical memory and a proposed action for human review. A real progress review ran five specialist tasks and returned evidence from a newly created project. Paid provider verification requires separate credentials and approval. The optional billable path checks the signed visit and reserves an upper bound for tokens and cost in SQLite before each provider attempt. Configure a persistent `DEMO_BUDGET_DB`, `DEMO_TOKEN_BUDGET`, `DEMO_COST_BUDGET_MICROUSD` and a conservative `DEMO_MAX_MICROUSD_PER_TOKEN` before enabling that path.

## Reproduce the checks

From the repository root, with the standard native demo running, use:

```sh
node backend/scripts/demoAcceptance.js
node backend/scripts/demoBrowser.js
node backend/scripts/demoJourney.js
```

For a production-build browser run, set both frontend API build variables to the demo API URL, run `npm run build` inside `frontend`, then set `DEMO_WEB_MODE=production` before starting the native launcher. The browser checks use Playwright Chromium. Install its browser or point `CHROME_BIN` to a Chrome executable. For the lifecycle and PostgreSQL governance suites, stop the native demo or use separate ports, then run the launcher with `DEMO_CHECKS=1` and `DEMO_SIZE=small`. It creates a disposable test cluster, checks expiry against real time, runs Jest, and stops its services.

| Verification | Observed result |
|---|---|
| PostgreSQL governance and backend regression suite | 57 tests passed across 13 suites |
| AI service | 20 Python tests passed |
| Frontend | TypeScript and production build passed, 42 pages built. Lint reported warnings and zero errors |
| Browser route coverage | Chromium loaded all 32 administrator, mentor and student dashboard routes. The admin user list passed search, role filtering, pagination and empty-result checks. The production-build UI journey formed a new team, submitted its proposal, allocated its mentor, approved the proposal, exchanged weekly feedback, ran an evidence-linked AI review, checked analytics and audit, and restored the baseline |
| API acceptance | Two simultaneous visitor workspaces. A new team, approved proposal and reviewed logbook increased the corresponding analytics counts. Students received and marked a broadcast as read and completed a milestone with evidence. Audit export included the mentor allocation. Reset restored baseline team count and revoked the old token. A review launched immediately before reset was inaccessible in the replacement workspace, whose AI run count matched the baseline |
| Resource lifecycle | Simultaneous entry, capacity rejection, quota persistence through reset, expiry and removal of database credentials and lease records passed |
| Standard workspace performance | Two local runs took 5.90 and 8.35 seconds to provision and 64 and 124 ms to fetch institution analytics. The 48-team dataset also passed API acceptance. It provisioned in 19.13 seconds and returned analytics in 112 ms. These are individual observations on the development machine |

Route coverage measures page loading. The checks exercise selected workflows and do not establish exhaustive browser, device, filter or control coverage. Public hosting, sustained multi-user load and billable provider behavior still require deployment-specific verification.

[Desktop entry](demo/desktop-entry.png) · [Desktop analytics](demo/desktop-analytics.png) · [Mobile workspace](demo/mobile-workspace.png)
