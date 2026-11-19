import { Match, specs } from "./sim";
export function recordedSkirmish() {
  const m = new Match(0),
    bay = m.ents.find((e) => e.t === "bay")!,
    worker = m.ents.find((e) => e.t === "worker")!;
  for (let tick = 0; tick < 20000 && m.winner < 0; tick++) {
    if (tick === 0)
      m.command({
        side: 0,
        ids: [worker.id],
        action: "build",
        point: { x: -5, z: -4 },
        kind: "tap",
      });
    if (tick === 600) {
      const p = m.ents.find((e) => e.t === "grid")!;
      m.command({ side: 0, ids: [p.id], action: "research" });
    }
    if (tick % 100 === 0) {
      if (m.used(0) + 3 > m.cap(0)) {
        const p = [
          { x: 0, z: -4 },
          { x: 2, z: -5 },
          { x: 4, z: -7 },
          { x: 6, z: -8 },
        ].find((p) => m.canBuild("grid", p, 0));
        if (p)
          m.command({
            side: 0,
            ids: [worker.id],
            action: "build",
            point: p,
            kind: "grid",
          });
      }
      if (!bay.queue.length)
        m.command({
          side: 0,
          ids: [bay.id],
          action: "train",
          kind: m.bank[0].flux >= 15 ? "lancer" : "guard",
        });
    }
    if (tick >= 1900 && tick % 240 === 0) {
      const army = m.ents.filter(
        (e) => !e.side && specs[e.t].speed && specs[e.t].damage,
      );
      m.command({
        side: 0,
        ids: army.map((u) => u.id),
        action: "attack",
        point: { x: 26, z: -30 },
      });
    }
    m.step();
  }
  return m;
}
