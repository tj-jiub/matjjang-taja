// 저장과 설정. 화면을 모른다. 저장 칸이 비었거나 망가져 있어도 언제나 쓸 수 있는 값을 돌려준다.
const KEY = 'matjjang-taja', OLD = 'keyboard-warrior';
export const TASTE = [{ name: '쉬움', ratio: 0.82, power: 0.82, ball: 0.85 }, { name: '보통', ratio: 1, power: 1, ball: 1 }, { name: '어려움', ratio: 1.14, power: 1.12, ball: 1.12 }];
const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d));
export function clean(o, speed = 4.5) {
  if (!o || typeof o !== 'object') o = {};
  const rec = {}, src = o.rec && typeof o.rec === 'object' ? o.rec : {};
  for (const id of ['boxing', 'pong']) { const r = src[id] ?? {}; rec[id] = { rate: int(r.rate, 0, 3000, 0), best: int(r.best, 0, 9999, 0), n: int(r.n, 0, 9999, 0) }; }
  return {
    level: int(o.level, 0, 4, 0), pong: int(o.pong, 0, 4, 0), speed: num(o.speed, 1.2, 14, speed),
    taste: int(o.taste, 0, 2, 1), sound: int(o.sound, 0, 2, 2), music: o.music !== false, shake: o.shake !== false,
    keys: ['auto', 'on', 'off'].includes(o.keys) ? o.keys : 'auto', seen3: !!o.seen3, pongSeen3: !!o.pongSeen3, rec,
  };
}
export function load(speed) {
  let o = null; try { o = JSON.parse(localStorage.getItem(KEY) ?? localStorage.getItem(OLD)); } catch { /* 처음처럼 시작한다 */ }
  return clean(o, speed);
}
export const store = (save) => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 저장이 막힌 브라우저에서도 놀 수 있다 */ } };
export const tune = (lv, taste) => { const t = TASTE[taste] ?? TASTE[1]; return { ...lv, ratio: lv.ratio * t.ratio, power: (lv.power ?? 1) * t.power, ball: t.ball }; };
// 기록 갱신. 무엇이 새 기록인지 돌려준다. 너무 많이 틀린 판의 빠르기는 세지 않는다
export function record(save, id, { rate = 0, acc = 0, best = 0, n = 0 }) {
  const r = save.rec[id], fresh = {};
  if (acc >= 85 && rate > r.rate) { fresh.rate = r.rate > 0; r.rate = rate; }
  if (best > r.best) { fresh.best = r.best > 0; r.best = best; }
  if (n > r.n) { fresh.n = true; r.n = n; }
  return fresh;
}
// 도전 링크: ?vs=boxing-7
export function readDare(search) { const m = /^(boxing|pong)-(\d{1,4})$/.exec(new URLSearchParams(search).get('vs') ?? ''); return m && +m[2] > 0 ? { id: m[1], n: +m[2] } : null; }
