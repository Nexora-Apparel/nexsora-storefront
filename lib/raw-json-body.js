"use strict";

async function parseRawJsonBody(req, res) {
  if (!["POST", "PUT", "PATCH"].includes(req.method)) return true;
  const contentType = String(req.headers?.["content-type"] || "").toLowerCase().split(";")[0].trim();
  if (contentType !== "application/json") {
    res.status(415).json({ ok: false, error: "json_content_type_required" });
    return false;
  }
  if (Buffer.isBuffer(req.rawBody)) {
    if (req.rawBody.length > 5 * 1024 * 1024) {
      res.status(413).json({ ok: false, error: "request_too_large" });
      return false;
    }
    try { req.body = req.rawBody.length ? JSON.parse(req.rawBody.toString("utf8")) : {}; }
    catch { res.status(400).json({ ok: false, error: "invalid_json" }); return false; }
    return true;
  }

  // Some serverless runtimes expose a pre-populated body even with bodyParser disabled.
  // Preserve byte/string bodies directly; otherwise read the untouched request stream
  // before falling back to serialization of an already-parsed object.
  if (Buffer.isBuffer(req.body) || typeof req.body === "string") {
    req.rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body, "utf8");
    if (req.rawBody.length > 5 * 1024 * 1024) {
      res.status(413).json({ ok: false, error: "request_too_large" });
      return false;
    }
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 5 * 1024 * 1024) {
      res.status(413).json({ ok: false, error: "request_too_large" });
      return false;
    }
    chunks.push(buffer);
  }
  if (!Buffer.isBuffer(req.rawBody)) {
    req.rawBody = Buffer.concat(chunks);
    if (req.rawBody.length === 0 && req.body && typeof req.body === "object") {
      req.rawBody = Buffer.from(JSON.stringify(req.body), "utf8");
    }
  }
  try { req.body = req.rawBody.length ? JSON.parse(req.rawBody.toString("utf8")) : {}; }
  catch { res.status(400).json({ ok: false, error: "invalid_json" }); return false; }
  return true;
}

module.exports = { parseRawJsonBody };
