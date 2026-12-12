# Galeport driving notes

## Road and taxi data

The x axis points east and z points north. Coordinates are in meters. The street graph in src/world.ts joins seven north-south and six east-west boulevards spaced 120 m apart. City cells have rectangular solid cores, sometimes split into two to leave a 12 m passage. Cuts and stops have stable numeric IDs. The same geometry feeds simulation, map and scene generation. Main-road routing compares costs at the two endpoints of a projected street and turns onto the destination avenue. Distances displayed on tags are direct distances. The radar shows the suggested path.

| Cab | Top km/h | Initial m/s² | Turn rad/s | Relative mass | Grip coefficient | Drift yaw multiplier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Breaker Sedan | 165.6 | 6.4 | 1.83 | 1.0 | 7.2 | 1.30 |
| Gull Compact | 151.2 | 7.0 | 2.05 | 0.8 | 6.6 | 1.45 |
| Tempest Wagon | 180.0 | 5.9 | 1.64 | 1.4 | 8.4 | 1.21 |

At full throttle acceleration scales by 1 − 0.21 × speed / top speed. Brake deceleration is nominally 21 m/s². In the stopping window, with the cab aligned across the ring, the controller estimates deceleration from speed squared divided by twice the remaining distance and caps it at 34 m/s². A held handbrake increases yaw and slows velocity alignment. Tailwind adds 17 m/s² and raises the cap by 9 m/s. Ground and wall resolution run before fare and style decisions at 60 ticks/s.

## Fares and Pulse

- Legal route length L is rounded to meters. Par is round(L / 14 + 12), clamped to 20–35, 35–55 or 55–80 seconds by tier.
- A clean pickup within 2.5 m adds $250 to pending tips. A wider pickup costs one second of patience.
- Award = round(220 + 1.7L) + max(0, ceil(13 × seconds left)) + tips + stop bonus + first discoveries. A stop within 2.7 m earns $250, otherwise $60. A first shortcut discovery with a rider earns $300.
- Remaining fractions of 25%, 10% and above zero determine Blazing, Fast and Close. Two seconds of personal grace allow Late. A failed fare forfeits its pending score.
- Arcade time grants 3, 2 or 1 seconds for the three on-time grades plus 1, 2 or 3 seconds by tier. Late earns no time. Clock sparks add one second each on eligible ramps, up to three per Arcade Shift.
- Style pays base value × Pulse × preference bonus / repeat count. Pulse reaches 2× at three events, 3× at five and 5× at eight. The first three consecutive identical events have divisors 1, 2 and 3, then the category stops paying until a different action. The active chain expires after 3.5 seconds. A traffic cooldown applies per car.
- Ranks D, C, B, A and S begin at $0, $900, $2,300, $4,100 and $6,400. Route efficiency divides completed legal distance by actual trip distance and clamps at 100%.

## Local replay and potential verification

Version 1 in src/replay.ts stores taxi, mode, density, seed and a sequence of tick count / input word pairs. The low bytes hold throttle, brake and steering biased by 127. Bits 24–26 represent slide, boost and reset. Live simulation consumes the quantized input too. A replay reruns the simulation from its initial state. This is a local feature with no trust guarantee. Camera and synthetic audio timing are not recorded.

A future verified mode would issue a signed challenge identifying build, rules, expiry, seed, fixed traffic and allowed cab, then accept bounded input streams with a single-use challenge ID. A server simulation would derive all fares and scores, reject invalid inputs, sequence or duration, check intermediate state hashes and store only the server result. No service is implemented. Local records remain separate.

## Reproducible checks

The tests in tests/game.test.ts drive the waterfront straight from the opening hub, brake for the short fare, deliver at North Jetty, then let time expire. They also check lane bounds over 18,000 ticks with 78 cars and drive each of the 18 ramp centerlines. These are rule and soak checks. They do not measure GPU frame times or prove that every route is balanced.