const test = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { provisionAdmin } = require("../server/admin-provisioning.cjs");
const { verifyPassword } = require("../server/passwords.cjs");

const INITIAL_PASSWORD = "Synthetic-Initial-Admin-Password-2368!";
const DIFFERENT_PASSWORD = "Synthetic-Different-Admin-Password-8571!";

function createDatabase() {
  const database = new DatabaseSync(":memory:");
  database.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'editor')),
      created_at TEXT NOT NULL
    );
  `);
  return database;
}

test("initial provisioning creates one administrator when none exists", (t) => {
  const database = createDatabase();
  t.after(() => database.close());
  const createdAt = "2026-03-04T05:06:07.000Z";
  assert.equal(
    provisionAdmin(database, "  initial-admin@example.test  ", INITIAL_PASSWORD, () => createdAt),
    "created"
  );
  const admin = database.prepare("SELECT email, password_hash, role, created_at FROM users").get();
  assert.equal(admin.email, "initial-admin@example.test");
  assert.equal(admin.role, "admin");
  assert.equal(admin.created_at, createdAt);
  assert.equal(verifyPassword(INITIAL_PASSWORD, admin.password_hash), true);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM users").get().count, 1);
});

test("startup provisioning never adds or resets an administrator when one already exists", (t) => {
  const database = createDatabase();
  t.after(() => database.close());
  provisionAdmin(database, "first-admin@example.test", INITIAL_PASSWORD, () => "first-created-at");
  const before = database.prepare("SELECT * FROM users").get();

  assert.equal(
    provisionAdmin(database, "different-admin@example.test", DIFFERENT_PASSWORD, () => "second-created-at"),
    "administrator-exists"
  );
  const after = database.prepare("SELECT * FROM users").get();
  assert.deepEqual(after, before);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'").get().count, 1);
});

test("startup provisioning does not create an administrator when credentials are unconfigured", (t) => {
  const database = createDatabase();
  t.after(() => database.close());
  assert.equal(provisionAdmin(database, "", "", () => "unused"), "unconfigured");
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM users").get().count, 0);
});
