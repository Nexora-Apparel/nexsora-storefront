-- Database-backed rolling-window throttles for admin setup and login.
-- Only SHA-256 pseudonym keys are stored; raw emails and IP addresses are not retained.
CREATE TABLE admin_auth_attempt_limits (
  key_hash char(64) PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_auth_attempt_limits_updated_idx
  ON admin_auth_attempt_limits(updated_at);
