# Mechanical Munchies

- Use Node.js 24 and npm ci. Start a disposable world with npm run dev.
- Read README.md for source layout and CONTRIBUTING.md for review checks.
- Run npm run build, npm test, npm run test:worker and npm run test:surface. The release checksum applies only to the matching release.
- Keep gameplay authoritative on the server. Preserve saved coordinates, shared construction and elapsed-time semantics.
- Test UI changes in portrait with WebGL 2. Verify chunk seams and both zoom limits for map changes.
- Use synthetic fixtures. Keep credentials, player data and generated bundles out of commits.
