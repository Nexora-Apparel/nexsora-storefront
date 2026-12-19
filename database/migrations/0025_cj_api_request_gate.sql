-- One shared pacing row serializes every CJ API request across Vercel instances.
CREATE TABLE cj_api_request_gate (
  gate_key text PRIMARY KEY CHECK (gate_key = 'global'),
  next_request_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
