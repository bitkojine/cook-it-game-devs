# cook it game devs

[Play Kitchen Works](https://frostline-hex-729.crumb2468.chatgpt.site)

An independent, touch-first factory game. Build a dishwashing industry across 169 hexes. There is no timer. Your first delivery goal is 50 clean plates, and your factory keeps running afterward.

## Your first line

1. Select Hand and tap the highlighted copper pile three times for parts.
2. Select ◆ Intake and tap the pile to build a vacuum. The dial selects Belt automatically. Drag from the vacuum to the red depot. Each delivered scrap funds more machines.
3. Build intakes on the dishes and blue suds. Each costs three parts. Place a dynamo (four parts) and washer (five parts) on clear tiles.
4. Drag separate belts from the dish rack and mop into the washer. Route the clean plates to the depot. A full input stops its belt. Excess power demand halts the grid.
5. Spend shipment points on faster extraction, branching outputs and steam washing. With Flow Control, start another belt from an existing line to divide its output.

Drag with Hand to pan. Pinch or scroll to zoom. Two fingers can pan while building. Use the dial’s question mark to inspect a tile. Remove recovers machine parts and disconnects the selected tile.

Co-op supports eight builders. Anyone with a room link can edit that factory. This version uses separate saves and new room links. Simulation catch-up is capped at 240 ticks per update.

## Development

Use Node.js 24 and a WebGL 2 browser. The mobile target is iPhone 12 Pro Max or newer.

```sh
npm ci
npm test
npm start
```

Open http://localhost:8787 and paste a room link into another tab for co-op. Development rooms use in-memory SQLite. Restart after editing.

- `scene.js` renders the factory using Three.js instancing.
- `client.js` handles touch input, the build dial, saves and room synchronization.
- `rules.js` defines production, power, research and inventory rules used by both client and server.
- `npm run build` bundles the site into `dist/server/index.js`. For self-hosting, apply the SQL in `drizzle/` to a D1 database and bind it as `DB`.

Released under the [MIT license](LICENSE). See [Three.js license](THREE-LICENSE).
