// 링크를 보낼 때 뜨는 그림을 실제 게임 화면에서 찍는다: npm run build 후 node scripts/og.mjs → .shots/og-*.jpg, 고른 것을 public/og.jpg 로
import { chromium } from 'playwright-core'; import { serve } from './serve.mjs';
const { url } = await serve(), b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } }); await p.addInitScript(() => localStorage.setItem('matjjang-taja', '{"seen3":true,"speed":5,"level":1}'));
await p.goto(url); await p.waitForSelector('#btns button'); await p.click('text=시작'); await p.locator('#themes button').first().click(); await p.waitForTimeout(300); await p.click('text=번째 상대부터');
await p.addStyleTag({ content: '#pz,#banner{display:none!important}' }); const KEY = {}; [...'QWERTYUIOPASDFGHJKLZXCVBNM'].forEach((c, i) => { KEY['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔㅁㄴㅇㄹㅎㅗㅓㅏㅣㅋㅌㅊㅍㅠㅜㅡ'[i]] = `Key${c}`; }); Object.assign(KEY, { ㅃ: 'Shift+KeyQ', ㅉ: 'Shift+KeyW', ㄸ: 'Shift+KeyE', ㄲ: 'Shift+KeyR', ㅆ: 'Shift+KeyT', ㅒ: 'Shift+KeyO', ㅖ: 'Shift+KeyP', ' ': 'Space' });
let n = 0; for (let i = 0; i < 900 && n < 12; i++) {
  const s = await p.evaluate(() => ({ w: document.querySelector('#kb').dataset.want, t: !document.querySelector('#talk').hidden, opt: !!document.querySelector('.focus.pick'), pop: !!document.querySelector('.pop.big') }));
  if (s.t) { await p.keyboard.press('Escape'); continue; }
  if (s.pop) { await p.screenshot({ path: `.shots/og-${n++}.jpg`, type: 'jpeg', quality: 86 }); await p.waitForTimeout(500); }
  if (s.w) await p.keyboard.press(KEY[s.w[0]]); await p.waitForTimeout(70);
}
await b.close(); process.exit(0);
