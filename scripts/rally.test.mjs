// 탁구 규칙과 공 물리 검사: node --test scripts/rally.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { createRally } from '../src/rally.js';
import { createBallPhysics, TABLE, NET, R } from '../src/ballphysics.js';
import { toKeys } from '../src/hangul.js';
await RAPIER.init();
const card = (text) => { const flat = toKeys(text).flat(); return { text, flat, n: flat.length }; };
function setup(serve = 1) {
  const log = [], D = createRally({ next: () => card('시작이 반이다'), word: () => card('받아'), speed: 5, emit: (t, e) => log.push([t, e]) });
  D.serve(serve); return { D, log, me: D.S[0], type: (i, t) => toKeys(t).flat().forEach((j) => D.key(i, j)), run: (s) => { for (let t = 0; t < s; t += 0.01) D.tick(0.01); }, sends: () => log.filter((x) => x[0] === 'send').map((x) => x[1]) };
}
test('공이 오면 단어, 받아친 뒤에는 문장이 저절로 나온다', () => { const g = setup(); assert.equal(g.me.mode, 'hit'); g.type(0, '받아'); assert.equal(g.me.mode, 'sent'); g.run(g.D.ball.T + 0.02); assert.equal(g.D.ball.to, 1); assert.equal(g.sends()[1].kind, 'hit'); });
test('못 치면 실점하고 문장으로 돌아온다', () => { const g = setup(); g.run(g.D.ball.T + 0.3); assert.equal(g.D.S[1].score, 1); assert.equal(g.me.mode, 'sent'); });
test('문장을 다 치면 다음 공이 스매시가 된다', () => { const g = setup(0); g.type(0, '시작이 반이다'); assert.equal(g.me.smash, 1); g.type(1, '받아'); g.run(g.D.ball.T + 0.02); g.type(0, '받아'); g.run(g.D.ball.T + 0.02); assert.equal(g.sends().at(-1).kind, 'smash'); assert.equal(g.me.smash, 0); });
test('공이 와서 끊긴 문장은 치던 자리에서 이어진다', () => { const g = setup(0); g.type(0, '시작'); const k = g.me.k; g.type(1, '받아'); g.run(g.D.ball.T + 0.02); assert.equal(g.me.mode, 'hit'); g.type(0, '이'); assert.equal(g.me.errs, 0); g.type(0, '받아'); assert.equal(g.me.k, k); g.type(0, '이 반이다'); assert.equal(g.me.smash, 1); });
test('다섯 점이면 끝난다', () => { const g = setup(); for (let i = 0; i < 5; i++) { g.run(g.D.ball.T + 0.3); if (i < 4) g.D.serve(1); } assert.equal(g.log.at(-1)[1].over, true); });
test('공은 네트를 넘어 상대 쪽에 한 번 튕기고 받을 수 있는 높이로 온다', () => {
  const B = createBallPhysics(RAPIER), bad = {}; let n = 0, ms = 0, worst = 0;
  for (const kind of ['serve', 'hit', 'smash']) for (let i = 0; i < 60; i++) {
    const side = i % 2 ? 1 : -1, from = { x: (Math.random() - 0.5) * 1.3, y: 0.85 + Math.random() * 0.75, z: -side * (1.55 + Math.random() * (kind === 'serve' ? 0.2 : 1.2)) };
    const t = performance.now(), r = B.solve(from, side, kind, (Math.random() - 0.5) * 1.1), d = performance.now() - t; ms += d; worst = Math.max(worst, d); n++;
    if (!r.ok) bad[`${kind}:${r.why}`] = (bad[`${kind}:${r.why}`] ?? 0) + 1; else { assert.ok(r.land.z * side > 0.05 && Math.abs(r.land.x) < 0.76); }
  }
  console.log('못 푼 공', bad, '평균', (ms / n).toFixed(1), 'ms 최대', worst.toFixed(1), 'ms');
  assert.ok(Object.values(bad).reduce((a, b) => a + b, 0) <= n * 0.02);
});
test('떨어진 공은 점점 낮게 튀다가 멈춘다', () => {
  const B = createBallPhysics(RAPIER), pos = { copy(p) { Object.assign(this, { x: p.x, y: p.y, z: p.z }); } }, q = { copy() {} }; B.live({ x: 0.3, y: 1.4, z: 0.7 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
  const peaks = []; let a = 1.4, up = false; for (let i = 0; i < 300; i++) { B.advance(1 / 60, pos, q); if (up && pos.y < a) peaks.push(a); up = pos.y > a; a = pos.y; }
  assert.ok(peaks.length >= 3 && peaks[0] < 1.4 && peaks[1] < peaks[0] && peaks[2] < peaks[1]);
});
