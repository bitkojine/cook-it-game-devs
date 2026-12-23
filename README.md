# cook it game devs

[Play in your browser](https://frostline-hex-729.crumb2468.chatgpt.site)

Route logs and crystals to the red workshop, then carry gifts to the sleigh. Drag between neighboring hexes to lay belts. Each tile has one exit. Deliver three gifts to unlock the turbo upgrade.

Play solo or choose **Co-op → Create room → Share link**. Up to eight players can build together. Anyone with the room link can edit the factory. Save the link to return later. Solo saves stay in your browser.

## Run locally

Use Node.js 24. Install dependencies with npm. Local play needs no cloud credentials.

```sh
npm ci
node build.mjs
node test.mjs
node dev.mjs
```

Open http://localhost:8787 and paste a room link into another tab to test co-op. Development rooms live in memory until the server stops. Restart the server after editing.

## Source

- `index.html` contains the touch controls, maps and solo simulation.
- `scene.js` renders the island with Three.js and WebGL 2. The minimum mobile target is an iPhone 12 Pro Max.
- `client.js` handles room invites and synchronization.
- `worker.js` runs the shared simulation and checks edits against the current room.
- `build.mjs` bundles the client and shared map functions into `dist/server/index.js`. Run it before testing changes.
- `drizzle/` contains the Cloudflare D1 schema. For self-hosting, apply the SQL to your own D1 database and bind it as `DB` on the generated Worker.
- `test.mjs` exercises concurrent edits, conflicts, upgrades, reconnection and island transitions.

Released under the [MIT license](LICENSE).
