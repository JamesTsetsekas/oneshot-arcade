import { chromium } from "playwright-core";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const prefix = "/arcade/test/skybreak/",
  root = path.resolve("dist"),
  errors = [];
const srv = http.createServer(async (req, res) => {
  try {
    let u = new URL(req.url, "http://localhost");
    if (!u.pathname.startsWith(prefix)) throw Error();
    let file = path.resolve(
      root,
      u.pathname.slice(prefix.length) || "index.html",
    );
    if (!file.startsWith(root + path.sep)) throw Error();
    let bytes = await fs.readFile(file);
    res.setHeader(
      "Content-Type",
      { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" }[
        path.extname(file)
      ] || "application/octet-stream",
    );
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok, no) =>
  srv.once("error", no).listen(5650, "127.0.0.1", ok),
);
let browser;
try {
  browser = await chromium.launch({
    args: [
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--disable-dev-shm-usage",
    ],
  });
  let page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => {
    errors.push(String(e));
    console.error(e);
  });
  await page.goto("http://127.0.0.1:5650" + prefix);
  await page.locator("#start").waitFor();
  await page.screenshot({ path: "oneshot/menu.png" });
  await page.locator("#start").click();
  await page.keyboard.press("Space");
  await page.waitForFunction(
    () => document.querySelector("#prompt").textContent.includes("WING-SAIL"),
    {},
    { timeout: 60000 },
  );
  await page.waitForFunction(
    () => parseInt(document.querySelector("#prompt").textContent) < 25,
  );
  await page.screenshot({ path: "oneshot/descent.png" });
  await page.waitForFunction(
    () =>
      document.querySelector("#toast").textContent.includes("Find a resonance"),
    {},
    { timeout: 120000 },
  );
  await page.keyboard.press("KeyE");
  await page.waitForTimeout(350);
  await page.screenshot({ path: "oneshot/screenshot.png" });
  console.log(
    "Ground HUD:",
    await page.locator("#weapon").innerText(),
    await page.locator("#prompt").innerText(),
  );
  await page.keyboard.press("KeyM");
  assert.ok(await page.locator("#mapview").isVisible());
  await page.keyboard.press("KeyM");
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
  console.log("After firing:", await page.locator("#weapon").innerText());
  await page.keyboard.press("KeyR");
  await page.keyboard.press("KeyP");
  assert.ok(await page.locator("#resume").isVisible());
  await page.locator("#resume").click();
  assert.ok(await page.locator("#hud").isVisible());
  await page.keyboard.press("KeyP");
  await page.locator("#lobby").click();
  await page.locator("#practice").click();
  await page.waitForFunction(
    () => document.querySelector("#place").textContent === "Practice Range",
  );
  await page.keyboard.press("Digit4");
  await page.mouse.click(640, 360);
  await page.waitForFunction(
    () => document.querySelector("#hpnum").textContent === "100",
    {},
    { timeout: 60000 },
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(() =>
    document.querySelector("#prompt").textContent.includes("TENDER"),
  );
  if (process.argv.includes("--record")) {
    await page.close();
    const ctx = await browser.newContext({
      viewport: { width: 960, height: 540 },
      recordVideo: { dir: "oneshot", size: { width: 960, height: 540 } },
    });
    const flight = await ctx.newPage();
    flight.on("pageerror", (e) => errors.push(String(e)));
    await flight.goto("http://127.0.0.1:5650" + prefix);
    await flight.locator("#start").click();
    await flight.keyboard.press("Space");
    await flight.waitForFunction(
      () =>
        document
          .querySelector("#toast")
          .textContent.includes("Find a resonance"),
      {},
      { timeout: 120000 },
    );
    await flight.keyboard.press("KeyE");
    await flight.keyboard.down("KeyW");
    await flight.keyboard.down("ShiftLeft");
    await flight.mouse.down();
    await flight.waitForTimeout(2500);
    await flight.mouse.up();
    await flight.keyboard.up("ShiftLeft");
    await flight.keyboard.up("KeyW");
    await flight.locator("#again").waitFor({ timeout: 600000 });
    console.log("Placement:", await flight.locator(".subtitle").innerText());
    if (await flight.locator("#watch").isVisible()) {
      await flight.locator("#watch").click();
      await flight.locator("#again").waitFor({ timeout: 600000 });
    }
    console.log(
      "Match result:",
      await flight.locator("#panelbody .guide").innerText(),
    );
    await flight.screenshot({ path: "oneshot/result.png" });
    const video = flight.video();
    await ctx.close();
    await fs.rename(await video.path(), "oneshot/solo-match.webm");
  }
  assert.deepEqual(errors, []);
  console.log(
    "Production sub-path, quick drop, glide, landing, map, firing, pause/resume and screenshots verified.",
  );
} finally {
  await browser?.close();
  await new Promise((ok) => srv.close(ok));
}
