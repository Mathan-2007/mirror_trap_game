# Mirror Trap — full-stack edition 1.2

The approved Classic Edition interface, with a real React + TypeScript frontend, Express/Node.js API and persistent SQLite database. No sign-in is required. The original puzzle engine, daily/unlimited modes, easy/medium/hard, settings, mobile controls, undo/hints, local statistics and challenge sharing are retained. Completed games now sync to an anonymous browser profile. The API checks legal moves against the deterministic puzzle engine, computes the number of moves and hints, and rejects unfinished games. Elapsed time is client-reported; no cheat-proof leaderboard is claimed.

## Gameplay update 1.1
- Click any difficulty in Unlimited mode (even the selected one) to start a fresh random puzzle; the same selection in Daily mode keeps the current run. Restart replays the same board. The new-puzzle action resets moves, timer, hints and undo history.
- New Easy puzzles have an initially open geometric path and a verified 8-move solution. Medium puzzles require opening at least one original wall (the minimum is exactly one), and have a verified distance-decreasing solution. Hard puzzles require opening at least two distinct initial walls and no legal distance-decreasing-only solution exists: every solution must detour (at least 20 moves versus the 18-move geometric minimum). These are algorithmic difficulty checks, not measured human completion times.
- New seeds start with `v2-` or `daily-v2-`. Legacy seed generation is unchanged so older challenge links and queued completions remain valid; past stats remain in the same database. The daily puzzle switches to the new generation on upgrade. No schema migration is required. Update frontend and backend together.
- Tests verify 750 legacy and 750 new puzzles, selection policy, and both seed versions through the HTTP/SQLite API.

## Run locally
Requires Node.js 22.16+ (Node 22 LTS or newer) and npm.

```sh
npm install
npm run build
npm start
```
Open http://localhost:4000. The server creates `data/mirror-trap.sqlite` automatically. No separate database installation is needed.

For frontend hot reload, run `npm run api` in one terminal and `npm run dev` in another. Open http://localhost:5173. Vite proxies `/api` to port 4000. Use default environment in development. `npm run api:native` is an alternative dependency-free Node HTTP adapter for testing the same API routes (React still needs dependencies).

## Database and API
SQLite tables: `players` (hashed anonymous token), `puzzles` (difficulty + seed), `results` (player, run id, difficulty, seed, moves, client-reported seconds, hints, completion time). WAL mode, foreign keys and uniqueness constraints are enabled. Cookies are HttpOnly and SameSite=Lax; enable Secure in HTTPS production. Results are idempotent per player/run id. Unsent results remain in browser storage and retry on opening the game, statistics, completing another game or reconnecting. Previous local-only scores are retained separately; they cannot be verified retroactively. The database holds finished runs, not active in-progress puzzle state. Daily progress and preferences remain local. Different browsers are different anonymous profiles.

| Method | Path | Purpose |
|---|---|---|
| GET | /api/health | Health check |
| GET | /api/stats | Initialize anonymous session and get personal + global stats |
| POST | /api/results | Validate and store completion |
| DELETE | /api/player | Delete the current profile and results |
| GET | /api/admin/overview | Owner aggregate metrics, bearer token required |

Admin API disabled unless `ADMIN_TOKEN` is configured. Metrics are anonymous browser profiles and completed puzzles, not unique people or verified ad impressions. Example: `curl -H "Authorization: Bearer $ADMIN_TOKEN" http://localhost:4000/api/admin/overview`. Never put the token into frontend code. `/admin.html` is a small owner-only-by-token dashboard; the page itself is public but the data endpoint requires authorization.

## Deployment
For Render + Neon PostgreSQL, follow [DEPLOY.md](DEPLOY.md). Version 1.2 selects PostgreSQL when DATABASE_URL is set, otherwise SQLite remains available locally. The optional SQLite import script preserves stored results.

`docker compose up --build -d` starts the full stack with a persistent data volume. For public deployment use a Node-capable host with persistent disk; a static Pages upload alone will not run this API. Set `PUBLIC_ORIGIN=https://your-real-domain`, `COOKIE_SECURE=true`, and a strong `ADMIN_TOKEN` in host environment; terminate HTTPS at the hosting proxy. The optional `.env` file is consumed by Docker Compose; for direct Node execution export variables in your shell or use `node --env-file=.env --experimental-strip-types server/index.mjs`. Back up SQLite with a consistent SQLite backup operation (do not copy a live WAL database file alone). Scale beyond a single instance only after adopting a shared DB and rate limiter. Add monitoring, abuse protection and backups before public launch.

## Tests and limitations
`npm test` exercises 750 generated puzzles and real HTTP API + SQLite integration: anonymous sessions, result validation, undo/hints, duplicate detection, stats isolation, disk persistence, origin rejection and deletion. These tests run via native HTTP without Express packages. npm registry DNS was unavailable in the authoring environment, so the Express adapter, React/Vite build, Docker build and browser end-to-end integration require local verification. No dependency lockfile generated. No public deployment or live advertising has been configured. Review privacy/terms, contact details, consent and AdSense approval before adding real ads. The server verifies legal solutions, not human play or real timing. Public leaderboards are deliberately omitted until abuse controls are developed.
