"use strict";
const SLOT_INTERVAL_MS = 1250;
async function acquireCjRequestSlot({ sql, sleepImpl = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  // Lazy-load the Neon-backed DB only for real requests; tests can inject a fake SQL tag.
  const query = sql || require("../admin-auth").database();
  const rows = await query`
    INSERT INTO cj_api_request_gate (gate_key, next_request_at, updated_at)
    VALUES ('global', now(), now())
    ON CONFLICT (gate_key) DO UPDATE SET
      next_request_at = GREATEST(now(), cj_api_request_gate.next_request_at) + (${SLOT_INTERVAL_MS} * interval '1 millisecond'),
      updated_at = now()
    RETURNING GREATEST(0, CEIL(EXTRACT(EPOCH FROM (next_request_at - now())) * 1000))::integer AS wait_ms
  `;
  const waitMs = Math.max(0, Number(rows[0]?.wait_ms || 0));
  if (waitMs) await sleepImpl(waitMs + 35);
}
module.exports = { acquireCjRequestSlot, SLOT_INTERVAL_MS };