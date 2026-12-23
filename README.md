# Dinner Rush · cook it game devs

[Play in your browser](https://frostline-hex-729.crumb2468.chatgpt.site)

Build a kitchen supply chain on 169 hexes. Play solo or open **Co-op** and share a room link with up to seven other builders. Everyone with the link can spend inventory, build, and dismantle machines.

## First orders

1. Use Hand to gather three scrap from an orange pile. Place a vacuum on it. Select Belt, drag from the vacuum to the red depot, and confirm.
2. After one automated scrap delivery the press unlocks. Wait for three scrap or gather more by hand. Drop a press directly onto a straight section of the scrap route. Components delivered to the depot appear as **Parts**.
3. At four components, build a dynamo and choose Cleaning. Place a pump on a well and a mop on bubbles. Belt both into the mixer. Route detergent and a dish rack’s output to a washer. Ship five clean plates to the depot.
4. Choose Kitchen. A picker harvests produce from green patches. The stove needs produce and water. Feed meals and clean plates into a plater. Route finished orders to the depot.
5. After ten orders, drawing another output from a tile splits its flow. Add parallel lines to reach 30 orders in a rolling minute and unlock faster production.

## Controls

Tap a machine to inspect it. Drag to pan, pinch or scroll to zoom, and use two fingers to pan in Belt mode. The direction of your stroke sets the belt direction. Cancel an unconfirmed route without changing the map. Remove asks before refunding construction costs. It clears contents and the tile’s connections.

The top goal opens the milestone list. Inspect shows recipe inputs (four units each), output (one unit), maximum rate, progress and power draw. If the grid overloads, gather scrap by hand even on a vacuum tile and build a dynamo.

## Saves

Solo play imports Kitchen Works v3 saves into a separate v4 key on this device. The v3 key stays intact. Existing room links use the same database record and upgrade in place on first access. Reopen older tabs to load the new simulation. Old parts become scrap, old technology remains active, and existing washers retain their soap recipe until removed. Imported production lines start with the press and cleaning equipment unlocked. Simulation catch-up is limited to 240 ticks per update.

## Development

Use Node.js 24 and a browser with WebGL 2.

```sh
npm ci
npm test
npm start
```

Open http://localhost:8787 and paste a room link into another tab for co-op. Development rooms use in-memory SQLite. Restart after editing.

Optional integration suite with Python Playwright and Chromium installed: run `python tests/browser.py` after `npm test`. Set `FULL_LINE=1` for the extended test from manual gathering to finished orders. The browser routes requests to the built Worker through a local process with in-memory SQLite.

- `scene.js` renders the factory using Three.js instancing.
- `client.js` handles touch input, the build hotbar, saves and room synchronization.
- `rules.js` defines production, power, milestones and inventory rules used by both client and server.
- `npm run build` bundles the site into `dist/server/index.js`. For self-hosting, apply the SQL in `drizzle/` to a D1 database and bind it as `DB`.

Released under the [MIT license](LICENSE). See [Three.js license](THREE-LICENSE).
