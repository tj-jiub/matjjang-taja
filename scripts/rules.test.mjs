// 규칙 검사: node --test scripts/rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDuel, RUSH } from '../src/duel.js';
import { QUOTES, WORDS, TALK } from '../src/story.js';
import { createTalk } from '../src/cards.js';
import { toKeys } from '../src/hangul.js';
const card = (text, kind) => { const flat = toKeys(text).flat(); return { text, kind, flat, n: flat.length }; };
function setup(a = '시작이 반이다', b = '작은 고추가 맵다', jab = '톡톡', guard = '방패') {
  const log = [];
  const D = createDuel({ next: (i) => card(i ? b : a, 'jab'), word: (_, k) => card(k === 'jab' ? jab : guard, k), hp: [100, 100], power: [1, 1], emit: (t, e) => log.push([t, e]) });
  const type = (i, text, n = 99) => toKeys(text).flat().slice(0, n).forEach((j) => D.key(i, j));
  const use = (i, w, text) => { D.swap(i, w); type(i, text); };
  return { D, log, type, use, run: (s) => { for (let t = 0; t < s; t += 0.01) D.tick(0.01); }, hits: () => log.filter((x) => x[0] === 'land').map((x) => x[1]) };
}
test('문장을 끝내면 상대가 맞는다', () => { const g = setup(); g.type(0, '시작이 반이다'); g.run(0.4); assert.ok(g.D.S[1].hp < 100); assert.equal(g.D.S[0].hp, 100); });
test('많이 쳤을 때 맞으면 더 아프다', () => {
  const dmg = (n) => { const g = setup(); g.type(1, '작은 고추가 맵다', n); g.type(0, '시작이 반이다'); g.run(0.4); return g.hits()[0].dmg; };
  assert.ok(dmg(1) < dmg(8) && dmg(8) < dmg(14));
});
test('맞으면 치던 글자가 떨어져 나간다', () => { const g = setup(); g.type(1, '작은 고추가 맵다', 8); g.type(0, '시작이 반이다'); g.run(0.4); assert.equal(g.D.S[1].k, 4); assert.deepEqual(g.hits()[0].lost, [4, 8]); });
test('거의 동시에 끝내면 둘 다 맞는다', () => { const g = setup(); g.type(0, '시작이 반이다'); g.run(0.1); g.type(1, '작은 고추가 맵다'); g.run(0.4); assert.ok(g.D.S[0].hp < 100 && g.D.S[1].hp < 100); });
test('문장 도중에 단어를 끼워 치고 돌아온다', () => { const g = setup(); g.type(0, '시작이', 5); g.use(0, 'guard', '방패'); assert.ok(g.D.S[0].guard > 0); assert.equal(g.D.S[0].mode, 'sent'); assert.equal(g.D.S[0].k, 5); assert.equal(g.D.S[0].errs, 0); });
test('바꾸지 않으면 단어가 끼어들지 않는다', () => { const g = setup(); g.type(0, '시작이 '); const k = g.D.S[0].k; g.type(0, '토'); assert.equal(g.D.S[0].mode, 'sent'); assert.equal(g.D.S[0].k, k); });
test('다시 바꾸면 문장으로 돌아온다', () => { const g = setup(); g.type(0, '시작', 4); g.D.swap(0, 'guard'); g.type(0, '방'); g.D.swap(0, 'sent'); assert.equal(g.D.S[0].k, 4); g.D.swap(0, 'guard'); assert.equal(g.D.S[0].wk, 0); });
test('바꾼 직후의 오타는 봐준다', () => { const g = setup(); g.D.swap(0, 'guard'); g.type(0, '시'); assert.equal(g.D.S[0].errs, 0); g.run(0.7); g.type(0, '시'); assert.ok(g.D.S[0].errs > 0); });
test('맞기 직전 가드는 빈틈을 만들고, 일찍 올린 가드는 다음 주먹까지 남는다', () => {
  const g = setup(); g.use(1, 'guard', '방패'); g.type(0, '시작이 반이다'); g.run(0.4); assert.equal(g.hits()[0].perfect, true); assert.ok(g.D.S[0].open > 0);
  const h = setup(); h.use(0, 'guard', '방패'); h.run(30); assert.ok(h.D.S[0].guard); h.type(1, '작은 고추가 맵다'); h.run(0.4); assert.equal(h.hits()[0].blocked, true); assert.equal(h.D.S[0].hp, 100); assert.equal(h.D.S[0].guard, 0);
  h.type(1, '작은 고추가 맵다'); h.run(0.4); assert.ok(h.D.S[0].hp < 100);
});
test('잽은 가드를 깨고 기를 뺏는다', () => { const g = setup(); g.use(1, 'guard', '방패'); const ki = g.D.S[1].ki; g.use(0, 'jab', '톡톡'); g.run(0.3); assert.equal(g.D.S[1].guard, 0); assert.ok(g.D.S[1].ki < ki); });
test('기가 차면 하나를 다 친 뒤 러시가 시작되고, 상대는 멈추고, 끝에 큰 한 방이 나간다', () => {
  const g = setup(); g.D.S[0].ki = 95; g.type(0, '시작이'); assert.equal(g.D.rush, null); g.type(0, ' 반이다'); assert.ok(g.D.rush); assert.equal(g.D.S[0].mode, 'rush');
  g.type(1, '작은'); assert.equal(g.D.S[1].k, 0); g.type(0, '방패'); g.type(0, '방패'); assert.equal(g.D.rush.n, 2); g.run(RUSH + 0.5);
  assert.equal(g.D.rush, null); assert.equal(g.D.S[0].mode, 'sent'); assert.equal(g.hits().at(-1).last, true); g.type(1, '작은'); assert.ok(g.D.S[1].k > 0);
});
test('맞는 대꾸는 세고, 엉뚱한 대꾸는 약하다. 다시 고를 수도 있다', () => {
  const dmg = (pick) => { const talk = createTalk([{ say: '나는 되고 너는 안 돼', right: '내로남불', wrong: '우유부단' }]), log = [];
    const D = createDuel({ next: (i, _, said) => (i ? talk.say() : talk.reply(said) ?? card('시작이 반이다', 'jab')), word: () => card('방패'), hp: [100, 100], power: [1, 1], emit: (t, e) => log.push([t, e]) });
    const type = (x) => toKeys(x).flat().forEach((j) => D.key(0, j)); assert.equal(D.S[0].sent.opts.length, 2); type(pick === '내로남불' ? '우유' : '내로'); D.back(0); assert.equal(D.S[0].k, 0); type(pick); for (let i = 0; i < 40; i++) D.tick(0.01); return log.find((x) => x[0] === 'land')[1].dmg; };
  assert.ok(dmg('내로남불') > dmg('우유부단') * 3);
});
test('모든 말은 칠 수 있고, 두 대꾸의 첫 글자는 다르고, 겹치는 문장이 없다', () => {
  const ok = (x) => toKeys(x).flat().every((j) => /[ㄱ-ㅣ ]/.test(j)), all = Object.values(QUOTES).flat().map((q) => q.text);
  all.forEach((x) => assert.ok(ok(x), x)); assert.equal(new Set(all).size, all.length); assert.ok(all.length >= 120, `${all.length}`);
  for (const l of Object.values(TALK)) { assert.equal(l.length, 18); l.forEach((x) => { assert.ok(ok(x.say + x.right + x.wrong), x.say); assert.notEqual(toKeys(x.right).flat()[0], toKeys(x.wrong).flat()[0], x.say); }); }
});
test('짧은 단어는 모두 칠 수 있고 첫 글자가 여러 가지다', () => { for (const k of ['jab', 'guard']) { const f = WORDS[k].map((w) => toKeys(w).flat()); f.forEach((x) => assert.ok(x.length >= 4 && x.every((j) => /[ㄱ-ㅣ]/.test(j)))); assert.ok(new Set(f.map((x) => x[0])).size >= 4); } });
test('단어나 문장을 다 치는 순간 화면이 받는 상태는 이미 다음 것이다', () => {
  const seen = [], D = createDuel({ next: () => card('시작이 반이다', 'jab'), word: () => card('방패'), hp: [100, 100], power: [1, 1], emit: (t) => seen.push([t, D?.S[0].mode, D?.S[0].k]) });
  D.swap(0, 'guard'); toKeys('방패').flat().forEach((j) => D.key(0, j)); assert.deepEqual(seen.at(-1), ['guard', 'sent', 0]);
  toKeys('시작이 반이다').flat().forEach((j) => D.key(0, j)); assert.deepEqual(seen.at(-1), ['swing', 'sent', 0]);
});
