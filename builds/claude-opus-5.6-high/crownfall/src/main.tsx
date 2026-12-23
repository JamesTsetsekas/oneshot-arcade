import '@fontsource-variable/archivo';
import '@fontsource/marcellus';
import { createRoot } from 'react-dom/client';
import { App } from './client/App';
import './client/style.css';

/** Refuse to boot with a readable reason rather than a black page. */
function missing(): string[] {
  const m: string[] = []; try { const c = document.createElement('canvas').getContext('webgl2'); if (!c) m.push('WebGL 2 graphics'); else c.getExtension('WEBGL_lose_context')?.loseContext(); } catch { m.push('WebGL 2 graphics'); } if (typeof Worker === 'undefined') m.push('Web Workers'); return m;
}
const el = document.getElementById('app')!, m = missing();
if (m.length) el.innerHTML = `<div class="fatal"><h1>Crownfall cannot start</h1><p>This browser is missing: <b>${m.join(' and ')}</b>.</p><p>Use a current desktop version of Chrome or Edge, and check that hardware acceleration is on in the browser's system settings.</p></div>`;
else void document.fonts.ready.then(() => createRoot(el).render(<App />));
