# Release policy

Blue (public production): https://munch.robertasrudys.com/
Green (owner-private candidate): https://mechanical-munchies-green.crumb2468.chatgpt.site/

Green has an isolated database. Never copy production player data into it or Green data into production. Sites does not expose an atomic cross-Site traffic switch; promotion publishes the exact tested Worker to the Blue Site, keeping its D1 binding.

1. Run `npm ci`, `npm run build`, `npm test`, `npm run test:worker`, `npm run test:surface`. Install the Playwright browser with `npx playwright install --with-deps chromium`.
2. Start the local Worker (`npm run dev`) and run `npm run test:smoke`; then publish the same Worker to Green and run `MUNCH_SMOKE_URL=<green URL> npm run test:smoke` with the authorized Green credential supplied only in memory. Record exact Worker SHA-256 and source revision.
3. The automated smoke gate requires actual WebGL draws, visible globe, Play into the factory, opening and closing the contract, and returning to the menu and resuming. Run portrait at native 3× pixel density with normal motion and desktop with reduced motion. Sweep from the globe through at least six distinct regional and local zoom scales, check native backing resolution at every stage, and verify return to the factory. Visual QA captures must include representative intermediate zoom levels, not just the menu. No runtime or request failures allowed. Never treat HTTP/API status or DOM availability alone as proof of playability.
4. Promote identical tested Worker bytes to Blue, retaining production Site ID and D1. Confirm served HTML/client hashes and repeat `MUNCH_SMOKE_URL=https://munch.robertasrudys.com npm run test:smoke` against live. The smoke uses read-only gameplay interactions; it must not submit world mutations.
5. Keep the prior saved version ID and content hash. On regression redeploy that exact version and verify production. Log symptom, root cause, impact, resolution and prevention. No bypasses.

2026-12-24: v24 broke entry to the game. A genuine WebGL smoke reproduced the globe crash: the local worker-position function shadowed the imported Mars geographic position function in landmark projection. Corrected the name collision and added a browser-level release gate. The original iPhone symptom is consistent with this defect; the original device has not been independently instrumented.
