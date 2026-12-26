import { typerState, setSent, setMode, press, unpick } from './typer.js';
// 두 사람이 동시에 치는 대결 규칙. 화면과 소리를 모르고, 일어난 일만 emit으로 알린다.
export const TRAVEL = { jab: 0.17, body: 0.2, upper: 0.29 };
// 빨리 치는 사람의 경기가 너무 짧아지지 않게 피해를 줄인다
export const paceScale = (cps) => Math.min(1.25, Math.max(0.5, (4 / cps) ** 0.65));
const other = (i) => 1 - i, KINDS = ['jab', 'guard'];

// next(side, full, 상대가 치는 문장): 새 문장, word(side, kind): 짧은 단어. 둘 다 { flat, n } 을 가진 카드
// rush: 기가 차면 연타 러시를 쓰는 쪽 (아니면 다음 문장이 세진다), leak: 막았을 때 새는 피해, knock: 맞으면 떨어져 나가는 글자의 비율
export const RUSH = 5;
export function createDuel({ next, word, hp, power, rush = [true, false], leak = [0, 0.3], knock = [0.3, 0.5], emit }) {
  const mk = (i) => ({ hp: hp[i], max: hp[i], ki: 0, ...typerState(), guard: 0, age: 9, open: 0, combo: 0, best: 0 });
  const S = [mk(0), mk(1)], air = [];
  const D = { S, paused: false, time: 0, rush: null, key, swap, back, tick, progress: (i) => S[i].k / S[i].sent.n, resume };

  function newSent(i) { const s = S[i]; setSent(s, next(i, !rush[i] && s.ki >= 100, S[other(i)].sent)); newWords(i); }
  function newWords(i) { const w = {}; for (const k of KINDS) w[k] = word(i, k); S[i].words = w; setMode(S[i], 'sent'); }
  // 문장과 단어를 바꾼다. 치던 문장은 그 자리에 남는다
  function swap(i, mode) { if (!D.paused && !D.rush) { setMode(S[i], mode); emit('swap', { i }); } }
  function back(i) { if (D.paused || !unpick(S[i])) return false; emit('swap', { i }); return true; }
  function resume() { D.rush = null; air.length = 0; for (const s of S) { s.guard = s.open = 0; setMode(s, 'sent'); } D.paused = false; }

  function key(i, j) {
    if (D.paused || (D.rush && D.rush.i !== i)) return;
    const s = S[i], r = press(s, j);
    if (r === 'skip') return;
    if (r === 'bad') { s.combo = 0; return emit('bad', { i }); }
    emit('key', { i });
    if (r === 'sent') finishSent(i); else if (r !== 'ok') finishWord(i, r);
  }
  function finishSent(i) {
    const s = S[i], d = S[other(i)], c = s.sent, full = !rush[i] && s.ki >= 100, fit = c.right === undefined ? 1 : c.right ? 1.3 : 0.3;
    if (c.right === false) s.combo = 0; else if (s.clean) s.combo++; s.best = Math.max(s.best, s.combo);
    const dmg = (6 + c.n * 0.42) * power[i] * (full ? 1.8 : 1) * fit * (s.clean ? 1.2 : 1) * (1 + Math.min(s.combo, 8) * 0.03);
    air.push({ i, t: TRAVEL[c.kind], heavy: true, card: c, dmg, full, fit, clean: s.clean, prog: d.k / d.sent.n });
    if (full) s.ki = 0; else charge(s, c.right === false ? 0 : c.right ? 34 : 20);
    newSent(i); emit('swing', { i, kind: c.kind, card: c, full }); tryRush(i); // 다음에 칠 것을 먼저 정해야 화면이 바로 바뀐다
  }
  const charge = (s, n) => { s.ki = Math.min(100, Math.max(0, s.ki + n)); };
  // 기가 가득 찬 채로 하나를 다 치면 러시가 시작된다. 그동안 상대는 아무것도 못 한다
  function tryRush(i) {
    const s = S[i]; if (!rush[i] || s.ki < 100 || D.paused) return;
    s.ki = 0; D.rush = { i, t: RUSH, n: 0 }; s.words.rush = word(i, 'rush'); setMode(s, 'rush'); emit('rush', { i });
  }
  function endRush() {
    const { i, n } = D.rush, s = S[i]; D.rush = null; setMode(s, 'sent');
    if (n) air.push({ i, t: TRAVEL.upper, heavy: true, last: true, n, card: { ...s.words.rush, text: '마지막 한 방', kind: 'upper' }, dmg: (5 + n * 1.3) * power[i], fit: 1, prog: 0.45 });
    emit('rushEnd', { i, n });
  }
  function finishWord(i, w) {
    const s = S[i], c = s.words[w];
    if (w === 'rush') { D.rush.n++; air.push({ i, t: 0.09, rush: true, card: c, dmg: 2.4 * power[i] }); s.words.rush = word(i, 'rush'); s.wk = 0; emit('swing', { i, kind: 'jab', card: c, light: true, rush: D.rush.n }); return; }
    newWords(i);
    if (w === 'jab') { air.push({ i, t: TRAVEL.jab, card: c, dmg: 3.2 * power[i] }); emit('swing', { i, kind: 'jab', card: c, light: true }); } else { s.guard = 1; s.age = 0; charge(s, 8); emit('guard', { i }); }
    tryRush(i);
  }
  function land(a) {
    const s = S[a.i], d = S[other(a.i)], r = { ...a, to: other(a.i) };
    if (!a.heavy) {
      if (d.guard > 0) { d.guard = 0; charge(d, -20); r.dmg *= r.rush ? 1 : 2.2; r.broke = true; }
    } else if (d.guard > 0) {
      // 가드는 다음 큰 주먹 하나를 막을 때까지 남는다. 맞기 직전에 올렸으면 상대에게 빈틈이 생긴다
      if (d.age < 0.55) { r.dmg = 0; r.perfect = true; s.open = 3.5; charge(d, 30); } else { r.dmg *= leak[r.to]; r.blocked = true; charge(d, 18); }
      d.guard = 0;
    } else {
      r.dmg *= 0.6 + 0.9 * a.prog; // 상대가 많이 쳤을수록 크게 맞는다
      r.counter = a.prog >= 0.6;
      if (d.open > 0) { r.dmg *= 1.4; d.open = 0; r.opened = true; }
      // 맞으면 치던 글자가 떨어져 나간다. 헛소리에는 끄떡없다
      if (a.fit >= 1 && d.sent && !d.sent.opts && d.k > 1) {
        const n = snap(d.sent, d.k - Math.ceil(d.k * Math.min(0.8, knock[r.to] * a.fit))); r.lost = [n, d.k]; d.k = n;
      }
    }
    d.hp -= r.dmg;
    emit('land', r);
    if (d.hp <= 0 && !D.paused) { D.paused = true; D.rush = null; air.length = 0; emit('down', { i: r.to, card: a.card }); }
  }
  // 글자 중간에서 끊기지 않게 글자의 첫 자모로 맞춘다
  function snap(c, k) { if (!c.keys) return k; let n = 0; for (const x of c.keys) { if (n + x.length > k) break; n += x.length; } return n; }
  function tick(dt) {
    if (D.paused) return;
    D.time += dt;
    if (D.rush && (D.rush.t -= dt) <= 0) endRush();
    for (const s of S) { s.grace = Math.max(0, s.grace - dt); s.age += dt; s.open = Math.max(0, s.open - dt); }
    for (const a of [...air]) if ((a.t -= dt) <= 0 && !D.paused) { air.splice(air.indexOf(a), 1); land(a); }
  }
  newSent(1); newSent(0);
  return D;
}

