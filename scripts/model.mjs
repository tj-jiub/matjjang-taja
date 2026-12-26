// blender/ 안의 파이썬 스크립트를 창 없이 실행한다.  예: npm run model -- blender/make_sample.py
import { spawnSync } from 'node:child_process';
import path from 'node:path';
const blender = process.env.BLENDER_PATH ?? 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe';
const script = process.argv[2] ?? 'blender/make_sample.py';
const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', script], { cwd: path.resolve(import.meta.dirname, '..'), stdio: 'inherit' });
if (r.error) console.error(r.error.message);
process.exitCode = r.status ?? 1;
