-- Public review intake rate limiting. Keys are SHA-256 pseudonyms, not raw email/IP values.
CREATE TABLE review_submission_limits (
  key_hash char(64) PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX review_submission_limits_updated_idx ON review_submission_limits(updated_at);
