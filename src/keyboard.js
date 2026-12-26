// 화면 자판 (두벌식). 다음에 누를 글쇠가 빨갛게 켜진다. 휴대폰에서 설정으로 고르면 기본 자판 대신 이것으로 친다.
import { keyToJamo } from './hangul.js';
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'], FIND = {};
for (const c of ROWS.join('')) for (const s of [true, false]) { const j = keyToJamo({ code: `Key${c}`, shiftKey: s }); if (!(j in FIND) || !s) FIND[j] = { code: `Key${c}`, shift: s }; }
FIND[' '] = { code: 'Space', shift: false };
export function createKeyboard({ onJamo, onBack }) {
  const el = document.createElement('div'), keys = {}; el.id = 'kb'; el.setAttribute('aria-label', '화면 자판');
  let shift = false, want = '';
  const add = (row, code, text, cls = '') => { const b = document.createElement('div'); b.className = `k ${cls}`; b.dataset.code = code; b.textContent = text; row.append(b); keys[code] = b; };
  ROWS.forEach((r, i) => { const row = document.createElement('div'); if (i === 2) add(row, 'Shift', '쌍자음', 'wide'); for (const c of r) add(row, `Key${c}`, ''); if (i === 2) add(row, 'Back', '지우기', 'wide'); el.append(row); });
  { const row = document.createElement('div'); add(row, 'Space', '띄어쓰기', 'space'); el.append(row); }
  function paint() {
    for (const c of ROWS.join('')) keys[`Key${c}`].textContent = keyToJamo({ code: `Key${c}`, shiftKey: shift });
    for (const k of Object.values(keys)) k.classList.remove('want');
    keys.Shift.classList.toggle('on', shift);
    for (const j of want) { const f = FIND[j]; if (f) keys[f.shift && !shift ? 'Shift' : f.code].classList.add('want'); }
  }
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); const b = e.target.closest('.k'); if (!b) return;
    const code = b.dataset.code; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
    if (code === 'Shift') { shift = !shift; return paint(); }
    if (code === 'Back') return onBack();
    const j = keyToJamo({ code, shiftKey: shift }); if (shift) { shift = false; paint(); }
    onJamo(j);
  });
  for (const t of ['touchstart', 'contextmenu', 'dblclick']) el.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  paint();
  // 지금 칠 수 있는 자모들. 대꾸를 고를 때는 둘이다
  return { el, want(list) { const w = list.join(''); if (w === want) return; want = w; el.dataset.want = w; paint(); } };
}
