import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import assert from "node:assert/strict";

process.env.PLAYWRIGHT_BROWSERS_PATH = resolve(".browsers");
const { chromium } = await import("playwright");
const prefix = "/arcade/shardfront/",
  root = resolve("dist");
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (!path.startsWith(prefix)) throw Error();
    let f = resolve(root, path.slice(prefix.length) || "index.html");
    if (!f.startsWith(root + sep)) throw Error();
    const data = await readFile(f);
    res.writeHead(200, {
      "Content-Type":
        {
          ".html": "text/html",
          ".js": "application/javascript",
          ".css": "text/css",
        }[extname(f)] || "application/octet-stream",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((ok, fail) =>
  server.listen(5600, "127.0.0.1", ok).on("error", fail),
);
let browser;
try {
  browser = await chromium.launch({
    args: [
      "--enable-unsafe-swiftshader",
      "--use-gl=angle",
      "--use-angle=swiftshader",
    ],
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  let errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5600" + prefix);
  await page.locator("#cards button").first().waitFor();
  await page.waitForTimeout(1100);
  await page.screenshot({ path: "oneshot/screenshot.png" });
  await page.locator("#cards button").first().click();
  assert.match(await page.locator("#selection").innerText(), /Fabricator/);
  await page.keyboard.press("z");
  assert.match(
    await page.locator("#selection").innerText(),
    /4 units selected/,
  );
  await page.keyboard.press("Control+1");
  await page.keyboard.press("a");
  await page.locator("#map").click({ position: { x: 100, y: 65 } });
  await page.keyboard.press("Home");
  await page.keyboard.press("1");
  assert.match(
    await page.locator("#selection").innerText(),
    /4 units selected/,
  );
  await page.locator("#guide").click();
  assert.equal(await page.locator("#modal h2").innerText(), "Field manual");
  await page.getByText("Return to field", { exact: true }).click();
  await page.keyboard.press("Escape");
  await page.getByText("New skirmish", { exact: true }).click();
  await page
    .getByRole("button", { name: "Verdant Chorus", exact: true })
    .click();
  await page.getByText("Patrol · Easy").click();
  assert.match(await page.locator("#selection").innerText(), /Heartgrove/);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: "oneshot/compact.png" });
  assert.deepEqual(errors, []);
  if (process.argv.includes("--record")) {
    const { captureReplay } = await import("./record.mjs");
    await captureReplay(browser, "http://127.0.0.1:5600" + prefix);
  }
  console.log(
    "Production subpath, training, army selection, group recall, minimap attack order, field manual, new skirmish and two viewport captures passed.",
  );
} finally {
  await browser?.close();
  await new Promise((ok) => server.close(ok));
}
