# Climate Watch Africa website

A responsive React and Vite website with an Express API, SQLite content store, authenticated admin dashboard, and configurable content, impact figures, contact details, and social links.

## Run locally

1. Use Node.js 22.13 or newer.
2. Copy `.env.example` to `.env`. Set a real admin email, a unique password between 14 and 200 characters, and a random session secret of at least 32 characters.
3. Install and start the app:

   ```powershell
   npm install
   npm run dev
   ```

4. Open `http://127.0.0.1:5173`. The admin login is at `/admin`.

The local database is created at `data/climate-watch.sqlite` on first run. Uploaded images are stored in `public/uploads`.

### Backups and restoration

Create a verified, WAL-consistent SQLite snapshot without stopping the app:

```powershell
npm run backup:db
```

The command writes a new timestamped file in `data/` and refuses to overwrite an existing backup. For a paired database-and-uploads backup, stop the app first, run the command, and copy `public/uploads` to the same dated backup location. Do not copy only `climate-watch.sqlite` while the server is running; recent records may still be in the WAL file.

To restore, stop the app. Move the current database and any `climate-watch.sqlite-wal` / `climate-watch.sqlite-shm` files into a dated rollback folder, copy the verified snapshot to `data/climate-watch.sqlite`, and restart the app. Keep the rollback files and uploads backup until the restored site and database integrity have been checked. Never restore while the app is running.

Run the focused automated tests with `npm test`. `npm run check` runs the tests and production build.

### Sensitive administrative operation: administrator recovery

`npm run recover:admin -- "C:\path\to\climate-watch.sqlite"` is a sensitive operation for an administrator who has separately confirmed authority to recover the account. The recovery utility currently supports Windows only. Before proceeding, make a verified database backup, stop the application, and use the exact database path you intend to change. The utility refuses to create a database, requires an interactive terminal, displays the resolved database target, checks stable file identity to detect hard-link aliases to the project database, rejects databases containing triggers, and requires explicit confirmation. On Windows it holds a no-delete-sharing file handle for the resolved database during the write and verification steps, in addition to rechecking file identity before and after opens and during the transaction. Run it only from a trusted maintenance environment where untrusted users or processes cannot alter the directory's permissions. By default, the operator enters the intended administrator identity and new password in hidden prompts. With `--use-env`, it instead loads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from the project `.env` file without echoing them; by default, the configured email must match the existing administrator, and the password must satisfy the 14–200 character policy. `--change-email` may be combined with `--use-env` to explicitly replace the existing administrator's login email with `ADMIN_EMAIL`; the new email must be valid and unused. This also changes the administrator password and invalidates that administrator's sessions. Both modes require the operator to type `RECOVER ADMIN` before any write, and the confirmation prompt describes email changes when requested. The utility verifies exact before/after rows for users, sessions, content, settings, and submissions. It does not create accounts or change content, settings, submissions, or other users' sessions.

The project database requires an additional deliberate opt-in:

```powershell
npm run recover:admin -- "C:\Projects\CLIMATE WATCH\data\climate-watch.sqlite" --allow-original
```

Use that option only after separate, explicit owner approval for recovery against the original database. To reset the password using `.env` while keeping the existing login email, include both explicit safeguards:

```powershell
npm run recover:admin -- "C:\Projects\CLIMATE WATCH\data\climate-watch.sqlite" --use-env --allow-original
```

To also change the administrator login email to the `.env` `ADMIN_EMAIL`, require explicit owner approval for that email change and add `--change-email`:

```powershell
npm run recover:admin -- "C:\Projects\CLIMATE WATCH\data\climate-watch.sqlite" --use-env --allow-original --change-email
```

For testing or rehearsals, use a clearly disposable database containing synthetic accounts. Keep the verified backup and rollback copy until the recovered login and site have been accepted. No audit-log facility currently exists, so the utility does not add an audit subsystem or write credentials to logs.

Changing `ADMIN_PASSWORD` does not reset an existing administrator. Startup provisioning creates an initial administrator only when no administrator exists; it never resets an existing account or creates a second administrator. Recovery is a separate, explicitly confirmed operation.

## Production

Deploy the **project root** to Render using the included `render.yaml` Blueprint. The root `Dockerfile` builds the React frontend and packages it with the Express API in one web service, so pages, `/api/*`, admin, and `/uploads/*` share one origin without a separate proxy. Render checks `/api/health`. Do not set the service's Root Directory to `render-backend`; that folder contains the older API-only Docker setup.

The Blueprint creates a persistent disk at `/var/data`. The SQLite database is stored at `/var/data/data/climate-watch.sqlite` and uploaded images at `/var/data/uploads`. The server uses Render's `PORT` value, or port `10000` when none is set, and binds to `0.0.0.0` in production. Remove any manually configured `PORT=3001` from the API-only deployment; use Render's default port `10000` for this image. Render provides the service origin automatically for origin checks, `robots.txt`, and `sitemap.xml`; if you connect a custom domain, set `PUBLIC_APP_URL` in Render to that exact HTTPS origin. Set the initial `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` between 14 and 200 characters when prompted. `SESSION_SECRET` is generated by Render. The `starter` service and persistent disk may incur charges.

Existing local database records and uploads are not automatically copied to Render. Before directing visitors to the new service, migrate a verified database backup and its matching `public/uploads` files to the persistent disk; the paths above are the target locations. The local backup/restore instructions above explain how to create a WAL-consistent database backup.

News articles are synced from Climate Watch Online's public RSS feed at startup and every 15 minutes. The site imports headlines, short RSS descriptions, publication dates, and article images with source links and attribution; full article text is not copied. New feed entries are published automatically and link readers to the original story.

No donation processor, payment credentials, organisation social profile URLs, or analytics ID have been supplied. The donations page records an information request only; it does not collect card data or accept payments. Configure confirmed profile URLs and contact details in Admin → Website settings. Configure a payment provider only after the organisation selects one and completes its merchant setup. Optional Google Analytics loads only after a visitor opts in; the Search Console verification tag can be supplied through `VITE_GSC_VERIFICATION`.

Suggested impact figures from the brief start as **proposed targets**, not verified results. An administrator must confirm each figure before it is labelled as reported impact.
