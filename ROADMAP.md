# Mechanical Munchies roadmap

The game is a playable shared-district prototype, not yet a planet-wide MMO. Every shipped increment must pass the isolated Green release gate and live smoke checks.

| Order | Milestone | What done means |
| --- | --- | --- |
| 1 | Factory clarity | Understand cargo allocation, missing buildings, input starvation and output congestion; focus the affected building and make an informed next move. |
| 2 | Economic depth | More food chains, meaningful capacity trade-offs, varied fleet orders and measurable success/failure balance. |
| 3 | Living robots | Expressive digital faces, legible jobs, physical construction/dismantling and satisfying movement. Emotions do not penalize production. |
| 4 | Playable planetary scale | Stream local chunks on the shared Mars coordinate system; measured geography, authored future landcover, build anywhere, persistent districts. |
| 5 | Persistent multiplayer | Authoritative independent world progression, efficient synchronization, simultaneous construction, resilient reconnects, and unconstrained shared-world interactions. |
| 6 | The Last Harvest | Fleet narrative and endgame progression, disclosed through play. |

Performance is a cross-cutting gate: record repeatable frame-time, memory, networking and server simulation benchmarks; compare releases under matched conditions. Real phone measurements and software-rendered browser measurements are separate evidence. Never stress production or publish a compromised candidate.


## Performance backlog (measured)

1. Simulation: profile assignment and incoming-cargo scans; test exact world equivalence, then target at least 2× faster 106-structure/28-bot catch-up relative to the 1.56 s baseline on a matched machine.
2. Rendering: profile native-DPR3 visible geometry, culling, frame scheduling and prolonged motion; repeat on real iPhone Safari and hardware desktop. Never conceal cost by lowering resolution.
3. Network: measure sustained local and isolated hosted concurrency, then replace snapshot polling with efficient incremental updates as architecture permits; keep production free of stress traffic.
4. Log raw metrics per candidate with the same scenarios and environment, distinguishing regression evidence from noise and native-device from software rendering.


**Measured v29 checkpoint:** the assignment index reduced 106-building catch-up from 1,456 ms to 212 ms. [Benchmark](benchmarks/SIMULATION-INDEX.md). Route finding is now a leading simulation hotspot; native-resolution GPU/visible-geometry cost and network scaling remain open. Measure each separately before claiming an improvement.
