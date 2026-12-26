// 복싱 테마: duel.js의 규칙을 링 위의 움직임, 화면, 소리로 옮긴다.
import * as THREE from 'three';
import { toKeys } from './hangul.js';
import { QUOTES, TALK } from './story.js';
import { target } from './typer.js';
import { drawQuote, wordCard, markup, rand, createFocus, createTalk, flyLetters } from './cards.js';
import { createDuel, createCpu, paceScale, RUSH } from './duel.js';
import * as audio from './audio.js';

const $ = (s, r = document) => r.querySelector(s), clamp = THREE.MathUtils.clamp;
const HIT = { jab: 'hitHead', body: 'hitBody', upper: 'hitUp' }, WIND = { jab: 'windStraight', body: 'windBody', upper: 'windHook' };
const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();

// run: 무한 도전에서 이어지는 것 { n: 쓰러뜨린 수, hp: 남은 체력 }
export function startBout(g, lv, first, run) {
  const { ui, stage, hero, foe, save, banner, pop, shot, sleep, hold } = g, F = [hero, foe];
  const el = document.createElement('div'); el.id = 'duel';
  el.innerHTML = '<div class="rival"><b></b><p></p><i></i></div><div class="swap"><kbd></kbd><span></span></div>';
  const card = createFocus(); el.insertBefore(card.el, el.lastElementChild);
  ui.cards.replaceChildren(el);
  const E = { rival: $('.rival', el), rp: $('.rival p', el), rb: $('.rival i', el), swap: $('.swap', el), tip: $('.swap span', el) };
  $('.rival b', el).textContent = lv.name; $('kbd', el).textContent = 'Enter'; el.classList.toggle('touch', g.touch);
  E.swap.addEventListener('pointerdown', (e) => { e.preventDefault(); enter(); });
  $('.me b').textContent = run?.n ? `${run.n}명 쓰러뜨림` : '한타';
  const bar = ['.me', '.foe'].map((s) => ({ hp: document.querySelectorAll(`${s} .hp > *`), ki: $(`${s} .sp i`), tip: $(`${s} small`), box: $(`${s} .sp`) }));
  $('.foe b').textContent = lv.name; ui.bars.hidden = false;

  let res, over = false, clock = 0, typeT = 0, tk = 0, tt = 0, lastKey = -9, turn = 0, spin = 0, near = 0, side = [1, 1], beats = [0, 0], tauntT = 6, warned = null, taught = !first;
  const down = [0, 0], reach = [0, 0];
  const done = new Promise((r) => { res = r; });

  // 상대는 시비를 걸고, 나는 아직 대꾸하지 않은 말이 있으면 대꾸를, 없으면 명언을 친다
  const talk = createTalk(TALK[lv.key]);
  const next = (i, full, said) => (i ? talk.say() : talk.reply(said) ?? drawQuote(rand(['jab', 'body', 'upper']), { max: first ? 20 : 99, mask: lv.mask, now: clock }));
  const word = (_, kind) => wordCard(kind);
  const scale = paceScale(save.speed);
  const D = createDuel({ next, word, hp: [100, lv.hp], power: [scale, lv.power * scale], emit: (t, e) => on[t](e) });
  D.paused = true; if (run) D.S[0].hp = run.hp; if (first) D.S[0].ki = 40; // 첫 경기에서 러시를 꼭 한 번은 보게 한다
  const cpu = createCpu(D, 1, { cps: save.speed * lv.ratio, guard: lv.guard, jab: lv.jab });
  const [me, him] = D.S;

  /* ----- 일어난 일을 몸으로 ----- */
  const towards = (i) => dir.set(0, 0, i ? 1 : -1).applyAxisAngle(UP, turn).clone();
  const on = {
    key({ i }) {
      const f = F[i], n = ++beats[i], s = n % 2 ? 1 : -1;
      f.nudge(s);
      if (!i) { audio.key(me.mode === 'sent' ? me.k : me.wk + 8); if (clock - lastKey < 1.2) { typeT += clock - lastKey; tt += clock - lastKey; tk++; } lastKey = clock; spin += 0.02; drawMe(); } else drawFoe();
      // 치는 동안에는 가벼운 견제와 흘리기가 이어진다
      if (n % 6 === 0 && !f.clip && !D.S[i].guard) {
        f.play('flick', side[i] = -side[i]);
        const o = F[1 - i]; if (!o.clip && Math.random() < 0.55) o.play(rand(['slip', 'lean']), rand([1, -1]));
      }
    },
    swap({ i }) { if (!i) { audio.pock(0.2); drawMe(); } },
    bad({ i }) {
      if (i) return;
      audio.bad(); card.shake();
      me.sent.hide?.clear();
      if (lv.mistake) him.ki = Math.min(100, him.ki + lv.mistake);
      drawMe();
    },
    swing({ i, kind, full, light, card: c, rush }) {
      side[i] = -side[i]; if (!rush) audio.whoosh(); reach[i] = light ? 0.1 : 0.2;
      F[i].play(kind, kind === 'jab' && !rush ? 1 : side[i]);
      if (full && !light) { pop('결정타', F[i].worldPos('head').add({ x: 0, y: 0.35, z: 0 }), true); audio.ding(['E4', 'B4', 'E5']); }
      if (!i && c.claim) { mark = me.keys; typeT = 0; } // 고르는 시간은 타자 속도에 넣지 않는다
      if (!i && !light && !c.hide.size && c.n >= 8 && typeT > 0.5) { save.speed = clamp(save.speed * 0.75 + (me.keys - mark) / typeT * 0.25, 1.2, 14); cpu.cps = save.speed * lv.ratio; mark = me.keys; typeT = 0; }
      drawMe(); drawFoe();
    },
    guard({ i }) {
      F[i].play('guard'); audio.block(); pop('가드', F[i].worldPos('head').add({ x: 0, y: 0.3, z: 0 }));
      drawMe(); drawFoe();
    },
    rush() {
      audio.ding(['E4', 'B4', 'E5', 'G5']); audio.cheer(1); stage.fx.hype = 1; stage.fx.shake = 0.8; stage.wave(hero.worldPos('torso'), 1.6, '#ff3b30'); hold(0.12);
      el.classList.add('rush'); ui.combo.textContent = ''; banner('연타 러시', '나오는 말을 마구 치세요', true, 1.4); shot('wide', 6); drawMe(); drawFoe();
    },
    rushEnd({ n }) {
      el.classList.remove('rush'); if (!n) { shot('fight', 6); cpu.rest(0.6); return drawMe(); }
      stage.fx.slow = 0.7; g.ts = 0.35; hero.play('upper', side[0] = -side[0]); audio.whoosh(); cpu.rest(1.1); drawMe(); drawFoe();
    },
    land(r) {
      const a = F[r.i], d = F[r.to], body = r.card.kind === 'body' && r.heavy, w = r.heavy ? clamp(r.dmg / 34, 0.35, 1.1) : 0.16, v = towards(r.i);
      const at = d.worldPos(body ? 'torso' : 'head').add({ x: 0, y: body ? 0.25 : 0.12, z: 0 }).addScaledVector(v, -0.15);
      if (r.perfect) {
        d.play('slip', side[r.to]); audio.ding(['A5', 'E6']); audio.cheer(0.7); pop('완벽한 회피', at, !r.to); a.pain = 0.4;
        stage.wave(at, 0.9, '#9ab0ff'); hud(); drawMe(); drawFoe(); return;
      }
      if (r.last) { g.ts = 1; stage.fx.slow = 0; stage.wave(at, 2, '#ff3b30'); shot('fight', 5); banner(`${r.n}연타`, '', true, 1.2); audio.cheer(1); }
      if (r.lost) { const [a0, a1] = r.lost, c = D.S[r.to].sent, at0 = (k) => { let n = 0, i = 0; for (; i < c.keys.length && n < k; i++) n += c.keys[i].length; return i; }; flyLetters(r.to ? E.rp : card.p, at0(a0), at0(a1), r.to ? 1 : -1); }
      if (r.blocked) { audio.block(); d.play('block'); stage.wave(at, 0.8, '#8a90a0'); stage.fx.shake = 0.3; } else {
        audio.punch(r.heavy ? w : 0.1); d.pain = r.heavy ? 0.5 : 0.2;
        if (r.heavy || r.broke) d.play(HIT[r.heavy ? r.card.kind : 'jab'], side[r.i]); else d.nudge(3);
        stage.fx.shake = Math.max(stage.fx.shake, 0.2 + w * 1.2); stage.fx.hit = r.heavy ? 0.35 + w * 0.8 : 0.15;
        if (r.to === 0) stage.fx.hurt = w * 1.2;
        if (r.heavy) { stage.fx.punch = w; stage.sparks(at, v, 8 + ((w * 22) | 0), 2 + w * 3); if (r.counter || r.last || r.card.right) stage.fx.flash = 0.14 + w * 0.14; } else if (r.rush) stage.sparks(at, v, 5, 2.4);
        g.buzz(r.to === 0 ? 45 : r.heavy ? 18 : 0);
        stage.fx.hype = Math.min(1, stage.fx.hype + w * 0.6);
        if (!r.rush) stage.wave(at, 0.5 + w * 1.5, r.to ? '#ff5a3c' : '#ff3b30');
        if (r.heavy) hold(0.04 + w * 0.09 + (r.counter || r.last ? 0.05 : 0));
      }
      stage.burst(r.card.text, at, { x: v.x * 0.6, z: v.z * 0.6 }, 1 + w * 2.6, r.i === 0 && r.clean);
      const right = r.card.right, dmg = Math.max(1, Math.round(r.dmg));
      if (r.i === 0 && right === false) { foe.play('taunt'); banner('헛소리', `맞는 말은 “${r.card.answer}”`, true, 1.6); }
      else pop(r.blocked ? '막힘' : r.broke && !r.rush ? '가드 깨짐' : r.i === 0 && right ? `정곡 ${dmg}` : `${r.counter && !r.blocked ? '카운터 ' : ''}${dmg}`, at, r.heavy && !r.blocked);
      // 말 끊기: 맞으면 치던 글자가 조금 지워진다
      if (r.to === 0 && !r.heavy && lv.interrupt && me.mode === 'sent' && me.k > 3) { me.k -= 3; pop(lv.interrupt, foe.worldPos('head').add({ x: 0, y: 0.4, z: 0 })); }
      hud(); drawMe(); drawFoe();
    },
    down({ i, card }) { (i ? foeDown : heroDown)(card).catch((e) => console.error(e)); },
  };
  let mark = 0, lesson = null;

  /* ----- 화면 ----- */
  const LABEL = { guard: ['막기', '다 치면 다음 주먹을 막아 준다'], jab: ['가드 깨기', '다 치면 잽이 나간다'], rush: ['연타 러시', '칠 때마다 주먹이 나간다'] };
  // 상대가 막고 있으면 깨는 단어, 아니면 막는 단어
  const choice = () => (him.guard ? 'jab' : me.guard ? null : 'guard');
  function drawMe() {
    const t = target(me), w = me.mode !== 'sent';
    card.draw({ ...t, word: w, now: clock, label: w ? LABEL[me.mode][0] : me.sent.claim ? '받아치기' : '명언으로 때리기', note: w ? LABEL[me.mode][1] : me.sent.opts ? '이 말에 맞는 대꾸를 골라 치세요' : me.sent.from ? '잘못 골랐으면 지우기 키' : me.sent.by });
    card.el.classList.toggle('timed', me.mode === 'rush');
    drawSwap();
  }
  function drawSwap() {
    const w = me.mode !== 'sent', danger = !w && him.k / him.sent.n > 0.62 && !me.guard && !him.guard, chance = !w && !!him.guard;
    E.swap.classList.toggle('call', danger || chance); el.classList.toggle('guarded', !!me.guard); E.swap.classList.toggle('info', !w && !choice());
    E.tip.textContent = w ? '문장으로 돌아가기' : chance ? '지금 누르면 가드 깨기' : me.guard ? '가드 중. 다음 주먹은 막힌다' : danger ? '지금 누르면 막기' : '막기로 바꾸기';
  }
  function enter() {
    if (lesson) { lesson(); return; }
    const to = me.mode === 'sent' ? choice() : 'sent';
    if (!D.paused && to) D.swap(0, to);
  }
  function drawFoe() {
    const c = him.sent, p = him.k / c.n;
    E.rp.innerHTML = D.rush ? '정신을 못 차린다' : him.guard ? '막고 있다' : markup(c, him.k, false);
    E.rb.style.transform = `scaleX(${p})`;
    E.rival.classList.toggle('near', p > 0.7 && !him.guard);
    drawSwap();
    if (p > 0.7 && warned !== c) { warned = c; audio.tick(); }
  }
  function hud() {
    D.S.forEach((s, i) => {
      const k = `scaleX(${clamp(s.hp / s.max, 0, 1)})`; bar[i].hp.forEach((e) => { e.style.transform = k; });
      bar[i].ki.style.transform = `scaleX(${s.ki / 100})`; bar[i].box.classList.toggle('full', s.ki >= 100);
      bar[i].tip.textContent = s.guard ? '가드' : s.open ? '빈틈' : '기';
    });
    ui.combo.innerHTML = me.combo > 1 ? `${me.combo}<small>연속 무오타</small>` : '';
  }

  /* ----- 다운과 마무리 ----- */
  async function foeDown() {
    el.classList.remove('rush'); g.ts = 1; stage.fx.slow = 0;
    el.hidden = true; ui.combo.textContent = ''; ui.banner.textContent = ''; stage.fx.hype = 1; audio.cheer(1);
    const v = towards(0);
    if (run) { // 무한 도전은 멈추지 않고 바로 다음 상대로 간다
      const at = foe.worldPos('head'); foe.ragdoll({ x: v.x * 5 + 0.5, y: 4.6, z: v.z * 5 }, 9); stage.wave(at, 2, '#ff5a3c'); stage.sparks(at, v, 40, 5); stage.fx.flash = 0.4; audio.bell(1);
      hero.stance = 'win'; shot('ko', 5); banner(`${run.n + 1}명째`, me.hp < 100 ? '체력 조금 회복' : '', true, 1.1); g.ts = 0.35; await sleep(0.4); g.ts = 1; await sleep(0.75); return end(true);
    }
    if (down[1] < lv.downs) {
      down[1]++;
      foe.ragdoll({ x: v.x * 3.4 + (Math.random() - 0.5), y: 2.4, z: v.z * 3.4 }, 5); shot('ko', 5); g.ts = 0.45; await sleep(0.5); g.ts = 1;
      const up = 5 + ((Math.random() * 3) | 0);
      for (let n = 1; n <= up; n++) { ui.count.textContent = n; audio.tick(); await sleep(0.24); }
      ui.count.textContent = ''; foe.standUp(); him.hp = him.max * 0.45; him.ki = 40; foe.talk = 1.2;
      banner(rand(lv.taunts), '다시 일어났다', true, 1.2); return go(0.35);
    }
    foe.stance = 'tired'; hero.stance = 'windStraight'; hud(); stage.fx.slow = 1; g.ts = 0.35; shot('low', 6); audio.tick();
    banner('마지막 한마디', '', true, 1.2);
    const n = toKeys(lv.finish.text).flat().length, c = await g.typeOne(lv.finish, '끝내기', '', (n / save.speed) * 2.2 + 3);
    g.ts = 1; stage.fx.slow = 0; audio.whoosh();
    hero.play('upper', -1, () => {
      if (over) return;
      const at = foe.worldPos('head');
      audio.punch(1); audio.cheer(1); audio.bell(3); stage.fx.hype = 1; stage.fx.shake = 2.2; stage.fx.hit = 1.4;
      stage.wave(at, 2.2, '#ff5a3c'); stage.sparks(at, v, 60, 6); stage.fx.flash = 0.5; g.buzz(60); stage.burst(lv.finish.text, at, { x: v.x, z: v.z * 1.2 }, 5, true);
      const s = c ? 6.6 : 3.4; foe.ragdoll({ x: v.x * s + 0.6, y: c ? 6.4 : 3.4, z: v.z * s }, 11);
      g.ts = 0.16; stage.fx.slow = 0.6; shot('ko', 5); banner('KO', c ? '링 밖까지 날아갔다' : '', true, 2);
    });
    await sleep(1.3); g.ts = 0.7; stage.fx.slow = 0; await sleep(0.7); g.ts = 1; hero.stance = 'win'; await sleep(0.6);
    end(true);
  }
  async function heroDown() {
    el.hidden = true; ui.combo.textContent = ''; ui.banner.textContent = ''; const v = towards(1);
    hero.ragdoll({ x: v.x * 2.6 + 0.4, y: 2.3, z: v.z * 2.6 }, 5); foe.stance = 'win'; shot('down', 5); stage.fx.hurt = 2; stage.fx.slow = 0.7;
    g.ts = 0.4; await sleep(0.45); g.ts = 1;
    if (run) { banner('여기까지', '', true, 1.4); audio.bell(3); await sleep(1.4); return end(false); }
    let up = null;
    if (down[0] < 3) {
      const q = QUOTES.getup[down[0]], n = toKeys(q.text).flat().length, limit = Math.max(7, (n / save.speed) * (2 - down[0] * 0.2) + 2);
      down[0]++; banner('일어나라', '열을 세기 전에 치면 다시 싸운다', true, 1.6);
      let i = 0;
      up = await g.typeOne(q, '다시 일어서기', '', limit, (f) => { const n = Math.min(10, Math.floor(f * 10.5)); if (n > i) { ui.count.textContent = i = n; audio.tick(); } }); ui.count.textContent = '';
    }
    stage.fx.slow = 0;
    if (!up) { banner('KO 패', '', true, 1.4); audio.bell(3); await sleep(1.4); return end(false); }
    hero.standUp(); me.hp = 58 - down[0] * 8; me.ki = Math.min(100, me.ki + 50); audio.ding(['E5', 'G5', 'B5']); audio.cheer(1); stage.fx.hype = 1; stage.fx.hurt = 0;
    banner('일어섰다', '', false, 0.8); return go(0.35);
  }
  // 다시 붙는다. 치던 문장은 그대로 이어진다
  async function go(wait) {
    ui.cards.replaceChildren(el); el.hidden = false; hero.stance = foe.stance = 'idle'; shot('fight', 7); hud(); drawMe(); drawFoe();
    await sleep(wait); if (over) return;
    cpu.rest(0.5); D.resume(); lastKey = -9;
  }
  function end(win, quit = false) {
    if (over) return; over = true; ui.count.textContent = ''; D.paused = true; ui.bars.hidden = true; ui.combo.textContent = ui.banner.textContent = ''; ui.cards.replaceChildren(); g.ts = 1; stage.fx.slow = stage.fx.hurt = 0;
    for (const f of F) if (!f.bodies) { f.group.position.set(0, 0, f.homeZ); f.group.rotation.y = f === hero ? Math.PI : 0; }
    res({ win, quit, hp: me.hp, keys: me.keys, errs: me.errs, tk, tt, rate: Math.round((tt > 1 ? tk / tt : me.keys ? save.speed : 0) * 60), acc: Math.round((100 * me.keys) / Math.max(me.keys + me.errs, 1)), best: me.best, time: Math.round(D.time), extra: [down[0], '다운'], line: `${lv.name}, ${Math.round(D.time)}초 만에 쓰러뜨렸습니다.` });
  }

  /* ----- 매 프레임 ----- */
  function tick(dt) {
    clock += dt;
    if (over) return;
    if (!D.paused) {
      cpu.tick(dt); D.tick(dt);
      if (D.rush) card.time(D.rush.t / RUSH);
      if (me.sent.hide?.size && !me.sent.shown && clock - me.sent.born > 1.4) { me.sent.shown = true; drawMe(); }
      if ((tauntT -= dt) < 0) { tauntT = 9 + Math.random() * 6; foe.talk = 1.2; pop(rand(lv.taunts), foe.worldPos('head').add({ x: 0, y: 0.45, z: 0 })); }
      if (!D.paused) {
        F.forEach((f, i) => { const s = D.S[i], p = s.k / s.sent.n; f.stance = s.open || (i && D.rush) ? 'tired' : s.guard ? 'cover' : p > 0.7 && !s.sent.opts ? WIND[s.sent.kind] : 'idle'; });
        hud(); if (me.hp < 26) stage.fx.hurt = Math.max(stage.fx.hurt, 0.3 + 0.12 * Math.sin(clock * 6)); // 위험할 때 가장자리가 붉어진다
        // 첫 경기: 상대가 거의 다 쳤을 때 한 번 멈추고 Enter를 알려 준다
        if (!taught && D.time > 2 && !D.rush && me.mode === 'sent' && him.k / him.sent.n > 0.62) {
          taught = true; D.paused = true; el.classList.add('teach'); audio.tick(); banner('상대가 먼저 끝내려 한다', g.touch ? '빨간 단추를 누르면 막는 단어로 바뀝니다' : 'Enter를 누르면 막는 단어로 바뀝니다', true, 0);
          lesson = () => { lesson = null; el.classList.remove('teach'); banner('이 단어를 치면 막는다', '다음 주먹 한 번을 완전히 막아 줍니다', false, 3); D.paused = false; cpu.rest(2.2); D.swap(0, 'guard'); };
        }
        if (!him.guard && E.rp.textContent === '막고 있다') drawFoe();
      }
    }
    // 둘이 서로 돌면서 거리를 재고, 때릴 때 파고든다
    spin = Math.min(spin, 1) * Math.exp(-0.5 * dt); near += ((D.paused ? 0 : 1) - near) * dt * 3;
    turn = Math.sin(clock * (0.55 + 0.0 * spin)) * 0.3 * near;
    const gap = 0.64 + Math.sin(clock * 1.9) * 0.05 * near, cx = Math.sin(clock * 0.8) * 0.22 * near;
    F.forEach((f, i) => {
      reach[i] *= Math.exp(-5 * dt); if (f.bodies) return;
      const s = i ? -1 : 1, r = gap - reach[i];
      f.group.position.x = cx + Math.sin(turn) * r * s; f.group.position.z = Math.cos(turn) * r * s; f.group.rotation.y = turn + (i ? 0 : Math.PI);
    });
  }

  hud(); drawMe(); drawFoe(); hero.stance = foe.stance = 'idle'; shot('fight', 7);
  if (run) { foe.group.position.y = 3.2; stage.fx.shake = 0.5; } // 다음 상대는 위에서 뛰어내린다
  banner(run ? `${run.n + 1}번째, ${lv.name}` : lv.name, run && !first ? '' : lv.gimmick, false, first ? 3.2 : run ? 1.1 : 2.2);
  sleep(first ? 1.4 : run ? 0.6 : 0.9).then(() => { audio.bell(3); audio.cheer(1); stage.fx.hype = 1; cpu.rest(first ? 1.5 : 0.5); D.paused = false; });
  // 지금 칠 수 있는 자모
  const want = () => { if (D.paused || el.hidden) return []; const { card: c, k } = target(me); return c.opts && me.mode === 'sent' ? c.opts.map((o) => o.flat[0]) : [c.flat[k]]; };
  return { done, tick, D, cpu, enter, want, quit: () => end(false, true), back: () => D.back(0), key: (j) => D.key(0, j) };
}
