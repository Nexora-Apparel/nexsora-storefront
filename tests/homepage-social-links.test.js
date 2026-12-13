"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeSocialLinks } = require("../lib/handlers/homepage");

test("social links accept supported HTTPS profile URLs and omit blanks", () => {
  assert.deepEqual(normalizeSocialLinks({
    instagram: " https://www.instagram.com/nexsora/ ",
    tiktok: "https://www.tiktok.com/@nexsora",
    facebook: "",
    youtube: "https://youtu.be/nexsora"
  }), {
    instagram: "https://www.instagram.com/nexsora/",
    tiktok: "https://www.tiktok.com/@nexsora",
    youtube: "https://youtu.be/nexsora"
  });
});

test("social links reject non-HTTPS URLs, credentials, and unrelated hosts", () => {
  for (const value of [
    "http://instagram.com/nexsora",
    "https://instagram.com.attacker.example/nexsora",
    "https://user:pass@instagram.com/nexsora",
    "javascript:alert(1)",
    "https://example.com/nexsora"
  ]) {
    assert.throws(() => normalizeSocialLinks({ instagram: value }));
  }
});

test("social links reject non-object payloads and oversized URLs", () => {
  assert.throws(() => normalizeSocialLinks([]));
  assert.throws(() => normalizeSocialLinks({ tiktok: "https://tiktok.com/" + "a".repeat(2050) }));
});
