# Mechanical Munchies performance baseline — 2026-12-24

**Scope:** isolated local benchmark of the v27 source (`2313905` in Green staging). No load or writes sent to production. Run server and client on same machine: AMD EPYC 9V74, Node 24.24.0, local in-memory SQLite (not Cloudflare D1); Chromium SwiftShader (software WebGL), not representative of iPhone or Mac hardware. Browser rAF cadence measures browser callback delivery, not physical display compositor frames. CPU and browser measurements vary between cloud VM runs; the 5 trials per simulated fixture provide an indicative median, not a statistically precise tail-latency guarantee.

## Authoritative simulation

Each fixture starts from the same deterministic world and completes the initial grill; larger fixtures add prebuilt reachable structures in a repeating factory chain. 5 independent 180-s simulations plus one 600-s catch-up; state size is serialized JSON from the catch-up fixture. These are synthetic scale scenarios, not claims about achievable live factory sizes or production capacity.

| Structures | Bots | 180 s CPU p50 | 600 s catch-up | Sim s/wall s | JSON state |
|---:|---:|---:|---:|---:|---:|
| 10 | 4 | 9.6 ms | 15.6 ms | 18,731× | 1,969 B |
| 26 | 8 | 21.1 ms | 58.5 ms | 8,541× | 3,685 B |
| 58 | 16 | 46.1 ms | 270.2 ms | 3,906× | 7,514 B |
| 106 | 28 | 344.2 ms | 1,562.6 ms | 523× | 12,933 B |

**Concern:** 600 s catch-up scales sharply with building count; the production Worker advances at most 600 s per request. This is a risk for CPU budget, stale-world latency, and overnight reconnect. No hosted CPU quota or D1 latency measured. Profile `assign` (nested producer/destination scan and repeated routes) before adding regions, and test realistic large saves.

## Local HTTP stress

Real HTTP requests with independent anonymous browser-like tokens, using the same read path as the game. Each stage ran 12 seconds, with clients staggered by their 850-ms game polling interval. The local world began with one grill under construction and continued to evolve. Each request parsed the genuine server JSON; no mock or transport substitutions.

| Poll clients | Requests | Req/s | p50 | p95 | p99 | max | HTTP errors |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 15 | 1.18 | 15.9 ms | 74.5 ms | 74.5 ms | 74.5 ms | 0 |
| 8 | 113 | 8.86 | 7.5 ms | 49.3 ms | 93.8 ms | 130.6 ms | 0 |
| 32 | 452 | 35.23 | 7.2 ms | 49.2 ms | 173.9 ms | 221.9 ms | 0 |
| 64 | 904 | 70.39 | 5.5 ms | 70.8 ms | 233.7 ms | 335.8 ms | 0 |

128 simultaneous GETs: all 200, p95 265.8 ms, max 272.2 ms. 32 simultaneous POSTs for the same farm site: exactly one accepted, 31 correctly rejected; all HTTP 200 (domain result carries error), p95 160.3 ms. No evidence of double placement.

Raw JS payload is 2,385,742 bytes (~2.39 MB) at local dev origin (no Content-Encoding), HTML ~14.98 kB. 64-client stage averaged 2,157 B per JSON response. At the configured 850-ms cadence, 64 active foreground players theoretically generate ~271,059 polls/h and ~585 MB/h raw JSON, excluding headers/static assets/terrain. Hosted compression and cost not measured. This demonstrates why polling and single world-row optimistically updated JSON cannot be assumed to support planetary-scale multiplayer.

## Matched portrait browser comparison

Candidate Green source `ff5a94c66fffe85f0cdc7e459e11fd9b3517aac1`, same isolated local Node/SQLite setup. Chromium 158.0.8127.0 SwiftShader, 390×844 CSS at DPR 3 (1170×2532 real backing pixels), reduced-motion preference, fresh browser context for each build. Window approximately 3.2 s, one matched sample per build; the sample size is small and cloud load varies. Browser native iPhone/Mac GPU performance remains unverified.

| Metric | Baseline v27 | Initial candidate |
|---|---:|---:|
| Boot to Play enabled | 3.43 s | 2.31 s |
| Play to factory visible | 2.07 s | 2.65 s |
| Orbit rAF callbacks/s | 49.72 | 39.51 |
| Orbit callback-gap p95 | 54.4 ms | 75.4 ms |
| Factory rAF callbacks/s | 7.99 | 7.29 |
| Factory callback-gap p95* | 54.1 ms | 69.3 ms |
| Factory largest observed gap* | 854.2 ms | 510.8 ms |
| Fleet drawer rAF sample | 0 callbacks / 3.51 s | 0 callbacks / 3.26 s |
| JS heap with Fleet drawer | 14.4 MB | 14.1 MB |
| CDP DOM Nodes with Fleet drawer | 330 | 740 |
| Browser console/JS errors | 0 | 0 |
| World HTTP responses | 11 × 200 | 11 × 200 |
| World request p95 | 151.4 ms | 139.8 ms |
| JS asset transfer (uncompressed local HTTP including headers) | 2,386,021 B | 2,390,066 B |

