import { Batch } from "./geometry";
export function human(shirt: string, rider = false, helmet = false) {
  let b = new Batch(),
    skin = "#bc7952",
    pants = "#273c4b",
    boot = "#252e33";
  let stand = rider ? 0.29 : 0;
  for (const s of [-1, 1]) {
    let hip: [number, number, number] = [s * 0.145, stand + 0.83, -0.04],
      knee: [number, number, number] = [
        s * (rider ? 0.34 : 0.16),
        stand + (rider ? 0.52 : 0.44),
        rider ? 0.39 : 0.05,
      ],
      ankle: [number, number, number] = [
        knee[0],
        stand + (rider ? 0.16 : 0.1),
        rider ? 0.14 : 0,
      ];
    b.tube(hip, knee, 0.15, 0.125, pants);
    b.tube(knee, ankle, 0.12, 0.085, pants);
    b.box(ankle[0], ankle[1] - 0.035, ankle[2] + 0.07, 0.19, 0.15, 0.34, boot);
  }
  b.tube([0, stand + 0.81, 0], [0, stand + 1.36, 0.08], 0.22, 0.305, shirt, 8);
  b.tube(
    [0, stand + 1.31, 0.08],
    [0, stand + 1.37, 0.08],
    0.305,
    0.294,
    "#d9c69b",
  );
  b.orb(0, stand + 1.57, 0.09, 0.184, 0.224, 0.18, skin);
  if (helmet || rider) {
    b.orb(0, stand + 1.64, 0.09, 0.24, 0.24, 0.235, "#fff0c3", 14);
    b.box(0, stand + 1.67, 0.264, 0.402, 0.12, 0.15, "#17363b");
    b.box(0.007, stand + 1.73, -0.111, 0.065, 0.13, 0.076, "#f27637");
    b.box(0.006, stand + 1.863, 0.074, 0.065, 0.039, 0.18, "#f27637");
  } else b.orb(0, stand + 1.712, 0.07, 0.19, 0.102, 0.18, "#493d41");
  for (let s of [-1, 1]) {
    let elbow: [number, number, number] = [
        s * 0.346,
        stand + 1.02,
        rider ? 0.23 : 0,
      ],
      hand: [number, number, number] = [
        s * 0.38,
        stand + (rider ? 1.23 : 0.79),
        rider ? 0.47 : 0.06,
      ];
    b.tube([s * 0.235, stand + 1.3, 0.06], elbow, 0.131, 0.1, shirt);
    b.tube(elbow, hand, 0.083, 0.059, rider ? shirt : skin);
    b.orb(...hand, 0.077, 0.08, 0.08, rider ? boot : skin);
  }
  if (rider || helmet) {
    b.box(0, stand + 1.13, -0.242, 0.49, 0.49, 0.27, "#cf542d");
    b.box(0, stand + 1.32, -0.28, 0.5, 0.12, 0.24, "#ffad56");
    b.box(0, stand + 1.15, -0.384, 0.32, 0.068, 0.017, "#fce1a1");
    b.box(0, stand + 0.976, -0.39, 0.24, 0.087, 0.03, "#523f30");
    for (let i = 0; i < 3; i++)
      b.box(
        -0.075 + i * 0.075,
        stand + 0.978,
        -0.41,
        0.037,
        0.047,
        0.012,
        "#fac685",
      );
    b.box(0, stand + 1.31, -0.405, 0.17, 0.042, 0.03, "#37494a");
    for (let s of [-1, 1])
      b.box(s * 0.185, stand + 1.1, -0.387, 0.041, 0.35, 0.015, "#483f3b");
  }
  return b;
}
export function bike() {
  const b = new Batch(),
    dark = "#21303c",
    body = "#f4ad52",
    red = "#c94b2e";
  for (let z of [-0.79, 0.85]) {
    const w = z < 0 ? 0.18 : 0.13;
    b.tube([-w, 0.405, z], [w, 0.405, z], 0.41, 0.41, "#20272e", 22);
    for (let s of [-1, 1]) {
      b.tube(
        [s * w, 0.405, z],
        [s * (w + 0.02), 0.405, z],
        0.283,
        0.283,
        "#8e9187",
        16,
      );
      b.tube(
        [s * (w + 0.021), 0.405, z],
        [s * (w + 0.03), 0.405, z],
        0.223,
        0.223,
        "#263942",
        16,
      );
      for (let i = 0; i < 6; i++) {
        let a = (i * Math.PI) / 3;
        b.tube(
          [s * (w + 0.035), 0.405, z],
          [s * (w + 0.035), 0.405 + Math.cos(a) * 0.24, z + Math.sin(a) * 0.24],
          0.016,
          0.025,
          "#c0b8a5",
          5,
        );
      }
      b.tube(
        [s * (w + 0.04), 0.405, z],
        [s * (w + 0.05), 0.405, z],
        0.082,
        0.082,
        body,
      );
    }
  }
  for (let s of [-1, 1]) {
    b.tube([s * 0.175, 0.4, -0.8], [s * 0.175, 0.55, 0.15], 0.063, 0.07, dark);
    b.tube(
      [s * 0.19, 0.4, 0.85],
      [s * 0.19, 1.34, 0.5],
      0.051,
      0.065,
      "#d8b980",
    );
    b.tube(
      [s * 0.2, 0.51, -0.28],
      [s * 0.19, 1.01, -0.67],
      0.037,
      0.04,
      "#df783d",
    );
    b.tube([s * 0.18, 1.36, 0.51], [s * 0.39, 1.54, 0.44], 0.031, 0.035, dark);
    b.tube([s * 0.32, 1.51, 0.48], [s * 0.48, 1.84, 0.54], 0.014, 0.014, dark);
    b.orb(s * 0.48, 1.84, 0.55, 0.09, 0.054, 0.034, "#5a7477");
  }
  b.orb(0, 0.68, 0.03, 0.25, 0.25, 0.37, "#50585a");
  for (let j = 0; j < 4; j++)
    b.box(0, 0.64 + j * 0.06, 0.04, 0.55, 0.022, 0.44, "#98a09a");
  b.orb(0, 1.01, 0.23, 0.31, 0.25, 0.39, body);
  b.box(0, 1, -0.38, 0.45, 0.18, 0.62, dark);
  b.box(0, 0.88, -0.76, 0.46, 0.19, 0.48, red);
  b.box(0, 0.89, -1.02, 0.26, 0.099, 0.05, "#ff492b");
  b.box(0, 0.72, -1.03, 0.275, 0.14, 0.025, "#ebdba4");
  b.tube([0.29, 0.52, -0.29], [0.29, 0.65, -1.03], 0.095, 0.102, "#aeb3a8");
  b.orb(0, 1.25, 0.68, 0.193, 0.17, 0.12, body);
  b.box(0, 1.26, 0.782, 0.25, 0.135, 0.03, "#fff5bb");
  return b;
}
export function car(color: string, van = false) {
  let b = new Batch();
  let l = van ? 4.95 : 4.3;
  b.box(0, 0.66, 0, 1.88, 0.65, l, color);
  b.box(0, 0.9, 0, 1.95, 0.27, l - 0.12, color);
  b.box(0, 0.42, 0, 1.91, 0.17, l + 0.06, "#343f46");
  let floor = 1.025,
    roof = van ? 1.96 : 1.64,
    front = van ? 1.47 : 1.1,
    back = van ? -2.2 : -1.5,
    nose = front - (van ? 0.34 : 0.54),
    tail = back + (van ? 0.04 : 0.46);
  b.face(
    [
      [-0.89, floor, front],
      [0.89, floor, front],
      [0.73, roof, nose],
      [-0.73, roof, nose],
    ],
    "#567d86",
  );
  b.face(
    [
      [0.89, floor, back],
      [-0.89, floor, back],
      [-0.73, roof, tail],
      [0.73, roof, tail],
    ],
    "#3d5f6e",
  );
  for (let s of [-1, 1]) {
    b.face(
      [
        [s * 0.89, floor, back],
        [s * 0.89, floor, front],
        [s * 0.73, roof, nose],
        [s * 0.73, roof, tail],
      ],
      "#355663",
      [s, 0, 0],
    );
    for (let pair of [
      [front, nose],
      [back, tail],
      [-0.36, -0.36],
    ])
      b.tube(
        [s * 0.89, floor, pair[0]],
        [s * 0.734, roof, pair[1]],
        0.044,
        0.045,
        color,
        5,
      );
    b.box(s * 0.951, 0.89, -0.35, 0.025, 0.047, 0.23, "#d6d5bd");
    b.box(s * 0.95, 0.58, 0, 0.051, 0.075, l - 0.22, "#4c5a5b");
  }
  b.box(
    0,
    roof + 0.04,
    (tail + nose) / 2,
    1.53,
    0.104,
    nose - tail + 0.12,
    color,
  );
  b.box(0, 1.062, front + 0.36, 1.74, 0.059, 0.8, color);
  b.box(0, 0.76, l / 2 + 0.012, 0.65, 0.19, 0.046, "#263b45");
  for (let i = 0; i < 4; i++)
    b.box(0, 0.7 + i * 0.043, l / 2 + 0.039, 0.57, 0.013, 0.012, "#879692");
  for (let s of [-1, 1]) {
    for (let z of [-1.35, 1.32]) {
      b.tube(
        [s * 0.81, 0.41, z],
        [s * 0.992, 0.41, z],
        0.395,
        0.395,
        "#222e35",
        14,
      );
      b.tube(
        [s * 0.992, 0.41, z],
        [s * 1.005, 0.41, z],
        0.223,
        0.223,
        "#a1ada8",
        12,
      );
    }
    b.box(s * 0.998, 1.21, 0.63, 0.25, 0.15, 0.23, color);
    b.box(s * 0.59, 0.84, l / 2, 0.49, 0.17, 0.05, "#fff2bf");
    b.box(s * 0.63, 0.83, -l / 2, 0.43, 0.145, 0.06, "#e75237");
  }
  b.box(0, 0.59, -l / 2 - 0.038, 0.44, 0.13, 0.04, "#ecdbae");
  if (van) {
    b.box(0, 1.49, -1.22, 1.69, 0.99, 1.86, color);
    b.box(0, 1.35, -1.83, 1.35, 0.34, 0.029, "#f6e3bd");
  }
  return b;
}
