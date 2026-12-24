const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const root = path.resolve(__dirname, "..");
const databasePath = path.join(root, "data", "climate-watch.sqlite");
const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const defaultDestination = path.join(root, "data", `climate-watch-backup-${timestamp}.sqlite`);
const destination = path.resolve(process.argv[2] || defaultDestination);

if (path.resolve(destination) === path.resolve(databasePath)) {
  throw new Error("The backup destination cannot be the active database file.");
}
if (fs.existsSync(destination)) throw new Error(`Backup destination already exists: ${destination}`);

fs.mkdirSync(path.dirname(destination), { recursive: true });
const database = new DatabaseSync(databasePath);
try {
  database.exec(`VACUUM INTO '${destination.replace(/'/g, "''")}'`);
} finally {
  database.close();
}

const verification = new DatabaseSync(destination);
verification.exec("PRAGMA query_only=ON");
const integrity = verification.prepare("PRAGMA integrity_check").get().integrity_check;
verification.close();
if (integrity !== "ok") throw new Error(`Backup integrity check failed: ${integrity}`);

console.log(`Verified database backup created at ${path.relative(root, destination)}`);
