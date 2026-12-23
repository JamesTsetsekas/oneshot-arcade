// Finds a Chromium for headless checks without downloading or replacing anything.
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
export async function launch() {
  const args = [...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'];
  let executablePath = process.env.CHROMIUM_PATH;
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), 'Library/Caches/ms-playwright');
  if (!executablePath && !existsSync(chromium.executablePath()) && existsSync(cache)) for (const d of readdirSync(cache).filter((n) => /^chromium-\d+$/.test(n)).sort().reverse()) { const p = join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'); if (existsSync(p)) { executablePath = p; break; } }
  return chromium.launch(executablePath ? { executablePath, headless: true, args } : existsSync(chromium.executablePath()) ? { channel: 'chromium', headless: true, args } : { channel: 'chrome', headless: true, args });
}
