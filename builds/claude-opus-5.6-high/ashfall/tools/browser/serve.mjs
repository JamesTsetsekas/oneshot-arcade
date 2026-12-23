// Static server that only answers under a deep sub-path, so any root-absolute URL shows up as OUTSIDE.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
const root = path.resolve('dist'), pre = '/games/ashfall/v1/';
http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (!u.startsWith(pre)) { console.log('OUTSIDE', u); r.writeHead(404); return r.end(); }
  const f = path.join(root, u.slice(pre.length) || 'index.html');
  if (!f.startsWith(root) || !fs.existsSync(f)) { console.log('404', u); r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': T[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(5912);
