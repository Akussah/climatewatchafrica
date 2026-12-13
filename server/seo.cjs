const staticPaths = [
  "/", "/about", "/mission", "/programs", "/projects", "/news", "/live", "/events",
  "/get-involved", "/volunteer", "/membership", "/partnerships", "/donations",
  "/contact", "/privacy", "/terms",
  "/programs/environmental-education", "/programs/climate-advocacy",
  "/programs/tree-planting-restoration", "/programs/youth-empowerment",
  "/programs/community-sustainability", "/programs/green-innovation"
];

function normalizePublicOrigin(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return "";
    return url.origin;
  } catch {
    return "";
  }
}

function sitemapXml(publicUrl, content = []) {
  const origin = normalizePublicOrigin(publicUrl);
  if (!origin) return "";

  const locations = new Map(staticPaths.map((route) => [`${origin}${route}`, ""]));
  const prefixes = { program: "/programs", project: "/projects", article: "/news", event: "/events" };
  for (const item of content) {
    const prefix = prefixes[item.type];
    if (!prefix || !item.slug) continue;
    const location = `${origin}${prefix}/${encodeURIComponent(item.slug)}`;
    const lastModified = Number.isFinite(Date.parse(item.updated_at || "")) ? item.updated_at : "";
    locations.set(location, lastModified);
  }

  const entries = Array.from(locations, ([location, lastModified]) =>
    `  <url><loc>${escapeXml(location)}</loc>${lastModified ? `<lastmod>${escapeXml(lastModified)}</lastmod>` : ""}</url>`
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

function robotsTxt(publicUrl) {
  const origin = normalizePublicOrigin(publicUrl);
  return `User-agent: *\nAllow: /\n${origin ? `Sitemap: ${origin}/sitemap.xml\n` : ""}`;
}

function escapeXml(value) {
  return String(value).replace(/[<>&"']/g, (character) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", "\"": "&quot;", "'": "&apos;"
  })[character]);
}

module.exports = { normalizePublicOrigin, robotsTxt, sitemapXml };
