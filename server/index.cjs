const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const express = require("express");
const helmet = require("helmet");
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const { requireAdmin } = require("./access.cjs");
const { validateSubmission } = require("./submissions.cjs");
const { normalizePublicOrigin, robotsTxt, sitemapXml } = require("./seo.cjs");
const { passwordHash, verifyPassword } = require("./passwords.cjs");
const { provisionAdmin: provisionInitialAdmin } = require("./admin-provisioning.cjs");
const { fetchArticleImage, fetchNewsFeedPages, importNewsItems } = require("./news-feed.cjs");
const { isRequestOriginAllowed } = require("./origin.cjs");

const ROOT = path.resolve(__dirname, "..");
try {
  process.loadEnvFile(path.join(ROOT, ".env"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const PERSISTENT_DATA_DIR = process.env.PERSISTENT_DATA_DIR
  ? path.resolve(process.env.PERSISTENT_DATA_DIR)
  : "";
const DB_DIR = PERSISTENT_DATA_DIR ? path.join(PERSISTENT_DATA_DIR, "data") : path.join(ROOT, "data");
const UPLOAD_DIR = PERSISTENT_DATA_DIR ? path.join(PERSISTENT_DATA_DIR, "uploads") : path.join(ROOT, "public", "uploads");
const publicAppUrl = process.env.PUBLIC_APP_URL || process.env.RENDER_EXTERNAL_URL || "";
fs.mkdirSync(DB_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DB_DIR, "climate-watch.sqlite"));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'editor')),
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS content_items (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK(type IN ('program', 'project', 'article', 'event')),
    category TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    slug TEXT NOT NULL,
    excerpt TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL DEFAULT '',
    event_date TEXT NOT NULL DEFAULT '',
    event_location TEXT NOT NULL DEFAULT '',
    published INTEGER NOT NULL DEFAULT 0,
    featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    source_url TEXT NOT NULL DEFAULT '',
    UNIQUE(type, slug)
  );
  CREATE INDEX IF NOT EXISTS content_type_published ON content_items(type, published, updated_at);
  CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'reviewing', 'closed')),
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);
const contentColumns = db.prepare("PRAGMA table_info(content_items)").all();
if (!contentColumns.some((column) => column.name === "source_url")) {
  db.exec("ALTER TABLE content_items ADD COLUMN source_url TEXT NOT NULL DEFAULT ''");
}
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS content_source_url_unique ON content_items(source_url) WHERE source_url <> ''");

