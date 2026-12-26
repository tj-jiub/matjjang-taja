// Poly Haven(CC0) 재료 다운로드
//   node scripts/polyhaven.mjs hdri venice_sunset 1k
//   node scripts/polyhaven.mjs texture rocky_terrain_02 1k
//   node scripts/polyhaven.mjs search textures wood
import { writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const [kind, id, res = '1k'] = process.argv.slice(2);
const root = path.resolve(import.meta.dirname, '../public');
const headers = { 'User-Agent': '3d-studio/0.1' };

async function json(url) {
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
async function save(file, to) {
  const r = await fetch(file.url, { headers });
  if (!r.ok) throw new Error(`${r.status} ${file.url}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (createHash('md5').update(buf).digest('hex') !== file.md5) throw new Error(`파일 손상: ${file.url}`);
  await mkdir(path.dirname(to), { recursive: true });
  await writeFile(to, buf);
  console.log(`${path.relative(root, to)}  ${(buf.length / 1024).toFixed(0)}KB`);
}

if (kind === 'search') {
  const all = await json(`https://api.polyhaven.com/assets?type=${id}`);
  const hits = Object.entries(all).filter(([k, v]) => [k, v.name, v.category, ...(v.tags ?? [])].join(' ').toLowerCase().includes(res));
  hits.slice(0, 40).forEach(([k, v]) => console.log(`${k}  (${v.name})`));
} else if (kind === 'hdri') {
  const f = await json(`https://api.polyhaven.com/files/${id}`);
  await save(f.hdri[res].hdr, path.join(root, 'hdri', `${id}_${res}.hdr`));
} else if (kind === 'texture') {
  const f = await json(`https://api.polyhaven.com/files/${id}`);
  await Promise.all(Object.entries({ Diffuse: 'diff', nor_gl: 'nor', arm: 'arm' })
    .filter(([k]) => f[k]?.[res]?.jpg)
    .map(([k, s]) => save(f[k][res].jpg, path.join(root, 'textures', id, `${s}.jpg`))));
} else {
  console.error('사용법: hdri|texture <id> [1k|2k]  또는  search hdris|textures|models <검색어>');
  process.exitCode = 1;
}
