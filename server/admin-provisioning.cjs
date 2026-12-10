const crypto = require("node:crypto");
const { passwordHash } = require("./passwords.cjs");

function provisionAdmin(database, emailValue, passwordValue, timestamp) {
  const email = typeof emailValue === "string" ? emailValue.trim().toLowerCase() : "";
  const password = typeof passwordValue === "string" ? passwordValue : "";
  if (!email && !password) return "unconfigured";

  database.exec("BEGIN IMMEDIATE");
  let transactionOpen = true;
  try {
    if (database.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get()) {
      database.exec("COMMIT");
      transactionOpen = false;
      return "administrator-exists";
    }
    if (!email || password.length < 14 || password.length > 200) {
      throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD between 14 and 200 characters to provision the initial admin.");
    }
    if (database.prepare("SELECT id FROM users WHERE email = ?").get(email)) {
      database.exec("COMMIT");
      transactionOpen = false;
      return "account-exists";
    }
    database.prepare(
      "INSERT INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, 'admin', ?)"
    ).run(crypto.randomUUID(), email, passwordHash(password), timestamp());
    database.exec("COMMIT");
    transactionOpen = false;
    return "created";
  } catch (error) {
    if (transactionOpen) {
      try {
        database.exec("ROLLBACK");
      } catch {
        throw new Error("Administrator provisioning failed and rollback could not be confirmed.");
      }
    }
    throw error;
  }
}

module.exports = { provisionAdmin };
