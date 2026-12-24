# Contributing to Mechanical Munchies

Fork the repository and create a focused branch from main. Set up Node.js 24, run `npm ci`, then `npm run dev`. Test with a disposable local world. Use separate browser profiles for multiplayer.

Before opening a pull request, run the build, simulation, Worker and surface checks in README.md. Describe the player-visible change and the tests you ran. Include portrait screenshots for visual changes. For terrain changes, check all four camera edges and corners at minimum, default and maximum zoom. For simulation changes, cover elapsed time, concurrent edits and compatibility with older saves using synthetic fixtures.

Keep the browser and server boundary explicit. The server decides prices, delivery, time and contract outcomes. Avoid introducing third-party assets without redistribution permission and attribution. Contributions are licensed under the repository's MIT terms.

Do not commit operator tokens, personal information, production data, local databases, hosting credentials or generated bundles. Report security issues privately to the maintainers.

## Release checklist

Build in a clean checkout with the lockfile. Compare the public Worker and browser artifact hashes with the candidate deployment. After publication, update the release revision in README.md and checksum in tests/release.mjs, then check an anonymous clone. Never change a checksum just to make a failing test pass.
