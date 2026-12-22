const { randomUUID } = require("node:crypto");
const { put, del } = require("@vercel/blob");
const { setSecurityHeaders, rejectMethod, requireAdmin, text, database, audit } = require("../admin-products");
const { normalizeSocialLinks } = require("../social-links");

const IMAGE_FIELDS = {
  hero: ["hero_image_url", "hero_image_alt", "homepage/hero"],
  home: ["home_collection_image_url", "home_collection_image_alt", "homepage/collections/home"],
  lifestyle: ["lifestyle_collection_image_url", "lifestyle_collection_image_alt", "homepage/collections/lifestyle"],
  care: ["care_collection_image_url", "care_collection_image_alt", "homepage/collections/personal-care"]
};
const TYPES = {
  "image/jpeg": { ext: "jpg", signature: b => b.length > 3 && b[0] === 255 && b[1] === 216 && b[2] === 255 },
  "image/png": { ext: "png", signature: b => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) },
  "image/webp": { ext: "webp", signature: b => b.length > 12 && b.toString("ascii",0,4) === "RIFF" && b.toString("ascii",8,12) === "WEBP" }
};

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  try {
    const sql = database();
    if (req.method === "GET" && (req.query?.admin === "1" || req.url?.includes("/api/admin/"))) {
      const admin = await requireAdmin(req, res, false); if (!admin) return;
      const rows = await sql`SELECT hero_image_url, hero_image_alt, home_collection_image_url, home_collection_image_alt, lifestyle_collection_image_url, lifestyle_collection_image_alt, care_collection_image_url, care_collection_image_alt, to_jsonb(homepage_content)->'social_links' AS social_links FROM homepage_content WHERE id = true LIMIT 1`;
      return res.status(200).json({ ok: true, content: rows[0] || {} });
    }
    if (req.method === "GET") {
      const rows = await sql`SELECT hero_image_url, hero_image_alt, home_collection_image_url, home_collection_image_alt, lifestyle_collection_image_url, lifestyle_collection_image_alt, care_collection_image_url, care_collection_image_alt, to_jsonb(homepage_content)->'social_links' AS social_links FROM homepage_content WHERE id = true LIMIT 1`;
      return res.status(200).json({ ok: true, content: rows[0] || {} });
    }
    if (!["POST", "DELETE"].includes(req.method)) return rejectMethod(res, ["GET", "POST", "DELETE"]);
    const admin = await requireAdmin(req, res, true); if (!admin) return;
    if (req.method === "POST" && req.body?.action === "save_social_links") {
      let socialLinks;
      try { socialLinks = normalizeSocialLinks(req.body?.socialLinks || {}); }
      catch (error) { return res.status(400).json({ ok: false, error: error.message || "invalid_social_links" }); }
      await sql`UPDATE homepage_content SET social_links=${JSON.stringify(socialLinks)}::jsonb, updated_by=${admin.id}, updated_at=now() WHERE id=true`;
      await audit(sql, admin.id, "homepage_social_links_updated", null, { platforms: Object.keys(socialLinks) });
      return res.status(200).json({ ok: true, socialLinks });
    }
    if (req.method === "POST" && req.body?.action === "save_url") {
      const key = text(req.body?.imageKey, 20);
      const config = IMAGE_FIELDS[key];
      const rawUrl = text(req.body?.imageUrl, 2048);
      const alt = text(req.body?.altText, 240);
      let parsedUrl;
      try { parsedUrl = new URL(rawUrl); } catch { return res.status(400).json({ok:false,error:"invalid_homepage_image_url"}); }
      if (key !== "hero" || !config || parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password || alt.length < 5) {
        return res.status(400).json({ok:false,error:"invalid_homepage_image_url"});
      }
      const oldRows = await sql`SELECT hero_image_url FROM homepage_content WHERE id=true LIMIT 1`;
      const savedUrl = parsedUrl.toString();
      await sql`UPDATE homepage_content SET hero_image_url=${savedUrl}, hero_image_alt=${alt}, updated_by=${admin.id}, updated_at=now() WHERE id=true`;
      await audit(sql,admin.id,"homepage_image_url_updated",null,{image_key:key,host:parsedUrl.hostname});
      const oldUrl = oldRows[0]?.hero_image_url;
      if (oldUrl && oldUrl !== savedUrl) {
        try { await del(oldUrl, process.env.BLOB_READ_WRITE_TOKEN ? {token:process.env.BLOB_READ_WRITE_TOKEN} : {}); } catch (_blobError) {}
      }
      return res.status(200).json({ok:true,image:{url:savedUrl,altText:alt}});
    }
    const key = text(req.body?.imageKey, 20);
    const config = IMAGE_FIELDS[key];
    if (!config) return res.status(400).json({ ok:false,error:"invalid_image_key" });
    if (req.method === "DELETE" || (req.method === "POST" && req.body?.action === "remove")) {
      const rows = await sql`SELECT hero_image_url, home_collection_image_url, lifestyle_collection_image_url, care_collection_image_url FROM homepage_content WHERE id = true LIMIT 1`;
      const urlKey = {hero:"hero_image_url",home:"home_collection_image_url",lifestyle:"lifestyle_collection_image_url",care:"care_collection_image_url"}[key];
      const existingUrl = rows[0]?.[urlKey] || null;
      if (key === "hero") await sql`UPDATE homepage_content SET hero_image_url=NULL, hero_image_alt='NEXSORA everyday essentials', updated_by=${admin.id}, updated_at=now() WHERE id=true`;
      if (key === "home") await sql`UPDATE homepage_content SET home_collection_image_url=NULL, home_collection_image_alt='Home essentials collection', updated_by=${admin.id}, updated_at=now() WHERE id=true`;
      if (key === "lifestyle") await sql`UPDATE homepage_content SET lifestyle_collection_image_url=NULL, lifestyle_collection_image_alt='Lifestyle finds collection', updated_by=${admin.id}, updated_at=now() WHERE id=true`;
      if (key === "care") await sql`UPDATE homepage_content SET care_collection_image_url=NULL, care_collection_image_alt='Personal care collection', updated_by=${admin.id}, updated_at=now() WHERE id=true`;
      await audit(sql,admin.id,"homepage_image_removed",null,{image_key:key});
      if (existingUrl) {
        try { await del(existingUrl, process.env.BLOB_READ_WRITE_TOKEN ? {token:process.env.BLOB_READ_WRITE_TOKEN} : {}); }
        catch (_blobError) { /* Public reference is cleared; orphaned blob cleanup can be retried separately. */ }
      }
      return res.status(200).json({ ok:true,removed:true,imageKey:key });
    }
    if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID && !process.env.VERCEL_OIDC_TOKEN) return res.status(503).json({ ok:false,error:"image_storage_not_configured" });
    const mime = text(req.body?.contentType, 40).toLowerCase();
    const encoded = typeof req.body?.data === "string" ? req.body.data : "";
    const alt = text(req.body?.altText, 240);
    const type = TYPES[mime];
    if (!config || !type || alt.length < 5 || !encoded || encoded.length > Math.ceil(3*1024*1024*4/3)+8) return res.status(400).json({ok:false,error:"invalid_homepage_image"});
    const bytes = Buffer.from(encoded,"base64");
    if (!bytes.length || bytes.length > 3*1024*1024 || !type.signature(bytes)) return res.status(400).json({ok:false,error:"invalid_image_file"});
    const blob = await put(config[2]+"/"+randomUUID()+"."+type.ext,bytes,{access:"public",addRandomSuffix:false,contentType:mime,...(process.env.BLOB_READ_WRITE_TOKEN?{token:process.env.BLOB_READ_WRITE_TOKEN}:{})});
    const url = blob.url;
    if (key === "hero") await sql`UPDATE homepage_content SET hero_image_url=${url}, hero_image_alt=${alt}, updated_by=${admin.id}, updated_at=now() WHERE id=true`;
    if (key === "home") await sql`UPDATE homepage_content SET home_collection_image_url=${url}, home_collection_image_alt=${alt}, updated_by=${admin.id}, updated_at=now() WHERE id=true`;
    if (key === "lifestyle") await sql`UPDATE homepage_content SET lifestyle_collection_image_url=${url}, lifestyle_collection_image_alt=${alt}, updated_by=${admin.id}, updated_at=now() WHERE id=true`;
    if (key === "care") await sql`UPDATE homepage_content SET care_collection_image_url=${url}, care_collection_image_alt=${alt}, updated_by=${admin.id}, updated_at=now() WHERE id=true`;
    await audit(sql,admin.id,"homepage_image_updated",null,{image_key:key,content_type:mime,bytes:bytes.length});
    return res.status(200).json({ok:true,image:{url,altText:alt}});
  } catch (_error) { return res.status(503).json({ok:false,error:"homepage_content_unavailable"}); }
};
