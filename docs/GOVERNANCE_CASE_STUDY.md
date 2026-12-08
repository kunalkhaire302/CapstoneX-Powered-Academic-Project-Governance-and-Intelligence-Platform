# How CapstoneX publishes a project result

A student needs to know which mark is official. A mentor needs to know which rubric applied. A registrar needs a record that survives staff changes. The project workspace connects these decisions to a group, its institution and its saved rubric version.

[Watch the locally recorded assessment workflow](../frontend/public/tour/assessment-walkthrough.webm) or [view its final student screen](../frontend/public/tour/project-workspace.png). A mentor entered the demonstration mark in an isolated workspace. The API stored it, an administrator published it and a student opened it. The recording uses test accounts.

```mermaid
flowchart LR
    S[Student] --> Web[Next.js dashboards]
    M[Mentor] --> Web
    R[Institution administrator] --> Web
    Web -->|Authenticated REST| API[Express]
    API -->|Scope checks and transactions| DB[(PostgreSQL)]
    DB -->|Due topic and lease| Worker[Background worker]
    Worker -->|Authenticated inference| ML[FastAPI]
    Worker -->|Evidence and model version| DB
    API -->|Request metrics| Metrics[Protected metrics endpoint]
```

## One project, three decisions

1. A leader finalizes the roster, then members submit proposals. The API locks the group and saves proposal rows and their queued analysis state in the same transaction. A reviewer can decide while the AI runtime is unavailable.
2. An institution administrator can delegate proposal review for an academic unit. A campus grant covers its descendant cohorts. The grant gives the reviewer access to proposals in their inbox. Grade access still requires the primary mentor assignment. Revocation and delegated decisions synchronize on the reviewer row.
3. The assigned mentor enters criterion scores. The server reads the immutable rubric version and computes the total. Publication exposes the mark to eligible students. Archival requires an approved project, publication of every assessment and a final result for every accepted member.

```mermaid
sequenceDiagram
    participant M as Mentor
    participant A as Registrar
    participant G as Governance API
    participant P as PostgreSQL
    participant S as Student
    M->>G: Submit criterion marks
    G->>P: Lock group, validate assignment and persist score
    A->>G: Publish evaluation
    G->>P: Lock records, save publication and audit event
    S->>G: Open group workspace
    G->>P: Check membership and select published results
    G-->>S: Released mark
```

## Reviewing the implementation

The [contract inventory](GOVERNANCE_CONTRACTS.md) identifies the owning handlers and data. The [release report](GOVERNANCE_RELEASE.md) records the measurements, scope of the tests and remaining blockers. Source measurements use localhost and test identities. No university data was used.

On a workstation with Docker Compose, `./ops/start-workspace.ps1 -Mode demo` provisions a separate project network, database volume, signing secrets and local ports. The launcher prints the local URL and generated sign-in credential. The three portfolio accounts start with an empty academic workspace. The `staging` profile creates the same core services without demo accounts. The Compose environment covers the web application, API and database. Background inference requires a separately configured AI worker and runtime.
