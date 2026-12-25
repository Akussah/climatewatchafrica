const test = require("node:test");
const assert = require("node:assert/strict");
const { requireAdmin } = require("../server/access.cjs");
const { validateSubmission } = require("../server/submissions.cjs");
const { normalizePublicOrigin, robotsTxt, sitemapXml } = require("../server/seo.cjs");
const { isRequestOriginAllowed } = require("../server/origin.cjs");

const validForms = [
  ["contact", { name: "A. Person", email: "person@example.org", subject: "A question", message: "I would like to learn more." }],
  ["volunteer", { name: "A. Person", email: "person@example.org", phone: "+233 20 123 4567", interest: "Climate advocacy", availability: "A few hours a month" }],
  ["membership", { name: "A. Person", email: "person@example.org", phone: "+233 20 123 4567", interest: "I want to learn about climate action." }],
  ["partnership", { name: "A. Person", email: "person@example.org", organization: "Example Group", partnership: "Program collaboration", message: "We would like to discuss working together." }],
  ["donation", { name: "A. Person", email: "person@example.org", amount: "I'd like to discuss" }],
  ["newsletter", { email: "person@example.org", consent: "yes" }]
];

test("valid submissions are normalized and unknown fields are discarded", () => {
  for (const [type, form] of validForms) {
    const result = validateSubmission(type, { ...form, unrequested_data: "discard this" });
    assert.ok(result.payload, `${type} should be accepted`);
    assert.equal(result.payload.unrequested_data, undefined);
    assert.equal(result.payload.email, "person@example.org");
  }
});

test("required fields, email format, and field length are enforced", () => {
  assert.match(validateSubmission("volunteer", { email: "person@example.org", phone: "123", interest: "Climate advocacy" }).error, /required/i);
  assert.match(validateSubmission("partnership", { ...validForms[3][1], partnership: "" }).error, /required/i);
  assert.match(validateSubmission("contact", { ...validForms[0][1], email: "not-an-email" }).error, /valid email/i);
  assert.match(validateSubmission("contact", { ...validForms[0][1], name: "x".repeat(121) }).error, /120 characters/i);
  assert.match(validateSubmission("contact", null).error, /check the form/i);
});

test("choice fields and affirmative newsletter consent are checked server-side", () => {
  assert.match(validateSubmission("volunteer", { ...validForms[1][1], availability: "whenever" }).error, /valid availability/i);
  assert.match(validateSubmission("newsletter", { email: "person@example.org", consent: "no" }).error, /confirm/i);
  assert.match(validateSubmission("newsletter", { email: "person@example.org", consent: "" }).error, /required/i);
  assert.equal(validateSubmission("newsletter", { name: "A. Person", email: "person@example.org", consent: "yes" }).payload.name, "A. Person");
  assert.match(validateSubmission("newsletter", { name: "x".repeat(121), email: "person@example.org", consent: "yes" }).error, /120 characters/i);
});

test("administrator middleware rejects editors and allows administrators", () => {
  const createResponse = () => ({
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  });
  const editorResponse = createResponse();
  let editorNextCalled = false;
  requireAdmin({ user: { role: "editor" } }, editorResponse, () => { editorNextCalled = true; });
  assert.equal(editorResponse.statusCode, 403);
  assert.equal(editorNextCalled, false);

  const adminResponse = createResponse();
  let adminNextCalled = false;
  requireAdmin({ user: { role: "admin" } }, adminResponse, () => { adminNextCalled = true; });
  assert.equal(adminNextCalled, true);
});

test("request origin policy allows the public and Render service origins only", () => {
  const origins = {
    publicAppUrl: "https://climatewatchafrica.org",
    renderExternalUrl: "https://climatewatchafrica.onrender.com"
  };
  assert.equal(isRequestOriginAllowed("https://climatewatchafrica.org", origins), true);
  assert.equal(isRequestOriginAllowed("https://climatewatchafrica.onrender.com", origins), true);
  assert.equal(isRequestOriginAllowed("http://localhost:5173", origins), true);
  assert.equal(isRequestOriginAllowed("https://untrusted.example", origins), false);
  assert.equal(isRequestOriginAllowed(undefined, origins), true);
});

test("SEO origins require a clean HTTPS origin and sitemap includes published content routes", () => {
  assert.equal(normalizePublicOrigin("http://localhost:5173"), "");
  assert.equal(normalizePublicOrigin("https://example.test/path"), "");
  assert.equal(normalizePublicOrigin("https://example.test"), "https://example.test");

  const sitemap = sitemapXml("https://example.test", [
    { type: "event", slug: "community-day", updated_at: "2026-01-02T03:04:05.000Z" },
    { type: "article", slug: "safe&sound", updated_at: "invalid" },
    { type: "unknown", slug: "ignore-me" }
  ]);
  assert.match(sitemap, /https:\/\/example\.test\/live/);
  assert.match(sitemap, /https:\/\/example\.test\/events\/community-day/);
  assert.match(sitemap, /https:\/\/example\.test\/news\/safe%26sound/);
  assert.doesNotMatch(sitemap, /ignore-me/);
  assert.match(robotsTxt("https://example.test"), /Sitemap: https:\/\/example\.test\/sitemap\.xml/);
});
