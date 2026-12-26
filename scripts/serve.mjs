// 공개 주소와 같은 하위 폴더에서 dist 를 띄운다
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, normalize, extname } from 'node:path';
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary' };
export const serve = (dir = 'dist', base = '/matjjang-taja/') => new Promise((res) => {
  const s = createServer(async (q, r) => {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (!p.startsWith(base)) { r.writeHead(404); return r.end(); }
    const f = normalize(p.slice(base.length) || 'index.html'); if (f.startsWith('..')) { r.writeHead(403); return r.end(); }
    try { const d = await readFile(join(dir, f)); r.writeHead(200, { 'content-type': TYPE[extname(f)] ?? 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); }
  }).listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${s.address().port}${base}`, close: () => s.close() }));
});
