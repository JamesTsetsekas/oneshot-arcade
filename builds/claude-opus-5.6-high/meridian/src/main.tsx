import '@fontsource/barlow/latin-400.css'; import '@fontsource/barlow/latin-500.css'; import '@fontsource/barlow/latin-600.css'; import '@fontsource/barlow/latin-700.css'; import '@fontsource/barlow-condensed/latin-500.css'; import '@fontsource/barlow-condensed/latin-600.css'; import '@fontsource/josefin-sans/latin-600.css';
import './ui/ui.css';
import { createRoot } from 'react-dom/client';
import { Game } from './app/game';
import { App } from './ui/screens';

const ui = document.getElementById('ui')!;
/** Plain DOM, so it still works when nothing else does. */
function stop(title: string, text: string): void { ui.innerHTML = ''; const d = document.createElement('div'); d.className = 'boot'; const h = document.createElement('div'); h.className = 'logo'; h.style.fontSize = '3em'; h.textContent = title; const p = document.createElement('p'); p.textContent = text; const b = document.createElement('button'); b.className = 'btn pri'; b.textContent = 'Try again'; b.onclick = () => location.reload(); d.append(h, p, b); ui.append(d); document.body.dataset['state'] = 'error'; }
function missing(): string | null { if (typeof WebAssembly !== 'object') return 'This browser has WebAssembly turned off, and the physics engine needs it. A current version of Chrome or Edge on a desktop computer will work.'; const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return 'Meridian Run draws its city with WebGL 2, which this browser or graphics driver does not offer. Turn on hardware acceleration in the browser settings, or use a current version of Chrome or Edge on a desktop computer.'; g.getExtension('WEBGL_lose_context')?.loseContext(); return null; }

const why = missing();
if (why) stop('This device cannot run the city', why);
else {
  const game = new Game(document.getElementById('view') as HTMLCanvasElement, document.getElementById('hud')!), root = createRoot(ui); root.render(<App game={game} />);
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __meridian: game }); // used by tools/smoke.mjs and tools/benchmark.mjs
  game.boot().then(() => { document.body.dataset['state'] = 'ready'; }, (e: unknown) => { console.error(e); root.unmount(); stop('The city did not load', `Something failed while starting: ${e instanceof Error ? e.message : String(e)}`); });
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js').catch(() => undefined); });
