# Climate Watch API for Render

This package contains only the Express API. It does not include the website frontend, a database, uploaded files, or credentials.

## Deploy

1. Extract this folder and upload its contents to a GitHub repository. Render deploys web services from a Git repository; it does not deploy a source ZIP directly. The package includes a Dockerfile for Render Docker-runtime services and `render.yaml` for native Node Blueprint deployment. Its start command forces production mode and binds to `0.0.0.0:10000`, even if local-only `HOST`, `PORT`, or `NODE_ENV` values were copied into Render settings.
2. In Render, create a **Blueprint** from that repository and use `render.yaml`.
3. Enter `ADMIN_EMAIL` and a new `ADMIN_PASSWORD` when prompted. Use a unique password between 14 and 200 characters. Keep credentials in Render's environment settings, not in source files or chat.
4. The Blueprint provisions a persistent disk at `/var/data`. The database and uploaded images are stored there; persistent storage and the selected Render service plan may incur charges.
5. Wait for the service to become live, then check `https://YOUR-SERVICE.onrender.com/api/health`. It should return `{"ok":true}`.

The API uses `https://climatewatchafrica.netlify.app` as its allowed website origin. If the Netlify site uses a different domain, update `PUBLIC_APP_URL` in Render to that exact origin.

## Connect Netlify

After deployment, copy the Render service origin (for example, `https://climate-watch-api.onrender.com`). Add these rules to the Netlify site's `public/_redirects`, placing them before the SPA fallback:

```text
/api/* https://YOUR-SERVICE.onrender.com/api/:splat 200
/uploads/* https://YOUR-SERVICE.onrender.com/uploads/:splat 200
/* /index.html 200
```

Rebuild and redeploy the frontend after changing the redirects. The administrator page remains `https://climatewatchafrica.netlify.app/admin/login`.

The first backend deployment starts a new database, seeds the default programs/settings, and provisions the initial admin from the Render environment variables. Existing local database records are not included in this package.

## News feed

The API syncs new articles from Climate Watch Online's public RSS feed at startup and every 15 minutes. It stores the headline, short RSS description, publication date, and source-hosted article image with an attributed link; if a feed item has no image, it checks up to five source article pages per sync for an Open Graph image. It does not copy the full article text or media files. Imported stories are published automatically and link directly to the original article. The feed must be reachable from the Render service.
