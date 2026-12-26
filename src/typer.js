// 타자 입력. 지금 칠 것은 언제나 하나뿐이다: 문장(mode 'sent') 또는 단어(mode = 단어 이름). 모든 종목이 함께 쓴다.
// 돌려주는 값: 'ok' | 'bad' | 'skip' | 'sent'(문장 끝) | 단어 이름(단어 끝)
export const typerState = () => ({ sent: null, k: 0, words: {}, mode: 'sent', wk: 0, keys: 0, errs: 0, clean: true, grace: 0 });
export function setSent(s, card) { s.sent = card; s.k = 0; s.clean = true; }
// 칠 것이 바뀌면 손이 따라올 때까지 잠깐 오타를 봐준다
export function setMode(s, mode) { if (s.mode === mode) return; s.mode = mode; s.wk = 0; s.grace = 0.6; }
export const target = (s) => (s.mode === 'sent' ? { card: s.sent, k: s.k } : { card: s.words[s.mode], k: s.wk });
// 고른 대꾸를 물리고 다시 고른다
export function unpick(s) { if (s.mode !== 'sent' || !s.sent.from) return false; s.sent = s.sent.from; s.k = 0; return true; }
export function press(s, j) {
  const { card, k } = target(s);
  // 대꾸 고르기: 첫 글자를 친 쪽이 내 말이 된다
  if (s.mode === 'sent' && card.opts) {
    const o = card.opts.find((x) => x.flat[0] === j);
    if (!o) { if (j === ' ' || s.grace > 0) return 'skip'; s.errs++; return 'bad'; }
    s.sent = o; s.k = 1; s.keys++; s.grace = 0; return 'ok';
  }
  if (card.flat[k] !== j) {
    if (j === ' ' || s.grace > 0) return 'skip';
    s.errs++; s.clean = false; return 'bad';
  }
  s.keys++; s.grace = 0;
  if (s.mode === 'sent') return ++s.k >= card.n ? 'sent' : 'ok';
  return ++s.wk >= card.n ? s.mode : 'ok';
}
