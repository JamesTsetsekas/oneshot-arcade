# How the bots work

Bots issue the same commands a player does (`move`, `attack`, `cast`, `buy` and so on) and go through the same range, cost and cooldown checks. They get no extra stats, gold or vision.

**What they know.** `src/ai/planner.ts` keeps one shared record per team. It holds only enemies the team can see now, plus where each was last seen. Both the planner and the individual bots read enemy positions from there.

**Team plan, twice a second, in priority order**
1. Defend a tower past the outer one when it is under attack and enemies are known to be near.
2. Answer a teammate's ping: assist, defend or objective. A danger ping makes nearby bots back off.
3. Take an objective when enough of the team is healthy and levelled. They give up for a while if nobody follows.
4. Push a lane after winning a fight, or when an enemy Seal is down.

**Each bot, in priority order**
1. Dodge telegraphed areas it has had time to notice.
2. Retreat when low or outnumbered. Strength counts health, level and nearby towers.
3. Fight a visible hero when the odds are good; stop chasing after a limited distance.
4. Recall when it can afford its next item, then buy along one of its hero's two builds.
5. Ward, follow the team plan, gank, clear camps, or farm the lane and time last hits.

**Skill levels** change behaviour only:

| | Calm | Steady | Sharp |
| --- | --- | --- | --- |
| Reaction time | 0.60 s | 0.34 s | 0.18 s |
| Aim error | 1.5 m | 0.75 m | 0.3 m |
| Last-hit accuracy | 45% | 75% | 95% |
| Warding | rare | often | always |

After 20 seconds disconnected, a seat is handed to a Calm bot until its player returns.