const now = () => new Date().toISOString();
const defaultSettings = {
  home: {
    heroEyebrow: "Informing. Engaging. Inspiring Action.",
    headline: "Harnessing Communication",
    headlineHighlight: "to Drive Climate Action",
    heroDescription: "Climate Watch Africa is an African climate media and public-engagement organisation advancing climate awareness, environmental accountability and sustainable development through credible journalism, research, storytelling, training and partnerships.",
    handwritten: "Climate Action Now.",
    aboutTitle: "Credible information. African voices. Public action.",
    aboutDescription: "We work at the intersection of journalism, research, communication and public engagement to make climate issues more accessible, amplify overlooked voices and strengthen accountability.",
    heroImage: ""
  },
  contact: { email: "", phone: "", location: "" },
  socials: { facebook: "", x: "", youtube: "", linkedin: "", instagram: "" },
  impacts: []
};
const initialPrograms = [
  ["Climate Media", "Independent news, investigative journalism, features, editorials and multimedia storytelling.", "climate-media", "https://images.unsplash.com/photo-1495020689067-958852a7765e?auto=format&fit=crop&w=1000&q=82"],
  ["Climate Academy", "Training, mentoring, fellowships and capacity development for journalists and communicators.", "climate-academy", "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1000&q=82"],
  ["Environmental Education", "Make climate knowledge practical, accessible and inspiring for young people and communities.", "environmental-education", "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1000&q=82"],
  ["Climate Advocacy", "Support youth voices to participate in climate conversations and champion fair, lasting solutions.", "climate-advocacy", "https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1000&q=82"],
  ["Tree Planting & Restoration", "Encourage locally led restoration and the care of green spaces for healthier, more resilient communities.", "tree-planting-restoration", "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1000&q=82"],
  ["Youth Empowerment", "Equip young people with the skills, confidence and connections to lead climate action.", "youth-empowerment", "https://images.unsplash.com/photo-1529390079861-591de354faf5?auto=format&fit=crop&w=1000&q=82"],
  ["Community Sustainability", "Work with communities on practical approaches to sustainability and climate resilience.", "community-sustainability", "https://images.unsplash.com/photo-1469571486292-0ba58a3f068b?auto=format&fit=crop&w=1000&q=82"],
  ["Green Innovation", "Create space for youth-led ideas that make sustainable choices more achievable.", "green-innovation", "https://images.unsplash.com/photo-1497435334941-8c899ee9e8e9?auto=format&fit=crop&w=1000&q=82"]
];
const insertSetting = db.prepare("INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)");
for (const [key, value] of Object.entries(defaultSettings)) insertSetting.run(key, JSON.stringify(value));
const legacyHome = {
  heroEyebrow: "Independent African climate journalism",
  headline: "Evidence for action.",
  headlineHighlight: "Africa at the centre.",
  heroDescription: "Advancing climate accountability, environmental justice and informed public participation through credible journalism, knowledge, training and partnerships.",
  handwritten: "African voices. Sustainable solutions.",
  aboutTitle: "Independent journalism for a climate-resilient Africa.",
  aboutDescription: "Climate Watch Africa is an independent African climate media, journalism, storytelling, research and public engagement organisation.",
  heroImage: ""
};
const savedHome = db.prepare("SELECT value FROM site_settings WHERE key = 'home'").get();
if (savedHome) {
  const currentHome = JSON.parse(savedHome.value);
  let migrated = false;
  for (const [key, previousValue] of Object.entries(legacyHome)) {
    if (currentHome[key] !== previousValue) continue;
    currentHome[key] = defaultSettings.home[key];
    migrated = true;
  }
  if (migrated) db.prepare("UPDATE site_settings SET value = ? WHERE key = 'home'").run(JSON.stringify(currentHome));
}
const savedImpacts = db.prepare("SELECT value FROM site_settings WHERE key = 'impacts'").get();
if (savedImpacts) {
  const previousTargets = [
    { value: 10000, suffix: "+", label: "Youth reached", confirmed: false },
    { value: 1000000, suffix: "+", label: "Trees for tomorrow", confirmed: false },
    { value: 50, suffix: "+", label: "Climate projects", confirmed: false },
    { value: 100, suffix: "+", label: "Active volunteers", confirmed: false }
  ];
  if (JSON.stringify(JSON.parse(savedImpacts.value)) === JSON.stringify(previousTargets)) {
    db.prepare("UPDATE site_settings SET value = '[]' WHERE key = 'impacts'").run();
  }
}
const addProgram = db.prepare(`INSERT OR IGNORE INTO content_items
  (id, type, title, slug, excerpt, body, image, published, created_at, updated_at)
  VALUES (?, 'program', ?, ?, ?, ?, ?, 1, ?, ?)`);
for (const [title, excerpt, slug, image] of initialPrograms) {
  addProgram.run(
    `seed-${slug}`, title, slug, excerpt,
    `${excerpt} Program activities are planned with local context and community participation in mind.`,
    image, now(), now()
  );
}

const app = express();
const production = process.env.NODE_ENV === "production";
const sessionSecret = process.env.SESSION_SECRET || (!production ? "development-only-climate-watch-session-secret-change-me" : "");
if (production && sessionSecret.length < 32) {
  throw new Error("Set SESSION_SECRET to a unique secret of at least 32 characters in production.");
}
app.disable("x-powered-by");
app.set("trust proxy", production ? 1 : false);
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  strictTransportSecurity: production ? { maxAge: 31536000, includeSubDomains: true } : false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https://images.unsplash.com", "https://climatewatchonline.com", "https://www.climatewatchonline.com", "https://www.google-analytics.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      scriptSrc: ["'self'", "https://www.googletagmanager.com"],
      connectSrc: ["'self'", "https://www.google-analytics.com", "https://analytics.google.com"],
      frameSrc: ["'self'", "https://www.youtube-nocookie.com", "https://www.youtube.com"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"]
    }
  }
}));
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(UPLOAD_DIR, { fallthrough: false, maxAge: production ? "1d" : 0 }));

