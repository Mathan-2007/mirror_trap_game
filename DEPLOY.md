# Mirror Trap 1.2 — Render + Neon

Apply this update-only archive inside the existing v1.1 project root. Keep your `data/` folder. No frontend or game engine changes. The server continues using SQLite locally unless DATABASE_URL is set. Render refuses to start without DATABASE_URL to avoid losing data on its ephemeral filesystem.

## 1. Neon
Create a free PostgreSQL project at https://console.neon.tech/. Choose a region close to the Render service. Click Connect, select your database/role, and copy the connection URL with SSL enabled. Keep it private. The database tables are created automatically at server startup. Use a dedicated database for Mirror Trap.

## 2. GitHub
Run `npm install`, `npm test`, and `npm run build` locally with Node 22.16+ before pushing. Commit the generated package-lock.json along with the update files. Ensure `.env`, `data/`, and any database dumps are not committed. Create an empty repository on GitHub if you do not have one; push the existing project. Never commit DATABASE_URL or ADMIN_TOKEN.

## 3. Render
Open https://dashboard.render.com/ and select New > Blueprint, connect the repository and choose its branch. The root render.yaml requests one free Node web service, auto-generated admin token, and a health check. Enter the private Neon DATABASE_URL when prompted. Review the selected plan and any costs before deploying. Alternatively use New > Web Service, Free plan, build command `npm ci --include=dev && npm run build`, start command `npm start`, health path `/api/health`, and the env vars in render.yaml. Render provides PORT and RENDER_EXTERNAL_URL; do not hardcode a port or use localhost for PUBLIC_ORIGIN. If you later use a custom domain set PUBLIC_ORIGIN to its exact HTTPS origin (no trailing slash).

## 4. Verify
Open the actual HTTPS URL provided by Render. Check `/api/health` returns `{"ok":true}`, complete a puzzle, open statistics, reload, and confirm persistence after a service restart. Test mobile controls and challenge links. For admin metrics visit `/admin.html` and use the ADMIN_TOKEN from Render environment (never share it). Free Render web services sleep after inactivity; the first load after sleep can be slow. Current API rate limiting is instance-local and uses the socket IP; behind a shared reverse proxy it may throttle unrelated users. A trusted-proxy-aware or distributed limiter should be configured before larger traffic campaigns. No ads are enabled.

## Optional: migrate existing SQLite records
Only needed if you want to keep previous local database records. Stop the old server first; back up the entire data directory. Use a private terminal to load the Neon DATABASE_URL and run `npm run migrate:sqlite` from the project root. Set DB_PATH if the old file is not data/mirror-trap.sqlite. This copies rows transactionally, preserves token hashes, maps player IDs, and skips duplicate runs. It does not delete the SQLite file. Browser cookies and localStorage are origin-specific: localhost profiles will not automatically be recognized at the new public domain, even if their historical records are imported.

## Testing
`npm test` includes the existing SQLite/engine tests and skips the new PostgreSQL test unless TEST_DATABASE_URL is set. To test against PostgreSQL use a separate disposable Neon database (not your production database), set TEST_DATABASE_URL privately and run `npm run test:postgres`. The test writes a temporary puzzle and player results. Do not run it against a production database. PostgreSQL connection and React build must be checked on your laptop/host. No hosted resources have been created by this package.

## Production preparation

Startup loads a local `.env` if present; Render environment variables take precedence. Never upload `.env`. On Render leave `PUBLIC_ORIGIN` unset to use `RENDER_EXTERNAL_URL`; set it only for a custom HTTPS domain. `DATABASE_URL` is required on Render, `COOKIE_SECURE=true` enables secure cookies, and `ADMIN_TOKEN` is generated privately by the Blueprint. The build explicitly installs development tools with `npm ci --include=dev`; Node is pinned in `render.yaml`.

The Blueprint provisions only a free web service in Singapore, near the configured Neon region. It does not provision a Render database or disk. Select the private `mirror-trap` repository through Render's GitHub integration. Supply the Neon URL only in Render's secret environment field. Do not add a payment method or enable paid resources; review workspace usage and spending settings. Render Free has idle sleep and quotas and is intended for hobby/preview use, not production availability guarantees. See https://render.com/docs/free and https://render.com/docs/blueprint-spec.

Run `npm run test:postgres:isolated` to execute the complete test suite against Neon using a temporary PostgreSQL schema. This loads `DATABASE_URL` from local `.env`, uses the matching Neon direct endpoint because the transaction pooler rejects startup search-path options, creates a uniquely named schema, sets each test connection's search path to that schema, and drops it in a finally block. No production tables are used. An interrupted process may leave a schema named `mirror_trap_test_*`; inspect before removing it. The dedicated `npm run test:postgres` still accepts an explicit `TEST_DATABASE_URL` for a disposable database.

## Verified locally

- All 11 tests passed with PostgreSQL enabled, no skips; isolated schema removed afterward.
- Fixed PostgreSQL admin overview date alias; regression checks verify the daily summary.
- Clean `npm ci --include=dev` reported zero dependency vulnerabilities; production build passed.
- Production-mode Express startup served the built frontend and passed Neon `/api/health`, cross-origin rejection, and missing-database startup checks.
- Blueprint validated against Render's published JSON schema. This does not replace an actual hosted deployment check.
- UI, styles, assets, and game engine were unchanged.

Remaining deployment checks: connect the private GitHub repository in Render, enter `DATABASE_URL` privately, deploy the Free service, then verify HTTPS cookies, gameplay and persistence at the real Render URL. The existing socket-IP rate limiter can group users behind Render's proxy; review before public traffic campaigns. Node emits an experimental SQLite warning, and the PostgreSQL driver warns about future SSL mode semantics for `sslmode=require`; prefer `sslmode=verify-full` in a new deployment URL to preserve certificate and hostname verification. Never paste credentials into GitHub or deployment logs.
