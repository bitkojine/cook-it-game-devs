# Simulation assignment index performance — 2026-12-24

## Root cause and change

The previous worker assignment loop scanned every building for every idle bot, searched all belts for each producer, and repeatedly filtered workers and conveyor cargo for each possible destination. The same producer/consumer topology and reservations were recomputed many times in one simulated second. Local V8 CPU profiling (sampled self-time, all benchmark sizes) identified `assign` (~2,378 ms), `step` (~1,678 ms) and `inputSlot` (~334 ms) as major costs.

The new assignment index runs only during the assignment phase, after all production, belt deliveries, completed jobs, construction/dismantling and bot-count changes for the tick. It enumerates valid producers and consumers in original insertion order and counts current pickup and destination reservations once. Each newly assigned bot immediately decrements that source's available cargo and increments the destination's incoming reservation. Original scoring, strict tie-breaking, routes, job durations, fleet timing, path feasibility and construction precedence are unchanged. The index is ephemeral, not persisted; there is no state schema change, skipped simulation time, approximation or arbitrary workload budget. No production data was used.

## Clean matched benchmark

Node 24.24.0, local AMD EPYC 9V74 cloud Linux. Reference `2b649f63715ae4d134a6501c55ee8c4f2b15605e` (`sim.mjs` blob `ef61e62eb30c751470af06530a374ae710cb369f`). Five 600-second catch-up repetitions per size, warmed up, starting with cloned identical state, alternating before/after order. State SHA-256 matches byte-for-byte on every pair. No browser, test runner or separate benchmark workload was running in this task during the final matched run. Host-wide load and JavaScript JIT/GC still vary; CPU is process CPU time rather than cloud Worker CPU billing. Synthetic prebuilt reachable factory uses established benchmark fixture. Median values:

| Structures / bots | Before wall | After wall | Wall speedup | Before CPU | After CPU | CPU speedup |
|---|---:|---:|---:|---:|---:|---:|
| 10 / 4 | 14.3 ms | 24.8 ms | 0.58× | 21.5 ms | 49.8 ms | 0.43× |
| 26 / 8 | 52.0 ms | 39.8 ms | 1.31× | 63.2 ms | 56.9 ms | 1.11× |
| 58 / 16 | 267.9 ms | 64.0 ms | 4.19× | 270.6 ms | 64.1 ms | 4.22× |
| **106 / 28** | **1,456.0 ms** | **212.1 ms** | **6.86×** | **1,558.0 ms** | **212.7 ms** | **7.33×** |

The very small fixture has a larger relative cost from allocating the index, about +10.5 ms median wall across 600 simulated seconds (some JIT/GC noise is substantial at this scale). It improved in the initial independent profiled run and first paired run; do not claim a universal speedup. The large fixture is the target of this change; its final state size remains exactly 12,933 bytes, digest `48f990c89ef43adc0d8a25cf66345fd83457c7468111d782343ed0a55238fdc7`. The reference median is close to the prior v27 baseline of 1,563 ms. Results do not establish hosted D1 contention or actual Worker CPU limits.

An earlier matched run happened alongside the test build and produced an inflated reference wall median of 3,596 ms versus 362 ms. It is archived as noisy evidence and is not the headline. Independent profiled before/after runs measured 1,501 ms → 547 ms in the large fixture; profiles show `assign` self time falls to ~203 ms while `route` becomes the next major hotspot. Sanitized top-frame summaries retain function names, basenames and samples only.

## Verification

- Exact reference vs optimized serialized one-second state and command result: **1,663 transitions byte-equivalent** over five fixtures. Covers competing cargo reservations, belts in flight and new conveyors, roads, construction and salvage, increasing/decreasing worker count, idle and saturated factories, competing contracts and debt, repeated save reload and expanded 106-building factory. Golden trace SHA-256 tests are checked into `tests/simulation-equivalence.mjs` and included in `npm test`.
- `npm test`: 86/86 passed; `npm run build`: passed; `npm run test:worker`: 1/1 passed (real compiled Worker HTTP entry point); `npm run test:surface`: 60 camera coverage +72 rotated camera coverage passed.
- No production endpoint hit, no deployment in the benchmark task, no phone/GPU or hosted Worker performance claim. Stage/live smoke and promotion are separately gated.

## Reproduction

Run in the current repository checkout on Node 24, with prepared Mars data and dependencies per README:

```sh
npm run prepare:mars
# Extract the exact prior module locally beside sim.mjs; it imports the same world and fleet code.
git show 2b649f63715ae4d134a6501c55ee8c4f2b15605e:sim.mjs > sim-reference.mjs
MUNCH_BEFORE_SHA=2b649f63715ae4d134a6501c55ee8c4f2b15605e MUNCH_BENCH_OUT=simulation-compare.json \
  node benchmarks/simulation-compare.mjs ./sim-reference.mjs
rm sim-reference.mjs
npm test
npm run build
npm run test:worker
```

Raw logs and result JSON: `results/2026-12-24-simulation-index/`. `simulation-compare-cpu.json` is the clean matched comparison, `simulation-compare.json` the noisy first paired run; `simulation-before.json` and `simulation-after-index.json` were separate profiled runs. `differential.json` records trace hashes and event coverage. `cpu-profile-summary.json` contains aggregated CPU sample frames (sanitized, no private paths). Re-run on the same host with test/browser tasks stopped and compare repeated medians, CPU time and state hashes.
