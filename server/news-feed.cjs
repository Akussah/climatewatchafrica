const crypto = require("node:crypto");
const { XMLParser, XMLValidator } = require("fast-xml-parser");

const SOURCE_HOSTS = new Set(["climatewatchonline.com", "www.climatewatchonline.com"]);
const MAX_FEED_ITEMS = 100;
const parser = new XMLParser({
  ignoreAttributes: false,
  trimValues: true,
  parseTagValue: false,
  isArray: (name) => name === "item"
});

function isSourceArticleUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:"
      && !url.username
      && !url.password
      && !url.port
      && SOURCE_HOSTS.has(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function parseNewsFeed(xml) {
  if (typeof xml !== "string" || Buffer.byteLength(xml, "utf8") > 2 * 1024 * 1024) {
    throw new Error("The Climate Watch Online RSS feed is invalid or too large.");
  }
  if (XMLValidator.validate(xml) !== true) {
    throw new Error("The Climate Watch Online RSS feed is not valid XML.");
  }

  const parsed = parser.parse(xml);
  const entries = parsed?.rss?.channel?.item;
  if (!Array.isArray(entries)) throw new Error("The Climate Watch Online RSS feed contains no items.");

  const seen = new Set();
  const items = [];
  for (const entry of entries) {
    const title = typeof entry.title === "string" ? entry.title.trim().slice(0, 180) : "";
    const link = typeof entry.link === "string" ? entry.link.trim() : "";
    if (!title || !isSourceArticleUrl(link)) continue;

    const url = new URL(link);
    const rawSlug = url.pathname.split("/").filter(Boolean).pop() || "";
    const slug = rawSlug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "").slice(0, 180);
    const timestamp = Date.parse(typeof entry.pubDate === "string" ? entry.pubDate : "");
    if (!slug || !Number.isFinite(timestamp)) continue;

    const sourceUrl = url.toString();
    if (seen.has(sourceUrl)) continue;
    seen.add(sourceUrl);
    items.push({ title, slug, source_url: sourceUrl, published_at: new Date(timestamp).toISOString() });
    if (items.length >= MAX_FEED_ITEMS) break;
  }
  return items;
}

function importNewsItems(database, items, timestamp = () => new Date().toISOString()) {
  const exists = database.prepare(
    "SELECT 1 FROM content_items WHERE source_url = ? OR (type = 'article' AND slug = ?) LIMIT 1"
  );
  const insert = database.prepare(`INSERT OR IGNORE INTO content_items
    (id, type, category, title, slug, excerpt, body, image, event_date, event_location,
     published, featured, created_at, updated_at, source_url)
    VALUES (?, 'article', 'news', ?, ?, ?, ?, '', '', '', 1, 0, ?, ?, ?)`);
  let imported = 0;

  for (const item of items) {
    if (!item || !item.title || !item.slug || !isSourceArticleUrl(item.source_url)) continue;
    if (exists.get(item.source_url, item.slug)) continue;
    const publishedAt = Number.isFinite(Date.parse(item.published_at))
      ? new Date(item.published_at).toISOString()
      : timestamp();
    const attribution = "Published by Climate Watch Online. Read the original story.";
    const result = insert.run(
      crypto.randomUUID(),
      item.title.slice(0, 180),
      item.slug.slice(0, 180),
      attribution,
      "This story was published by Climate Watch Online. Visit the source site to read the full report.",
      publishedAt,
      publishedAt,
      item.source_url
    );
    imported += result.changes;
  }
  return imported;
}

module.exports = { importNewsItems, parseNewsFeed };
