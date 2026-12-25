# Fleet loading windows

## Simulation

Run `npm run prepare:mars && node benchmarks/fleet-balance.mjs` on Node 24.
Each of eight legal sites starts a separate synthetic world with one grill
ordered immediately. The same factory runs ten flights. Each flight has
one new debt-free signer at the front of the queue. Wins use the actual
settled account. A delivery on the exact cutoff tick is too late.

| Window | Target | Wins |
| --- | ---: | ---: |
| Opening flight, 135 seconds | 10 | 4/8 |
| 120 seconds | 14 | 15/24 |
| 135 seconds | 16 | 15/24 |
| 150 seconds | 18 | 10/24 |
| Total | | 44/80 |

A tomato conveyor ordered at second 16 improved site (0,1) from 8/10
to 10/10. The routes and deadlines are deterministic. These are tuning
fixtures, not independent samples of player behavior. Queuing behind
another operator, starting construction late or carrying debt increases
difficulty. A larger established factory can make rush orders easy.

## Integration

Keep the shared launch every 180 seconds. Only the personal loading
deadline varies. Deploy the Worker and UI together. Existing standard
pledges keep their terms. No migration or new database is needed.
Recheck the first 45 seconds of a flight in portrait after merging any
opening-menu changes. Check two operators signing in sequence and verify
the second sees the outstanding queue. Compare solo and contested runs
separately before changing quotas. Credits still act as personal score.

## Observed local play

One 360 × 740 portrait Chromium WebGL session used the disposable dev
server. A second local operator ordered the grill at (1,0) through the
Worker. The UI showed construction, offered both contracts, accepted
a touch on rush and showed the personal cutoff. With no further input
the HUD showed “Cargo sealed · +20 credits” with 48 seconds to launch.
The dialog passed the horizontal overflow check at 360 and 390 CSS pixels.
Screenshot capture timed out on software rendering. A separate attempt
to reopen Fleet after signing also timed out. Verify touch responsiveness
and capture screenshots on device before release. One observed completion
does not establish a player win rate.
