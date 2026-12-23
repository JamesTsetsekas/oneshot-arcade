# AI states

## Traffic (`src/traffic/traffic.ts`)

Lane cars follow a lane path with a speed servo. Each has a stop reason: `none, signal, lead, obstacle, yield, junction, siren`. A car that is hit, pushed or blocked for too long is handed to the full vehicle physics with a path-following driver, then rejoins a lane. New cars appear only outside the camera's view.

## Pedestrians (`src/peds/peds.ts`)

| State | Leaves when |
|---|---|
| `WalkRoute` | reaches a crossing, a spot to use, a friend, or danger |
| `WaitSignal`, `CrossStreet` | walk light, far kerb |
| `Browse`, `Sit`, `Talk`, `WorkLoop` | timer runs out or danger |
| `ReactCurious` | timer; bolder people film |
| `Panic`, `Flee`, `Hide` | far enough away, or calmed down |
| `CallEmergency` | call completes after 2 to 5 s, or is interrupted by a chirper, a calming word or harm |
| `AssistInjured`, `Down` | timer, recovery |

Each person has a `nerve` value that decides which reaction they pick.

## Guards, rivals and Wardens on foot (`src/combat/fighters.ts`)

`idle -> patrol -> investigate -> combat -> search -> return`, plus `arrest` (Wardens) and `talk`. Detection fills with distance, crouching, speed and outfit; noise sends guards to investigate. In combat they score nearby positions for cover, range and flank. At most two shoot at once (three on the hardest setting).

## Warden cars (`src/police/police.ts`)

`respond -> pursue -> deployed -> recall`, with `search`, `block` and `leave`. After a contact a car drops back for 4.5 s before closing again, and it stops rather than driving head-on.

## Alert

1. A crime makes a record with the outfit and vehicle seen. It does nothing by itself.
2. The record is confirmed by a Warden in sight (at once), a camera with a view (1.4 s) or a witness finishing a call (2 to 5 s).
3. Confirmed records add heat; heat sets the tier.

| Tier | Heat | Response | Unseen time to clear |
|---|---|---|---|
| 0 | 0 | none | |
| 1 | any | one patrol, questions and arrest | 11 s |
| 2 | 2 | up to two cars, nonlethal pursuit | 20 s |
| 3 | 5 | up to four cars, roadblocks, armed | 32 s |
| 4 | 10 | up to five cars, tactical vans, spike strips, harbour drone | 46 s |

Tier 5 has budget and timing values in the table but no mission raises it, so it does not occur in this slice. The budget of cars per tier is finite. Outside the search area, unseen time clears the Alert; a change of outfit or vehicle makes recognition harder.

Covered by `tests/police.test.ts` and `tests/pursuit.test.ts`.
