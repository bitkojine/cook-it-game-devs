# cook it game devs

[Enter the house](https://frostline-hex-729.crumb2468.chatgpt.site)

A fever-dream housekeeping and automation game for touch screens. A huge eye watches the kitchen. The clock starts on your first scrub.

1. Choose a matching shape on the dial. Mop red stains, wash gold dishes and vacuum blue dust. Rub back and forth across a mark to clean it. Wrong tools cost four seconds.
2. Drag a clean green socket into the central drain or a connected neighbor. Belts run horizontally or vertically. The drain takes only two direct lines.
3. Extend the network to all eight stations. Loose stations relapse after 24, 15 or 9 seconds depending on the shift. Wired stations send waste to the drain automatically.

Three shifts repeat with 150, 110 and 85 seconds on the clock. Time continues in menus and while the page is closed.

Choose **Co-op → Create room → Share link** to invite up to seven other players. Anyone with the room link can play and advance shifts. Housekeeping rooms use fresh links. Previous factory room data stays separate. Solo shifts are stored in the browser independently of the earlier factory save.

## Development

Use Node.js 24 and a WebGL 2 browser. The mobile target is iPhone 12 Pro Max or newer.

```sh
npm ci
npm test
npm start
```

Open http://localhost:8787 and paste a room link into another tab for co-op. Development rooms use in-memory SQLite. Restart after editing.

- `scene.js` builds the Three.js kitchen and projects touches onto the floor.
- `client.js` handles input, audio, local saves and optimistic multiplayer actions.
- `rules.js` defines shared game rules. `worker.js` validates room actions against Cloudflare D1.
- `npm run build` bundles the site into `dist/server/index.js`. For self-hosting, apply the SQL in `drizzle/` to a D1 database and bind it as `DB`.

Released under the [MIT license](LICENSE). See [Three.js license](THREE-LICENSE).
