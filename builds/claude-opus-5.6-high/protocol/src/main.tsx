import '@fontsource/saira/400.css'; import '@fontsource/saira/600.css';
import '@fontsource/saira-condensed/500.css'; import '@fontsource/saira-condensed/600.css'; import '@fontsource/saira-condensed/700.css';
import './ui/style.css';
import { createRoot } from 'react-dom/client';
import { Game } from './client/game';
import { App } from './ui/app';
import { bindSettings, setUi } from './ui/store';

const $ = (id: string) => document.getElementById(id)!;
let game: Game | null = null;
const fail = (m: string) => setUi({ screen: 'error', error: m });
createRoot($('ui')).render(<App game={() => game!} />);

async function boot() {
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) return fail('This browser has no WebGL 2. Use a current desktop Chrome or Edge with hardware acceleration turned on.');
  if (!probe.getExtension('EXT_color_buffer_float')) return fail('This GPU cannot render to float textures, which the lighting needs.');
  if (typeof Worker === 'undefined') return fail('This browser cannot run the match simulation (Web Workers are unavailable).');
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  const canvas = $('view') as HTMLCanvasElement;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (game) game.running = false; fail('The graphics device was reset. Reload to continue.'); });
  game = new Game(canvas, $('hud')); bindSettings((s) => game!.apply(s));
  await game.r.load((p, l) => setUi({ loadP: p, loadLabel: l }));
  // draw the backdrop until every shader has compiled, so the menu never opens over a black screen
  setUi({ loadLabel: 'Compiling shaders', loadP: 0.96 }); game.startLoop(); const t0 = performance.now(); while (performance.now() - t0 < 6000 && (game.frames < 12 || !game.r.ready())) await new Promise((r) => setTimeout(r, 40));
  setUi({ screen: 'menu', loadP: 1 });
  const unlock = () => { game!.audio.start(); if (!document.pointerLockElement) game!.audio.pads(true); removeEventListener('pointerdown', unlock); }; addEventListener('pointerdown', unlock);
  (window as unknown as { __game: Game }).__game = game;
}
boot().catch((e) => fail(e instanceof Error ? e.message : String(e)));
