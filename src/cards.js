// 테마들이 함께 쓰는 문장 카드와 글자 색칠
import { toKeys, partial } from './hangul.js';
import { QUOTES, WORDS } from './story.js';
export const rand = (a) => a[(Math.random() * a.length) | 0];
export const flatCard = (text, kind, by) => { const keys = toKeys(text), flat = keys.flat(); return { text, kind, by, keys, flat, n: flat.length, hide: new Set(), born: 0 }; };
export const wordCard = (kind) => flatCard(rand(WORDS[kind]), kind);
const EXTRA = { jab: 'dodge', body: 'guard', upper: 'duck' };
export const POOL = Object.fromEntries(['jab', 'body', 'upper'].map((k) => [k, [...QUOTES[k], ...QUOTES[EXTRA[k]], ...(k === 'upper' ? QUOTES.special : [])].map((q) => ({ ...q, kind: k, n: toKeys(q.text).flat().length }))]));
const used = [];
export function drawQuote(kind, { max = 99, mask = false, now = 0 } = {}) {
  const list = POOL[kind].filter((x) => x.n <= max), ok = list.filter((x) => !used.includes(x.text)), q = rand(ok.length ? ok : list);
  used.push(q.text); if (used.length > 60) used.shift();
  const c = flatCard(q.text, q.kind, q.by); c.born = now;
  if (mask) [...c.text].forEach((ch, n) => { if (ch !== ' ' && n > 0 && Math.random() < 0.3) c.hide.add(n); });
  return c;
}
// 말싸움: 상대는 say를 치고, 나는 그 말에 맞는 대꾸를 고른다. 이미 대꾸한 말이면 null
export function createTalk(lines) {
  let bag = []; const answered = new WeakSet(), kind = () => rand(['jab', 'body', 'upper']);
  return {
    say() { if (!bag.length) bag = [...lines].sort(() => Math.random() - 0.5); const talk = bag.pop(), c = flatCard(talk.say, kind()); c.talk = talk; return c; },
    reply(said) {
      if (!said?.talk || answered.has(said)) return null;
      answered.add(said); const { say, right, wrong } = said.talk, k = kind();
      const [r, w] = [right, wrong].map((x) => Object.assign(flatCard(x, k), { right: x === right, claim: say, answer: right })), c = { ...r, right: undefined, opts: Math.random() < 0.5 ? [r, w] : [w, r] };
      r.from = w.from = c; return c;
    },
  };
}
// 맞아서 떨어져 나가는 글자. box 안의 from번째부터 to번째 글자를 화면에 띄워 튕긴다
export function flyLetters(box, from, to, side = 1) {
  [...box.children].slice(from, to).forEach((s, n) => {
    const r = s.getBoundingClientRect(); if (!r.width || !s.textContent.trim()) return;
    const e = document.createElement('b'), x = side * (60 + Math.random() * 190), y = -70 - Math.random() * 110, a = (Math.random() - 0.5) * 900;
    e.className = 'chip'; e.textContent = s.textContent; Object.assign(e.style, { left: `${r.left}px`, top: `${r.top}px`, fontSize: getComputedStyle(s).fontSize }); document.body.append(e);
    e.animate([{ transform: 'none' }, { transform: `translate(${x * 0.5}px, ${y}px) rotate(${a * 0.5}deg)`, offset: 0.35, easing: 'cubic-bezier(.4,0,1,1)' }, { transform: `translate(${x}px, ${innerHeight - r.top + 80}px) rotate(${a}deg)` }], { duration: 850 + n * 50, easing: 'cubic-bezier(0,.6,.6,1)' }).onfinish = () => e.remove();
  });
}
// k번째 자모까지 친 상태를 글자별로 색칠한다. 지금 칠 글자는 목표 모양 그대로 두고, 친 만큼은 아래에 작게 보여 준다
export function markup(c, k, on, now = 0) {
  let left = k, out = '';
  for (let i = 0; i < c.keys.length; i++) {
    const ch = c.text[i], n = c.keys[i].length;
    if (left >= n) { out += `<span class="done">${ch}</span>`; left -= n; continue; }
    if (left >= 0) { out += on ? `<span class="now" data-in="${left ? partial(ch, left) : ''}">${ch === ' ' ? '<em>띄어쓰기</em>' : ch}</span>` : ch; left = -1; continue; }
    out += c.hide?.has(i) && now - c.born > 1.4 ? `<span class="mask">${ch}</span>` : ch;
  }
  return out;
}
// 지금 칠 것을 보여 주는 단 하나의 카드
export function createFocus() {
  const el = document.createElement('div'); let id = null;
  el.className = 'focus'; el.innerHTML = '<header><b></b><span></span></header><q></q><p></p><i class="fill"></i><i class="time"></i>';
  const [title, sub] = el.querySelectorAll('header > *'), p = el.querySelector('p'), said = el.querySelector('q'), fill = el.querySelector('.fill'), time = el.querySelector('.time');
  return {
    el, p,
    draw({ card, k, word, label, note = '', now = 0 }) {
      if (card !== id) { id = card; el.classList.remove('flip'); void el.offsetWidth; el.classList.add('flip'); }
      el.classList.toggle('word', !!word); title.textContent = label; sub.textContent = note;
      said.textContent = !word && card.claim ? card.claim : ''; el.classList.toggle('pick', !word && !!card.opts);
      p.innerHTML = !word && card.opts ? card.opts.map((o) => `<span class="opt">${markup(o, 0, true)}</span>`).join('') : markup(card, k, true, now); fill.style.transform = `scaleX(${k / card.n})`;
    },
    time(f) { time.style.transform = `scaleX(${f})`; },
    shake() { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); },
  };
}
