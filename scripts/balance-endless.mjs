// 무한 도전 난도 확인: node scripts/balance-endless.mjs [판수]
import { createDuel, createCpu, paceScale } from '../src/duel.js';
import { createRally, createRallyCpu } from '../src/rally.js';
import { endlessFoe, HEAL, LIVES } from '../src/endless.js';
import { tune, TASTE } from '../src/settings.js';
import { LEVELS, TALK } from '../src/story.js';
import { drawQuote, wordCard, createTalk, rand } from '../src/cards.js';
const N = +process.argv[2] || 60, mid = (a) => a.sort((x, y) => x - y)[a.length >> 1], word = (_, k) => wordCard(k), quote = () => drawQuote(rand(['jab', 'body', 'upper']));
for (let t = 0; t < 3; t++) for (const cps of [3, 7]) {
  const row = [];
  for (const [name, st] of Object.entries({ '문장만': { guard: 0, jab: 0 }, '가끔 막음': { guard: 0.4, jab: 0.2 }, '잘 막음': { guard: 0.85, jab: 0.8 } })) {
    const ns = [], ts = [];
    for (let g = 0; g < N; g++) {
      let n = 0, hp = 100, sec = 0;
      for (;;) {
        const lv = tune(endlessFoe(LEVELS, n), t), pw = paceScale(cps), talk = createTalk(TALK[lv.key]); let over = null;
        const D = createDuel({ next: (i, _, said) => (i ? talk.say() : talk.reply(said) ?? quote()), word, hp: [100, lv.hp], power: [pw, lv.power * pw], emit: (e, x) => { if (e === 'down') over = x.i ? 'w' : 'l'; } }); D.S[0].hp = hp;
        const a = createCpu(D, 0, { cps, err: 0.04, think: 1, ...st }), b = createCpu(D, 1, { cps: cps * lv.ratio, guard: lv.guard, jab: lv.jab });
        while (!over && D.time < 300) { a.tick(1 / 60); b.tick(1 / 60); D.tick(1 / 60); }
        sec += D.time; if (over !== 'w' || n > 60) break; n++; hp = Math.min(100, D.S[0].hp + HEAL);
      }
      ns.push(n); ts.push(sec);
    }
    row.push(`${name} ${mid(ns)}명(${ns[(N * 0.1) | 0]}~${ns[(N * 0.9) | 0]}) ${Math.round(mid(ts))}초`);
  }
  console.log('복싱', TASTE[t].name, `${cps}타/초 |`, row.join(' | '));
  const r2 = [];
  for (const [name, react] of Object.entries({ '느린 반응': 0.75, '보통': 0.5, '빠른 반응': 0.3 })) {
    const ns = [], ts = [];
    for (let g = 0; g < N; g++) {
      let over = false; const talk = createTalk(TALK.bot), D = createRally({ next: (i, said) => (i ? talk.say() : talk.reply(said) ?? drawQuote(rand(['jab', 'body', 'upper']), { max: 34 })), word, speed: cps * TASTE[t].ball, target: LIVES, endless: true, emit: (e, x) => { if (e === 'point') { if (x.over) over = true; else D.serve(1); } } });
      const a = createRallyCpu(D, 0, { cps, react, err: 0.04, think: 1 }), b = createRallyCpu(D, 1, { cps: cps * 0.55, react: 0.5 }); D.serve(0);
      while (!over && D.time < 900) { a.tick(1 / 60); b.tick(1 / 60); D.tick(1 / 60); } ns.push(D.total); ts.push(D.time);
    }
    r2.push(`${name} ${mid(ns)}번(${ns[(N * 0.1) | 0]}~${ns[(N * 0.9) | 0]}) ${Math.round(mid(ts))}초`);
  }
  console.log('탁구', TASTE[t].name, `${cps}타/초 |`, r2.join(' | '));
}
