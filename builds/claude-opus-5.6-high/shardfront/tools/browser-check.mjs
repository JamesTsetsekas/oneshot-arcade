import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { launch, PREFIX, serve } from './check/lib.mjs';
import { skirmish } from './check/skirmish.mjs';
import { bench, input, recovery } from './check/systems.mjs';
import { chorusTutorial, tutorial } from './check/tutorial.mjs';

/**
 * End-to-end checks of the production build in headless Chrome, served from a sub-path.
 *   npm run build && npm run check:browser [-- bench | tutorial | skirmish | systems]
 * BROWSER_CHANNEL=msedge uses Edge. Results and captures go to oneshot/check/.
 * The benchmark runs first and alone, so other parts cannot disturb its frame times.
 */
if (!existsSync('dist/index.html')) { console.error('Run "npm run build" first.'); process.exit(1); }
const only = process.argv[2];
const want = (n) => !only || only === n;
const OUT = 'oneshot/check';
mkdirSync(OUT, { recursive: true });
const server = await serve(5903);
const base = `http://127.0.0.1:5903${PREFIX}`;
const t0 = Date.now();
const results = [];
const guard = async (name, f) => {
  try { results.push(...(await f())); } catch (e) { results.push({ part: name, name: 'ran to completion', ok: false, detail: e.message.split('\n')[0] }); console.log(`FAIL [${name}] ${e.message.split('\n')[0]}`); }
};
let rows = null;
if (want('bench')) await guard('benchmark', async () => { const l = await bench(null, base, OUT); rows = l.rows; return l; });
const browsers = [];
const own = async () => { const b = await launch(); browsers.push(b); return b; };
const version = await (async () => { const b = await own(); return `${process.env.BROWSER_CHANNEL ?? 'chrome'} ${b.version()}`; })();
const jobs = [];
if (want('tutorial')) jobs.push(guard('tutorial helix', async () => tutorial(await own(), base, OUT)), guard('tutorial chorus', async () => chorusTutorial(await own(), base, OUT)));
if (want('systems')) jobs.push(guard('input', async () => { const b = await own(); return (await Promise.all([1, 1.25, 1.5].map((r) => input(b, base, OUT, r)))).flat(); }), guard('recovery', async () => recovery(await own(), base, OUT)));
if (want('skirmish')) jobs.push(guard('skirmish', async () => skirmish(await own(), base, OUT)));
await Promise.all(jobs);
await Promise.all(browsers.map((b) => b.close()));
server.close();
const failed = results.filter((r) => !r.ok);
if (!only) writeFileSync(`${OUT}/results.json`, JSON.stringify({ browser: version, headless: true, platform: `${process.platform} ${process.arch}`, seconds: Math.round((Date.now() - t0) / 1000), passed: results.length - failed.length, failed: failed.length, bench: rows, checks: results }, null, 2));
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed in ${Math.round((Date.now() - t0) / 1000)} s (${version})`);
process.exit(failed.length ? 1 : 0);
