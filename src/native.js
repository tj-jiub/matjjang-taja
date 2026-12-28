// 휴대폰의 기본 자판으로 치기. 기본 자판은 글자를 조합된 채로 보내므로('각' 다음에 ㅏ를 누르면 '가가'),
// 자모로 풀어서 지난번과 달라진 만큼만 판정한다. 두벌식, 단모음, 천지인 모두 받는다.
import { keyToJamo, toKeys } from './hangul.js';
const LONE = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ', ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ' };
const latin = (c) => keyToJamo({ code: `Key${c.toUpperCase()}`, shiftKey: c < 'a' });
export const jamoOf = (text) => toKeys(text.normalize('NFC')).flat().flatMap((c) => (/[a-z]/i.test(c) ? latin(c) : /\s/.test(c) ? ' ' : [...(LONE[c] ?? c)]));
// 여러 번 눌러 만드는 자판에서, 목표에 닿기 전에 잠깐 거치는 자모
const VIA = { ㅏ: 'ㅣ', ㅑ: 'ㅣㅏ', ㅓ: '', ㅕ: 'ㅓ', ㅗ: '', ㅛ: 'ㅗ', ㅜ: 'ㅡㅠ', ㅠ: 'ㅡㅜ', ㅐ: 'ㅣㅏ', ㅒ: 'ㅣㅏㅑㅐ', ㅔ: 'ㅓ', ㅖ: 'ㅓㅕㅔ' };
for (const g of ['ㄱㅋㄲ', 'ㄴㄹ', 'ㄷㅌㄸ', 'ㅂㅍㅃ', 'ㅅㅎㅆ', 'ㅈㅊㅉ', 'ㅇㅁ']) for (const c of g) VIA[c] = g.replace(c, '');
const via = (j, goals) => goals.some((g) => VIA[g]?.includes(j));
const isJamo = (j) => j === ' ' || /[ㄱ-ㅣ]/.test(j);

// want(): 지금 칠 수 있는 자모들, press(j): 판정, back(): 대꾸 물리기(물렸으면 참). 화면을 모른다
export function createReader({ want, press, back, later = (f) => setTimeout(f, 80), cancel = clearTimeout }) {
  let seen = [], owed = [], timer = 0; // seen: 입력 칸에 있는 자모와 판정, owed: 맞게 쳤는데 지워서 다시 칠 것
  function judge(j, last, quiet) {
    if (!isJamo(j)) return 'skip';
    if (owed.length) {
      if (owed[0] === j) { owed.shift(); return 'ok'; }
      if (last && via(j, owed)) return 'wait';
    }
    const w = want(), again = owed.length > 0;
    if (!w.length) return 'skip';
    if (w.includes(j)) { owed = []; press(j); return w.length > 1 ? 'pick' : 'ok'; }
    if (last && via(j, w)) return 'wait';
    if (again || quiet) { owed = []; return 'skip'; }
    press(j); return 'bad';
  }
  return {
    reset() { seen = []; owed = []; cancel(timer); timer = 0; },
    feed(text) {
      const now = jamoOf(text); let c = 0; while (c < now.length && c < seen.length && seen[c].j === now[c]) c++;
      const gone = seen.slice(c), add = now.slice(c), right = gone.filter((x) => x.s === 'ok' || x.s === 'pick'); seen.length = c;
      if (!gone.length && !add.length) return;
      cancel(timer); timer = 0;
      if (add.length) {
        const tail = seen[c - 1]; if (tail?.s === 'wait') tail.s = judge(tail.j, false);
        // 고르는 첫 자모를 다른 자모로 바꿨으면 다시 고른다 (천지인 ㄱ → ㅋ)
        if (right.length === 1 && right[0].s === 'pick' && add[0] !== right[0].j && via(right[0].j, [add[0]]) && back()) right.length = 0;
      }
      owed = [...right.map((x) => x.j), ...owed];
      add.forEach((j, i) => seen.push({ j, s: judge(j, i === add.length - 1, right.length > 3) }));
      // 어떤 자판은 글자를 고칠 때 지웠다가 다시 넣는다. 잠깐 기다려 보고 정말 지운 것이면 물린다
      if (!add.length && right.length) timer = later(() => { timer = 0; if (back()) owed = []; });
    },
  };
}

// 화면에 보이지 않는 입력 칸. 여기에 초점이 있으면 휴대폰이 기본 자판을 띄운다
export function createNative({ want, press, back, enter }) {
  const el = document.createElement('input'), vv = window.visualViewport; el.id = 'type';
  for (const [k, v] of Object.entries({ type: 'text', lang: 'ko', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'next', 'aria-label': '여기에 칩니다', tabindex: '-1' })) el.setAttribute(k, v);
  document.body.append(el);
  const reader = createReader({ want, press, back }); let full = 0, wide = 0, up = false, heard = false, tapped = false, at = 0;
  const focused = () => document.activeElement === el;
  el.addEventListener('input', () => { heard = true; reader.feed(el.value); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.code === 'Enter' || e.key === 'Tab') { e.preventDefault(); if (!e.repeat) enter(); } });
  el.addEventListener('blur', () => { up = heard = tapped = false; });
  return {
    el, focused,
    // 자판이 올라왔거나, 자판 높이를 알 수 없어도 글자가 들어오거나, 화면을 눌러 연 직후면 칠 수 있는 상태다.
    // 누른 순간에 연 자판은 휴대폰이 띄워 준다. 자판이 화면을 줄이지 않는 앱 속 브라우저(안드로이드)에서도 안내가 바로 사라진다
    ready: () => focused() && (up || heard || tapped),
    // tap: 사용자가 화면을 눌러서 여는 것
    open(tap) { if (focused()) { if (up || heard || performance.now() - at < 700) return; el.blur(); } el.value = ''; reader.reset(); at = performance.now(); el.focus({ preventScroll: true }); tapped = !!tap && focused(); },
    close() { if (focused()) el.blur(); },
    // 자판이 가린 높이를 잰다. 자판이 열리면 창 높이까지 줄이는 브라우저가 있어 가장 컸던 높이를 기억한다
    measure() {
      if (innerWidth !== wide) { wide = innerWidth; full = 0; } full = Math.max(full, innerHeight);
      const h = vv ? vv.height * vv.scale : innerHeight, top = vv && focused() ? Math.max(0, vv.offsetTop) : 0, was = up;
      up = focused() && full - h > 150;
      if (was && !up && focused()) el.blur(); // 자판만 내린 경우
      return { full, top: Math.round(top), vis: Math.round(up ? h : innerHeight), cover: up ? Math.max(0, Math.round(innerHeight - top - h)) : 0 };
    },
  };
}
