/** In-page autopilot for automated checks. It drives the same Input object a player's mouse and keys feed. */
export const PILOT = () => {
  const g = window.breachline, I = g.input; let path = [], pi = 0, repath = 0, goal = null, seenAt = 0, stuck = 0, lx = 0, lz = 0, held = {}; window.pilot = { on: true, noFire: false, supports: true };
  const hold = (a, d) => { if (!!held[a] !== d) { held[a] = d; I.press(a, d); } };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const tick = () => {
    if (!window.pilot) return; const n = g.net; if (!window.pilot.on || g.scene !== 'match' || !n || !n.alive || g.paused || g.finished) { for (const a in held) hold(a, false); return; }
    const s = n.state, W = n.world, eye = s.y + 1.6; let best = null, bd = 1e9;
    for (const [id, v] of g.poses) { if (n.roster.get(id)?.team === n.team) continue; const d = Math.hypot(v.x - s.x, v.z - s.z); if (d < bd && W.los(s.x, eye, s.z, v.x, v.y + 1.3, v.z)) { best = v; bd = d; } }
    const now = performance.now(); if (best) { seenAt = now; const h = best.y + (best.crouch > 0.5 ? 0.9 : 1.28), ty = Math.atan2(best.x - s.x, best.z - s.z) - s.recY, tp = -Math.atan2(h - eye, bd) - s.recP; const dy = wrap(ty - I.yaw), dp = tp - I.pitch; I.yaw += dy * 0.28; I.pitch += dp * 0.28; const on = Math.abs(dy) * bd < 0.45; const w = n.kit.weapons[s.slot]; hold('ads', bd > 9); hold('sprint', false); hold('forward', bd > 22); hold('left', Math.sin(now / 700) > 0.3); hold('right', Math.sin(now / 700) < -0.3); if (!window.pilot.noFire) hold('fire', on && (w.mode === 'auto' || now % 260 < 130)); return; }
    hold('fire', false); hold('left', false); hold('right', false); hold('ads', now - seenAt < 500);
    if (window.pilot.supports) { const r = n.latest.self?.ready ?? 0; for (const i of [0, 2]) if (r & (1 << i) && Math.random() < 0.01) { I.support = i; I.press('deploy', true); setTimeout(() => I.press('deploy', false), 700); } }
    if (now > repath || pi >= path.length) { repath = now + 2500; let t = null, td = 1e9; for (const [id, v] of g.poses) { if (n.roster.get(id)?.team === n.team) continue; const d = Math.hypot(v.x - s.x, v.z - s.z); if (d < td) { td = d; t = v; } } goal = t ?? { x: 0, y: 0, z: 0 }; const N = g.nav; path = (N.path(N.nearest(s.x, s.y, s.z, true), N.nearest(goal.x, goal.y, goal.z, true)) ?? []).map((i) => ({ x: N.x[i], z: N.z[i] })); pi = 0; }
    while (pi < path.length && Math.hypot(path[pi].x - s.x, path[pi].z - s.z) < 0.7) pi++; const p = path[pi] ?? goal; if (!p) return; const dy = wrap(Math.atan2(p.x - s.x, p.z - s.z) - I.yaw); I.yaw += dy * 0.14; I.pitch *= 0.9; hold('forward', Math.abs(dy) < 1); hold('sprint', Math.abs(dy) < 0.3); if (Math.hypot(s.x - lx, s.z - lz) < 0.02) stuck++; else stuck = 0; lx = s.x; lz = s.z; if (stuck > 12) { I.press('jump', true); setTimeout(() => I.press('jump', false), 80); if (stuck > 60) { I.yaw += 1.5; stuck = 0; } }
  };
  window.pilotTimer = setInterval(tick, 16);
};
