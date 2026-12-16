# Trap Wars — shared-board update

This update is for the existing Mirror Trap project with Trap Wars already installed. It replaces only the multiplayer UI, CSS, engine and two multiplayer test files. Do not rerun the old apply-trap-wars.mjs integration script. No new dependencies or database migrations.

## Rules
- Single shared 7×7 grid, eight symmetric neutral obstacles, at least two initially independent routes.
- Green circle starts bottom-left and targets green flag at top-right. Blue diamond starts top-right and targets blue flag at bottom-left.
- Alternate turns. Move one adjacent square or place one permanent trap. Three traps per player; both start/goal corners and occupied tiles are protected.
- Every proposed trap is checked by the server with BFS for both players. Rejected traps do not consume a turn or charge. Players can share/pass through a tile to avoid body-blocking. There is no shield in this simpler version.
- First to the matching flag wins. 30-second turn limit; eight-minute match limit. Both players must accept a rematch, and the starting player alternates.
- Highlighted moves/trap placements are calculated by the server; red empty cells in trap mode are protected by path validation. Same colors and token shapes are used on both clients.

## Install
From your project root, extract this ZIP with overwrite enabled. Review git diff; then `npm test && npm run build`. Restart the backend. If Neon is unavailable during local testing, use `DATABASE_URL="" RENDER=false COOKIE_SECURE=false PUBLIC_ORIGIN=http://localhost:5173 DB_PATH=data/trap-wars-dev.sqlite npm run api` in one terminal and `npm run dev` in another.

Test with two separate browser sessions. Create a new private room; existing rooms are in memory and reset on server restart. Verify both starting corners, turns, all trap charges, protected tiles, timer, win and rematch. Test narrow mobile screens as well.

Commit the five source/test files and this README, push to your usual remotes, and verify the Render deployment. Existing Daily/Unlimited modes, ad controls, account data and database code are not modified. The two-second polling architecture remains unchanged.

## Validation
Nine game logic tests and one HTTP integration test passed in the authoring environment. HTTP test used the earlier integrated project snapshot. 200 generated boards were checked for symmetry and independent initial routes. TSX transpilation passed. Full project TypeScript build and visual two-browser/mobile testing remain to be done in your environment.
