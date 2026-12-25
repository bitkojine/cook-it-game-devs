# Mechanical Munchies

[Play Mechanical Munchies](https://munch.robertasrudys.com/) · [Public project board](https://github.com/users/bitkojine/projects/5/views/1) · [Roadmap](ROADMAP.md) · [Contribute](CONTRIBUTING.md) · [MIT license](LICENSE)

Build a burger factory in a shared district on green Mars. Robots haul ingredients, construct machines and dismantle them. Everyone shares the same production line. Anyone can change it. Digital robot faces reflect seven activity-driven emotions without affecting gameplay.

## First flight

1. Drag to pan, pinch to zoom, and twist two fingers to rotate. Pinch out to see the entire planet, or tap Planet to jump to the globe. Center returns to the factory and resets the map orientation. Desktop players can use the mouse wheel. Tap Explore to enter first-person mode: hold the directional pad and drag the world to look on touchscreens, or use WASD and mouse on desktop. Return to map restores the earlier view.
2. Tap **Process → Grill** if there isn't a grill yet. Pick a free plot near the oven and tomato beds, then tap **Place**. The preview explains blocked placement before you send an order.
3. Watch wheat move through the mill and oven. Robots deliver buns and tomatoes to the grill, then haul burgers to a spaceport. Tap a machine to inspect its buffers.
4. Tap the objective to inspect cargo allocation and the live food-chain report, then sign a personal order before launch. The report identifies missing, starved or backed-up stages and can focus the affected building; it is a snapshot, not a prediction. The fleet leaves every three minutes. Orders fill in signing order and missed contracts add debt to the signer.
5. Drag **Route → Conveyor** between compatible machines to free up robots. Roads reduce travel time.

The world has two playable valleys. The camera streams surrounding scenery beyond the buildable district. The orbit view supports panning, rotating and zooming across the entire real-scale Mars globe. Building and walking remain limited to the two playable valleys; the gold marker locates the factory district. The globe is generated from the same world coordinates and progressively refined at each zoom level.

On Mac, press **V** to toggle first-person exploration. Move with **WASD**, click and move the mouse or drag to look, and press **V** again to restore the map view. The camera does not modify the shared world. Walking is limited to the currently rendered valley area.

Water follows the channels and drops between voxel elevations. Enable reduced motion in your operating system to freeze water animation.

The build palette icons are rendered from the actual voxel machine models. No SVG approximation. Run `node render-icons.mjs --preview` to inspect the generated raster icons.

## Run locally

Use Node.js 24 and npm. No cloud account, API key or production save is needed.

```sh
git clone https://github.com/bitkojine/cook-it-game-devs.git
cd cook-it-game-devs
npm ci
npm run dev
```

Open [localhost:8787](http://localhost:8787/) in a browser with WebGL 2. For two players, open that address in two different browser profiles or a regular and a private window. Both clients connect to the same in-memory SQLite world. Separate profiles give them independent anonymous identities. Restarting the process clears that local world. The dev server binds to loopback by default.

For phone testing use a trusted HTTPS development origin forwarding to the local server. The game uses Web Crypto and expects a secure context. Plain HTTP on a LAN IP can prevent initialization. Target hardware is iPhone 12 Pro Max or newer in portrait.

## Build and test

```sh
npm run build
npm test
npm run test:worker
npm run test:surface
node tests/release.mjs
# In a separate terminal, while npm run dev is running:
npx playwright install --with-deps chromium
npm run test:entry
npm run test:smoke
```

The release checksum command checks the compiled Worker against this release candidate. It is a release check for an unmodified checkout. Use the other tests while developing. Run `node forecast.mjs` for a scripted opening-strategy comparison.

| Source | Responsibility |
| --- | --- |
| index.html, app.js | Touch controls, menus, client synchronization |
| building-model.mjs, render-icons.mjs | Shared building geometry and deterministic antialiased raster HUD icons |
| view.js, surface.js, water.js, walking.js | Three.js instances, terrain chunks, prop anchoring |
| world.mjs, mars/planet.mjs | Six-way routes, recipes, Mars coordinates and voxel sampling |
| emotions.js | Display-only expression vocabulary and event mapping |
| construction.mjs | Shared preflight and server construction validation |
| sim.mjs, mars/simulation.mjs | Worker jobs, logistics, deadlines and operator accounts |
| worker.js | HTTP entry point, authoritative clock and optimistic writes |
| dev.mjs, drizzle/ | Local SQLite adapter and database schema |
| build.mjs | Bundle the browser and server into dist/server/index.js |

For self-hosting, use the built Worker with a D1 database bound as `DB`. Apply `drizzle/0000_rooms.sql` once to an empty database. The shared district occupies a single revisioned row. Server requests replay 600–3600 ticks per checkpoint according to factory size. When available, Worker waitUntil advances up to 24 more checkpoints even after disconnect. An idle fixed point advances flight accounting directly. Large worlds, heavy traffic and long catch-up times need further scaling work. Browser identities are anonymous bearer tokens. Keep them out of bug reports.

## Release and licensing

### Release gate

Every candidate must be deployed to an isolated green environment with its own test world, then pass the automated build, simulation, Worker and surface checks and automated browser smoke tests with actual WebGL on portrait and desktop. Test cold load, Play, factory rendering, fleet interaction, Resume, and return to orbit. A failed or unavailable smoke test blocks promotion. The production database and player identities stay on blue. Promote only the exact verified worker artifact and retain the prior release for rollback. Verify the served client hash and actual playability after promotion. HTTP health alone must never pass the release gate.

The current Sites host supports staged promotion and prior-version rollback, not a native atomic traffic switch. A true two-slot traffic switch requires separate hosting infrastructure.

The 2026-12-24 hotfix corrects a name collision in landmark projection that crashed the globe before Play. The regression gate runs real browser rendering and interactions, not just HTTP status. See [RELEASES.md](RELEASES.md).

Original code, procedural models, terrain and inline SVG artwork are available under the [MIT license](LICENSE). All graphics are generated from source. Three.js is distributed under [its MIT license](THREE-LICENSE). The esbuild build tool uses [MIT](ESBUILD-LICENSE). Preserve the applicable notices when redistributing. The package is marked private to prevent accidental npm publication. You can fork, modify, host and redistribute the game.

## Real Mars geography and start menu

The globe uses NASA's public Mars Global Surveyor Mars Orbiter Laser Altimeter (MOLA) MEGDR v2.0 topography (MEGT90N000CB.IMG, 4 pixels/degree, 1440 × 720, ~14.8 km per cell at the equator). The importer verifies its SHA-256, preserves every signed metre elevation without quantization, and generates a losslessly encoded build input. The original science data and labels are available from [NASA PDS Geosciences Node](https://pds-geosciences.wustl.edu/missions/mgs/megdr.html); the exact public-domain 4 ppd file is pinned in `mars/data/megt90n000cb.img`. Run `npm run prepare:mars` if invoking a script directly; build/test/dev automatically validate and encode the checked-in bytes without accessing the network. The original science inputs are public domain under [NASA PDS policy](https://pds.nasa.gov/home/proposers/Mission-Proposers-Archive-Guide-v5_clean_20190424.pdf); game code remains MIT-licensed. No proprietary map service or credential is needed.

Planetocentric latitude and east longitude are used; named landmarks come from the [USGS/IAU Gazetteer](https://planetarynames.wr.usgs.gov/). The sea level (-2,500 m relative to the Martian areoid) and vegetation are fictional terraforming design. The existing factory district is authored metre-scale terrain on measured regional elevation, not metre-resolution scientific measurements. The original crop-yield map is unchanged. No global construction is supported yet.

The main menu opens on the complete Mars globe before connecting to the shared factory. Play or Resume requests current world state, flies from orbit into the factory, and supports reduced-motion entry. Menu returns to orbit without resetting the shared world or operator identity.


The overview uses measured MOLA tiles from 16, 32, 64 and 128 pixels/degree at regional scales (128 ppd is approximately 463 m at the equator, with 64 ppd for polar regions). Each tile contains original signed 16-bit metres and one adjacent sample on each side. The read-only Worker endpoint validates exact NASA HTTP ranges, and the optional hosted R2 binding `TERRAIN` stores only immutable public terrain data; local development uses a bounded in-memory cache. The GPU atlas is bounded and updated only when complete coverage is available. Fictional future landcover (fields, windbreaks, access tracks, water and local factory hexes) is distinguished from measured elevation. The active source resolution and loading status appear in the map. Browser smoke tests exercise actual pinch gestures, native display backing resolution, gameplay, and (with `MUNCH_REQUIRE_TERRAIN=1`) real measured regional tile loading.


## Performance engineering

See [the reproducible performance benchmark and raw results](benchmarks/README.md). Local stress/simulation and software rendering calculations are distinct from native device performance and production capacity. Fleet report updates retain their UI rows across polling and clock ticks; browser smoke asserts row identity.
