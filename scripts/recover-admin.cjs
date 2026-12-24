const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { createInterface, emitKeypressEvents } = require("node:readline");
const { DatabaseSync } = require("node:sqlite");
const { passwordHash, verifyPassword } = require("../server/passwords.cjs");

const ROOT = path.resolve(__dirname, "..");
const PROJECT_DATABASE = path.join(ROOT, "data", "climate-watch.sqlite");
const MIN_PASSWORD_LENGTH = 14;
const MAX_PASSWORD_LENGTH = 200;
const TABLES = ["users", "sessions", "content_items", "site_settings", "submissions"];
const REQUIRED_COLUMNS = {
  users: ["id", "email", "password_hash", "role", "created_at"],
  sessions: ["token_hash", "user_id", "expires_at"],
  content_items: ["id", "type", "category", "title", "slug", "excerpt", "body", "image", "event_date", "event_location", "published", "featured", "created_at", "updated_at"],
  site_settings: ["key", "value"],
  submissions: ["id", "type", "payload", "status", "created_at"]
};

function safeError(message) {
  return new Error(message);
}

function validatePassword(password, confirmation) {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    throw safeError(`The password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw safeError(`The password must be no more than ${MAX_PASSWORD_LENGTH} characters.`);
  }
  if (password !== confirmation) throw safeError("The password entries do not match.");
}

function validateEnvironmentCredentials(credentials) {
  const email = typeof credentials?.email === "string" ? credentials.email.trim().toLowerCase() : "";
  const password = typeof credentials?.password === "string" ? credentials.password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw safeError("Enter a valid ADMIN_EMAIL email address.");
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw safeError(`The configured ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw safeError(`The configured ADMIN_PASSWORD must be no more than ${MAX_PASSWORD_LENGTH} characters.`);
  }
  return { email, password };
}

function loadRecoveryCredentials(loadEnvFile = process.loadEnvFile) {
  const previous = { ...process.env };
  let credentials;
  let failure;
  try {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
    if (typeof loadEnvFile !== "function") throw safeError("Environment-file loading is unavailable.");
    loadEnvFile(path.join(ROOT, ".env"));
    credentials = {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD
    };
  } catch (error) {
    failure = error?.code === "ENOENT"
      ? safeError("The project .env file was not found. Create it from .env.example and replace the template credentials before retrying.")
      : safeError("Recovery credentials could not be loaded from the project .env file.");
  } finally {
    for (const key of Object.keys(process.env)) {
      if (!Object.hasOwn(previous, key)) delete process.env[key];
    }
    for (const [key, value] of Object.entries(previous)) process.env[key] = value;
  }
  if (failure) throw failure;
  return validateEnvironmentCredentials(credentials);
}

function sameFileIdentity(firstPath, secondPath) {
  try {
    const first = fs.statSync(firstPath, { bigint: true });
    const second = fs.statSync(secondPath, { bigint: true });
    return first.dev === second.dev && first.ino === second.ino;
  } catch {
    return false;
  }
}

function identityFor(filePath) {
  const info = fs.statSync(filePath, { bigint: true });
  return `${info.dev}:${info.ino}`;
}

function verifyTargetUnchanged(databasePath, resolvedPath, identity, allowOriginal) {
  let currentPath;
  try {
    currentPath = fs.realpathSync(databasePath);
  } catch {
    throw safeError("The database target changed during recovery.");
  }
  if (currentPath !== resolvedPath || identityFor(currentPath) !== identity) {
    throw safeError("The database target changed during recovery.");
  }
  if (!allowOriginal && sameFileIdentity(currentPath, PROJECT_DATABASE)) {
    throw safeError("The project database requires the explicit --allow-original option.");
  }
}

function resolveDatabasePath(inputPath, allowOriginal) {
  if (typeof inputPath !== "string" || !inputPath.trim()) {
    throw safeError("Provide an existing database path.");
  }
  const absolutePath = path.resolve(inputPath);
  let info;
  let resolvedPath;
  try {
    info = fs.statSync(absolutePath);
    resolvedPath = fs.realpathSync(absolutePath);
  } catch {
    throw safeError("The database target must be an existing regular file.");
  }
  if (!info.isFile()) throw safeError("The database target must be an existing regular file.");
  if (!allowOriginal && sameFileIdentity(resolvedPath, PROJECT_DATABASE)) {
    throw safeError("The project database requires the explicit --allow-original option.");
  }
  return resolvedPath;
}

