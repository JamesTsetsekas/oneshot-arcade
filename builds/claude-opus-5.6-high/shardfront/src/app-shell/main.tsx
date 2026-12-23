import '@fontsource-variable/saira/wght.css';
import '@fontsource/saira-condensed/latin-600.css';
import '@fontsource/saira-condensed/latin-700.css';
import '../ui/styles.css';
import { createRoot } from 'react-dom/client';
import { validateContent } from '../faction-data';
import { openRepository } from '../persistence/repo';
import { DEFS } from '../faction-data';
import { T_BARRIER, T_ORE, T_POD, T_PYLON, T_SPIKE, T_VENT } from '../simulation-core/state';
import { App } from '../ui/App';
import { checkCapabilities } from './capabilities';
import { Game } from './game';

const boot = document.getElementById('boot')!;
const msg = document.getElementById('bootmsg')!;
const bar = document.getElementById('bootbar')!;
/** Let the browser paint the step before the main thread is busy with it. */
const paint = () => new Promise<void>((r) => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 120); });
const step = async (text: string, f: number) => { msg.textContent = text; bar.style.width = `${f * 100}%`; await paint(); };

function fail(title: string, detail: string): void {
  boot.classList.remove('gone');
  boot.setAttribute('role', 'alert');
  boot.querySelector('.track')?.remove();
  boot.querySelector('h1')?.remove();
  boot.querySelector('button')?.remove();
  const h = document.createElement('h1');
  h.textContent = title;
  boot.insertBefore(h, msg);
  msg.textContent = detail;
  const b = document.createElement('button');
  b.textContent = 'Try again';
  b.onclick = () => location.reload();
  boot.append(b);
}

async function main(): Promise<void> {
  const q = new URLSearchParams(location.search);
  await step('Checking graphics', 0.12);
  // ?nogl exercises the unsupported-device screen without needing such a device.
  const cap = q.has('nogl') ? { ...checkCapabilities(), ok: false, title: 'WebGL 2 is unavailable', detail: 'Shardfront draws its battlefield with WebGL 2. Turn on hardware acceleration in your browser settings, update your graphics driver, or open the game in a current version of Chrome, Edge or Firefox.' } : checkCapabilities();
  if (!cap.ok) { fail(cap.title, cap.detail); return; }
  const broken = validateContent();
  if (broken.length) { fail('Game data is damaged', `Reload the page to download it again. First problem: ${broken[0]}`); return; }

  await step('Reading saved data', 0.24);
  const issues: string[] = [];
  const repo = await openRepository((i) => issues.push(`Your ${i.what} could not be fully read. ${i.detail}`));
  const settings = await repo.loadSettings();
  const profile = await repo.loadProfile();
  if (cap.software) { settings.preset = 'low'; settings.shadows = false; issues.push('No graphics acceleration was found, so quality was set to Low.'); }

  await step('Raising the ravine', 0.4);
  const dev = import.meta.env.DEV || q.has('debug');
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  const game = new Game(canvas, repo, settings, profile, dev);
  await step('Assembling both armies', 0.75);
  game.icons = game.renderer.renderIcons([...DEFS.map((d) => d.idx), T_ORE, T_VENT, T_PYLON, T_POD, T_BARRIER, T_SPIKE]);
  await step('Ready', 1);
  if (issues.length) game.ui.patch({ notice: issues[0] });
  createRoot(document.getElementById('ui')!).render(<App game={game} />);
  if (q.has('bench')) game.startBench(Math.max(20, Math.min(400, Number(q.get('bench')) || 220)));
  else if (q.has('sandbox')) game.startSandbox();
  else game.showDiorama();
  // Automation handle for browser checks and curious developers; it only exposes the client.
  if (dev || q.has('check')) (window as unknown as { shardfront: Game }).shardfront = game;
  void game.loadHistory();
  boot.classList.add('gone');
  setTimeout(() => boot.remove(), 700);
  window.addEventListener('beforeunload', (e) => { if (game.playing && game.ui.get().mode === 'skirmish' && !game.ui.get().banner && game.world.tick > 1200) e.preventDefault(); });
}

main().catch((e) => fail('Shardfront could not start', `${e instanceof Error ? e.message : String(e)}. Reload to try again. If it keeps happening, update your browser or graphics driver.`));
