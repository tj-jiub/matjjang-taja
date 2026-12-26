// 무한 도전, 설정, 기록, 화면 자판 찾기 검사: node --test scripts/endless.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { endlessFoe, endlessPong, LIVES } from '../src/endless.js';
import { clean, tune, record, readDare, load, store } from '../src/settings.js';
import { createRally } from '../src/rally.js';
import { LEVELS } from '../src/story.js';
import { flatCard } from '../src/cards.js';

test('무한 도전 상대는 갈수록 세지고, 아무리 멀리 가도 값이 망가지지 않는다', () => {
  for (let n = 0; n < 60; n++) { const a = endlessFoe(LEVELS, n), b = endlessFoe(LEVELS, n + 1); assert.ok(b.hp >= a.hp && b.power > a.power && b.ratio >= a.ratio); assert.equal(a.downs, 0); assert.notEqual(a.key, b.key); assert.ok(a.name && a.guard <= 0.6 && a.ratio <= 1.35); }
});
test('무한 탁구: 상대는 놓치지 않고, 세 번 놓치면 끝난다', () => {
  const log = [], lv = endlessPong(LEVELS); assert.ok(lv.endless);
  const D = createRally({ next: () => flatCard('시작이 반이다', 'jab'), word: () => flatCard('뭐래', 'hit'), speed: 5, target: LIVES, endless: true, emit: (t, e) => log.push([t, e]) });
  const type = () => { for (const j of flatCard('뭐래').flat) D.key(0, j); };
  D.serve(0); let quick = null, first = null;
  for (let i = 0; i < 6000 && D.total < 20; i++) { if (D.ball.to === 0 && !D.S[0].ready) { first ??= D.ball.T; quick = D.ball.T; type(); } D.tick(0.02); }
  assert.equal(D.total, 20); assert.equal(D.S[0].score, 0); assert.ok(quick < first * 0.85, `${first} → ${quick}`);
  let over = 0; for (let k = 0; k < 3; k++) { for (let i = 0; i < 2000 && !D.paused; i++) D.tick(0.02); const p = log.filter((x) => x[0] === 'point').at(-1)[1]; assert.equal(p.by, 1); over += p.over; if (k < 2) D.serve(1); }
  assert.equal(over, 1); assert.equal(D.S[1].score, 3); assert.equal(D.total, 20);
});
test('스매시를 치면 무한 탁구가 잠깐 느려진다', () => {
  const D = createRally({ next: () => flatCard('하나', 'jab'), word: () => flatCard('뭐래', 'hit'), speed: 5, endless: true, emit() {} }); D.pace = 12; D.serve(1);
  for (const j of flatCard('뭐래').flat) D.key(0, j); for (const j of flatCard('하나').flat) D.key(0, j); assert.equal(D.S[0].smash, 1);
  for (let i = 0; i < 500 && D.ball.to === 0; i++) D.tick(0.02); assert.equal(D.pace, 7);
});
test('이야기 탁구 규칙은 그대로다', () => { const D = createRally({ next: () => flatCard('하나', 'jab'), word: () => flatCard('뭐래', 'hit'), speed: 5, emit() {} }); D.serve(0); for (let i = 0; i < 2000 && !D.paused; i++) D.tick(0.02); assert.equal(D.S[0].score, 1); assert.equal(D.pace, 0); });
test('저장이 비었거나 망가져도 쓸 수 있는 값이 된다', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { level: 99, speed: NaN, taste: -3, keys: 'zz', rec: 7 }, { rec: { boxing: { n: 1e99, rate: 'a' } } }]) { const s = clean(x); assert.ok(s.level >= 0 && s.level <= 4 && s.speed >= 1.2 && s.speed <= 14 && s.taste >= 0 && s.taste <= 2 && ['auto', 'on', 'off'].includes(s.keys)); assert.ok(s.rec.boxing.n <= 9999 && s.rec.pong.rate === 0); }
  assert.equal(clean({}, 2.6).speed, 2.6); assert.equal(clean({ level: 3, seen3: true }).level, 3);
  assert.deepEqual(load(4.5), clean(null)); assert.doesNotThrow(() => store(clean(null))); // 저장소가 없는 곳
});
test('난이도: 쉬움은 느리고 약하게, 어려움은 반대로. 보통은 그대로', () => { const lv = LEVELS[2]; assert.equal(tune(lv, 1).ratio, lv.ratio); assert.ok(tune(lv, 0).ratio < lv.ratio && tune(lv, 0).power < lv.power && tune(lv, 2).ratio > lv.ratio); assert.equal(tune(lv, 9).ratio, lv.ratio); });
test('기록은 넘었을 때만 바뀌고, 마구 친 판의 빠르기는 세지 않는다', () => {
  const s = clean(null); assert.deepEqual(record(s, 'boxing', { rate: 300, acc: 95, best: 4, n: 2 }), { rate: false, best: false, n: true }); assert.deepEqual(record(s, 'boxing', { rate: 900, acc: 40, best: 1, n: 1 }), {}); assert.equal(s.rec.boxing.rate, 300);
  assert.equal(record(s, 'boxing', { rate: 310, acc: 95 }).rate, true); assert.equal(s.rec.pong.rate, 0);
});
test('도전 링크는 정해진 모양만 받는다', () => { assert.deepEqual(readDare('?vs=pong-12'), { id: 'pong', n: 12 }); for (const q of ['', '?vs=', '?vs=boxing-0', '?vs=boxing--1', '?vs=pong-12345', '?vs=chess-3', '?vs=boxing-3x', '?vs=%3Cb%3E']) assert.equal(readDare(q), null, q); });
