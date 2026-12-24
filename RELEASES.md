# Release policy

Blue (public production): https://munch.robertasrudys.com/
Green (owner-private candidate): https://mechanical-munchies-green.crumb2468.chatgpt.site/

Green has an isolated database. Never copy production player data into it or Green data into production. Sites does not expose an atomic cross-Site traffic switch; promotion publishes the exact tested Worker to the Blue Site, keeping its D1 binding.

1. Run `npm ci`, `npm run build`, `npm test`, `npm run test:worker`, `npm run test:surface`. Install the Playwright browser with `npx playwright install --with-deps chromium`.
2. Start the local Worker (`npm run dev`) and run `npm run test:smoke`; then publish the same Worker to Green and run `MUNCH_SMOKE_URL=<green URL> npm run test:smoke` with the authorized Green credential supplied only in memory. Record exact Worker SHA-256 and source revision.
3. The automated smoke gate requires actual WebGL draws, visible globe, Play into the factory, opening and closing the contract, and returning to the menu and resuming. Run portrait with normal motion and desktop with reduced motion. No runtime or request failures allowed. Never treat HTTP/API status or DOM availability alone as proof of playability.
4. Promote identical tested Worker bytes to Blue, retaining production Site ID and D1. Confirm served HTML/client hashes and repeat `MUNCH_SMOKE_URL=https://munch.robertasrudys.com npm run test:smoke` against live. The smoke uses read-only gameplay interactions; it must not submit world mutations.
5. Keep the prior saved version ID and content hash. On regression redeploy that exact version and verify production. Log symptom, root cause, impact, resolution and prevention. No bypasses.

2026-12-24: v24 broke entry to the game. A genuine WebGL smoke reproduced the globe crash: the local worker-position function shadowed the imported Mars geographic position function in landmark projection. Corrected the name collision and added a browser-level release gate. The original iPhone symptom is consistent with this defect; the original device has not been independently instrumented.


## v28 — 2026-12-24

Actionable Fleet production report: actual contract quota and cargo allocation, six food chain stages, missing/blocked inputs and output congestion, focus/build actions, worker status and recent flights. Fleet DOM nodes stay mounted across polling/clock updates. [Benchmark baseline and raw captures](benchmarks/README.md).

- Source: `2bcf4d7407e49a7a73174d8227c32978e3aaf2fd`; [GitHub CI](https://github.com/bitkojine/cook-it-game-devs/actions/runs/51654250444) passed both portrait and desktop: unit, Worker, surface and full browser smoke.
- Green and Blue Worker archives matched SHA-256 `a61f1cd527e33ae00d3d685ec64767976dd8ca8147b920b498c1fada82be51d5`; served JS `2f04f0bcab173977c8dfb072529b7fe18701d55a3347dee452229de474eb5123`. Hosted HTML exactly matched Worker content before Cloudflare's injected script.
- Green and live: real portrait Play/Fleet/Resume and stable-row assertions passed; full desktop native-resolution eight-scale zoom, loaded ~463 m NASA grid, Play/Fleet/Resume passed. Extended Green portrait zoom completed all eight scales, but the subsequent regional check stalled in cloud software Chromium; independently ran and passed core flow. Full portrait and desktop smoke also passed CI. No native iPhone FPS claim. Browser cleanup hung after some successful runs and was interrupted only after assertion PASS; the initial long portrait run was interrupted before PASS. No POST world mutations from smoke tests. Live Worker logs showed no errors on the post-release check.


## v29 — 2026-12-24

Indexed authoritative simulation producer availability and incoming reservations once per tick, keeping exact assignment priorities, insertion order, routes, construction and fleet semantics. No persisted schema changes. [Benchmark report and raw data](benchmarks/SIMULATION-INDEX.md): 106 buildings/28 bots, median 600-second catch-up 1456 ms → 212 ms (6.86×) wall; 7.33× process CPU improvement on local Node. All 1,663 serialized replay state/command transitions byte-identical; smaller fixtures included, not a universal or hosted CPU/FPS claim.

- Source `e14849ac864d5c01f4bfb14158db5f5b7e87f066`; [GitHub CI](https://github.com/bitkojine/cook-it-game-devs/actions/runs/51658932225) passed both full Chromium WebGL profiles. Local build, 86/86 tests, 1 Worker integration test and 132 surface checks passed.
- Private Green v7 and public Blue v29 archive Worker SHA-256 both `561f7740dc791272766f31a4cd817d6d466797ab3bf05b13fb53f323c73da8e1`; retained Blue D1 `DB` and R2 `TERRAIN`. Production browser client exact `2f04f0bcab173977c8dfb072529b7fe18701d55a3347dee452229de474eb5123`, HTML matched build before Cloudflare injected script.
- Green: desktop full native-resolution eight-scale zoom, NASA MOLA ~463 m grid and Play/Fleet/Resume passed. Extended portrait zoom traversed all eight scales but hit the local software-Chromium outer wall-time limit before Resume; separate portrait Play/Fleet/Resume assertions from the same smoke harness passed with zero JS/request errors and zero POST world mutations. A first local browser-launch attempt used a system wrapper whose executable was missing; reran the actual tests using the existing pinned Chromium browser. No game code modified to accommodate the test environment.
- Blue live: portrait and desktop core WebGL Play/Fleet/Resume tests both passed, including Fleet row identity; no POST mutations, exact client/HTML verified. No production Worker errors recorded in the subsequent ten-minute log window. Extended zoom coverage is from Green and CI; actual hardware iPhone FPS and hosted simulation CPU remain unmeasured.

2026-12-25: factory interaction polish: full machine model previews, directional route previews, authoritative construction completion feedback, and inspect the queued site after placement. The globe's location marker is composited over both the planet and space, preserving the complete circle at the visible limb. The opening screen now displays only the title, subtitle and Play/Resume when ready; loading and error messages remain available when needed.
