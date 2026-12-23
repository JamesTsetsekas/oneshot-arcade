import { clamp } from '../shared/math';
import type { FieldPing, SkiffPath, StormView } from '../shared/protocol';
import { M, type World } from '../shared/world/layout';
import { HALF, PLACES } from '../shared/world/terrain';
import { circleAt } from '../client/field';

export interface MapState {
  time: number; storm: StormView | null; skiff: SkiffPath | null; showSkiff: boolean; pings: FieldPing[]; marker: { x: number; z: number } | null;
  me: { x: number; z: number; yaw: number } | null; route?: [number, number][] | undefined;
}

/** Shaded island chart shared by the minimap, the full map and the results route. North (+z) is up. */
export class Chart {
  readonly base: HTMLCanvasElement;
  constructor(world: World, ground: Uint8Array) {
    const N = 1200, c = this.base = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d')!, im = x.createImageData(N, N), d = im.data, t = world.terrain;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const wx = i + 0.5 - HALF, wz = HALF - j - 0.5, k = (j * N + i) * 4, s = ((N - 1 - j) * N + i) * 4, h = t.height(wx, wz);
      if (h < 0) { const f = clamp(-h / 9, 0, 1), sh = clamp(1 + h * 0.7, 0, 1); d[k] = 74 - f * 46 + sh * 46; d[k + 1] = 158 - f * 74 + sh * 34; d[k + 2] = 160 - f * 58 + sh * 14; } else {
        const l = clamp(1 + (t.height(wx + 3, wz - 3) - t.height(wx - 3, wz + 3)) * -0.055, 0.6, 1.35), ct = Math.abs(((h / 8) % 1) - 0.5) > 0.47 ? 0.9 : 1; for (let q = 0; q < 3; q++) d[k + q] = clamp((ground[s + q]! * 0.94 + 16) * l * ct, 0, 255);
      }
      d[k + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    for (const t2 of world.layout.trees) { x.fillStyle = 'rgba(44,84,52,.55)'; x.beginPath(); x.arc(t2.x + HALF, HALF - t2.z, 2.3 * t2.s, 0, 7); x.fill(); }
    const boxes = world.layout.boxes.filter((b) => b.hx * b.hz > 2 && b.y > -20 && b.mat !== M.HEAT).sort((a, b) => a.y + a.hy - b.y - b.hy);
    for (const b of boxes) { if (Math.max(b.hx, b.hz) > 60) continue; x.save(); x.translate(b.x + HALF, HALF - b.z); x.rotate(b.yaw); x.fillStyle = `#${b.tint.toString(16).padStart(6, '0')}`; x.globalAlpha = 0.95; x.fillRect(-b.hx, -b.hz, b.hx * 2, b.hz * 2); x.strokeStyle = 'rgba(40,32,26,.35)'; x.lineWidth = 0.6; x.strokeRect(-b.hx, -b.hz, b.hx * 2, b.hz * 2); x.restore(); }
    x.fillStyle = 'rgba(255,120,50,.9)'; for (const h of world.layout.hazards) { x.save(); x.translate(h.x + HALF, HALF - h.z); x.rotate(h.yaw); x.fillRect(-h.hx, -h.hz, h.hx * 2, h.hz * 2); x.restore(); }
    x.strokeStyle = 'rgba(30,40,48,.75)'; x.lineWidth = 1; x.setLineDash([4, 3]); for (const z of world.layout.zips) { x.beginPath(); x.moveTo(z.a.x + HALF, HALF - z.a.z); x.lineTo(z.b.x + HALF, HALF - z.b.z); x.stroke(); } x.setLineDash([]);
  }

  /** Draw a square window of the world centred on (cx, cz) covering `span` metres. */
  draw(c: HTMLCanvasElement, cx: number, cz: number, span: number, s: MapState, full: boolean | 'route'): void {
    const x = c.getContext('2d')!, W = c.width, k = W / span, u = W / (full === true ? 900 : full ? 330 : 220), X = (v: number): number => (v - cx) * k + W / 2, Y = (v: number): number => W / 2 - (v - cz) * k;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#1c545c'; x.fillRect(0, 0, W, W); x.imageSmoothingEnabled = true; x.drawImage(this.base, X(-HALF), Y(HALF), 1200 * k, 1200 * k);
    if (s.storm) {
      const f = circleAt(s.storm, s.time), st = s.storm;
      if (f.active || s.time > st.t0) { x.save(); x.beginPath(); x.rect(0, 0, W, W); x.arc(X(f.x), Y(f.z), f.r * k, 0, Math.PI * 2, true); x.fillStyle = f.active ? 'rgba(86,48,168,.46)' : 'rgba(86,48,168,.2)'; x.fill(); x.restore(); x.strokeStyle = '#c9a6ff'; x.lineWidth = 2.2 * u; x.beginPath(); x.arc(X(f.x), Y(f.z), f.r * k, 0, 7); x.stroke(); }
      if (st.br > 0) { x.strokeStyle = '#fff8e4'; x.lineWidth = 1.8 * u; x.setLineDash([7 * u, 5 * u]); x.beginPath(); x.arc(X(st.bx), Y(st.bz), st.br * k, 0, 7); x.stroke(); x.setLineDash([]); }
      if (s.me && Math.hypot(s.me.x - st.bx, s.me.z - st.bz) > st.br) { const dx = st.bx - s.me.x, dz = st.bz - s.me.z, d = Math.hypot(dx, dz), e = (d - st.br) / d; x.strokeStyle = 'rgba(255,248,228,.75)'; x.lineWidth = 1.5 * u; x.setLineDash([3 * u, 4 * u]); x.beginPath(); x.moveTo(X(s.me.x), Y(s.me.z)); x.lineTo(X(s.me.x + dx * e), Y(s.me.z + dz * e)); x.stroke(); x.setLineDash([]); }
    }
    if (s.showSkiff && s.skiff) { const p = s.skiff; x.strokeStyle = '#ffe2a0'; x.lineWidth = 3 * u; x.beginPath(); x.moveTo(X(p.x0), Y(p.z0)); x.lineTo(X(p.x1), Y(p.z1)); x.stroke(); const a = Math.atan2(p.x1 - p.x0, p.z1 - p.z0), q = clamp((s.time - p.t0) / (p.t1 - p.t0), 0, 1), px = X(p.x0 + (p.x1 - p.x0) * q), py = Y(p.z0 + (p.z1 - p.z0) * q); x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = '#e4573d'; x.strokeStyle = '#fff8e4'; x.lineWidth = 1.5 * u; x.beginPath(); x.moveTo(0, -11 * u); x.lineTo(7 * u, 8 * u); x.lineTo(0, 4 * u); x.lineTo(-7 * u, 8 * u); x.closePath(); x.fill(); x.stroke(); x.restore(); }
    if (s.route && s.route.length > 1) { x.strokeStyle = '#fff3cf'; x.lineWidth = 2.6 * u; x.lineJoin = 'round'; x.beginPath(); s.route.forEach(([a, b], i) => (i ? x.lineTo(X(a), Y(b)) : x.moveTo(X(a), Y(b)))); x.stroke(); const dot = (q: [number, number], col: string): void => { x.fillStyle = col; x.strokeStyle = '#1b2f35'; x.lineWidth = 2 * u; x.beginPath(); x.arc(X(q[0]), Y(q[1]), 6 * u, 0, 7); x.fill(); x.stroke(); }; dot(s.route[0]!, '#2fa39a'); dot(s.route[s.route.length - 1]!, '#e4573d'); }
    if (full === true) { x.textAlign = 'center'; x.textBaseline = 'middle'; for (const p of PLACES) { const big = p.major; x.font = `${big ? 700 : 600} ${(big ? 21 : 14) * u}px "Barlow Condensed", sans-serif`; x.lineWidth = 4 * u; x.strokeStyle = 'rgba(20,38,44,.82)'; x.fillStyle = big ? '#fff6df' : '#e9dfc6'; x.lineJoin = 'round'; const ty = Y(p.z) - (big ? 0 : 16 * u); x.strokeText(p.name, X(p.x), ty); x.fillText(p.name, X(p.x), ty); if (!big) { x.fillStyle = '#e9dfc6'; x.beginPath(); x.arc(X(p.x), Y(p.z), 3 * u, 0, 7); x.fill(); } } }
    for (const p of s.pings) { const px = X(p.x), py = Y(p.z), q = 1 + Math.sin(s.time * 4) * 0.12; if (p.r > 0) { x.strokeStyle = 'rgba(255,192,74,.8)'; x.lineWidth = 1.5 * u; x.beginPath(); x.arc(px, py, p.r * k * q, 0, 7); x.stroke(); } x.fillStyle = p.kind === 'capsule' ? '#ffc04a' : '#b47cff'; x.strokeStyle = '#1b2f35'; x.lineWidth = 2 * u; x.save(); x.translate(px, py); x.rotate(p.kind === 'capsule' ? 0 : Math.PI / 4); x.beginPath(); x.rect(-5 * u * q, -5 * u * q, 10 * u * q, 10 * u * q); x.fill(); x.stroke(); x.restore(); }
    const clampEdge = (vx: number, vz: number): [number, number] => { const m = 9 * u; return [clamp(X(vx), m, W - m), clamp(Y(vz), m, W - m)]; };
    if (s.marker) { const [px, py] = clampEdge(s.marker.x, s.marker.z); if (s.me) { x.strokeStyle = 'rgba(127,232,220,.75)'; x.lineWidth = 1.4 * u; x.beginPath(); x.moveTo(X(s.me.x), Y(s.me.z)); x.lineTo(px, py); x.stroke(); } x.fillStyle = '#58ead8'; x.strokeStyle = '#12363a'; x.lineWidth = 2 * u; x.beginPath(); x.moveTo(px, py); x.lineTo(px - 6 * u, py - 11 * u); x.arc(px, py - 12 * u, 6.4 * u, Math.PI, 0); x.closePath(); x.fill(); x.stroke(); }
    if (s.me) { x.save(); x.translate(X(s.me.x), Y(s.me.z)); x.rotate(s.me.yaw); if (!full) { const g = x.createLinearGradient(0, 0, 0, -38 * u); g.addColorStop(0, 'rgba(255,248,228,.5)'); g.addColorStop(1, 'rgba(255,248,228,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.lineTo(-24 * u, -38 * u); x.lineTo(24 * u, -38 * u); x.fill(); } x.fillStyle = '#fff8e4'; x.strokeStyle = '#12262b'; x.lineWidth = 2 * u; x.beginPath(); x.moveTo(0, -9 * u); x.lineTo(6.5 * u, 7 * u); x.lineTo(0, 3.500 * u); x.lineTo(-6.5 * u, 7 * u); x.closePath(); x.fill(); x.stroke(); x.restore(); }
  }
}