function parseArguments(args) {
  let databasePath = "";
  let allowOriginal = false;
  let useEnv = false;
  let changeEmail = false;
  for (const argument of args) {
    if (argument === "--allow-original") {
      if (allowOriginal) throw safeError("The --allow-original option may only be supplied once.");
      allowOriginal = true;
    } else if (argument === "--use-env") {
      if (useEnv) throw safeError("The --use-env option may only be supplied once.");
      useEnv = true;
    } else if (argument === "--change-email") {
      if (changeEmail) throw safeError("The --change-email option may only be supplied once.");
      changeEmail = true;
    } else if (argument.startsWith("-")) {
      throw safeError("Unsupported option. Never pass passwords or other credentials as command-line arguments.");
    } else if (!databasePath) {
      databasePath = argument;
    } else {
      throw safeError("Provide one existing database path.");
    }
  }
  if (!databasePath) throw safeError("Provide an existing database path.");
  if (changeEmail && !useEnv) throw safeError("The --change-email option requires --use-env.");
  return { databasePath, allowOriginal, useEnv, changeEmail };
}

function validateApplicationDatabase(database, allowTriggers = false) {
  try {
    const integrity = database.prepare("PRAGMA integrity_check").get()?.integrity_check;
    if (integrity !== "ok" || database.prepare("PRAGMA foreign_key_check").all().length) {
      throw new Error("Database integrity check failed.");
    }
    const foundTables = new Set(database.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    ).all().map((row) => row.name));
    for (const [table, required] of Object.entries(REQUIRED_COLUMNS)) {
      if (!foundTables.has(table)) throw new Error("Required application table is missing.");
      const columns = new Set(database.prepare(`PRAGMA table_info("${table}")`).all().map((row) => row.name));
      if (required.some((column) => !columns.has(column))) throw new Error("Required application column is missing.");
    }
    if (!allowTriggers) {
      const triggers = database.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'").all();
      if (triggers.length) throw new Error("Database triggers are not permitted.");
    }
  } catch {
    throw safeError("Target must be a valid, healthy Climate Watch database with no triggers.");
  }
  return true;
}

function tableRows(database, table) {
  return database.prepare(`SELECT * FROM "${table}" ORDER BY rowid`).all();
}

function captureState(database) {
  return Object.fromEntries(TABLES.map((table) => [table, tableRows(database, table)]));
}

function expectedPostRecovery(before, adminId, passwordHashValue, replacementEmail) {
  const admin = before.users.find((row) => row.id === adminId);
  return {
    users: before.users.map((row) => row.id === adminId
      ? { ...row, email: replacementEmail || row.email, password_hash: passwordHashValue }
      : row),
    sessions: before.sessions.filter((row) => row.user_id !== adminId),
    content_items: before.content_items,
    site_settings: before.site_settings,
    submissions: before.submissions,
    adminId,
    id: adminId,
    role: "admin"
  };
}

function compareRecoveryState(actual, expected) {
  return TABLES.every((table) => JSON.stringify(actual[table]) === JSON.stringify(expected[table]));
}

function verifyCommittedRecovery(database, expected, password) {
  validateApplicationDatabase(database);
  const actual = captureState(database);
  if (!compareRecoveryState(actual, expected)) {
    throw safeError("Committed recovery verification failed; protected database records did not match.");
  }
  const admin = actual.users.find((row) => row.id === expected.adminId);
  if (!admin || admin.role !== "admin" || !verifyPassword(password, admin.password_hash)) {
    throw safeError("Committed recovery verification failed for the administrator account.");
  }
  return true;
}

function recoverExistingAdmin(database, emailValue, password, replacementEmailValue) {
  validateApplicationDatabase(database, true);
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw safeError("The password must be between 14 and 200 characters.");
  }
  const admins = database.prepare("SELECT id, email, role FROM users WHERE role = 'admin'").all();
  if (admins.length !== 1) throw safeError("Recovery requires exactly one existing administrator account.");
  const email = typeof emailValue === "string" ? emailValue.trim().toLowerCase() : "";
  if (email !== admins[0].email.toLowerCase()) {
    throw safeError("The intended administrator identity does not match the existing account.");
  }
  let replacementEmail = admins[0].email;
  if (replacementEmailValue !== undefined) {
    replacementEmail = typeof replacementEmailValue === "string" ? replacementEmailValue.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replacementEmail) || replacementEmail.length > 254) {
      throw safeError("The replacement administrator email must be valid.");
    }
    if (database.prepare("SELECT 1 FROM users WHERE email = ? AND id != ?").get(replacementEmail, admins[0].id)) {
      throw safeError("The replacement administrator email is already in use.");
    }
  }

  const before = captureState(database);
  const newHash = passwordHash(password);
  const expected = expectedPostRecovery(before, admins[0].id, newHash, replacementEmail);
  let transactionOpen = false;
  try {
    database.exec("BEGIN IMMEDIATE");
    transactionOpen = true;
    const result = database.prepare("UPDATE users SET email = ?, password_hash = ? WHERE id = ? AND role = 'admin'")
      .run(replacementEmail, newHash, admins[0].id);
    if (result.changes !== 1) throw safeError("The administrator account changed before recovery.");
    database.prepare("DELETE FROM sessions WHERE user_id = ?").run(admins[0].id);
    const after = captureState(database);
    if (!compareRecoveryState(after, expected)
      || database.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok"
      || database.prepare("PRAGMA foreign_key_check").all().length) {
      throw safeError("post-update state checks failed; protected records changed unexpectedly.");
    }
    database.exec("COMMIT");
    transactionOpen = false;
  } catch (error) {
    if (transactionOpen) {
      try {
        database.exec("ROLLBACK");
      } catch {
        throw safeError("The recovery transaction failed and rollback could not be confirmed.");
      }
    }
    if (error.message === "post-update state checks failed; protected records changed unexpectedly.") throw error;
    throw safeError("The recovery transaction was rolled back; no account changes were kept.");
  }
  return expected;
}

