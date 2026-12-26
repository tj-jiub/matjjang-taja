// 탁구 규칙. 공이 오면 저절로 단어가 나오고, 받아친 뒤에는 저절로 문장으로 돌아온다. 문장을 다 치면 다음 공이 스매시.
import { typerState, setSent, setMode, press, unpick } from './typer.js';
const other = (i) => 1 - i;
export const GRACE = 0.16, KEYS = 5.8; // 단어 하나는 자모 6개 안팎

export function createRally({ next, word, speed, target = 5, endless = false, emit }) {
  const S = [0, 1].map(() => ({ ...typerState(), score: 0, smash: 0, ready: false, early: 0, combo: 0, best: 0 }));
  // endless: 상대는 절대 놓치지 않고, 넘길수록 빨라진다. 스매시는 숨 돌릴 틈을 준다
  const D = { S, ball: null, paused: true, time: 0, heat: 0, rally: 0, longest: 0, total: 0, pace: 0, speed, key, tick, serve, back };
  const fly = (kind, early = 0) => (0.95 + (KEYS / D.speed) * (0.85 + 1.1 * 0.83 ** D.heat)) * { serve: 1.2, hit: 1, smash: 0.72 }[kind] * (1 - 0.14 * early) / (1 + 0.022 * D.pace);

  function send(by, kind, early, card) {
    const to = other(by);
    D.ball = { by, to, kind, t: 0, T: fly(kind, early) };
    S[by].ready = false; setMode(S[by], 'sent');
    S[to].ready = false; S[to].words = { hit: word(to, 'hit') }; setMode(S[to], 'hit');
    emit('send', { by, to, kind, T: D.ball.T, card });
  }
  function serve(by) { D.heat = D.rally = 0; D.paused = false; send(by, 'serve'); }
  function back(i) { if (D.paused || !unpick(S[i])) return false; emit('swap', { i }); return true; }
  function key(i, j) {
    if (D.paused) return;
    const s = S[i], r = press(s, j);
    if (r === 'skip') return;
    if (r === 'bad') { s.combo = 0; return emit('bad', { i }); }
    emit('key', { i });
    if (r === 'sent') {
      const c = s.sent, miss = c.right === false; // 엉뚱한 대꾸로는 스매시를 못 모은다
      if (miss) s.combo = 0; else { if (s.clean) s.best = Math.max(s.best, ++s.combo); s.smash = Math.min(2, s.smash + 1); s.last = c; }
      setSent(s, next(i, S[other(i)].sent)); emit('charge', { i, card: c, miss });
    } else if (r === 'hit') { s.ready = true; s.early = Math.max(0, 1 - D.ball.t / D.ball.T); setMode(s, 'sent'); emit('ready', { i }); }
  }
  function tick(dt) {
    for (const s of S) s.grace = Math.max(0, s.grace - dt);
    if (D.paused) return;
    D.time += dt; const b = D.ball, s = S[b.to]; b.t += dt;
    if (endless && b.to === 1 && !s.ready && b.T - b.t < 0.35) { s.ready = true; s.early = 0.3; setMode(s, 'sent'); }
    if (b.t < b.T) return;
    if (s.ready) {
      const smash = s.smash > 0; if (smash) s.smash--;
      D.heat++; D.rally++; D.longest = Math.max(D.longest, D.rally); if (b.to === 0) { D.total++; if (endless) D.pace = smash ? Math.max(0, D.pace - 5) : D.pace + 1; }
      return send(b.to, smash ? 'smash' : 'hit', s.early, smash ? s.last : s.words.hit);
    }
    if (b.t < b.T + GRACE) return;
    D.paused = true; setMode(s, 'sent'); S[b.by].score++; D.pace *= 0.7;
    emit('point', { by: b.by, kind: b.kind, over: S[b.by].score >= target });
  }
  setSent(S[1], next(1)); setSent(S[0], next(0, S[1].sent));
  return D;
}

export function createRallyCpu(D, i, { cps, err = 0.03, react = 0.4, think = 0, rand = Math.random }) {
  let wait = 0.5, mode = 'sent', read = null;
  return {
    set cps(v) { cps = v; },
    tick(dt) {
      if (D.paused) return;
      const s = D.S[i];
      if (s.mode !== mode) { mode = s.mode; if (mode !== 'sent') wait = Math.max(wait, react * (0.75 + rand() * 0.5)); }
      if ((wait -= dt) > 0) return;
      if (s.mode === 'sent' && s.sent.opts && read !== s.sent) { read = s.sent; if (think) { wait = think; return; } }
      if (rand() < err) wait = 2 / cps; else { D.key(i, s.mode === 'sent' ? s.sent.flat[s.k] : s.words.hit.flat[s.wk]); wait = (0.7 + rand() * 0.6) / cps; }
    },
  };
}
