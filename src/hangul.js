// 두벌식 입력을 e.code로 직접 읽는다. 한/영 상태나 IME 조합과 무관하게 동작한다.
const BASE = { KeyQ: 'ㅂ', KeyW: 'ㅈ', KeyE: 'ㄷ', KeyR: 'ㄱ', KeyT: 'ㅅ', KeyY: 'ㅛ', KeyU: 'ㅕ', KeyI: 'ㅑ', KeyO: 'ㅐ', KeyP: 'ㅔ', KeyA: 'ㅁ', KeyS: 'ㄴ', KeyD: 'ㅇ', KeyF: 'ㄹ', KeyG: 'ㅎ', KeyH: 'ㅗ', KeyJ: 'ㅓ', KeyK: 'ㅏ', KeyL: 'ㅣ', KeyZ: 'ㅋ', KeyX: 'ㅌ', KeyC: 'ㅊ', KeyV: 'ㅍ', KeyB: 'ㅠ', KeyN: 'ㅜ', KeyM: 'ㅡ', Space: ' ' };
const SHIFT = { KeyQ: 'ㅃ', KeyW: 'ㅉ', KeyE: 'ㄸ', KeyR: 'ㄲ', KeyT: 'ㅆ', KeyO: 'ㅒ', KeyP: 'ㅖ' };
export const keyToJamo = (e) => (e.shiftKey && SHIFT[e.code]) || BASE[e.code] || null;

const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const SPLIT = { ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ', ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
const MERGE = Object.fromEntries(Object.entries(SPLIT).map(([k, v]) => [v, k]));
const parts = (ch) => {
  const n = ch.charCodeAt(0) - 0xac00;
  if (n < 0 || n > 11171) return null;
  return [CHO[(n / 588) | 0], JUNG[((n % 588) / 28) | 0], JONG[n % 28]].map((j) => [...(SPLIT[j] ?? j)]);
};
// 글자별로 눌러야 하는 자모 목록
export const toKeys = (text) => [...text].map((ch) => parts(ch)?.flat() ?? [ch]);
// 자모를 n개까지 친 상태의 글자 모양
export function partial(ch, n) {
  const p = parts(ch);
  if (!p || n <= 0) return '';
  const [cho, jung, jong] = p;
  if (n === 1) return cho[0];
  const v = jung.slice(0, n - 1).join(''), f = jong.slice(0, Math.max(0, n - 1 - jung.length)).join('');
  return String.fromCharCode(0xac00 + CHO.indexOf(cho[0]) * 588 + JUNG.indexOf(MERGE[v] ?? v) * 28 + JONG.indexOf(MERGE[f] ?? f));
}
