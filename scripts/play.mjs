// 진짜 키보드와 손가락으로 해 본다: node scripts/play.mjs [주소] [검사 이름,...]   주소가 없으면 dist 를 띄운다. '-' 도 같다
import { chromium, devices } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';
const url = /^http/.test(process.argv[2] ?? '') ? process.argv[2] : (await serve()).url, only = process.argv[3]?.split(',');
await mkdir('.shots', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = 0; const ok = (w, t, v, x = '') => { console.log(v ? 'ok ' : 'XX ', w, '|', t, x); if (!v) bad++; };
const KEY = {}; [...'QWERTYUIOPASDFGHJKLZXCVBNM'].forEach((c, i) => { KEY['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔㅁㄴㅇㄹㅎㅗㅓㅏㅣㅋㅌㅊㅍㅠㅜㅡ'[i]] = `Key${c}`; }); Object.assign(KEY, { ㅃ: 'Shift+KeyQ', ㅉ: 'Shift+KeyW', ㄸ: 'Shift+KeyE', ㄲ: 'Shift+KeyR', ㅆ: 'Shift+KeyT', ㅒ: 'Shift+KeyO', ㅖ: 'Shift+KeyP', ' ': 'Space' });
const PC = { viewport: { width: 1280, height: 720 } }, PHONE = { ...devices['iPhone 13'], defaultBrowserType: undefined };
async function open(o = PC, q = '', save) {
  const c = await b.newContext(o), p = await c.newPage(), er = []; p.on('pageerror', (e) => er.push(e.stack.slice(0, 400))); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|AudioContext was not allowed/.test(m.text()) && er.push(m.text().slice(0, 300)));
  p.on('requestfailed', (r) => er.push(`실패 ${r.url()}`)); p.on('response', (r) => r.status() >= 400 && er.push(`${r.status()} ${r.url()}`));
  if (save) await p.addInitScript((s) => { if (!localStorage.getItem('matjjang-taja')) localStorage.setItem('matjjang-taja', s); }, typeof save === 'string' ? save : JSON.stringify(save));
  const t = Date.now(); await p.goto(url + q); await p.waitForSelector('#btns button', { timeout: 60000 }); const phone = !!o.hasTouch, name = (n) => p.locator('#btns button', { hasText: n });
  const g = { p, c, er, phone, load: Date.now() - t, shot: (n) => p.screenshot({ path: `.shots/${n}.png` }), click: async (n) => { await name(n).first().click(); await p.waitForTimeout(150); },
    theme: async (n) => { await p.locator('#themes button', { hasText: n }).click(); await p.waitForTimeout(200); }, seen: (s) => p.evaluate((s) => { const e = document.querySelector(s); return e && !e.hidden && e.textContent.trim(); }, s) };
  // 화면에 보이는 대로 친다. until 이 참이 될 때까지. gap: 글쇠 사이(ms)
  g.type = async (until, { gap = 70, sec = 90, each = async () => {}, guard = true, miss = 0 } = {}) => {
    const end = Date.now() + sec * 1000; let n = 0;
    while (Date.now() < end) {
      const s = await p.evaluate(() => ({ want: document.querySelector('#kb').dataset.want ?? '', call: !!document.querySelector('.swap.call') && !document.querySelector('#duel').hidden, teach: !!document.querySelector('.teach'), talk: !document.querySelector('#talk').hidden, menu: !document.querySelector('#screen').hidden, word: !!document.querySelector('.focus.word') }));
      if (await until(s)) return true; await each(s, n);
      if (s.talk) { if (phone) await p.locator('#talk').tap({ position: { x: 100, y: 300 } }); else await p.keyboard.press('Enter'); await p.waitForTimeout(40); continue; }
      if (s.teach || (guard && s.call && !s.word)) { if (phone) await p.locator('.swap').tap(); else await p.keyboard.press('Enter'); await p.waitForTimeout(60); if (s.teach) continue; }
      const w = s.want[0]; if (!w) { await p.waitForTimeout(40); continue; }
      if (miss && n % miss === miss - 1) await p.keyboard.press('KeyZ');
      if (phone) { const k = p.locator('.k.want').first(); await k.tap({ timeout: 1000 }).catch(() => {}); } else await p.keyboard.press(KEY[w]);
      n++; await p.waitForTimeout(gap);
    }
    return false;
  };
  return g;
}
const T = {};
T.이야기 = async (w, o = PC, id = 'pc') => {
  const g = await open(o); ok(w, '열림', true, `${g.load}ms`); await g.p.waitForTimeout(1500); await g.shot(`${id}-title`); await g.click('시작'); await g.p.waitForTimeout(900); await g.shot(`${id}-pick`); await g.theme('복싱'); await g.p.waitForTimeout(600); await g.shot(`${id}-mode`); await g.click('이야기 시작'); await g.p.waitForTimeout(900); await g.shot(`${id}-talk`);
  let t = {}; const win = await g.type((s) => s.menu, { sec: 200, gap: 60, each: async (s, n) => { if (s.teach && !t.a) { t.a = 1; await g.shot(`${id}-teach`); } if (s.want && !s.talk && n === 6 && !t.b) { t.b = 1; await g.shot(`${id}-fight`); } if (s.want.length === 2 && !t.c) { t.c = 1; await g.p.waitForTimeout(700); await g.shot(`${id}-retort`); } if (s.word && !t.d) { t.d = 1; await g.shot(`${id}-word`); } if (n === 90 && !t.e) { t.e = 1; await g.shot(`${id}-mid`); } if (await g.p.evaluate(() => !!document.querySelector('.rush')) && !t.f) { t.f = 1; await g.p.waitForTimeout(250); await g.shot(`${id}-rush`); } } });
  await g.p.waitForTimeout(700); await g.shot(`${id}-result`); ok(w, '첫 상대에게 이김', win && (await g.seen('#screen h1')) === '승리', `${await g.seen('#screen h1')} / ${await g.seen('.stats')}`); ok(w, '단어와 러시를 봄', t.d && t.f, JSON.stringify(t));
  await g.click('결과 나누기'); await g.p.waitForSelector('#share:not([hidden])'); await g.p.waitForTimeout(500); await g.shot(`${id}-share`); await g.p.locator('#share button', { hasText: '닫기' }).click(); ok(w, '기록 저장', await g.p.evaluate(() => { const s = JSON.parse(localStorage.getItem('matjjang-taja')); return s.rec.boxing.rate > 0 && s.level === 1; }));
  ok(w, '오류 없음', !g.er.length, g.er.join('\n')); await g.c.close();
};
T.휴대폰 = (w) => T.이야기(w, PHONE, 'phone');
T.무한 = async (w, o = PC, id = 'pc') => {
  const g = await open(o, '', { seen3: true, speed: 9 }); await g.click('시작'); await g.theme('복싱'); await g.click('무한 도전'); let k = {}; const seen = new Set();
  await g.type((s) => s.menu, { gap: 45, sec: 260, each: async (s, n) => { const m = await g.seen('.me b'); if (m) seen.add(m); if (/^2명/.test(m) && !k.a) { k.a = 1; await g.p.waitForTimeout(500); await g.shot(`${id}-endless`); } if (/^[4-9]명/.test(m)) await g.p.waitForTimeout(400); } });
  await g.p.waitForTimeout(700); await g.shot(`${id}-endless-end`); const h = await g.seen('#screen h1'); ok(w, '여러 명 이기고 끝남', /명을 쓰러뜨렸습니다/.test(h) && seen.size >= 3, `${h} / ${await g.seen('.stats')} / ${await g.seen('#msg')}`);
  await g.click('친구에게 도전장'); await g.p.waitForTimeout(500); await g.shot(`${id}-dare`); ok(w, '오류 없음', !g.er.length, g.er.join('\n')); await g.c.close();
};
T.탁구 = async (w, o = PC, id = 'pc') => {
  const g = await open(o, '', { speed: 8 }); await g.click('시작'); await g.theme('탁구'); await g.click('이야기 시작'); let k = {};
  const r = await g.type((s) => s.menu, { gap: 55, sec: 220, each: async (s, n) => { if (s.word && n > 25 && !k.a) { k.a = 1; await g.shot(`${id}-pong-word`); } if (!s.word && s.want && n > 45 && !k.b) { k.b = 1; await g.shot(`${id}-pong`); } } }); await g.p.waitForTimeout(500);
  ok(w, '첫 상대에게 이김', r && (await g.seen('#screen h1')) === '승리', await g.seen('.stats')); ok(w, '오류 없음', !g.er.length, g.er.join('\n')); await g.c.close();
};
T.탁구폰 = (w) => T.탁구(w, PHONE, 'phone');
T.탁구무한 = async (w) => {
  const g = await open(PC, '', { pongSeen3: true, speed: 7 }); await g.click('시작'); await g.theme('탁구'); await g.click('무한 도전'); let k = {};
  await g.type((s) => s.menu, { gap: 70, sec: 260, each: async (s, n) => { const m = +(await g.seen('#score strong')); if (m >= 6 && !k.a) { k.a = 1; await g.shot('pc-pong-endless'); } if (m >= 12) await g.p.waitForTimeout(500); } }); await g.p.waitForTimeout(500); await g.shot('pc-pong-endless-end');
  const h = await g.seen('#screen h1'); ok(w, '세 번 놓치면 끝남', /번 넘겼습니다/.test(h), `${h} / ${await g.seen('.stats')}`); ok(w, '오류 없음', !g.er.length, g.er.join('\n')); await g.c.close();
};
T.멈춤 = async (w) => {
  const g = await open(PC, '', { seen3: true }), p = g.p; await g.click('시작'); await g.theme('복싱'); await g.click('무한 도전'); await g.type(async (s) => s.want, { sec: 10 }); let n = 0; await g.type(async () => n++ > 12, { gap: 50 });
  await p.keyboard.press('Escape'); await p.waitForTimeout(200); await g.shot('pc-pause'); const snap = () => p.evaluate(() => [document.querySelector('.rival p').innerHTML, document.querySelector('.me .hp i').style.transform, document.querySelector('.focus p').textContent].join('|')), a = await snap(); await p.waitForTimeout(2500); await p.keyboard.press('KeyR'); ok(w, '멈추면 아무것도 안 변함', a === (await snap()));
  for (const [r, v] of [['난이도', '쉬움'], ['소리', '작게'], ['화면 자판', '켬'], ['화면 흔들림', '끔']]) await p.locator('.rows > div', { hasText: r }).locator('button', { hasText: v }).first().click();
  await p.locator('#set .go').click(); await p.waitForTimeout(500); await g.shot('pc-kb'); ok(w, 'PC에서도 화면 자판', await p.locator('#kb').isVisible()); const s = await p.evaluate(() => JSON.parse(localStorage.getItem('matjjang-taja'))); ok(w, '설정 저장', s.taste === 0 && s.sound === 1 && s.keys === 'on' && s.shake === false);
  await p.waitForTimeout(1500); ok(w, '다시 움직임', a !== (await snap())); await p.evaluate(() => dispatchEvent(new Event('blur'))); ok(w, '창을 떠나면 저절로 멈춤', await p.locator('#set').isVisible());
  await p.locator('#set .quit').click(); await p.waitForTimeout(700); ok(w, '그만두면 처음 화면', (await g.seen('#screen h1')) === '맞짱타자'); await g.click('시작'); await g.theme('탁구'); await g.click('무한 도전'); await g.type((s) => s.want, { sec: 10 }); await p.waitForTimeout(1500); await p.keyboard.press('Escape'); await p.locator('#set .quit').click(); await p.waitForTimeout(600); ok(w, '탁구도 그만두기', (await g.seen('#screen h1')) === '맞짱타자' && !(await p.locator('#score').count())); ok(w, '오류 없음', !g.er.length, g.er.join('\n')); await g.c.close();
};
T.도전장 = async (w) => {
  const g = await open(PC, '?vs=boxing-3', { seen3: true }); await g.p.waitForTimeout(800); await g.shot('pc-vs'); ok(w, '도전장', (await g.seen('#screen h1')) === '도전장', await g.seen('#msg')); await g.click('도전 받기'); ok(w, '바로 시작', await g.type((s) => s.want, { sec: 10 })); await g.c.close();
  for (const q of ['?vs=boxing-0', '?vs=<b>x</b>', '?vs=pong-99999', '?vs=']) { const h = await open(PC, q); ok(w, `이상한 주소 ${q}`, (await h.seen('#screen h1')) === '맞짱타자' && !h.er.length); await h.c.close(); }
  for (const s of ['{깨짐', 'null', '{"level":99,"speed":"x","rec":5}']) { const h = await open(PC, '', s); ok(w, `망가진 저장 ${s}`, (await h.seen('#screen h1')) === '맞짱타자' && !h.er.length, h.er.join()); await h.c.close(); }
};
T.결말 = async (w) => {
  const g = await open(PC, '', { level: 4, seen3: true, speed: 9, taste: 0 }); await g.click('시작'); await g.theme('복싱'); await g.click('5번째 상대부터'); let k = {};
  const r = await g.type((s) => s.menu, { gap: 45, sec: 260, each: async (s) => { if (await g.p.evaluate(() => /1,205번째 댓글/.test(document.querySelector('.focus header b')?.textContent ?? '')) && !k.a) { k.a = 1; await g.shot('pc-last'); } } }); await g.p.waitForTimeout(500); await g.shot('pc-end');
  ok(w, '마지막 상대와 결말', r && (await g.seen('#screen h1')) === '답글 1개', `${await g.seen('#screen h1')} ${JSON.stringify(k)}`); await g.click('처음 화면'); await g.p.waitForTimeout(500); ok(w, '처음으로 돌아옴', (await g.seen('#screen h1')) === '맞짱타자'); ok(w, '오류 없음', !g.er.length, g.er.join('\n')); await g.c.close();
};
T.짐 = async (w) => {
  const g = await open(PC, '', { level: 4, seen3: true, speed: 14, taste: 2 }), p = g.p; await g.click('시작'); await g.theme('복싱'); await g.click('5번째 상대부터'); let k = {}, up = 0;
  const end = Date.now() + 200000; while (Date.now() < end) { const s = await p.evaluate(() => ({ talk: !document.querySelector('#talk').hidden, menu: !document.querySelector('#screen').hidden, count: document.querySelector('#count').textContent, want: document.querySelector('#kb').dataset.want })); if (s.menu) break; if (s.talk) await p.keyboard.press('Escape'); if (s.count === '5' && !k.a) { k.a = 1; await g.shot('pc-down'); await p.keyboard.press('Escape'); await p.waitForTimeout(1500); ok(w, '열을 세는 동안에도 멈춤', (await g.seen('#count')) === '5'); await p.locator('#set .go').click(); } if (s.count && !up) { const t = await g.type(async () => !(await g.seen('.focus.timed header')), { gap: 40, sec: 8, guard: false }); up = 1; ok(w, '명언을 치면 일어섬', t); k.a = 0; } await p.waitForTimeout(60); }
  await p.waitForTimeout(500); await g.shot('pc-lose'); ok(w, '지면 다시 도전 화면', (await g.seen('#screen h1')) === '다시 일어나기'); await g.click('다시 도전'); ok(w, '다시 시작됨', await g.type((s) => s.want && !s.talk, { sec: 15 })); ok(w, '오류 없음', !g.er.length, g.er.join('\n')); await g.c.close();
};
for (const [n, f] of Object.entries(T)) if (!only || only.includes(n)) await f(n).catch((e) => ok(n, '중단', false, e.message.slice(0, 500)));
await b.close(); console.log(bad ? `실패 ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
