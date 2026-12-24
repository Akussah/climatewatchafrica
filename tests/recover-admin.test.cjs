const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { PassThrough } = require("node:stream");
const {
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
} = require("../scripts/recover-admin.cjs");
const { passwordHash, verifyPassword } = require("../server/passwords.cjs");

const PREVIOUS_PASSWORD = "Synthetic-Previous-Password-9482!";
const NEW_PASSWORD = "Synthetic-Recovery-Password-7516!";

function createDisposable(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "climate-watch-recovery-disposable-"));
  const databasePath = path.join(directory, "synthetic-climate-watch.sqlite");
  const database = new DatabaseSync(databasePath);
  let open = true;
  const close = () => {
    if (!open) return;
    database.close();
    open = false;
  };
  t.after(() => {
    close();
    fs.rmSync(directory, { recursive: true, force: true });
  });
  database.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE users (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'editor')), created_at TEXT NOT NULL
    );
    CREATE TABLE sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE content_items (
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
      UNIQUE(type, slug)
    );
    CREATE INDEX content_type_published ON content_items(type, published, updated_at);
    CREATE TABLE site_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE submissions (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'reviewing', 'closed')),
      created_at TEXT NOT NULL
    );
  `);
  return { database, databasePath, close };
}

function seedAdministrator(database, options = {}) {
  const id = options.id || crypto.randomUUID();
  const email = options.email || `synthetic-admin-${crypto.randomUUID()}@example.test`;
  const password = options.password || PREVIOUS_PASSWORD;
  const createdAt = options.createdAt || "2026-01-02T03:04:05.000Z";
  database.prepare(
    "INSERT INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, 'admin', ?)"
  ).run(id, email, passwordHash(password), createdAt);
  return { id, email, password, createdAt };
}

function seedEditor(database) {
  const id = crypto.randomUUID();
  const email = `synthetic-editor-${crypto.randomUUID()}@example.test`;
  const createdAt = "2026-02-03T04:05:06.000Z";
  const hash = passwordHash("Synthetic-Editor-Password-4852!");
  database.prepare(
    "INSERT INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, 'editor', ?)"
  ).run(id, email, hash, createdAt);
  return { id, email, hash, createdAt };
}

function addSession(database, userId) {
  database.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .run(crypto.randomBytes(32).toString("hex"), userId, Date.now() + 60_000);
}

function createConfirmationStreams(confirmation = "RECOVER ADMIN") {
  const input = new PassThrough();
  input.isTTY = true;
  input.isRaw = false;
  input.setRawMode = (raw) => { input.isRaw = raw; };
  const output = new PassThrough();
  output.isTTY = true;
  const errorOutput = new PassThrough();
  let outputText = "";
  let errorText = "";
  output.on("data", (chunk) => {
    const text = chunk.toString();
    outputText += text;
    if (text.includes("Type RECOVER ADMIN")) {
      setImmediate(() => input.write(`${confirmation}\n`));
    }
  });
  errorOutput.on("data", (chunk) => { errorText += chunk.toString(); });
  return {
    input,
    output,
    errorOutput,
    getOutputText: () => outputText,
    getErrorText: () => errorText,
    close() {
      input.destroy();
      output.destroy();
      errorOutput.destroy();
    }
  };
}

async function runEnvironmentRecovery(databasePath, credentials, confirmation = "RECOVER ADMIN", flags = []) {
  const streams = createConfirmationStreams(confirmation);
  const result = await runRecovery([databasePath, "--use-env", ...flags], {
    input: streams.input,
    output: streams.output,
    errorOutput: streams.errorOutput,
    loadEnvironmentCredentials: () => credentials
  });
  const response = {
    result,
    outputText: streams.getOutputText(),
    errorText: streams.getErrorText()
  };
  streams.close();
  return response;
}

function tableRows(database, table, orderBy) {
  return database.prepare(`SELECT * FROM ${table} ORDER BY ${orderBy}`).all();
}

function expectRecoveryError(callback, messagePattern) {
  assert.throws(callback, (error) => {
    assert.match(error.message, messagePattern);
    assert.equal(error.message.includes(PREVIOUS_PASSWORD), false);
    assert.equal(error.message.includes(NEW_PASSWORD), false);
    return true;
  });
}

test("recovery changes only the synthetic administrator hash and its sessions", (t) => {
  const { database } = createDisposable(t);
  const admin = seedAdministrator(database);
  const editor = seedEditor(database);
  addSession(database, admin.id);
  addSession(database, admin.id);
  addSession(database, editor.id);
  database.prepare(
    "INSERT INTO content_items (id, type, title, slug, created_at, updated_at) VALUES (?, 'program', ?, ?, ?, ?)"
  ).run("synthetic-content", "Synthetic program", "synthetic-program", admin.createdAt, admin.createdAt);
  database.prepare("INSERT INTO site_settings (key, value) VALUES ('synthetic-setting', 'unchanged')")
    .run();
  database.prepare(
    "INSERT INTO submissions (id, type, payload, status, created_at) VALUES (?, 'contact', ?, 'new', ?)"
  ).run("synthetic-submission", '{"message":"synthetic"}', admin.createdAt);

  const oldAdminHash = database.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash;
  const editorBefore = database.prepare("SELECT * FROM users WHERE id = ?").get(editor.id);
  const contentBefore = tableRows(database, "content_items", "id");
  const settingsBefore = tableRows(database, "site_settings", "key");
  const submissionsBefore = tableRows(database, "submissions", "id");
  const recovery = recoverExistingAdmin(database, admin.email, NEW_PASSWORD);

  const recoveredAdmin = database.prepare("SELECT * FROM users WHERE id = ?").get(admin.id);
  assert.equal(recoveredAdmin.id, admin.id);
  assert.equal(recoveredAdmin.email, admin.email);
  assert.equal(recoveredAdmin.role, "admin");
  assert.equal(recoveredAdmin.created_at, admin.createdAt);
  assert.equal(recoveredAdmin.password_hash !== oldAdminHash, true);
  assert.equal(verifyPassword(NEW_PASSWORD, recoveredAdmin.password_hash), true);
  assert.equal(verifyPassword(PREVIOUS_PASSWORD, recoveredAdmin.password_hash), false);
  assert.equal(verifyPassword("Synthetic-Editor-Password-4852!", editorBefore.password_hash), true);
  const editorAfter = database.prepare("SELECT * FROM users WHERE id = ?").get(editor.id);
  assert.equal(editorAfter.id === editorBefore.id, true);
  assert.equal(editorAfter.email === editorBefore.email, true);
  assert.equal(editorAfter.password_hash === editorBefore.password_hash, true);
  assert.equal(editorAfter.role === editorBefore.role, true);
  assert.equal(editorAfter.created_at === editorBefore.created_at, true);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?").get(admin.id).count, 0);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?").get(editor.id).count, 1);
  assert.deepEqual(tableRows(database, "content_items", "id"), contentBefore);
  assert.deepEqual(tableRows(database, "site_settings", "key"), settingsBefore);
  assert.deepEqual(tableRows(database, "submissions", "id"), submissionsBefore);
  assert.equal(recovery.id, admin.id);
  assert.equal(recovery.role, "admin");
  assert.equal(database.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
  assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(), []);
});

test("recovery can explicitly change the existing administrator email", (t) => {
  const { database } = createDisposable(t);
  const admin = seedAdministrator(database);
  const editor = seedEditor(database);
  addSession(database, admin.id);
  addSession(database, editor.id);
  const replacementEmail = "synthetic-new-admin@example.test";

  const recovery = recoverExistingAdmin(database, admin.email, NEW_PASSWORD, replacementEmail);
  const recoveredAdmin = database.prepare("SELECT * FROM users WHERE id = ?").get(admin.id);
  assert.equal(recoveredAdmin.email, replacementEmail);
  assert.equal(recoveredAdmin.role, "admin");
  assert.equal(verifyPassword(NEW_PASSWORD, recoveredAdmin.password_hash), true);
  assert.equal(database.prepare("SELECT email FROM users WHERE id = ?").get(editor.id).email, editor.email);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?").get(admin.id).count, 0);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?").get(editor.id).count, 1);
  verifyCommittedRecovery(database, recovery, NEW_PASSWORD);

  const occupied = createDisposable(t);
  const occupiedAdmin = seedAdministrator(occupied.database);
  const occupiedEditor = seedEditor(occupied.database);
  addSession(occupied.database, occupiedAdmin.id);
  const oldEmail = occupied.database.prepare("SELECT email FROM users WHERE id = ?").get(occupiedAdmin.id).email;
  expectRecoveryError(
    () => recoverExistingAdmin(occupied.database, oldEmail, NEW_PASSWORD, occupiedEditor.email),
    /already in use/
  );
  assert.equal(occupied.database.prepare("SELECT email FROM users WHERE id = ?").get(occupiedAdmin.id).email, oldEmail);
  assert.equal(occupied.database.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?").get(occupiedAdmin.id).count, 1);
});

test("password policy enforces existing minimum, maximum, and confirmation rules", () => {
  validatePassword("a".repeat(MIN_PASSWORD_LENGTH), "a".repeat(MIN_PASSWORD_LENGTH));
  validatePassword("b".repeat(MAX_PASSWORD_LENGTH), "b".repeat(MAX_PASSWORD_LENGTH));
  expectRecoveryError(() => validatePassword("", ""), /at least 14/i);
  expectRecoveryError(() => validatePassword("short", "short"), /at least 14/i);
  expectRecoveryError(() => validatePassword("x".repeat(MAX_PASSWORD_LENGTH + 1), "x".repeat(MAX_PASSWORD_LENGTH + 1)), /no more than 200/i);
  expectRecoveryError(() => validatePassword(NEW_PASSWORD, PREVIOUS_PASSWORD), /do not match/i);
});

test("environment credential loading reads only project .env credentials and restores process values", () => {
  const previousEmail = process.env.ADMIN_EMAIL;
  const previousPassword = process.env.ADMIN_PASSWORD;
  const emailWasPresent = Object.hasOwn(process.env, "ADMIN_EMAIL");
  const passwordWasPresent = Object.hasOwn(process.env, "ADMIN_PASSWORD");
  const extraEnvironmentValue = process.env.CW_RECOVERY_TEST_ENV;
  const extraEnvironmentWasPresent = Object.hasOwn(process.env, "CW_RECOVERY_TEST_ENV");
  const syntheticEmail = "synthetic-env-admin@example.test";
  const syntheticPassword = "Synthetic-Env-Password-9482!";
  let loadedExpectedPath = false;
  const credentials = loadRecoveryCredentials((filePath) => {
    loadedExpectedPath = filePath === path.join(path.resolve(__dirname, ".."), ".env");
    process.env.ADMIN_EMAIL = syntheticEmail;
    process.env.ADMIN_PASSWORD = syntheticPassword;
    process.env.CW_RECOVERY_TEST_ENV = "synthetic-loaded-value";
  });
  assert.equal(loadedExpectedPath, true);
  assert.equal(credentials.email, syntheticEmail);
  assert.equal(credentials.password, syntheticPassword);
  assert.equal(Object.hasOwn(process.env, "ADMIN_EMAIL"), emailWasPresent);
  assert.equal(Object.hasOwn(process.env, "ADMIN_PASSWORD"), passwordWasPresent);
  assert.equal(process.env.ADMIN_EMAIL === previousEmail, true);
  assert.equal(process.env.ADMIN_PASSWORD === previousPassword, true);
  assert.equal(Object.hasOwn(process.env, "CW_RECOVERY_TEST_ENV"), extraEnvironmentWasPresent);
  assert.equal(process.env.CW_RECOVERY_TEST_ENV === extraEnvironmentValue, true);
});

test("environment credential validation refuses missing or malformed variables", () => {
  expectRecoveryError(() => validateEnvironmentCredentials({ password: NEW_PASSWORD }), /valid ADMIN_EMAIL/);
  expectRecoveryError(() => validateEnvironmentCredentials({ email: "synthetic@example.test" }), /ADMIN_PASSWORD/);
  expectRecoveryError(
    () => validateEnvironmentCredentials({ email: "not-an-email", password: NEW_PASSWORD }),
    /valid ADMIN_EMAIL/
  );
  expectRecoveryError(
    () => loadRecoveryCredentials(() => { process.env.ADMIN_EMAIL = "synthetic@example.test"; }),
    /ADMIN_PASSWORD/
  );
  expectRecoveryError(
    () => loadRecoveryCredentials(() => { process.env.ADMIN_PASSWORD = NEW_PASSWORD; }),
    /valid ADMIN_EMAIL/
  );
  const syntheticSecret = "Synthetic-Loader-Failure-Secret-9573!";
  let loaderFailure;
  try {
    loadRecoveryCredentials(() => { throw new Error(syntheticSecret); });
  } catch (error) {
    loaderFailure = error;
  }
  assert.match(loaderFailure.message, /could not be loaded/i);
  assert.equal(loaderFailure.message.includes(syntheticSecret), false);
});

test("missing project .env explains how to configure credentials without exposing values", () => {
  expectRecoveryError(() => loadRecoveryCredentials(() => {
    const error = new Error("synthetic missing file detail");
    error.code = "ENOENT";
    throw error;
  }), /project \.env file was not found.*\.env\.example/i);
});

test("recovery hashing remains compatible with the application's salted scrypt format", () => {
  const stored = passwordHash(PREVIOUS_PASSWORD);
  const [salt, digest] = stored.split(":");
  assert.equal(/^[a-f0-9]{32}$/.test(salt), true);
  assert.equal(/^[a-f0-9]{128}$/.test(digest), true);
  assert.equal(crypto.scryptSync(PREVIOUS_PASSWORD, salt, 64).toString("hex") === digest, true);
  assert.equal(verifyPassword(PREVIOUS_PASSWORD, stored), true);
  assert.equal(verifyPassword(NEW_PASSWORD, stored), false);
});

test("identity mismatch leaves the existing account and its sessions unchanged", (t) => {
  const { database } = createDisposable(t);
  const admin = seedAdministrator(database);
  addSession(database, admin.id);
  const hashBefore = database.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash;
  expectRecoveryError(
    () => recoverExistingAdmin(database, `wrong-${admin.email}`, NEW_PASSWORD),
    /does not match/
  );
  assert.equal(database.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash, hashBefore);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM sessions").get().count, 1);
});

test("recovery refuses zero, multiple, and editor-only administrator records", (t) => {
  const empty = createDisposable(t);
  expectRecoveryError(() => recoverExistingAdmin(empty.database, "synthetic@example.test", NEW_PASSWORD), /exactly one/);
  assert.equal(empty.database.prepare("SELECT COUNT(*) AS count FROM users").get().count, 0);
  empty.close();

  const multiple = createDisposable(t);
  seedAdministrator(multiple.database);
  seedAdministrator(multiple.database);
  expectRecoveryError(
    () => recoverExistingAdmin(multiple.database, "synthetic@example.test", NEW_PASSWORD),
    /exactly one/
  );
  assert.equal(multiple.database.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'").get().count, 2);
  multiple.close();

  const editorOnly = createDisposable(t);
  const editor = seedEditor(editorOnly.database);
  expectRecoveryError(
    () => recoverExistingAdmin(editorOnly.database, editor.email, NEW_PASSWORD),
    /exactly one/
  );
  assert.equal(editorOnly.database.prepare("SELECT role FROM users WHERE id = ?").get(editor.id).role, "editor");
  editorOnly.close();
});

test("failed session invalidation rolls back the password update", (t) => {
  const { database } = createDisposable(t);
  const admin = seedAdministrator(database);
  addSession(database, admin.id);
  const hashBefore = database.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash;
  database.exec(`
    CREATE TRIGGER reject_session_delete BEFORE DELETE ON sessions
    BEGIN SELECT RAISE(ABORT, 'synthetic rollback test'); END;
  `);
  expectRecoveryError(
    () => recoverExistingAdmin(database, admin.email, NEW_PASSWORD),
    /transaction was rolled back/
  );
  assert.equal(database.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash, hashBefore);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?").get(admin.id).count, 1);
  assert.equal(database.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
});

test("recovery rolls back a trigger that mutates protected rows without changing counts", (t) => {
  const { database } = createDisposable(t);
  const admin = seedAdministrator(database);
  database.prepare("INSERT INTO site_settings (key, value) VALUES ('synthetic-setting', 'unchanged')").run();
  const hashBefore = database.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash;
  database.exec(`
    CREATE TRIGGER synthetic_side_effect AFTER UPDATE OF password_hash ON users
    BEGIN UPDATE site_settings SET value = 'changed' WHERE key = 'synthetic-setting'; END;
  `);
  assert.throws(() => validateApplicationDatabase(database), /valid, healthy Climate Watch database/);
  expectRecoveryError(
    () => recoverExistingAdmin(database, admin.email, NEW_PASSWORD),
    /post-update state checks failed/i
  );
  assert.equal(database.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash, hashBefore);
  assert.equal(database.prepare("SELECT value FROM site_settings WHERE key = 'synthetic-setting'").get().value, "unchanged");
});

test("hidden terminal input does not echo the entered value", async () => {
  const input = new EventEmitter();
  input.isTTY = true;
  input.isRaw = false;
  input.setRawMode = (raw) => { input.isRaw = raw; };
  input.resume = () => {};
  input.pause = () => {};
  let outputText = "";
  const output = { write: (text) => { outputText += text; } };
  const pending = readHidden("Password (hidden): ", input, output, MAX_PASSWORD_LENGTH + 1);
  for (const character of NEW_PASSWORD) input.emit("keypress", character, { name: character });
  input.emit("keypress", "\r", { name: "return" });
  const result = await pending;
  assert.equal(result, NEW_PASSWORD);
  assert.equal(outputText.includes(NEW_PASSWORD), false);
  assert.equal(input.isRaw, false);
});

test("interactive CLI recovery succeeds on a synthetic database without exposing credentials", async (t) => {
  const { database, databasePath, close } = createDisposable(t);
  const admin = seedAdministrator(database);
  addSession(database, admin.id);
  const oldHash = database.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash;
  close();

  const input = new PassThrough();
  input.isTTY = true;
  input.isRaw = false;
  input.setRawMode = (raw) => { input.isRaw = raw; };
  const output = new PassThrough();
  output.isTTY = true;
  const errorOutput = new PassThrough();
  let outputText = "";
  let errorText = "";
  output.on("data", (chunk) => {
    const text = chunk.toString();
    outputText += text;
    let response;
    let ending = "\r";
    if (text.includes("Type RECOVER ADMIN")) {
      response = "RECOVER ADMIN";
      ending = "\n";
    } else if (text.includes("intended administrator identity")) {
      response = admin.email;
    } else if (text.includes("Enter the new password")) {
      response = NEW_PASSWORD;
    } else if (text.includes("Confirm the new password")) {
      response = NEW_PASSWORD;
    }
    if (response !== undefined) setImmediate(() => input.write(`${response}${ending}`));
  });
  errorOutput.on("data", (chunk) => { errorText += chunk.toString(); });

  const result = await runRecovery([databasePath], { input, output, errorOutput });
  assert.equal(result, 0);
  assert.equal(errorText, "");
  assert.match(outputText, /Database target:/);
  assert.match(outputText, /recovery completed/i);
  assert.equal(outputText.includes(admin.email), false);
  assert.equal(outputText.includes(NEW_PASSWORD), false);
  assert.equal(outputText.includes(PREVIOUS_PASSWORD), false);
  assert.equal(outputText.includes(oldHash), false);
  input.destroy();
  output.destroy();
  errorOutput.destroy();

  const verification = new DatabaseSync(databasePath, { readOnly: true });
  const recovered = verification.prepare("SELECT id, role, password_hash FROM users").get();
  assert.equal(recovered.id, admin.id);
  assert.equal(recovered.role, "admin");
  assert.equal(verifyPassword(NEW_PASSWORD, recovered.password_hash), true);
  assert.equal(verification.prepare("SELECT COUNT(*) AS count FROM sessions").get().count, 0);
  verification.close();
});

test("environment-based recovery updates one synthetic admin only after explicit confirmation", async (t) => {
  const { database, databasePath, close } = createDisposable(t);
  const admin = seedAdministrator(database);
  const editor = seedEditor(database);
  addSession(database, admin.id);
  addSession(database, editor.id);
  const oldHash = database.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash;
  close();

  const syntheticPassword = "Synthetic-Env-Recovery-Password-9862!";
  const result = await runEnvironmentRecovery(databasePath, {
    email: admin.email.toUpperCase(),
    password: syntheticPassword
  });
  assert.equal(result.result, 0);
  assert.equal(result.errorText, "");
  assert.match(result.outputText, /using ADMIN_EMAIL and ADMIN_PASSWORD from \.env/);
  assert.equal(result.outputText.includes(admin.email), false);
  assert.equal(result.outputText.includes(syntheticPassword), false);
  assert.equal(result.outputText.includes(oldHash), false);

  const verification = new DatabaseSync(databasePath, { readOnly: true });
  const recovered = verification.prepare("SELECT id, email, role, password_hash FROM users").get();
  assert.equal(recovered.id, admin.id);
  assert.equal(recovered.email, admin.email);
  assert.equal(recovered.role, "admin");
  assert.equal(verifyPassword(syntheticPassword, recovered.password_hash), true);
  assert.equal(verifyPassword(admin.password, recovered.password_hash), false);
  assert.equal(verification.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'").get().count, 1);
  assert.equal(verification.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?").get(admin.id).count, 0);
  assert.equal(verification.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?").get(editor.id).count, 1);
  verification.close();
});

test("explicit environment email-change recovery updates the admin and preserves other accounts", async (t) => {
  const { database, databasePath, close } = createDisposable(t);
  const admin = seedAdministrator(database);
  const editor = seedEditor(database);
  addSession(database, admin.id);
  addSession(database, editor.id);
  close();

  const replacementEmail = "synthetic-replacement-admin@example.test";
  const replacementPassword = "Synthetic-Changed-Email-Password-7539!";
  const result = await runEnvironmentRecovery(
    databasePath,
    { email: replacementEmail, password: replacementPassword },
    "RECOVER ADMIN",
    ["--change-email"]
  );
  assert.equal(result.result, 0);
  assert.equal(result.errorText, "");
  assert.match(result.outputText, /change the administrator login email/i);
  assert.equal(result.outputText.includes(replacementEmail), false);
  assert.equal(result.outputText.includes(replacementPassword), false);

  const verification = new DatabaseSync(databasePath, { readOnly: true });
  const recoveredAdmin = verification.prepare("SELECT email, role, password_hash FROM users WHERE id = ?").get(admin.id);
  assert.equal(recoveredAdmin.email, replacementEmail);
  assert.equal(recoveredAdmin.role, "admin");
  assert.equal(verifyPassword(replacementPassword, recoveredAdmin.password_hash), true);
  assert.equal(verification.prepare("SELECT email FROM users WHERE id = ?").get(editor.id).email, editor.email);
  assert.equal(verification.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?").get(admin.id).count, 0);
  assert.equal(verification.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?").get(editor.id).count, 1);
  verification.close();
});

test("environment recovery cancels without the exact explicit confirmation", async (t) => {
  const { database, databasePath, close } = createDisposable(t);
  const admin = seedAdministrator(database);
  addSession(database, admin.id);
  const hashBefore = database.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash;
  close();

  const syntheticPassword = "Synthetic-Env-Recovery-Password-7539!";
  const result = await runEnvironmentRecovery(
    databasePath,
    { email: admin.email, password: syntheticPassword },
    "CANCEL"
  );
  assert.equal(result.result, 1);
  assert.match(result.errorText, /confirmation was not accepted/i);
  assert.equal(result.errorText.includes(syntheticPassword), false);

  const verification = new DatabaseSync(databasePath, { readOnly: true });
  assert.equal(verification.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash, hashBefore);
  assert.equal(verification.prepare("SELECT COUNT(*) AS count FROM sessions").get().count, 1);
  verification.close();
});

test("environment recovery rejects a mismatched email without changing the synthetic database", async (t) => {
  const { database, databasePath, close } = createDisposable(t);
  const admin = seedAdministrator(database);
  addSession(database, admin.id);
  const hashBefore = database.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash;
  close();

  const syntheticPassword = "Synthetic-Env-Recovery-Password-4268!";
  const result = await runEnvironmentRecovery(databasePath, {
    email: "different-synthetic-admin@example.test",
    password: syntheticPassword
  });
  assert.equal(result.result, 1);
  assert.match(result.errorText, /configured ADMIN_EMAIL does not match/i);
  assert.equal(result.errorText.includes(admin.email), false);
  assert.equal(result.errorText.includes(syntheticPassword), false);

  const verification = new DatabaseSync(databasePath, { readOnly: true });
  assert.equal(verification.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash, hashBefore);
  assert.equal(verification.prepare("SELECT COUNT(*) AS count FROM sessions").get().count, 1);
  verification.close();
});

test("environment recovery enforces password limits without exposing values", async (t) => {
  for (const password of ["s".repeat(MIN_PASSWORD_LENGTH - 1), "l".repeat(MAX_PASSWORD_LENGTH + 1)]) {
    const { database, databasePath, close } = createDisposable(t);
    const admin = seedAdministrator(database);
    const hashBefore = database.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash;
    close();
    const result = await runEnvironmentRecovery(databasePath, { email: admin.email, password });
    assert.equal(result.result, 1);
    assert.match(result.errorText, /password must be (at least|no more than)/i);
    assert.equal(result.outputText.includes(password), false);
    assert.equal(result.errorText.includes(password), false);
    const verification = new DatabaseSync(databasePath, { readOnly: true });
    assert.equal(verification.prepare("SELECT password_hash FROM users WHERE id = ?").get(admin.id).password_hash, hashBefore);
    verification.close();
  }
});

test("missing, invalid, and non-application database targets are refused", async (t) => {
  const { database, databasePath, close } = createDisposable(t);
  validateApplicationDatabase(database);
  close();
  assert.equal(parseArguments(["synthetic.sqlite", "--allow-original"]).allowOriginal, true);
  assert.equal(parseArguments(["synthetic.sqlite", "--use-env"]).useEnv, true);
  assert.equal(parseArguments(["synthetic.sqlite", "--use-env"]).allowOriginal, false);
  assert.equal(parseArguments(["synthetic.sqlite", "--use-env", "--change-email"]).changeEmail, true);
  assert.throws(() => parseArguments(["synthetic.sqlite", "--change-email"]), /requires --use-env/);
  assert.throws(() => parseArguments([]), /existing database path/);
  assert.throws(() => parseArguments(["--password", NEW_PASSWORD]), (error) => {
    assert.equal(error.message.includes(NEW_PASSWORD), false);
    return true;
  });
  const missingPath = path.join(path.dirname(databasePath), "missing.sqlite");
  assert.throws(() => resolveDatabasePath(missingPath, false), /existing regular file/);
  assert.equal(fs.existsSync(missingPath), false);

  const invalidPath = path.join(path.dirname(databasePath), "not-an-app.sqlite");
  const invalidWriter = new DatabaseSync(invalidPath);
  invalidWriter.close();
  const invalid = new DatabaseSync(invalidPath, { readOnly: true });
  expectRecoveryError(() => validateApplicationDatabase(invalid), /valid, healthy Climate Watch database/);
  invalid.close();

  let errorText = "";
  const result = await runRecovery([], {
    input: { isTTY: false },
    output: { isTTY: false, write() {} },
    errorOutput: { write(text) { errorText += text; } }
  });
  assert.equal(result, 1);
  assert.match(errorText, /existing database path/);
  assert.equal(errorText.includes(NEW_PASSWORD), false);
});

test("hard-linked aliases share the same synthetic database file identity", (t) => {
  const { databasePath } = createDisposable(t);
  const aliasPath = path.join(path.dirname(databasePath), "synthetic-hardlink-alias.sqlite");
  fs.linkSync(databasePath, aliasPath);
  assert.equal(sameFileIdentity(databasePath, aliasPath), true);
});

test("path identity revalidation rejects a replaced synthetic database", (t) => {
  const original = createDisposable(t);
  const replacement = createDisposable(t);
  original.close();
  replacement.close();
  const originalIdentity = fs.statSync(original.databasePath, { bigint: true });
  const identity = `${originalIdentity.dev}:${originalIdentity.ino}`;
  verifyTargetUnchanged(original.databasePath, original.databasePath, identity, false);

  const displacedPath = path.join(path.dirname(original.databasePath), "displaced.sqlite");
  fs.renameSync(original.databasePath, displacedPath);
  fs.renameSync(replacement.databasePath, original.databasePath);
  assert.throws(
    () => verifyTargetUnchanged(original.databasePath, original.databasePath, identity, false),
    /target changed/
  );
});

test("Windows file lock allows SQLite access but prevents replacing the synthetic database", async (t) => {
  if (process.platform !== "win32") {
    t.skip("Windows-specific filesystem locking is unavailable on this platform.");
    return;
  }
  const { databasePath, close } = createDisposable(t);
  close();
  const directoryPath = path.dirname(databasePath);
  const movedPath = path.join(path.dirname(databasePath), "moved-synthetic.sqlite");
  const movedDirectoryPath = `${directoryPath}-moved`;
  const lock = await acquireWindowsPathLock(databasePath);
  try {
    const database = new DatabaseSync(databasePath);
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM users").get().count, 0);
    database.close();
    assert.throws(() => fs.renameSync(databasePath, movedPath));
    assert.throws(() => fs.renameSync(directoryPath, movedDirectoryPath));
  } finally {
    await lock.release();
  }
  fs.renameSync(databasePath, movedPath);
  fs.renameSync(movedPath, databasePath);
});

test("post-commit verification checks account identity, new password, and preserved records", (t) => {
  const { database, databasePath, close } = createDisposable(t);
  const admin = seedAdministrator(database);
  const expected = recoverExistingAdmin(database, admin.email, NEW_PASSWORD);
  close();
  const readOnly = new DatabaseSync(databasePath, { readOnly: true });
  verifyCommittedRecovery(readOnly, expected, NEW_PASSWORD);
  readOnly.close();
});
