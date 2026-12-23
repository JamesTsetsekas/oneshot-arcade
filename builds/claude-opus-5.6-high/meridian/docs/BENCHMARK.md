# Benchmark route

Produced by `npm run benchmark` on 2026-12-23 (UTC). Headless Chrome, 1920x1080, dynamic resolution off.
CPU: Apple M1. GPU: ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version).

CPU is time inside the game's own frame callback (simulation, view update, draw submission). GPU time is not measured directly; the unlocked passes show total headroom instead.

## High, locked

| Stop | Median fps | 1% low fps | CPU median ms | CPU p95 ms | Simulation ms | Triangles (M) | Cars | People | Police cars |
|---|---|---|---|---|---|---|---|---|---|
| Market on foot, noon | 60 | 57 | 10.2 | 11.0 | 1.1 | 2.65 | 48 | 58 | 0 |
| South Quay ride, golden hour | 60 | 58 | 7.2 | 8.6 | 1.4 | 1.99 | 34 | 8 | 0 |
| Glassline ride, rain at night | 60 | 56 | 8.0 | 8.6 | 1.4 | 1.94 | 52 | 43 | 0 |
| Hill overlook, long view | 60 | 58 | 8.2 | 8.6 | 1.2 | 1.96 | 48 | 28 | 0 |
| Tier 4 pursuit, dusk | 57 | 54 | 8.3 | 9.3 | 1.1 | 2.27 | 53 | 28 | 3 |
| Tier 4 pursuit, rain at night | 63 | 44 | 7.8 | 8.8 | 1.1 | 2.28 | 53 | 38 | 1 |

## High, unlocked

| Stop | Median fps | 1% low fps | CPU median ms | CPU p95 ms | Simulation ms | Triangles (M) | Cars | People | Police cars |
|---|---|---|---|---|---|---|---|---|---|
| Market on foot, noon | 71 | 49 | 13.7 | 18.2 | 1.2 | 2.67 | 48 | 56 | 0 |
| Glassline ride, rain at night | 75 | 56 | 12.9 | 14.5 | 1.1 | 1.86 | 43 | 12 | 0 |
| Hill overlook, long view | 71 | 61 | 13.7 | 15.1 | 1.2 | 2.03 | 52 | 45 | 0 |

## Low, unlocked

| Stop | Median fps | 1% low fps | CPU median ms | CPU p95 ms | Simulation ms | Triangles (M) | Cars | People | Police cars |
|---|---|---|---|---|---|---|---|---|---|
| Market on foot, noon | 122 | 88 | 8.0 | 8.9 | 0.5 | 1.65 | 48 | 59 | 0 |
| Glassline ride, rain at night | 156 | 113 | 6.1 | 7.8 | 0.5 | 1.16 | 42 | 10 | 0 |
| Hill overlook, long view | 128 | 101 | 7.4 | 8.9 | 0.6 | 1.51 | 52 | 57 | 0 |
