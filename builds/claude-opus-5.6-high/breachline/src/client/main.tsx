import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './ui/ui.css';
import { createRoot } from 'react-dom/client';

const canvas = document.getElementById('view') as HTMLCanvasElement;
if (import.meta.env.DEV && new URLSearchParams(location.search).has('dev')) { const { dev } = await import('./dev'); await dev(canvas); }
else { const { App } = await import('./ui/app'); createRoot(document.getElementById('ui')!).render(<App />); }
