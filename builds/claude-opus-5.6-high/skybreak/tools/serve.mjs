/** Static server that mounts dist/ under a sub-path and 404s everything else, to prove relative URLs. Usage: node tools/serve.mjs [port] [prefix] */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.json': 'application/json' };
export function serve(port = 5952, prefix = '/arcade/play/skybreak/') {
  const misses = [];
  const s = createServer(async (q, r) => {
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (!path.startsWith(prefix)) { misses.push(path); r.writeHead(404).end(); return; }
    const file = join('dist', normalize(path.slice(prefix.length) || 'index.html'));
    try { if (!file.startsWith('dist')) throw 0; const b = await readFile(file); r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(b); } catch { misses.push(path); r.writeHead(404).end(); }
  });
  return new Promise((ok, bad) => { s.once('error', bad); s.listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${port}${prefix}`, misses, close: () => new Promise((d) => { s.closeAllConnections(); s.close(d); }) })); });
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log((await serve(Number(process.argv[2] ?? 5952), process.argv[3])).url);
