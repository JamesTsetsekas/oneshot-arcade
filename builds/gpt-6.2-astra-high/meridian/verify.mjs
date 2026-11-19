import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import assert from "node:assert/strict";
const prefix = "/play/test/meridian/";
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
};
const server = createServer(async (req, res) => {
  try {
    let p = new URL(req.url, "http://localhost").pathname;
    if (!p.startsWith(prefix) || p.includes("..")) throw Error();
    let f = p.slice(prefix.length) || "index.html";
    let data = await readFile("dist/" + f);
    res.writeHead(200, {
      "Content-Type": types[extname(f)] || "application/octet-stream",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r, j) =>
  server.once("error", j).listen(5660, "127.0.0.1", r),
);
let browser;
try {
  browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: [
      "--enable-unsafe-swiftshader",
      "--disable-background-timer-throttling",
    ],
  });
  let page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(65000);
  let errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 800));
  });
  await page.goto("http://127.0.0.1:5660" + prefix);
  await page.locator("#boot").waitFor({ state: "hidden" });
  await page.keyboard.press("e");
  await page.waitForFunction(() =>
    document.querySelector("#jobtag").textContent.includes("COLLECTION"),
  );
  await page.keyboard.down("w");
  await page.waitForFunction(
    () =>
      Number(document.querySelector("#game").dataset.pose.split(",")[1]) > -28,
  );
  await page.screenshot({ path: "oneshot/screenshot.png", timeout: 90000 });
  await page.keyboard.up("w");
  await page.keyboard.down("Space");
  await page.waitForFunction(
    () => document.querySelector("#km").textContent === "000",
  );
  await page.keyboard.up("Space");
  console.log("Captured production gameplay at 1280x720");
  await page.keyboard.press("m");
  await page.locator("#atlas").waitFor();
  await page.keyboard.press("Escape");
  await page.keyboard.press("f");
  await page.waitForFunction(
    () => document.querySelector("#vehicle").textContent === "ROWAN VEY",
  );
  await page.keyboard.press("f");
  await page.waitForFunction(
    () => document.querySelector("#vehicle").textContent === "VESPER 250",
  );
  await page.keyboard.down("Space");
  await page.waitForFunction(
    () => document.querySelector("#km").textContent === "000",
  );
  await page.keyboard.up("Space");
  await page.reload();
  await page.locator("#boot").waitFor({ state: "hidden" });
  assert.match(await page.locator("#jobtag").textContent(), /COLLECTION/);
  console.log(
    "Verified map, dismount/remount, acceleration, braking and saved job reload",
  );
  const drive = async (points) => {
    await page.evaluate(async (pts) => {
      let pressed = new Set(),
        last = "",
        stale = 0,
        recover = 0;
      function key(k, on) {
        if (pressed.has(k) === on) return;
        window.dispatchEvent(
          new KeyboardEvent(on ? "keydown" : "keyup", {
            code: k,
            bubbles: true,
          }),
        );
        if (on) pressed.add(k);
        else pressed.delete(k);
      }
      try {
        for (let i = 0; i < pts.length; i++) {
          let start = performance.now(),
            pt = pts[i];
          for (;;) {
            await new Promise((r) => setTimeout(r, 60));
            let pose = document.querySelector("#game").dataset.pose,
              [x, z, a, v] = pose.split(",").map(Number);
            let dx = pt[0] - x,
              dz = pt[1] - z,
              d = Math.hypot(dx, dz);
            if (d < (i === pts.length - 1 ? 5 : 4)) break;
            if (performance.now() - start > 45000)
              throw Error("route stalled " + JSON.stringify([pt, pose]));
            if (last === pose) stale++;
            else stale = 0;
            last = pose;
            if (stale > 17) {
              recover = 12;
              stale = 0;
            }
            let angle = Math.atan2(dx, dz) - a;
            angle = Math.atan2(Math.sin(angle), Math.cos(angle));
            let goal = Math.min(
              Math.abs(angle) > 0.55 ? 5.5 : 17,
              Math.max(4, d * 0.6),
            );
            key("KeyA", angle < -0.05);
            key("KeyD", angle > 0.05);
            key("KeyW", !recover && v < goal);
            key("KeyS", recover > 0);
            key("Space", !recover && v > goal + 1);
            recover = Math.max(0, recover - 1);
          }
        }
      } finally {
        for (let k of [...pressed]) key(k, false);
      }
    }, points);
    await page.keyboard.down("Space");
    await page.waitForFunction(
      () => document.querySelector("#km").textContent === "000",
    );
    await page.keyboard.up("Space");
  };
  await drive([
    [73, 1],
    [4, 1],
    [4, 84],
  ]);
  await page.keyboard.press("e");
  await page.waitForFunction(() =>
    document.querySelector("#jobtag").textContent.includes("HANDOFF"),
  );
  console.log("Collected manifest at Tide Market using keyboard driving");
  await drive([
    [4, 136],
    [72, 136],
    [73, 183],
  ]);
  await page.keyboard.press("e");
  await page.getByText("Signed & sealed.").waitFor();
  await page.screenshot({ path: "oneshot/receipt.png" });
  await page.keyboard.press("Enter");
  await page.reload();
  await page.locator("#boot").waitFor({ state: "hidden" });
  assert.ok(Number(await page.locator("#wallet").textContent()) >= 120);
  assert.match(await page.locator("#jobtag").textContent(), /AVAILABLE/);
  console.log("Verified delivery receipt, free roam and payout persistence");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.context().setOffline(true);
  await page.reload();
  await page.locator("#boot").waitFor({ state: "hidden" });
  console.log("Verified offline reload from production service worker");
  assert.deepEqual(errors, []);
} finally {
  if (browser) await browser.close();
  await new Promise((r) => server.close(r));
}