const secureCookie = production ? "; Secure" : "";
function cookieValue(req, key) {
  const raw = req.headers.cookie || "";
  const found = raw.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${key}=`));
  return found ? decodeURIComponent(found.slice(key.length + 1)) : "";
}
function setSessionCookie(res, token) {
  res.setHeader("Set-Cookie", `cw_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800${secureCookie}`);
}
function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `cw_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secureCookie}`);
}
const hash = (value) => crypto.createHmac("sha256", sessionSecret).update(value).digest("hex");
function provisionAdmin() {
  const result = provisionInitialAdmin(db, process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, now);
  if (result === "created") {
    console.log("Initial administrator account provisioned.");
  } else if (result === "administrator-exists") {
    console.log("Initial administrator provisioning skipped; an administrator already exists.");
  } else if (result === "account-exists") {
    console.log("Initial administrator provisioning skipped; the configured account already exists.");
  }
}
provisionAdmin();

function getUserFromRequest(req) {
  const token = cookieValue(req, "cw_session");
  if (!token || token.length > 200) return null;
  const session = db.prepare(`
    SELECT users.id, users.email, users.role
    FROM sessions JOIN users ON sessions.user_id = users.id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `).get(hash(token), Date.now());
  return session || null;
}
function requireAuth(req, res, next) {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: "Please sign in to continue." });
  req.user = user;
  next();
}
function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function verifyOrigin(req, res, next) {
  const origin = req.get("origin");
  if (!isRequestOriginAllowed(origin, {
    publicAppUrl,
    renderExternalUrl: process.env.RENDER_EXTERNAL_URL
  })) return res.status(403).json({ error: "This request origin is not allowed." });
  next();
}
app.use("/api", verifyOrigin);
app.use(["/api/admin", "/api/auth"], (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.get("/robots.txt", (_req, res) => {
  res.type("text/plain").send(robotsTxt(publicAppUrl));
});
app.get("/sitemap.xml", (_req, res) => {
  const origin = normalizePublicOrigin(publicAppUrl);
  if (!origin) return res.status(404).type("text/plain").send("A public HTTPS origin is not configured.");
  const content = db.prepare("SELECT type, slug, updated_at FROM content_items WHERE published = 1").all();
  res.type("application/xml").send(sitemapXml(origin, content));
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Please wait before trying again." }
});
const submissionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 12,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many submissions. Please try again later." }
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/public/settings", (_req, res) => {
  const settings = {};
  for (const row of db.prepare("SELECT key, value FROM site_settings").all()) settings[row.key] = JSON.parse(row.value);
  res.json(settings);
});
app.get("/api/content", (req, res) => {
  const allowed = new Set(["program", "project", "article", "event"]);
  const type = String(req.query.type || "");
  if (!allowed.has(type)) return res.status(400).json({ error: "Choose a valid content type." });
  const items = db.prepare(`
    SELECT id, type, category, title, slug, excerpt, body, image, event_date, event_location, featured, created_at, updated_at, source_url
    FROM content_items WHERE type = ? AND published = 1 AND (? = '' OR category = ?)
    ORDER BY featured DESC, COALESCE(event_date, '') ASC, updated_at DESC
  `).all(type, type === "article" ? String(req.query.category || "") : "", type === "article" ? String(req.query.category || "") : "");
  res.json(items);
});

app.post("/api/submissions", submissionLimiter, (req, res) => {
  const body = isRecord(req.body) ? req.body : {};
  const type = typeof body.type === "string" ? body.type : "";
  const checked = validateSubmission(type, body.payload);
  if (checked.error) return res.status(400).json({ error: checked.error });
  const payload = checked.payload;
  const duplicateSince = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const duplicate = db.prepare("SELECT id FROM submissions WHERE type = ? AND payload = ? AND created_at >= ? LIMIT 1")
    .get(type, JSON.stringify(payload), duplicateSince);
  if (duplicate) return res.status(409).json({ error: "A matching request was received recently. Please wait before sending it again." });
  const id = crypto.randomUUID();
  db.prepare("INSERT INTO submissions (id, type, payload, status, created_at) VALUES (?, ?, ?, 'new', ?)")
    .run(id, type, JSON.stringify(payload), now());
  res.status(201).json({ ok: true, message: "Thanks — your message has been received.", id });
});

app.post("/api/auth/login", loginLimiter, (req, res) => {
  const body = isRecord(req.body) ? req.body : {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || email.length > 254 || !password || password.length > 200) {
    return res.status(401).json({ error: "Email or password is incorrect." });
  }
  const user = db.prepare("SELECT id, email, password_hash, role FROM users WHERE email = ?").get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: "Email or password is incorrect." });
  }
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
  const token = crypto.randomBytes(32).toString("base64url");
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .run(hash(token), user.id, Date.now() + 8 * 60 * 60 * 1000);
  setSessionCookie(res, token);
  res.json({ id: user.id, email: user.email, role: user.role });
});
app.get("/api/auth/me", requireAuth, (req, res) => res.json(req.user));
app.post("/api/auth/logout", requireAuth, (req, res) => {
  const token = cookieValue(req, "cw_session");
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hash(token));
  clearSessionCookie(res);
  res.json({ ok: true });
});

const contentFields = new Set(["program", "project", "article", "event"]);
function validateContent(body) {
  if (!isRecord(body)) return { error: "Provide content as a valid form." };
  const type = String(body.type || "");
  const category = String(body.category || "").trim().slice(0, 40);
  const title = String(body.title || "").trim().slice(0, 180);
  const slug = String(body.slug || "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "").slice(0, 180);
  const excerpt = String(body.excerpt || "").trim().slice(0, 800);
  const text = String(body.body || "").trim().slice(0, 12000);
  const image = String(body.image || "").trim().slice(0, 1000);
  const eventDate = String(body.event_date || "").slice(0, 40);
  const eventLocation = String(body.event_location || "").trim().slice(0, 180);
  const published = body.published === true || body.published === 1;
  const featured = body.featured === true || body.featured === 1;
  if (!contentFields.has(type) || !title || !slug) return { error: "Content needs a valid type, title, and URL slug." };
  if (type === "article" && category && !["news", "blog", "press", "publication"].includes(category)) return { error: "Choose a valid article category." };
  if (image && !image.startsWith("/uploads/") && !/^https:\/\/images\.unsplash\.com\//.test(image)) {
    return { error: "Use a secure image URL or upload an image." };
  }
  return { item: { type, category: type === "article" ? category || "news" : "", title, slug, excerpt, body: text, image, event_date: eventDate, event_location: eventLocation, published, featured } };
}
function mapContent(row) {
  return { ...row, published: Boolean(row.published), featured: Boolean(row.featured) };
}
app.get("/api/admin/dashboard", requireAuth, (req, res) => {
  const content = db.prepare("SELECT * FROM content_items ORDER BY type, updated_at DESC").all().map(mapContent);
  const isAdministrator = req.user.role === "admin";
  const submissions = isAdministrator ? db.prepare("SELECT * FROM submissions ORDER BY created_at DESC LIMIT 300").all()
    .map((row) => ({ ...row, payload: JSON.parse(row.payload) })) : [];
  const settings = {};
  if (isAdministrator) {
    for (const row of db.prepare("SELECT key, value FROM site_settings").all()) settings[row.key] = JSON.parse(row.value);
  }
  const users = isAdministrator ? db.prepare("SELECT id, email, role, created_at FROM users ORDER BY created_at").all() : [];
  res.json({ user: req.user, content, submissions, settings, users });
});
app.post("/api/admin/content", requireAuth, (req, res) => {
  const checked = validateContent(req.body);
  if (checked.error) return res.status(400).json({ error: checked.error });
  const item = checked.item;
  const id = crypto.randomUUID();
  const timestamp = now();
  try {
    db.prepare(`INSERT INTO content_items
      (id, type, category, title, slug, excerpt, body, image, event_date, event_location, published, featured, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, item.type, item.category, item.title, item.slug, item.excerpt, item.body, item.image, item.event_date, item.event_location, Number(item.published), Number(item.featured), timestamp, timestamp);
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) return res.status(409).json({ error: "That URL slug is already in use for this content." });
    throw error;
  }
  res.status(201).json(mapContent({ id, ...item, created_at: timestamp, updated_at: timestamp }));
});
app.put("/api/admin/content/:id", requireAuth, (req, res) => {
  const checked = validateContent(req.body);
  if (checked.error) return res.status(400).json({ error: checked.error });
  const item = checked.item;
  try {
    const result = db.prepare(`UPDATE content_items SET type=?, category=?, title=?, slug=?, excerpt=?, body=?, image=?,
      event_date=?, event_location=?, published=?, featured=?, updated_at=? WHERE id=?`)
      .run(item.type, item.category, item.title, item.slug, item.excerpt, item.body, item.image, item.event_date, item.event_location, Number(item.published), Number(item.featured), now(), req.params.id);
    if (!result.changes) return res.status(404).json({ error: "This content item no longer exists." });
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) return res.status(409).json({ error: "That URL slug is already in use for this content." });
    throw error;
  }
  res.json({ ok: true });
});
app.delete("/api/admin/content/:id", requireAuth, (req, res) => {
  const result = db.prepare("DELETE FROM content_items WHERE id = ?").run(req.params.id);
  if (!result.changes) return res.status(404).json({ error: "This content item no longer exists." });
  res.json({ ok: true });
});
app.patch("/api/admin/submissions/:id", requireAuth, requireAdmin, (req, res) => {
  const body = isRecord(req.body) ? req.body : {};
  const status = typeof body.status === "string" ? body.status : "";
  if (!["new", "reviewing", "closed"].includes(status)) return res.status(400).json({ error: "Choose a valid review status." });
  const result = db.prepare("UPDATE submissions SET status = ? WHERE id = ?").run(status, req.params.id);
  if (!result.changes) return res.status(404).json({ error: "This submission no longer exists." });
  res.json({ ok: true });
});
app.put("/api/admin/settings", requireAuth, requireAdmin, (req, res) => {
  if (!isRecord(req.body)) return res.status(400).json({ error: "Provide website settings as a valid form." });
  const existing = {};
  for (const row of db.prepare("SELECT key, value FROM site_settings").all()) existing[row.key] = JSON.parse(row.value);
  const homeInput = isRecord(req.body.home) ? req.body.home : {};
  const home = {
    heroEyebrow: String(homeInput.heroEyebrow ?? existing.home.heroEyebrow).trim().slice(0, 100),
    headline: String(homeInput.headline ?? existing.home.headline).trim().slice(0, 100),
    headlineHighlight: String(homeInput.headlineHighlight ?? existing.home.headlineHighlight).trim().slice(0, 100),
    heroDescription: String(homeInput.heroDescription ?? existing.home.heroDescription).trim().slice(0, 500),
    handwritten: String(homeInput.handwritten ?? existing.home.handwritten).trim().slice(0, 120),
    aboutTitle: String(homeInput.aboutTitle ?? existing.home.aboutTitle).trim().slice(0, 120),
    aboutDescription: String(homeInput.aboutDescription ?? existing.home.aboutDescription).trim().slice(0, 700),
    heroImage: String(homeInput.heroImage ?? existing.home.heroImage).trim().slice(0, 1000)
  };
  if (home.heroImage && !home.heroImage.startsWith("/uploads/") && !/^https:\/\/images\.unsplash\.com\//.test(home.heroImage)) {
    return res.status(400).json({ error: "Use an uploaded image or a secure Unsplash image URL for the homepage." });
  }
  if (Array.isArray(req.body.impacts) && req.body.impacts.some((item) => !isRecord(item))) {
    return res.status(400).json({ error: "Check each impact statistic and try again." });
  }
  const contactInput = isRecord(req.body.contact) ? req.body.contact : {};
  const socialInput = isRecord(req.body.socials) ? req.body.socials : {};
  const next = {
    home,
    contact: {
      email: String(contactInput.email ?? existing.contact.email ?? "").trim().slice(0, 254),
      phone: String(contactInput.phone ?? existing.contact.phone ?? "").trim().slice(0, 60),
      location: String(contactInput.location ?? existing.contact.location ?? "").trim().slice(0, 240)
    },
    socials: {},
    impacts: Array.isArray(req.body.impacts) ? req.body.impacts.slice(0, 8).map((item) => ({
      value: Math.max(0, Math.min(1000000000, Number(item.value) || 0)),
      suffix: String(item.suffix || "").slice(0, 8),
      label: String(item.label || "").trim().slice(0, 80),
      confirmed: item.confirmed === true
    })) : existing.impacts
  };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.contact.email) && next.contact.email !== "") {
    return res.status(400).json({ error: "Enter a valid contact email address." });
  }
  const socialDomains = {
    facebook: "facebook.com", x: "x.com", youtube: "youtube.com", linkedin: "linkedin.com", instagram: "instagram.com"
  };
  for (const [name, domain] of Object.entries(socialDomains)) {
    const rawUrl = socialInput[name] ?? existing.socials[name] ?? "";
    const url = typeof rawUrl === "string" ? rawUrl.trim().slice(0, 500) : "";
    next.socials[name] = url;
    if (!url) continue;
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || (parsed.hostname !== domain && !parsed.hostname.endsWith(`.${domain}`))) {
        return res.status(400).json({ error: `Enter a secure ${name} profile URL.` });
      }
    } catch {
      return res.status(400).json({ error: `Enter a valid ${name} profile URL.` });
    }
  }
  const save = db.prepare("INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const [key, value] of Object.entries(next)) save.run(key, JSON.stringify(value));
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  res.json(next);
});
app.post("/api/admin/users", requireAuth, requireAdmin, (req, res) => {
  const body = isRecord(req.body) ? req.body : {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 14 || password.length > 200) {
    return res.status(400).json({ error: "Enter a valid email and a password between 14 and 200 characters." });
  }
  const id = crypto.randomUUID();
  try {
    db.prepare("INSERT INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, 'editor', ?)")
      .run(id, email, passwordHash(password), now());
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) return res.status(409).json({ error: "An account already uses that email." });
    throw error;
  }
  res.status(201).json({ id, email, role: "editor" });
});

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, UPLOAD_DIR),
    filename: (_req, file, callback) => {
      const ext = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" }[file.mimetype];
      callback(null, `${crypto.randomUUID()}${ext || ".img"}`);
    }
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => callback(null, ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype))
});
app.post("/api/admin/upload", requireAuth, upload.single("image"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose a JPEG, PNG, WebP or GIF image (maximum 8 MB)." });
  const header = Buffer.alloc(12);
  const fd = fs.openSync(req.file.path, "r");
  fs.readSync(fd, header, 0, 12, 0);
  fs.closeSync(fd);
  const valid = header[0] === 0xff && header[1] === 0xd8
    || header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    || header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WEBP"
    || header.toString("ascii", 0, 3) === "GIF";
  if (!valid) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: "The uploaded file is not a supported image." });
  }
  res.status(201).json({ url: `/uploads/${path.basename(req.file.path)}` });
});