async function acquireWindowsPathLock(databasePath) {
  if (process.platform !== "win32") throw safeError("Administrator recovery is supported on Windows only.");
  const encodedPath = Buffer.from(databasePath, "utf8").toString("base64");
  const script = [
    `$p=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encodedPath}'))`,
    "$s=$null",
    "try {",
    "$s=[System.IO.File]::Open($p,[System.IO.FileMode]::Open,[System.IO.FileAccess]::ReadWrite,[System.IO.FileShare]::ReadWrite)",
    "[Console]::Out.WriteLine('LOCKED')",
    "[Console]::Out.Flush()",
    "[Console]::ReadLine() | Out-Null",
    "} finally { if ($null -ne $s) { $s.Dispose() } }"
  ].join("; ");
  const child = spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script], {
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true
  });
  let stdout = "";
  let stderr = "";
  const ready = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(safeError("Could not lock the database target.")), 10000);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      if (stdout.includes("LOCKED")) {
        clearTimeout(timeout);
        resolve();
      }
    });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.once("error", () => {
      clearTimeout(timeout);
      reject(safeError("Could not acquire the Windows database file lock."));
    });
    child.once("exit", () => {
      clearTimeout(timeout);
      if (!stdout.includes("LOCKED")) reject(safeError(stderr ? "Could not acquire the Windows database file lock." : "Could not lock the database target."));
    });
  });
  try {
    await ready;
  } catch (error) {
    child.kill();
    throw error;
  }
  return {
    release: () => new Promise((resolve) => {
      child.once("exit", resolve);
      child.stdin.end("release\n");
      setTimeout(() => {
        if (child.exitCode === null) child.kill();
      }, 2000).unref();
    })
  };
}

