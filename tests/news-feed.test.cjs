const test = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { extractArticleImage, fetchArticleImage, fetchNewsFeedPages, importNewsItems, parseNewsFeed } = require("../server/news-feed.cjs");

const feed = `<?xml version="1.0"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>
  <item>
    <title><![CDATA[Climate & Communities]]></title>
    <link>https://climatewatchonline.com/climate-communities/</link>
    <pubDate>Fri, 11 Dec 2026 02:40:14 +0000</pubDate>
    <dc:creator><![CDATA[A. Reporter]]></dc:creator>
    <description><![CDATA[By: A. Reporter | Climate Desk |December 10, 2026|Residents face water shortages across the county, affecting families and local services.]]></description>
    <content:encoded><![CDATA[<img src="https://climatewatchonline.com/wp-content/uploads/photo-300.jpg" srcset="https://climatewatchonline.com/wp-content/uploads/photo-300.jpg 300w, https://climatewatchonline.com/wp-content/uploads/photo-900.jpg 900w"/>Full copyrighted article text must not be imported.]]></content:encoded>
  </item>
  <item>
    <title>Unsafe source</title>
    <link>https://example.com/copied-story/</link>
    <pubDate>Fri, 11 Dec 2026 02:40:14 +0000</pubDate>
  </item>
  <item>
    <title>Unsafe protocol</title>
    <link>http://climatewatchonline.com/insecure/</link>
    <pubDate>Fri, 11 Dec 2026 02:40:14 +0000</pubDate>
  </item>
</channel></rss>`;

test("RSS import reads metadata and source links without copying article content", () => {
  const items = parseNewsFeed(feed);
  assert.equal(items.length, 1);
  assert.deepEqual(items[0], {
    title: "Climate & Communities",
    slug: "climate-communities",
    excerpt: "Residents face water shortages across the county, affecting families and local services.",
    image_url: "https://climatewatchonline.com/wp-content/uploads/photo-900.jpg",
    source_url: "https://climatewatchonline.com/climate-communities/",
    published_at: "2026-12-11T02:40:14.000Z"
  });
  assert.equal(JSON.stringify(items).includes("Full copyrighted article text"), false);
});

test("RSS parser refuses malformed XML and non-article source hosts", () => {
  assert.throws(() => parseNewsFeed("<rss><channel>"), /valid XML/i);
  const hostile = feed.replace("https://example.com/copied-story/", "https://climatewatchonline.com.evil.example/story/");
  assert.equal(parseNewsFeed(hostile).length, 1);
});

test("RSS sync combines paged stories and stops at an empty page", async () => {
  const secondPage = feed
    .replace("Climate & Communities", "A Second Climate Story")
    .replace(/climate-communities/g, "a-second-climate-story");
  const pages = [feed, secondPage, "<rss version=\"2.0\"><channel></channel></rss>"];
  const requestedPages = [];
  const items = await fetchNewsFeedPages(async (url) => {
    requestedPages.push(new URL(url).searchParams.get("paged") || "1");
    return { ok: true, text: async () => pages[requestedPages.length - 1] };
  });

  assert.deepEqual(requestedPages, ["1", "2", "3"]);
  assert.equal(items.length, 2);
  assert.equal(items[1].source_url, "https://climatewatchonline.com/a-second-climate-story/");
});

test("RSS sync reports a failed feed page", async () => {
  await assert.rejects(
    fetchNewsFeedPages(async () => ({ ok: false, status: 503 })),
    /RSS feed page 1 request failed \(503\)/
  );
});

test("article image fallback only accepts Open Graph images from the source site", () => {
  const image = "https://climatewatchonline.com/wp-content/uploads/featured.jpg";
  assert.equal(extractArticleImage(`<meta content="${image}" property="og:image">`), image);
  assert.equal(extractArticleImage('<meta property="og:image" content="https://images.example.test/photo.jpg">'), "");
  assert.equal(extractArticleImage(`<meta property="og:image" content="${image}">${"x".repeat(2 * 1024 * 1024)}`), "");
});

test("article image fetching validates redirects, reads large-page metadata, and caps body reads", async () => {
  const originalFetch = global.fetch;
  const requests = [];
  try {
    global.fetch = async (url) => {
      requests.push(String(url));
      return {
        status: 302,
        ok: false,
        url: String(url),
        headers: new Headers({ location: "https://images.example.test/redirected" }),
        body: null
      };
    };
    assert.equal(await fetchArticleImage("https://climatewatchonline.com/story/"), "");
    assert.deepEqual(requests, ["https://climatewatchonline.com/story/"]);

    requests.length = 0;
    const image = "https://climatewatchonline.com/wp-content/uploads/featured.jpg";
    const largePage = new TextEncoder().encode(`<html><head><meta property="og:image" content="${image}"></head><body>${"x".repeat(2 * 1024 * 1024)}</body></html>`);
    global.fetch = async (url) => ({
      status: 200,
      ok: true,
      url: String(url),
      headers: new Headers({ "content-length": String(largePage.byteLength) }),
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(largePage);
          controller.close();
        }
      })
    });
    assert.equal(await fetchArticleImage("https://climatewatchonline.com/story/"), image);

    requests.length = 0;
    global.fetch = async (url) => {
      requests.push(String(url));
      return {
        status: 200,
        ok: true,
        url: String(url),
        headers: new Headers(),
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array(2 * 1024 * 1024 + 1));
          }
        })
      };
    };
    assert.equal(await fetchArticleImage("https://climatewatchonline.com/story/"), "");
    assert.deepEqual(requests, ["https://climatewatchonline.com/story/"]);
  } finally {
    global.fetch = originalFetch;
  }
});

test("imported stories are attributed, published, and idempotent", () => {
  const database = new DatabaseSync(":memory:");
  database.exec(`CREATE TABLE content_items (
    id TEXT PRIMARY KEY, type TEXT, category TEXT, title TEXT, slug TEXT, excerpt TEXT, body TEXT,
    image TEXT, event_date TEXT, event_location TEXT, published INTEGER, featured INTEGER,
    created_at TEXT, updated_at TEXT, source_url TEXT NOT NULL DEFAULT '',
    UNIQUE(type, slug)
  ); CREATE UNIQUE INDEX content_source_url_unique ON content_items(source_url) WHERE source_url <> '';`);
  const items = parseNewsFeed(feed);
  const legacyItem = { ...items[0], excerpt: "Published by Climate Watch Online. Read the original story.", image_url: "" };
  assert.equal(importNewsItems(database, [legacyItem]), 1);
  assert.equal(importNewsItems(database, items), 0);

  const row = database.prepare("SELECT * FROM content_items").get();
  assert.equal(row.published, 1);
  assert.equal(row.category, "news");
  assert.equal(row.source_url, items[0].source_url);
  assert.equal(row.excerpt, items[0].excerpt);
  assert.equal(row.image, items[0].image_url);
  assert.match(row.body, /Climate Watch Online/);
  assert.doesNotMatch(row.body, /Full copyrighted article text/);
  database.close();
});
