const crypto = require("node:crypto");
const { XMLParser, XMLValidator } = require("fast-xml-parser");

const SOURCE_HOSTS = new Set(["climatewatchonline.com", "www.climatewatchonline.com"]);
const MAX_FEED_ITEMS = 100;
const MAX_FEED_PAGES = 3;
const parser = new XMLParser({
  ignoreAttributes: false,
  trimValues: true,
  parseTagValue: false,
  isArray: (name) => name === "item"
});

function isSourceArticleUrl(value) {
  return isClimateWatchOnlineUrl(value);
}

function isClimateWatchOnlineUrl(value) {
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

function decodeHtmlEntities(value) {
  return value
    .replace(/&#(\d+);/g, (_match, code) => {
      const point = Number(code);
      return point <= 0x10ffff ? String.fromCodePoint(point) : "\uFFFD";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_match, code) => {
      const point = parseInt(code, 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : "\uFFFD";
    })
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function shortDescription(value, author = "") {
  if (typeof value !== "string") return "";
  let text = decodeHtmlEntities(value.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
  if (author) {
    const escapedAuthor = author.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    text = text.replace(new RegExp(`^(?:(?:Report\\s+)?By:?\\s*)?${escapedAuthor}(?:\\s*\\|\\s*[^|]*)?\\s*`, "i"), "");
  }
  text = text.replace(/^(?:(?:By|Report By):?\s+[^|]{1,140}\|\s*)/i, "");
  text = text.replace(/^(?:\|\s*)?[^|]{0,100}\|\s*[A-Z][a-z]+\s+\d{1,2},\s+\d{4}\|\s*/, "");
  if (text.length <= 220) return text;
  const cut = text.slice(0, 217).lastIndexOf(" ");
  return `${text.slice(0, cut > 120 ? cut : 217).trimEnd()}…`;
}

function urlFromSrcset(value) {
  if (typeof value !== "string") return "";
  const candidates = value.split(",").map((candidate) => {
    const [url, size = "0w"] = candidate.trim().split(/\s+/);
    return { url, width: Number.parseInt(size, 10) || 0 };
  });
  return candidates.sort((left, right) => right.width - left.width)[0]?.url || "";
}

function imageFromMarkup(markup) {
  if (typeof markup !== "string") return "";
  const tags = markup.match(/<img\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const srcset = tag.match(/\bsrcset=["']([^"']+)["']/i)?.[1];
    const src = tag.match(/\bsrc=["']([^"']+)["']/i)?.[1];
    const candidate = decodeHtmlEntities(urlFromSrcset(srcset) || src || "");
    if (candidate && isClimateWatchOnlineUrl(candidate)) return candidate;
  }
  return "";
}

function mediaUrl(value) {
  const media = Array.isArray(value) ? value : [value];
  for (const item of media) {
    const url = typeof item === "string" ? item : item?.["@_url"];
    if (url && isClimateWatchOnlineUrl(url)) return url;
  }
  return "";
}

function htmlAttribute(tag, name) {
  const match = tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? "";
}

function extractArticleImage(html) {
  if (typeof html !== "string" || Buffer.byteLength(html, "utf8") > 2 * 1024 * 1024) return "";
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const property = (htmlAttribute(tag, "property") || htmlAttribute(tag, "name")).toLowerCase();
    if (property !== "og:image" && property !== "og:image:secure_url") continue;
    const candidate = decodeHtmlEntities(htmlAttribute(tag, "content"));
    if (isClimateWatchOnlineUrl(candidate)) return new URL(candidate).toString();
  }
  return "";
}

async function fetchArticleImage(sourceUrl) {
  const maxBytes = 2 * 1024 * 1024;
  const signal = AbortSignal.timeout(10000);
  let url = sourceUrl;

  for (let redirects = 0; redirects <= 3; redirects += 1) {
    if (!isSourceArticleUrl(url)) return "";
    const response = await fetch(url, {
      headers: { Accept: "text/html" },
      redirect: "manual",
      signal
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || redirects === 3) return "";
      url = new URL(location, url).toString();
      continue;
    }
    if (!response.ok || !isSourceArticleUrl(response.url)) return "";
    const reader = response.body?.getReader();
    if (!reader) return "";
    const decoder = new TextDecoder();
    let html = "";
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        html += decoder.decode();
        return extractArticleImage(html);
      }
      const remaining = maxBytes - size;
      const chunk = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      size += chunk.byteLength;
      html += decoder.decode(chunk, { stream: true });
      const headEnd = /<\/head\s*>/i.exec(html);
      if (headEnd) {
        await reader.cancel();
        return extractArticleImage(html.slice(0, headEnd.index + headEnd[0].length));
      }
      if (size >= maxBytes) {
        await reader.cancel();
        return "";
      }
    }
  }
  return "";
}

