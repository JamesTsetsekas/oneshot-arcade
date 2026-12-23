import { createRoot } from 'react-dom/client';
import './ui/style.css';
import { Runtime } from './app/runtime';
import { App } from './ui/app';
import { attachDev } from './app/dev';

const rt = new Runtime();
const query = new URLSearchParams(location.search);
if (query.has('dev') || query.has('bench')) attachDev(rt, query.has('bench'));
createRoot(document.getElementById('app')!).render(<App rt={rt} />);
