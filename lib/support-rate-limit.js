"use strict";
const {createHash}=require("node:crypto");

function digest(value){
  return createHash("sha256").update(String(value)).digest("hex");
}

async function consumeSupportLimit(sql,key,limit){
  const rows=await sql`
    INSERT INTO review_submission_limits(key_hash,window_started_at,attempts,updated_at)
    VALUES(${digest(key)},now(),1,now())
    ON CONFLICT(key_hash) DO UPDATE SET
      attempts=CASE
        WHEN review_submission_limits.window_started_at<now()-interval '1 hour' THEN 1
        ELSE review_submission_limits.attempts+1
      END,
      window_started_at=CASE
        WHEN review_submission_limits.window_started_at<now()-interval '1 hour' THEN now()
        ELSE review_submission_limits.window_started_at
      END,
      updated_at=now()
    WHERE review_submission_limits.window_started_at<now()-interval '1 hour'
       OR review_submission_limits.attempts<${limit}
    RETURNING attempts
  `;
  return rows.length>0;
}

module.exports={consumeSupportLimit};
