import { XS, ZS, places, garage, route, target, create } from "./sim.mjs";
import { blocks } from "./city";
type State = ReturnType<typeof create>;
export function drawMap(canvas: HTMLCanvasElement, s: State, full = false) {
  let c = canvas.getContext("2d")!,
    w = canvas.width,
    h = canvas.height,
    scale = full ? Math.min(w / 241, h / 330) : 2.36,
    cx = full ? 4 : s.x,
    cz = full ? 66 : s.z;
  const X = (x: number) => w / 2 + (x - cx) * scale,
    Y = (z: number) => h / 2 - (z - cz) * scale;
  function rect(x: number, z: number, dx: number, dz: number, col: string) {
    c.fillStyle = col;
    c.fillRect(X(x), Y(z + dz), dx * scale, dz * scale);
  }
  c.fillStyle = "#add0c1";
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "#8bb8ad";
  c.lineWidth = 1;
  for (let i = -h; i < w; i += 13) {
    c.beginPath();
    c.moveTo(i, 0);
    c.lineTo(i + h, h);
    c.stroke();
  }
  rect(-92, -91, 174, 320, "#d7ceb4");
  for (let b of blocks) rect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d, "#b6b5a0");
  for (let x of XS) rect(x - 6, -84, 12, 305, "#faf0d4");
  for (let z of ZS) rect(-86, z - 6, 166, 12, "#faf0d4");
  rect(-88, 30, 200, 2, "#8c9c90");
  if (s.phase !== "receipt" && s.phase !== "roam") {
    c.strokeStyle = "#cf7134";
    c.lineWidth = full ? 5 : 6;
    c.lineJoin = "round";
    c.setLineDash([9, 3]);
    c.beginPath();
    route(s, target(s)).forEach((p, i) =>
      i ? c.lineTo(X(p.x), Y(p.z)) : c.moveTo(X(p.x), Y(p.z)),
    );
    c.stroke();
    c.setLineDash([]);
  }
  function pin(x: number, z: number, text: string, fill: string) {
    let xx = X(x),
      yy = Y(z);
    c.fillStyle = fill;
    c.fillRect(xx - 8, yy - 8, 16, 16);
    c.font = "bold 12px monospace";
    c.textAlign = "center";
    c.fillStyle = "#ffefc7";
    c.fillText(text, xx, yy + 4);
  }
  pin(garage.x, garage.z, "+", "#446d68");
  if (full)
    for (let i = 0; i < places.length; i++) {
      let p = places[i];
      pin(p.x, p.z, String(i + 1), "#647a6e");
      c.fillStyle = "#29484a";
      c.textAlign = "center";
      c.font = "bold 12px monospace";
      c.fillText(p.name.toUpperCase(), X(p.x), Y(p.z) - 13);
    }
  if (s.phase === "pickup" || s.phase === "drop" || s.phase === "offer") {
    let p = target(s);
    pin(p.x, p.z, "◆", "#cd6d2d");
  }
  c.save();
  c.translate(X(s.x), Y(s.z));
  c.rotate(s.a);
  c.beginPath();
  c.moveTo(0, -13);
  c.lineTo(9, 10);
  c.lineTo(0, 6);
  c.lineTo(-9, 10);
  c.closePath();
  c.strokeStyle = "#fff2d4";
  c.lineWidth = 4;
  c.stroke();
  c.fillStyle = "#193e47";
  c.fill();
  c.restore();
  c.fillStyle = "#203b3f";
  c.fillRect(w - 30, 9, 21, 23);
  c.fillStyle = "#f5e8c7";
  c.font = "bold 14px monospace";
  c.textAlign = "center";
  c.fillText("N", w - 19, 26);
  if (!full) {
    c.fillStyle = "#587e76";
    c.font = "italic 10px monospace";
    c.fillText("MERIDIAN BAY", X(107), Y(s.z - 14));
  }
}
