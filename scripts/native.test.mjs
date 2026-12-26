// 기본 자판이 보내는 글자를 자모로 풀어 판정하는 규칙
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createReader, jamoOf } from '../src/native.js';
import { toKeys } from '../src/hangul.js';
import { QUOTES } from '../src/story.js';
function play(text, opts) {
  const flat = toKeys(text).flat(), r = { k: 0, bad: 0, backs: 0, picked: null }; let job = null;
  const want = () => (opts && !r.picked ? opts.map((o) => toKeys(o).flat()[0]) : (r.picked ?? flat).slice(r.k, r.k + 1));
  const press = (j) => { if (opts && !r.picked) { const o = opts.map((x) => toKeys(x).flat()).find((x) => x[0] === j); if (o) { r.picked = o; r.k = 1; } else r.bad++; return; } if ((r.picked ?? flat)[r.k] === j) r.k++; else if (j !== ' ') r.bad++; };
  const back = () => { r.backs++; if (!r.picked) return false; r.picked = null; r.k = 0; return true; };
  const reader = createReader({ want, press, back, later: (f) => (job = f), cancel: () => { job = null; } });
  r.feed = (...list) => { for (const t of list) reader.feed(t); return r; }; r.idle = () => { job?.(); job = null; return r; }; r.n = flat.length; return r;
}
// 두벌식 자판이 한 글쇠마다 보내는 칸의 내용
const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
function steps(text) {
  const out = []; let done = '';
  for (const ch of text) { const n = ch.charCodeAt(0) - 0xac00; if (n < 0 || n > 11171) { out.push((done += ch)); continue; }
    const c = CHO[(n / 588) | 0], open = String.fromCharCode(0xac00 + n - (n % 28)); if (done && /[가-힣]/.test(done.at(-1)) && (done.charCodeAt(done.length - 1) - 0xac00) % 28 === 0 && !'ㄸㅃㅉ'.includes(c)) { const J = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'].indexOf(c); out.push(done.slice(0, -1) + String.fromCharCode(done.charCodeAt(done.length - 1) + J)); } else out.push(done + c);
    out.push(done + open); if (n % 28) out.push(done + ch); done += ch; }
  return out;
}
test('조합된 글자를 자모로 푼다', () => { assert.deepEqual(jamoOf('값 왜ㄳ'), [...'ㄱㅏㅂㅅ ㅇㅗㅐㄱㅅ']); assert.deepEqual(jamoOf('RkA'), [...'ㄲㅏㅁ']); assert.deepEqual(jamoOf('각'.normalize('NFD')), [...'ㄱㅏㄱ']); });
test('모든 명언을 두벌식으로 치면 오타 없이 끝난다', () => { for (const q of Object.values(QUOTES).flat()) { const r = play(q.text).feed(...steps(q.text)); assert.equal(r.bad, 0, q.text); assert.equal(r.k, r.n, q.text); } });
test('받침이 다음 글자로 넘어가도 오타가 아니다', () => { const r = play('가가').feed('ㄱ', '가', '각', '가가'); assert.equal(r.k, 4); assert.equal(r.bad, 0); });
test('지웠다가 다시 넣는 자판도 같다', () => { const r = play('가가').feed('ㄱ', '', '가', '', '각', '', '가', '가가').idle(); assert.equal(r.k, 4); assert.equal(r.bad, 0); assert.equal(r.backs, 0); });
test('틀리면 한 번만 세고, 지우고 이어 칠 수 있다', () => { const r = play('나무').feed('ㄴ', '나', '낳', '나'); assert.equal(r.bad, 1); r.idle(); assert.equal(r.backs, 0); r.feed('남', '나무'); assert.equal(r.k, r.n); assert.equal(r.bad, 1); });
test('틀린 글자를 안 지우고 이어 쳐도 된다', () => { const r = play('나무').feed('ㄴ', '나', '낳', '낳ㅁ', '낳무'); assert.equal(r.k, r.n); assert.equal(r.bad, 1); });
test('맞은 글자까지 지웠다가 다시 쳐도 오타가 아니다', () => { const r = play('나무').feed('ㄴ', '나', '남', '나', '', 'ㄴ', '나', '남', '나무'); assert.equal(r.k, r.n); assert.equal(r.bad, 0); });
test('천지인: 거쳐 가는 모양은 오타가 아니다', () => {
  let r = play('까만 뭐').feed('ㄱ', 'ㅋ', 'ㄲ', 'ㄲㅣ', '까', '깡', '깜', '까미', '까마', '까만', '까만 ', '까만 ㅇ', '까만 ㅁ', '까만 므', '까만 무', '까만 뮤', '까만 뭐'); assert.equal(r.bad, 0); assert.equal(r.k, r.n);
  r = play('너').feed('ㄴ', 'ㄴㆍ', '너'); assert.equal(r.bad, 0); assert.equal(r.k, 2);
});
test('거쳐 가는 모양에서 멈추고 다음 글자를 치면 오타다', () => { const r = play('까').feed('ㄱ', '가'); assert.equal(r.k, 0); assert.equal(r.bad, 2); });
test('대꾸 고르기와 물리기', () => {
  let r = play('', ['그래', '커요']).feed('ㄱ'); assert.equal(r.k, 1); r.feed('ㅋ'); assert.equal(r.picked[0], 'ㅋ'); assert.equal(r.bad, 0);
  r = play('', ['그래', '아니']).feed('ㅇ', '아', 'ㅇ').idle(); assert.equal(r.picked, null); r.feed('', 'ㄱ', '그'); assert.equal(r.k, 2); assert.equal(r.bad, 0);
});
test('자동 고침으로 뒤엎어져도 오타로 세지 않는다', () => { const r = play('안녕하세요').feed(...steps('안녕하'), '아녕히 '); assert.equal(r.bad, 0); });
test('자판의 문장 부호와 숫자는 무시한다', () => { const r = play('가 나').feed('ㄱ', '가', '가 ', '가. ', '가. ㄴ', '가. 나'); assert.equal(r.bad, 0); assert.equal(r.k, r.n); });
test('칸을 비우지 않고 명언을 줄줄이 이어 쳐도 오타가 없다', () => {
  const list = Object.values(QUOTES).flat().map((q) => q.text), all = list.join(''), r = play(all).feed(...steps(all)); assert.equal(r.bad, 0); assert.equal(r.k, r.n);
});
