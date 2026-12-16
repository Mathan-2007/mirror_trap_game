# Trap Wars — multiplayer update

Install into the **existing Mirror Trap project root**, not a new project. Extract the ZIP, then run:

```sh
node apply-trap-wars.mjs
npm test && npm run build
```

The guarded, repeatable integration script updates only `src/App.tsx` and `server/http.mjs`. Review `git diff` before committing. The ZIP adds `src/TrapWars.tsx`, `src/trap-wars.css`, `server/trap-wars.mjs` and two test files. It does not replace the existing engine, database, ads, or config. No new npm dependencies or environment variables are required. Do not deploy if the existing project build or tests fail.

## Play

- Open Trap Wars in the header. Enter a nickname, create a room, and copy its invite link.
- A friend opens the link on a different browser/device and joins using their nickname. No account is needed.
- Both start on identical 6×6 mazes with eight obstacles. Each selects one legal adjacent tile. Both moves resolve simultaneously after both are locked; the mirrored destination flips a tile on the *other* player's board. Start, exit, occupied tiles, and routes that would become completely blocked are protected.
- A player has one shield per match, selectable before locking a move. Both have 45 seconds per round, and the match has an eight-minute cap. First to the exit wins; simultaneous escape draws. Both players must request Play Again to start a fresh maze and keep their in-room scores.
- Arrow keys/WASD and tapping work. The solo timer and keyboard handlers are suspended while multiplayer is open. Changing tabs pauses client polling but does not stop server match deadlines.

## Deployment and limits

The server is authoritative. Private room codes are randomly generated, and each player receives a separate random room session token, stored in the current tab's session storage. The HTTP API validates moves, round numbers and room membership. State updates use 2-second polling, not WebSockets. Requests are bounded by room capacity and rate limits; idle rooms expire after 30 minutes. Lobby rate limits use the incoming connection address, which may be shared behind a reverse proxy. Verify this behavior under real Render traffic before scaling.

This is an MVP for the current single-process Render service: active rooms and match scores live only in memory, so a service restart or redeploy clears them. It is not a ranked/persistent multiplayer service; there is no matchmaking, chat, collection of player identities, or database migration. A shield is granted at match start rather than collected on the board. No new ad request is tied to a move or rematch. Google H5 integration remains unchanged.

Before promoting the mode, update the privacy notice to explain ephemeral nicknames, room codes and tab session tokens. Verify both phones and desktops can join, play, shield, rematch, leave and reconnect; verify solo mode and live ads still work. Do not click live ads during testing.

## Verification performed

Eight standalone engine/controller tests passed. One HTTP integration test passed against the patched available project snapshot (older local copy adjusted to match the current inspected App integration anchor). TSX syntax/transpilation checks passed. The full current production project and React dependencies were not available locally, so run the full type-check, existing test suite and build on your laptop. The new implementation has not been pushed to GitHub or deployed to Render.
