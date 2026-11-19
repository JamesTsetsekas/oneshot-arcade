import { sites, height, houses, trees, TAU } from "./world.js";
const base = document.createElement("canvas");
base.width = 580;
base.height = 440;
const c = base.getContext("2d"),
  S = 1.76,
  X = (x) => 290 + x * S,
  Y = (z) => 220 + z * S;
for (let y = 0; y < 440; y += 2)
  for (let x = 0; x < 580; x += 2) {
    let u = (x - 290) / S,
      v = (y - 220) / S,
      h = height(u, v),
      r = Math.hypot(u, v),
      edge = 115 + 4 * Math.sin(u * 0.08) + 3 * Math.sin(v * 0.13);
    c.fillStyle =
      r > edge
        ? "#638e89"
        : r > edge - 3
          ? "#efdaa5"
          : h % 1.1 < 0.1 && h > 0
            ? "#a49b69"
            : [
                "#adbb85",
                "#b9c188",
                "#c2c68d",
                "#cacc95",
                "#d2ce99",
                "#d8cd95",
              ][Math.max(0, Math.min(5, Math.floor(h + 2)))];
    c.fillRect(x, y, 2, 2);
  }
c.strokeStyle = "#f2deab";
c.lineWidth = 6;
for (let z of [-25, 25]) {
  c.beginPath();
  for (let x = -99; x < 100; x++) c.lineTo(X(x), Y(z + 4 * Math.sin(x * 0.06)));
  c.stroke();
}
c.beginPath();
for (let z = -100; z < 101; z++) c.lineTo(X(5 * Math.sin(z * 0.06)), Y(z));
c.stroke();
c.fillStyle = "#738d67";
for (let [x, z, h] of trees) {
  c.beginPath();
  c.arc(X(x), Y(z), h * 0.62, 0, TAU);
  c.fill();
}
for (let [x, z, w, d] of houses) {
  c.fillStyle = "#977b60";
  c.fillRect(X(x - w / 2), Y(z - d / 2), w * S, d * S);
}
c.strokeStyle = "#405b5028";
c.lineWidth = 1;
for (let n = 0; n < 580; n += 44) {
  c.beginPath();
  c.moveTo(n, 0);
  c.lineTo(n, 440);
  c.moveTo(0, n);
  c.lineTo(580, n);
  c.stroke();
}
export function chart(canvas, p, s, yaw, large) {
  const g = canvas.getContext("2d");
  g.save();
  g.setTransform(canvas.width / 580, 0, 0, canvas.height / 440, 0, 0);
  let zoom = large ? 1 : 1.72;
  g.translate(290, 220);
  g.scale(zoom, zoom);
  g.translate(large ? -290 : -X(p.x), large ? -220 : -Y(p.z));
  g.fillStyle = "#638e89";
  g.fillRect(-600, -450, 1800, 1400);
  g.drawImage(base, 0, 0);
  g.beginPath();
  g.rect(-600, -500, 1800, 1400);
  g.arc(X(s.x), Y(s.z), s.r * S, 0, TAU, true);
  g.fillStyle = "#67567b55";
  g.fill();
  g.beginPath();
  g.arc(X(s.x), Y(s.z), s.r * S, 0, TAU);
  g.strokeStyle = "#fff1c8";
  g.lineWidth = 2;
  g.stroke();
  g.setLineDash([4, 5]);
  g.beginPath();
  g.arc(X(s.x), Y(s.z), s.next * S, 0, TAU);
  g.stroke();
  g.setLineDash([]);
  g.font = "bold " + (large ? 13 : 11) + "px monospace";
  g.textAlign = "center";
  for (let l of sites) {
    g.strokeStyle = "#f9e4b8";
    g.lineWidth = 3;
    g.strokeText(l.name, X(l.x), Y(l.z) - 10);
    g.fillStyle = "#344d47";
    g.fillText(l.name, X(l.x), Y(l.z) - 10);
  }
  g.translate(X(p.x), Y(p.z));
  g.rotate(yaw);
  g.beginPath();
  g.moveTo(0, -9);
  g.lineTo(6, 7);
  g.lineTo(0, 4);
  g.lineTo(-6, 7);
  g.closePath();
  g.fillStyle = "#fff9ce";
  g.fill();
  g.strokeStyle = "#1a4b50";
  g.lineWidth = 2.5;
  g.stroke();
  g.restore();
}
