-- Executed only by initdb in the dedicated demo PostgreSQL container.
CREATE DATABASE demo_template_v1;
REVOKE CONNECT ON DATABASE demo_template_v1 FROM PUBLIC;
REVOKE CONNECT ON DATABASE demo_control FROM PUBLIC;
REVOKE CONNECT ON DATABASE postgres FROM PUBLIC;
REVOKE CONNECT ON DATABASE template1 FROM PUBLIC;
CREATE TABLE demo_leases (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  dataset_version text NOT NULL
);
REVOKE ALL ON demo_leases FROM PUBLIC;
