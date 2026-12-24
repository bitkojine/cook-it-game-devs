# Mechanical Munchies

[Play Mechanical Munchies](https://munch.robertasrudys.com/) · [Contribute](CONTRIBUTING.md) · [MIT license](LICENSE)

Build a burger factory in a shared district on green Mars. Robots haul ingredients, construct machines and dismantle them. Everyone shares the same production line. Anyone can change it. Digital robot faces reflect seven activity-driven emotions without affecting gameplay.

## First flight

1. Drag to pan, pinch to zoom, and twist two fingers to rotate. Pinch out to see the entire planet, or tap Planet to jump to the globe. Center returns to the factory and resets the map orientation. Desktop players can use the mouse wheel. Tap Explore to enter first-person mode: hold the directional pad and drag the world to look on touchscreens, or use WASD and mouse on desktop. Return to map restores the earlier view.
2. Tap **Process → Grill** if there isn't a grill yet. Pick a free plot near the oven and tomato beds, then tap **Place**. The preview explains blocked placement before you send an order.
3. Watch wheat move through the mill and oven. Robots deliver buns and tomatoes to the grill, then haul burgers to a spaceport. Tap a machine to inspect its buffers.
4. Tap the objective to sign a personal order before launch. The fleet leaves every three minutes. Orders fill in signing order and missed contracts add debt to the signer.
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
```

The last command checks the compiled Worker against the published version 23 checksum. It is a release check for an unmodified checkout. Use the other tests while developing. Run `node forecast.mjs` for a scripted opening-strategy comparison.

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

For self-hosting, use the built Worker with a D1 database bound as `DB`. Apply `drizzle/0000_rooms.sql` once to an empty database. The shared district occupies a single revisioned row. Server requests replay elapsed time in batches of up to 600 seconds. Large worlds, heavy traffic and long catch-up times need further scaling work. Browser identities are anonymous bearer tokens. Keep them out of bug reports.

## Release and licensing

Version 23 corresponds to source revision `e68e32adde31fed0e4d0d0cb6b33de7a4fd9e45c` in the hosting repository. The public Git history has its own commit IDs. Older game versions remain in Git history.

Original code, procedural models, terrain and inline SVG artwork are available under the [MIT license](LICENSE). All graphics are generated from source. Three.js is distributed under [its MIT license](THREE-LICENSE). The esbuild build tool uses [MIT](ESBUILD-LICENSE). Preserve the applicable notices when redistributing. The package is marked private to prevent accidental npm publication. You can fork, modify, host and redistribute the game.