function parseNewsFeed(xml) {
  if (typeof xml !== "string" || Buffer.byteLength(xml, "utf8") > 2 * 1024 * 1024) {
    throw new Error("The Climate Watch Online RSS feed is invalid or too large.");
  }
  if (XMLValidator.validate(xml) !== true) {
    throw new Error("The Climate Watch Online RSS feed is not valid XML.");
  }

  const parsed = parser.parse(xml);
  const channel = parsed?.rss?.channel;
  if (channel === undefined || channel === null || (typeof channel !== "object" && channel !== "")) {
    throw new Error("The Climate Watch Online RSS feed is not valid RSS.");
  }
  const entries = channel?.item;
  if (!Array.isArray(entries)) return [];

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
    const author = typeof entry["dc:creator"] === "string" ? entry["dc:creator"].trim() : "";
    const imageUrl = mediaUrl(entry["media:content"])
      || mediaUrl(entry["media:thumbnail"])
      || imageFromMarkup(entry["content:encoded"])
      || imageFromMarkup(entry.description);
    items.push({
      title,
      slug,
      excerpt: shortDescription(entry.description, author),
      image_url: imageUrl,
      source_url: sourceUrl,
      published_at: new Date(timestamp).toISOString()
    });
    if (items.length >= MAX_FEED_ITEMS) break;
  }
  return items;
}

async function fetchNewsFeedPages(fetcher = fetch) {
  const items = [];
  const seen = new Set();
  for (let page = 1; page <= MAX_FEED_PAGES && items.length < MAX_FEED_ITEMS; page += 1) {
    const url = new URL("https://climatewatchonline.com/feed/");
    if (page > 1) url.searchParams.set("paged", String(page));
    const response = await fetcher(url, {
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error(`RSS feed page ${page} request failed (${response.status}).`);

    const pageItems = parseNewsFeed(await response.text());
    if (!pageItems.length) break;
    for (const item of pageItems) {
      if (seen.has(item.source_url)) continue;
      seen.add(item.source_url);
      items.push(item);
      if (items.length >= MAX_FEED_ITEMS) break;
    }
  }
  return items;
}

function importNewsItems(database, items, timestamp = () => new Date().toISOString()) {
  const exists = database.prepare(
    "SELECT id, source_url FROM content_items WHERE source_url = ? OR (type = 'article' AND slug = ?) LIMIT 1"
  );
  const refresh = database.prepare(`UPDATE content_items SET
    title = ?,
    excerpt = CASE WHEN ? <> '' THEN ? ELSE excerpt END,
    image = CASE WHEN ? <> '' THEN ? ELSE image END,
    updated_at = ?
    WHERE id = ?`);
  const insert = database.prepare(`INSERT OR IGNORE INTO content_items
    (id, type, category, title, slug, excerpt, body, image, event_date, event_location,
     published, featured, created_at, updated_at, source_url)
    VALUES (?, 'article', 'news', ?, ?, ?, ?, ?, '', '', 1, 0, ?, ?, ?)`);
  let imported = 0;

  for (const item of items) {
    if (!item || !item.title || !item.slug || !isSourceArticleUrl(item.source_url)) continue;
    const publishedAt = Number.isFinite(Date.parse(item.published_at))
      ? new Date(item.published_at).toISOString()
      : timestamp();
    const excerpt = item.excerpt || "Published by Climate Watch Online. Read the original story.";
    const image = item.image_url && isClimateWatchOnlineUrl(item.image_url) ? item.image_url : "";
    const existing = exists.get(item.source_url, item.slug);
    if (existing) {
      if (existing.source_url === item.source_url) {
        refresh.run(
          item.title.slice(0, 180),
          item.excerpt,
          excerpt,
          image,
          image,
          publishedAt,
          existing.id
        );
      }
      continue;
    }
    const result = insert.run(
      crypto.randomUUID(),
      item.title.slice(0, 180),
      item.slug.slice(0, 180),
      excerpt,
      "This story was published by Climate Watch Online. Visit the source site to read the full report.",
      image,
      publishedAt,
      publishedAt,
      item.source_url
    );
    imported += result.changes;
  }
  return imported;
}

module.exports = { extractArticleImage, fetchArticleImage, fetchNewsFeedPages, importNewsItems, parseNewsFeed };
