"use strict";
const { del } = require("@vercel/blob");
const { setSecurityHeaders, rejectMethod, requireAdmin, database } = require("../../../admin-products");

module.exports = async (req,res) => {
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res,["POST"]);
  try {
    const admin=await requireAdmin(req,res,true);
    if(!admin)return;
    const sql=database();
    const jobs=await sql`
      SELECT id,storage_key,public_url,media_type,attempts
      FROM product_media_cleanup_jobs
      WHERE status='pending' AND next_attempt_at<=now()
      ORDER BY created_at
      LIMIT 20
    `;
    let completed=0, deferred=0, failed=0;
    for(const job of jobs){
      const references=job.media_type==="image"
        ? await sql`SELECT EXISTS(SELECT 1 FROM product_images WHERE public_url=${job.public_url}) AS used`
        : await sql`SELECT EXISTS(SELECT 1 FROM product_videos WHERE public_url=${job.public_url}) AS used`;
      if(references[0]?.used){
        await sql`UPDATE product_media_cleanup_jobs SET status='cancelled',updated_at=now(),last_error='Object is still referenced by product media' WHERE id=${job.id}`;
        deferred++;
        continue;
      }
      try{
        await del(job.public_url,{
          ...(process.env.BLOB_READ_WRITE_TOKEN?{token:process.env.BLOB_READ_WRITE_TOKEN}:{})
        });
        await sql`UPDATE product_media_cleanup_jobs SET status='completed',completed_at=now(),updated_at=now(),last_error=NULL WHERE id=${job.id}`;
        completed++;
      }catch(error){
        const message=String(error?.message||error||"Blob deletion failed").slice(0,500);
        await sql`
          UPDATE product_media_cleanup_jobs
          SET attempts=attempts+1,
              next_attempt_at=now()+make_interval(secs=>LEAST(86400,60*power(2,LEAST(attempts,10)))::integer),
              last_error=${message},updated_at=now()
          WHERE id=${job.id}
        `;
        failed++;
      }
    }
    return res.status(200).json({ok:true,processed:jobs.length,completed,deferred,failed});
  }catch(error){
    console.error("[admin-media-cleanup] retry failed",{message:error?.message||String(error)});
    return res.status(503).json({ok:false,error:"media_cleanup_unavailable"});
  }
};
