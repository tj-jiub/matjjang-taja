// 자동 선수끼리 여러 판 붙여 난도를 본다: node scripts/balance.mjs [판수]
import { createDuel, createCpu, paceScale } from '../src/duel.js';
import { LEVELS, TALK } from '../src/story.js';
import { drawQuote, wordCard, createTalk, rand } from '../src/cards.js';
const N = +process.argv[2] || 200;
const word = (_, k) => wordCard(k), quote = () => drawQuote(rand(['jab', 'body', 'upper']));
const PLAYERS = { '문장만': { guard: 0, jab: 0 }, '가끔 막음': { guard: 0.4, jab: 0.2 }, '잘 막음': { guard: 0.85, jab: 0.8 } };
for (const lv of LEVELS) for (const cps of [3, 7]) {
  const row = [], pw = paceScale(cps);
  for (const [name, st] of Object.entries(PLAYERS)) {
    let win = 0, sec = 0, down = 0, rushes = 0;
    for (let g = 0; g < N; g++) {
      let over = null, md = 0, fd = 0;
      const talk = createTalk(TALK[lv.key]);
      const D = createDuel({ next: (i, _, said) => (i ? talk.say() : talk.reply(said) ?? quote()), word, hp: [100, lv.hp], power: [pw, lv.power * pw],
        emit: (t, e) => { if (t === 'rush') rushes++; if (t !== 'down') return; const s = D.S[e.i];
          if (e.i) { if (fd++ >= lv.downs) over = 'w'; else { s.hp = lv.hp * 0.45; D.resume(); } } else if (md++ >= 2) over = 'l'; else { s.hp = 50; D.resume(); } } });
      const a = createCpu(D, 0, { cps, err: 0.04, think: 1, ...st }), b = createCpu(D, 1, { cps: cps * lv.ratio, ...lv });
      while (!over && D.time < 400) { a.tick(1 / 60); b.tick(1 / 60); D.tick(1 / 60); }
      win += over === 'w'; sec += D.time; down += md;
    }
    row.push(`${name} ${Math.round((100 * win) / N)}% ${Math.round(sec / N)}초 다운${(down / N).toFixed(1)} 러시${(rushes / N).toFixed(1)}`);
  }
  console.log(lv.name, `${cps}타/초 |`, row.join(' | '));
}