app.use("/api", (_req, res) => res.status(404).json({ error: "This API route was not found." }));
if (fs.existsSync(path.join(ROOT, "dist"))) {
  app.use(express.static(path.join(ROOT, "dist"), { maxAge: production ? "1h" : 0 }));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) return next();
    res.sendFile(path.join(ROOT, "dist", "index.html"));
  });
}
app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ error: "The image could not be uploaded. Check its type and size." });
  }
  if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Request body must be valid JSON." });
  if (error.type === "entity.too.large") return res.status(413).json({ error: "Request body is too large." });
  console.error(error);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});

const port = Number(process.env.PORT) || (production ? 10000 : 3001);
const host = production ? "0.0.0.0" : (process.env.HOST || "127.0.0.1");
app.listen(port, host, () => console.log(`Climate Watch Africa API listening on http://${host}:${port}`));

let newsSyncRunning = false;
const MAX_IMAGE_LOOKUPS_PER_SYNC = 10;
const IMAGE_LOOKUP_BATCH_SIZE = 5;
async function syncClimateWatchOnlineNews() {
  if (newsSyncRunning) return;
  newsSyncRunning = true;
  try {
    const items = await fetchNewsFeedPages();
    const hasImage = db.prepare("SELECT image FROM content_items WHERE source_url = ?");
    const imageLookups = items.filter((item) => !item.image_url && !hasImage.get(item.source_url)?.image).slice(0, MAX_IMAGE_LOOKUPS_PER_SYNC);
    for (let offset = 0; offset < imageLookups.length; offset += IMAGE_LOOKUP_BATCH_SIZE) {
      const batch = imageLookups.slice(offset, offset + IMAGE_LOOKUP_BATCH_SIZE);
      await Promise.all(batch.map(async (item) => {
        try {
          item.image_url = await fetchArticleImage(item.source_url);
          if (!item.image_url) console.error(`Climate Watch Online image lookup returned no image for ${item.slug}.`);
        } catch (error) {
          console.error(`Climate Watch Online image lookup failed for ${item.slug}:`, error.message);
        }
      }));
      if (offset + IMAGE_LOOKUP_BATCH_SIZE < imageLookups.length) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
    const imported = importNewsItems(db, items);
    if (imported) console.log(`Imported ${imported} new Climate Watch Online headline(s).`);
  } catch (error) {
    console.error("Climate Watch Online news sync failed:", error.message);
  } finally {
    newsSyncRunning = false;
  }
}
setTimeout(syncClimateWatchOnlineNews, 5000);
setInterval(syncClimateWatchOnlineNews, 15 * 60 * 1000).unref();
