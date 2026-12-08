# Deployment Readiness

## Render PostgreSQL certificate errors

If `db:bootstrap` reports a self-signed certificate chain, compare the service's database hostname with the internal and external URLs shown in the database's Render Connect panel. Startup runs migrations before binding the HTTP port.

- For server identity verification, use the external connection URL with the full hostname and `DB_SSL_MODE=verify-full`. The external access policy must permit the service. For other databases with a private CA, supply the trusted PEM as `DB_CA_CERT`.
- For a Render web service and Render Postgres database in the same workspace and region, the internal URL can use `DB_SSL_MODE=render-private-require`. It requires encryption and relies on Render's private network for endpoint trust. It accepts only a short Render Postgres hostname on Render and rejects a configured CA or conflicting URL TLS mode.

The migration CLI and running API use the same setting. Check the bootstrap log and `GET /api/ready` after deployment. [Render Postgres connection and TLS docs](https://render.com/docs/postgresql-creating-connecting).

## Verified/configured

- Separate frontend, backend, full AI and focused AI runtime entry points exist.
- Dockerfiles, Compose and GitHub workflows are configured.
- Backend performs strict secret/database checks and has liveness/readiness routes.
- Production now rejects `DB_SYNC=true` and does not use sync for empty schema creation.

## Unverified/blocked

- Complete baseline migration and hosted upgrade rehearsal.
- Secret rotation evidence.
- Full ML runtime capacity/startup/model readiness.
- Durable worker deployment, horizontal scaling and crash/load tests.
- Graceful shutdown behavior under real orchestrator termination and draining.
- Rollback exercise, database restore, alerts and post-deploy E2E.

Deployment configuration is not proof of deployability. Release only from an immutable revision after migrations, staging E2E, security gates, and rollback checks pass.