function readHidden(prompt, input, output, maximumLength = MAX_PASSWORD_LENGTH) {
  return new Promise((resolve, reject) => {
    output.write(prompt);
    emitKeypressEvents(input);
    const wasRaw = Boolean(input.isRaw);
    if (input.isTTY && typeof input.setRawMode === "function") input.setRawMode(true);
    let value = "";
    const finish = (error) => {
      input.removeListener("keypress", onKeypress);
      if (input.isTTY && typeof input.setRawMode === "function") input.setRawMode(wasRaw);
      input.pause?.();
      output.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onKeypress = (character, key = {}) => {
      if (key.ctrl && key.name === "c") return finish(safeError("Recovery was cancelled."));
      if (key.name === "return" || key.name === "enter") return finish();
      if (key.name === "backspace") {
        value = value.slice(0, -1);
        return;
      }
      if (typeof character === "string" && character.length === 1 && value.length < maximumLength + 1) {
        value += character;
      }
    };
    input.on("keypress", onKeypress);
    input.resume?.();
  });
}

function askLine(question, input, output) {
  return new Promise((resolve) => {
    const reader = createInterface({ input, output, terminal: false });
    reader.question(question, (answer) => {
      reader.close();
      resolve(answer);
    });
  });
}

async function runRecovery(args, options = {}) {
  const input = options.input || process.stdin;
  const output = options.output || process.stdout;
  const errorOutput = options.errorOutput || process.stderr;
  let lock;
  let database;
  try {
    if (process.platform !== "win32") throw safeError("Administrator recovery is supported on Windows only.");
    const parsed = parseArguments(args);
    if (!input.isTTY || !output.isTTY) throw safeError("Run administrator recovery from an interactive terminal.");
    const resolvedPath = resolveDatabasePath(parsed.databasePath, parsed.allowOriginal);
    const identity = identityFor(resolvedPath);
    verifyTargetUnchanged(parsed.databasePath, resolvedPath, identity, parsed.allowOriginal);
    output.write(`Database target: ${resolvedPath}\n`);

    let credentials;
    if (parsed.useEnv) {
      output.write("using ADMIN_EMAIL and ADMIN_PASSWORD from .env.\n");
      const loader = options.loadEnvironmentCredentials || loadRecoveryCredentials;
      credentials = validateEnvironmentCredentials(loader());
    } else {
      const email = await askLine("Enter the intended administrator identity (email): ", input, output);
      const password = await readHidden("Enter the new password (hidden): ", input, output);
      const confirmation = await readHidden("Confirm the new password (hidden): ", input, output);
      validatePassword(password, confirmation);
      credentials = { email: email.trim().toLowerCase(), password };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(credentials.email) || credentials.email.length > 254) {
        throw safeError("Enter a valid intended administrator identity.");
      }
    }

    verifyTargetUnchanged(parsed.databasePath, resolvedPath, identity, parsed.allowOriginal);
    output.write(parsed.changeEmail
      ? "This will change the administrator login email to ADMIN_EMAIL, replace its password, and invalidate its sessions.\n"
      : "This will replace the existing administrator password and invalidate that account's sessions.\n");
    const confirmation = await askLine(
      parsed.changeEmail ? "Type RECOVER ADMIN to confirm the email and password change: " : "Type RECOVER ADMIN to confirm: ",
      input,
      output
    );
    if (confirmation !== "RECOVER ADMIN") {
      throw safeError("Recovery confirmation was not accepted; no changes were made.");
    }

    if (!parsed.allowOriginal && sameFileIdentity(resolvedPath, PROJECT_DATABASE)) {
      throw safeError("The project database requires the explicit --allow-original option.");
    }
    if (parsed.useEnv) {
      const admins = new DatabaseSync(resolvedPath, { readOnly: true });
      try {
        validateApplicationDatabase(admins);
        const existing = admins.prepare("SELECT id, email FROM users WHERE role = 'admin'").all();
        if (existing.length !== 1) {
          throw safeError("Recovery requires exactly one existing administrator account.");
        }
        if (!parsed.changeEmail && existing[0].email.toLowerCase() !== credentials.email) {
          throw safeError("The configured ADMIN_EMAIL does not match the existing administrator.");
        }
        if (parsed.changeEmail && admins.prepare("SELECT 1 FROM users WHERE email = ? AND id != ?")
          .get(credentials.email, existing[0].id)) {
          throw safeError("The configured ADMIN_EMAIL is already in use by another account.");
        }
      } finally {
        admins.close();
      }
    }
    validatePassword(credentials.password, credentials.password);
    lock = await acquireWindowsPathLock(resolvedPath);
    verifyTargetUnchanged(parsed.databasePath, resolvedPath, identity, parsed.allowOriginal);
    database = new DatabaseSync(resolvedPath);
    verifyTargetUnchanged(parsed.databasePath, resolvedPath, identity, parsed.allowOriginal);
    validateApplicationDatabase(database);
    const existingEmail = parsed.changeEmail
      ? database.prepare("SELECT email FROM users WHERE role = 'admin'").get()?.email
      : credentials.email;
    const recovery = recoverExistingAdmin(
      database,
      existingEmail,
      credentials.password,
      parsed.changeEmail ? credentials.email : undefined
    );
    database.close();
    database = null;
    verifyTargetUnchanged(parsed.databasePath, resolvedPath, identity, parsed.allowOriginal);
    const verification = new DatabaseSync(resolvedPath, { readOnly: true });
    try {
      verifyTargetUnchanged(parsed.databasePath, resolvedPath, identity, parsed.allowOriginal);
      verifyCommittedRecovery(verification, recovery, credentials.password);
    } finally {
      verification.close();
    }
    output.write("Administrator recovery completed and was verified.\n");
    return 0;
  } catch (error) {
    errorOutput.write(`${error.message || "Administrator recovery failed."}\n`);
    return 1;
  } finally {
    if (database) database.close();
    if (lock) await lock.release();
  }
}

if (require.main === module) {
  runRecovery(process.argv.slice(2)).then((result) => {
    process.exitCode = result;
  });
}

module.exports = {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  acquireWindowsPathLock,
  loadRecoveryCredentials,
  parseArguments,
  readHidden,
  recoverExistingAdmin,
  resolveDatabasePath,
  runRecovery,
  sameFileIdentity,
  validateApplicationDatabase,
  validateEnvironmentCredentials,
  validatePassword,
  verifyCommittedRecovery,
  verifyTargetUnchanged
};
