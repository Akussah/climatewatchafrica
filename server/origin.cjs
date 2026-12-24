const LOCAL_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3001",
  "http://127.0.0.1:3001"
];

function isRequestOriginAllowed(origin, { publicAppUrl, renderExternalUrl } = {}) {
  if (!origin) return true;
  return new Set([publicAppUrl, renderExternalUrl, ...LOCAL_ORIGINS].filter(Boolean)).has(origin);
}

module.exports = { isRequestOriginAllowed };
