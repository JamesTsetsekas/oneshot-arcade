import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

process.env.PLAYWRIGHT_BROWSERS_PATH = resolve(".browsers");
const { chromium } = await import("playwright");
const build = resolve("dist");
const prefix = "/play/gpt-6.2-sol-high/skybreak/";
const screenshot = resolve("oneshot");
const routes = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  if (pathname === "/favicon.ico") { res.writeHead(204).end(); return; }
  if (!pathname.startsWith(prefix)) { res.writeHead(404).end(); return; }
  const asset = resolve(build, pathname.slice(prefix.length) || "index.html");
  if (!asset.startsWith(build + sep)) { res.writeHead(403).end(); return; }
  try {
    const data = await readFile(asset);
    res.writeHead(200, { "Content-Type": routes[extname(asset)] || "application/octet-stream" }).end(data);
  } catch { res.writeHead(404).end(); }
});
async function bind(port) {
  try {
    await new Promise((ok, fail) => { server.once("error", fail); server.listen(port, "127.0.0.1", ok); });
    return port;
  } catch (error) {
    if (error.code === "EADDRINUSE" && port < 5759) return bind(port + 1);
    throw error;
  }
}
const port = await bind(5750);
const url = "http://127.0.0.1:" + port + prefix + "?seed=42";
let browser;
try {
  await mkdir(screenshot,{recursive:true});
  browser = await chromium.launch({ headless:true, args:["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-background-timer-throttling"] });
  const page = await browser.newPage({ viewport:{width:1600,height:900}, deviceScaleFactor:1 });
  page.setDefaultTimeout(60000);
  const errors=[];
  page.on("pageerror", error=>errors.push(error.message));
  page.on("console", message=>{ if(message.type()==="error") errors.push(message.text()); });
  const response=await page.goto(url);
  assert.equal(response.status(),200);
  await page.locator("#loading").waitFor({state:"hidden",timeout:45000});
  await page.screenshot({path:resolve(screenshot,"menu.png")});
  await page.getByRole("button",{name:/Practice Range/i}).click();
  await page.getByText("WAYFARER RIFLE",{exact:true}).waitFor();
  await page.keyboard.press("Digit3");
  await page.keyboard.down("KeyJ");
  await page.waitForFunction(()=>document.querySelector("#health b").textContent==="100",null,{timeout:18000});
  await page.keyboard.up("KeyJ");
  await page.keyboard.press("Digit1");
  await page.waitForFunction(()=>document.querySelector("#held-name").textContent==="WAYFARER RIFLE");
  await page.keyboard.down("KeyJ");
  await page.waitForFunction(()=>parseInt(document.querySelector("#ammo-read").textContent,10)<=27);
  await page.keyboard.up("KeyJ");
  await page.keyboard.press("KeyR");
  await page.waitForFunction(()=>document.querySelector("#ammo-read").textContent.startsWith("30 / "));
  await page.keyboard.press("Tab");
  await page.getByRole("heading",{name:"SALVAGE PACK"}).waitFor();
  await page.getByRole("button",{name:"BACK TO MATCH"}).click();
  await page.screenshot({path:resolve(screenshot,"practice.png")});
  await page.goto(url);
  await page.locator("#loading").waitFor({state:"hidden",timeout:45000});
  await page.getByRole("button",{name:/Settings/i}).click();
  await page.locator("#quality").selectOption("low");
  await page.getByRole("button",{name:"DONE",exact:true}).click();
  await page.getByRole("button",{name:/Quick Drop/i}).click();
  await page.getByText("Boarding complete",{exact:true}).waitFor();
  await page.getByText("Choose your drop",{exact:true}).waitFor({timeout:45000});
  await page.keyboard.press("KeyM");
  await page.locator("#chart-full").click({position:{x:245,y:325}});
  await page.screenshot({path:resolve(screenshot,"chart.png")});
  await page.keyboard.press("KeyM");
  // Let the skiff reach the western edge of Aerie Market before ejecting.
  await page.waitForFunction(()=>document.querySelector("#region").textContent==="AERIE MARKET",null,{timeout:90000});
  await page.keyboard.press("Space");
  await page.waitForFunction(()=>document.querySelector("#status-mode").textContent==="FREEFALL");
  await page.keyboard.press("KeyZ");
  await page.waitForFunction(()=>document.querySelector("#status-mode").textContent==="WING-SAIL");
  await page.waitForFunction(()=>parseInt(document.querySelector("#notice").textContent,10)<73,null,{timeout:90000});
  await page.screenshot({path:resolve(screenshot,"screenshot.png")});
  await page.keyboard.press("KeyZ");
  await page.waitForFunction(()=>document.querySelector("#status-mode").textContent==="ON FOOT",null,{timeout:90000});
  await page.keyboard.press("KeyE");
  await page.waitForTimeout(650);
  await page.screenshot({path:resolve(screenshot,"touchdown.png")});
  assert.deepEqual(errors,[]);
  console.log("Production browser smoke passed at "+url);
  console.log("Verified menu, practice healing/firing/reload/pack, Solo staging, chart waypoint, ejection, wing-sail, landing, and gameplay screenshots.");
} finally {
  await browser?.close();
  await new Promise(ok=>server.close(ok));
}

