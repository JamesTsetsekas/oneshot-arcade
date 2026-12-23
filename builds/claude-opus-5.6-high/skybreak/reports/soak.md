# Bot soak

Headless matches with 24 bots, run with `npm run soak -- 4 standard` and `npm run soak -- 6 swift` (Apple M1, Node v24.24.0). Every match ended with exactly one winner.

```
seed 1000 t=433s (294x realtime) alive/min [24 13 5 3 2 2 2] winner Zinc k2 causes {"gun":23} acc 39% protos 0 tick p50 0.01 p95 0.13 max 12.1ms unarmed@120 0 offnav 0
   states {"Loot":22,"Engage":10,"SeekAdvantage":13,"DisengageHeal":2,"LootKill":4}
seed 1077 t=647s (626x realtime) alive/min [20 14 10 7 7 5 4 2 2 2] winner Bramble k4 causes {"gun":23} acc 32% protos 0 tick p50 0.01 p95 0.04 max 0.7ms unarmed@120 1 offnav 0
   states {"SeekAdvantage":20,"Loot":32,"LootKill":9,"Engage":9,"DisengageHeal":1,"Rotate":2}
seed 1154 t=649s (1259x realtime) alive/min [17 8 6 5 2 2 2 2 2 2] winner Lark k3 causes {"gun":23} acc 37% protos 0 tick p50 0.00 p95 0.01 max 3.7ms unarmed@120 0 offnav 0
   states {"Loot":26,"SeekAdvantage":12,"Engage":3,"DisengageHeal":6,"LootKill":1}
seed 1231 t=633s (1017x realtime) alive/min [16 12 7 7 7 7 7 5 4 2] winner Zinc k1 causes {"gun":23} acc 34% protos 0 tick p50 0.01 p95 0.05 max 1.0ms unarmed@120 1 offnav 0
   states {"DisengageHeal":8,"SeekAdvantage":14,"Loot":46,"Engage":6}
seed 1000 t=366s (247x realtime) alive/min [24 14 5 3 2 2] winner Thane k2 causes {"gun":23} acc 38% protos 1 tick p50 0.03 p95 0.43 max 18.0ms unarmed@120 2 offnav 0
   states {"Loot":22,"Rotate":6,"SeekAdvantage":9,"Engage":6,"DisengageHeal":4,"LootKill":1,"FinalField":2}
seed 1077 t=347s (483x realtime) alive/min [20 12 7 4 2] winner Quill k4 causes {"gun":23} acc 42% protos 0 tick p50 0.02 p95 0.19 max 4.4ms unarmed@120 1 offnav 0
   states {"SeekAdvantage":10,"Loot":23,"LootKill":7,"Engage":3,"Rotate":1,"DisengageHeal":1}
seed 1154 t=363s (877x realtime) alive/min [16 9 5 3 2 2] winner Umber k4 causes {"gun":23} acc 36% protos 0 tick p50 0.01 p95 0.09 max 0.8ms unarmed@120 0 offnav 0
   states {"Loot":14,"SeekAdvantage":9,"DisengageHeal":5,"Engage":4,"Rotate":2,"LootKill":3}
seed 1231 t=347s (605x realtime) alive/min [18 11 4 3 3] winner Zinc k1 causes {"gun":23} acc 31% protos 1 tick p50 0.02 p95 0.20 max 4.4ms unarmed@120 0 offnav 0
   states {"DisengageHeal":2,"SeekAdvantage":9,"Engage":6,"Rotate":4,"Loot":15,"LootKill":3}
seed 1308 t=343s (651x realtime) alive/min [19 15 6 2 2] winner Rook k2 causes {"gun":23} acc 35% protos 1 tick p50 0.02 p95 0.18 max 4.4ms unarmed@120 1 offnav 0
   states {"Loot":20,"SeekAdvantage":9,"Rotate":3,"Engage":7,"DisengageHeal":3,"LootKill":2}
seed 1385 t=309s (629x realtime) alive/min [21 12 7 4 2] winner Pim k3 causes {"gun":23} acc 30% protos 0 tick p50 0.02 p95 0.18 max 4.0ms unarmed@120 0 offnav 0
   states {"Rotate":6,"Loot":26,"SeekAdvantage":6,"LootKill":1,"DisengageHeal":3,"Engage":3,"FinalField":1}
```

`t` is time from launch, `alive/min` the survivors at each minute, `unarmed@120` how many living bots had no weapon two minutes in, and `offnav` bot-minutes spent off the walkable grid.
