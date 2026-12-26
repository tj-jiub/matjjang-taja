// 탁구 난도 확인: node scripts/balance-pong.mjs [판수]
import { createRally, createRallyCpu } from '../src/rally.js';
import { PONG, TALK } from '../src/story.js';
import { drawQuote, wordCard, createTalk, rand } from '../src/cards.js';
const N = +process.argv[2] || 200;
const word = (_, k) => wordCard(k), quote = () => drawQuote(rand(['jab', 'body', 'upper']), { max: 34 });
for (const key in PONG) for (const cps of [3, 7]) {
  const row = [], lv = PONG[key];
  for (const [name, st] of Object.entries({ '느린 반응': { react: 0.75 }, '보통': { react: 0.5 }, '빠른 반응': { react: 0.35 } })) {
    let win = 0, sec = 0, rally = 0, pts = 0, sm = 0;
    for (let g = 0; g < N; g++) {
      let over = null, by = 0; const talk = createTalk(TALK[key]);
      const D = createRally({ next: (i, said) => (i ? talk.say() : talk.reply(said) ?? quote()), word, speed: cps, emit: (t, e) => { if (t === 'send' && e.kind === 'smash') sm++; if (t === 'point') { pts++; rally += D.rally; by = e.by; if (e.over) over = e.by + 1; } } });
      const a = createRallyCpu(D, 0, { cps, err: 0.04, think: 1, ...st }), b = createRallyCpu(D, 1, { cps: cps * lv.ratio, react: lv.react });
      D.serve(0); let t = 0; for (; !over && t < 400; t += 1 / 60) { if (D.paused) D.serve(by); a.tick(1 / 60); b.tick(1 / 60); D.tick(1 / 60); }
      win += over === 1; sec += D.time;
    }
    row.push(`${name} ${Math.round((100 * win) / N)}% ${Math.round(sec / N)}초 랠리${(rally / pts).toFixed(1)} 스매시${(sm / N).toFixed(0)}`);
  }
  console.log(key, `${cps}타/초 |`, row.join(' | '));
}