// 컴퓨터 상대. cps는 1초에 치는 자모 수, guard와 jab은 알맞은 순간에 그 선택을 할 확률
export function createCpu(D, i, { cps, guard = 0, jab = 0, err = 0.03, think = 0, rand = Math.random }) {
  let wait = 0.6, seen = null, goal = null, eyed = false, read = null;
  return {
    set cps(v) { cps = v; }, rest(t) { wait = t; goal = null; },
    tick(dt) {
      if (D.paused || (D.rush && D.rush.i !== i) || (wait -= dt) > 0) return;
      const s = D.S[i], d = D.S[1 - i];
      if (s.sent.opts && read !== s.sent) { read = s.sent; if (think) { wait = think; return; } } // 고르는 시간
      if (!d.guard) eyed = false;
      if (s.mode === 'rush') goal = null;
      if (goal && s.mode === 'sent' && s.words[goal.kind] !== goal.word) goal = null;
      if (!goal && s.mode === 'sent') {
        const mine = (s.sent.n - s.k) / cps, danger = D.progress(1 - i) > 0.7 && mine > 0.5;
        if (danger && !s.guard && seen !== d.sent) { seen = d.sent; if (rand() < guard) goal = { kind: 'guard' }; } else if (d.guard && !eyed) { eyed = true; if (rand() < jab) goal = { kind: 'jab' }; } else if (rand() < jab * 0.02) goal = { kind: 'jab' };
        if (goal) goal.word = s.words[goal.kind];
      }
      if (goal && s.mode !== goal.kind) { D.swap(i, goal.kind); wait = 0.12; return; }
      const c = s.mode === 'sent' ? s.sent.flat[s.k] : s.words[s.mode].flat[s.wk];
      if (rand() < err) wait = 2.2 / cps; else { D.key(i, c); wait = (0.7 + rand() * 0.6) / cps; }
    },
  };
}
