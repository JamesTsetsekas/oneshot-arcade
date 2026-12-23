import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** Launch a fresh headless Chromium. Falls back to any cached Playwright build when the pinned one is absent. */
export async function launch() {
  const args = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'];
  const opts = { headless: true, args };
  const candidates = [process.env.CHROMIUM_PATH];
  const cache = join(homedir(), 'Library/Caches/ms-playwright');
  if (existsSync(cache)) for (const d of readdirSync(cache).filter((n) => /^chromium-\d+$/.test(n)).sort().reverse()) candidates.push(join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'));
  for (const c of candidates) if (c && existsSync(c)) return chromium.launch({ ...opts, executablePath: c });
  return chromium.launch({ ...opts, channel: 'chromium' });
}
