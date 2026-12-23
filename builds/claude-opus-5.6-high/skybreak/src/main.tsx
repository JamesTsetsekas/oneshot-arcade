import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './ui/styles.css';
import { createRoot } from 'react-dom/client';
import { Game } from './client/game';
import { App } from './ui/app';
import { setUi } from './ui/store';

const params = new URLSearchParams(location.search);

/** Name what is missing instead of failing with a blank page. */
function missing(): string | null {
  if (typeof Worker === 'undefined') return 'This browser cannot run background workers, which host the match.';
  if (typeof WebAssembly === 'undefined' && !('structuredClone' in window)) return 'This browser is too old for Skybreak.';
  const c = document.createElement('canvas'), gl = params.has('nowebgl') ? null : c.getContext('webgl2'); if (!gl) return 'WebGL 2 is not available. Turn on hardware acceleration in your browser settings, or try a current version of Chrome or Edge.';
  if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096) return 'This graphics device only supports small textures and cannot draw the island.'; gl.getExtension('WEBGL_lose_context')?.loseContext(); return null;
}

const root = createRoot(document.getElementById('app')!), why = missing();
if (why) { root.render(<App game={null} />); setUi({ screen: 'error', error: { title: 'Skybreak cannot start here', body: why, reload: false } }); } else {
  try {
    const game = new Game(document.getElementById('game') as HTMLCanvasElement); const lab = params.get('lab'); if (lab) { const [a, b, c] = lab.split(',').map(Number); game.lab = [(a ?? 120) / 1000, (b ?? 25) / 1000, (c ?? 1) / 100]; }
    const server = params.get('server'); if (server && /^wss?:\/\//.test(server)) game.server = server; if (params.has('debug')) (window as unknown as { __skybreak: Game }).__skybreak = game;
    root.render(<App game={game} />);
    game.boot().catch((e: unknown) => { console.error(e); setUi({ screen: 'error', error: { title: 'The island did not load', body: e instanceof Error ? e.message : String(e), reload: true } }); });
  } catch (e) { root.render(<App game={null} />); setUi({ screen: 'error', error: { title: 'Skybreak cannot start here', body: e instanceof Error && e.message === 'webgl2' ? 'WebGL 2 is not available in this browser.' : String(e), reload: true } }); }
}
