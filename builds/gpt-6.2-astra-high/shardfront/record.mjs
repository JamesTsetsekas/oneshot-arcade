import { rename } from "node:fs/promises";
import { recordedSkirmish } from "./capture-fixture.ts";
export async function captureReplay(browser, url) {
  const match = recordedSkirmish();
  if (match.winner !== 0) throw Error("Fixture did not win");
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: "oneshot", size: { width: 1280, height: 720 } },
  });
  const replay = { version: 1, difficulty: 0, faction: 0, commands: match.log };
  await context.addInitScript(
    (r) => localStorage.setItem("sf-replay", JSON.stringify(r)),
    replay,
  );
  const page = await context.newPage(),
    video = page.video();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await page.goto(url);
    await page.locator("#menu").click();
    await page.getByText("Last replay", { exact: true }).click();
    await page.locator("#clock").click();
    await page.keyboard.press("Backquote");
    await page.waitForTimeout(500);
    await page.screenshot({ path: "oneshot/diagnostics.png" });
    await page.keyboard.press("Backquote");
    await page.waitForFunction(
      () =>
        document.querySelector("#clock span")?.textContent?.startsWith("01:3"),
      {},
      { timeout: 110000 },
    );
    await page.keyboard.press("z");
    await page.keyboard.press("f");
    await page.waitForTimeout(600);
    const bounds = await page.locator("#map").boundingBox();
    await page.mouse.click(
      bounds.x + bounds.width * 0.6,
      bounds.y + bounds.height * 0.51,
    );
    await page.waitForTimeout(750);
    await page.mouse.click(
      bounds.x + bounds.width * 0.71,
      bounds.y + bounds.height * 0.29,
    );
    await page.waitForTimeout(850);
    await page.screenshot({ path: "oneshot/assault.png" });
    await page
      .getByRole("heading", { name: "Sector secured" })
      .waitFor({ timeout: 90000 });
    await page.screenshot({ path: "oneshot/result.png" });
    await page.waitForTimeout(850);
    if (errors.length) throw Error(errors.join(", "));
    console.log(
      "Recorded " +
        match.tick +
        "-tick winning production replay with " +
        match.log.length +
        " validated player orders.",
    );
  } finally {
    await context.close();
    if (video) await rename(await video.path(), "oneshot/skirmish.webm");
  }
}