*Callback-gap percentiles omit the unsampled tail after the last callback; total callbacks divided by actual sample time is the more useful cadence here. Zero captured callbacks in Fleet means frame-time percentiles unavailable, not zero rendering cost or a successful 60 FPS result. Fleet opened and closed through actual UI interactions in both runs. The baseline and candidate browser cleanup stalled on shutdown; harness was interrupted after recorded metrics persisted. Desktop measurements were unavailable. Two earlier exploratory runs also reproduced software rendering stalls during pan and regional zoom; raw partial logs retained, not used as matched comparison evidence. No native device FPS claim or regression pass is warranted off this evidence. Production deployment playability tests remain separate.

**Findings:** the static orbit is substantially less expensive than continuously animated factory scenes. At DPR3, SwiftShader cannot reliably keep up with either build. Candidate Fleet DOM node count is materially higher; a CDP count includes detached nodes and does not by itself prove a memory leak. Source review confirms the old report markup was recreated when state changed, which is an actionable source of extra DOM churn. Keep the report DOM stable and update values in place, then repeat. The candidate fixture source is an intermediate release candidate, not claimed production; rerun after fix. Do not downscale the canvas to hide rendering bottlenecks: optimize visible geometry, culling, stable UI, and bounded caching at native device resolution. Next, establish an actual iPhone Safari baseline plus desktop hardware runs (p95 frame budget 16.7 ms at 60 Hz where feasible, 33.3 ms as minimum sustained 30 Hz), and measure prolonged pan/zoom, busy factories, memory and reconnect. Repeat load under realistic network and D1 latency in isolated staging before accepting a multiplayer capacity target.

## Reproduction

Run in the exact source checkout being compared; use Node 24 and install repo dependencies and Chromium per README. The scripts bind load testing to localhost. Do not point them at production (scripts reject non-local hosts).

```sh
npm run prepare:mars
MUNCH_SOURCE_SHA=$(git rev-parse HEAD) MUNCH_BENCH_OUT=simulation.json node benchmarks/simulation-http.mjs simulation
# Start isolated local server, then run HTTP benchmark.
npm run dev -- --port 18787
MUNCH_BENCH_URL=http://127.0.0.1:18787 MUNCH_SOURCE_SHA=$(git rev-parse HEAD) MUNCH_BENCH_OUT=http.json node benchmarks/simulation-http.mjs http
# Browser on fresh local instance, independently of HTTP load.
MUNCH_BENCH_URL=http://127.0.0.1:18787 MUNCH_SOURCE_SHA=$(git rev-parse HEAD) MUNCH_BENCH_CORE=1 MUNCH_BENCH_SAMPLE_MS=3200 MUNCH_BENCH_OUT=browser-core.json timeout 150s node benchmarks/browser.mjs
```

`MUNCH_BENCH_CORE=1` runs matched idle globe, factory, and Fleet drawer scenarios with clean browser context per profile. Without it, it adds pan, first-person and streaming/steady regional terrain. `MUNCH_BENCH_FAST=1` skips panning and first-person in the extended mode. `MUNCH_CHROMIUM_PATH` overrides binary path; `MUNCH_PLAYWRIGHT_PATH` overrides Playwright module. Browser default launches software WebGL to reproduce cloud conditions; set `MUNCH_BENCH_SOFTWARE=0` to request hardware acceleration on a GPU-equipped Chromium host and verify the actual renderer field. Native Safari/iPhone benchmarking requires separate instrumentation and capability checks. Use an outer wall-clock timeout or CI job timeout even though the harness persists results before bounded shutdown. Raw logs and JSON should remain attached to benchmark runs, including interrupted/error cases. Benchmark snapshots must be compared on the same host/browser profile with several repetitions; avoid interpreting noisy small differences as actual regressions.

Raw run artifacts: `results/2026-12-24-v27/` contains JSON and line-oriented logs, including interrupted exploratory tests. No production tokens or user data included.


## v28 final candidate retest

Same isolated portrait DPR3 software-WebGL profile, exact tested Worker SHA-256 `a61f1cd527e33ae00d3d685ec64767976dd8ca8147b920b498c1fada82be51d5`. The fleet rows now mount once; the browser smoke asserts row identity across polling and clock updates. CDP Fleet DOM nodes fell from 740 in the initial candidate to 407 in the final candidate (45% lower). The v27 baseline was 330. This is not a memory-leak proof or a GPU improvement. The final candidate's orbit rAF cadence was 28.17/s, factory 6.84/s, and Fleet zero sampled callbacks over 3.32 s; software rendering remains severely constrained. Factory p95 sampled gap was 398.3 ms. Boot 3.96 s, Play 2.26 s, 15.6 MB heap with Fleet; 11 world responses all HTTP 200 and zero recorded JS errors. One sample per build; timing differences are not statistically reliable. Results were persisted before cleanup was interrupted. Full reproducibility and raw data: [final run JSON](results/2026-12-24-v28/browser-core-final.json) and [raw log](results/2026-12-24-v28/browser-core-final.log).

**Priority:** profile the simulation's job assignment scans and incoming-cargo scans, preserve deterministic outcomes with regression fixtures, then benchmark equivalent workloads. Reduce visible-geometry and render scheduling overhead at native resolution. Native iPhone measurement and sustained hosted multiplayer load testing are still open, not claimed passed.


## Simulation assignment index

[Measured optimization, replay verification, and raw evidence](SIMULATION-INDEX.md): 106 buildings/28 bots, 600 simulated seconds, median 1456 ms → 212 ms (6.86×) on local Node. Smaller factories are reported separately; not a hosted Worker or iPhone benchmark.
