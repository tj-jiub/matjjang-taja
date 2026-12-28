// 탁구 테마: rally.js의 규칙을 탁구대 위의 공, 움직임, 화면으로 옮긴다.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { toKeys } from './hangul.js';
import { createRally, createRallyCpu } from './rally.js';
import { LIVES } from './endless.js';
import { createBallPhysics, R } from './ballphysics.js';
import { target } from './typer.js';
import { TALK } from './story.js';
import { drawQuote, wordCard, rand, createFocus, createTalk } from './cards.js';
import * as audio from './audio.js';

const $ = (s, r = document) => r.querySelector(s), clamp = THREE.MathUtils.clamp, V = (x, y, z) => new THREE.Vector3(x, y, z);
const SWING = { hit: 'drive', smash: 'smashP' }, LEAD = { hit: 0.2, smash: 0.3 };
const COLOR = { hit: '#ffffff', serve: '#ffffff', smash: '#ff3b30' }, FLOAT = { x: 0, y: 0, z: 0 };

export function startRally(g, lv, first) {
  const { ui, stage, hero, foe, save, banner, pop, shot, sleep, hold } = g, F = [hero, foe], sgn = [1, -1];
  const el = document.createElement('div'); el.id = 'duel'; el.className = 'pong';
  el.innerHTML = '<div id="away"></div>';
  const card = createFocus(), away = el.firstChild; el.append(card.el);
  const board = document.createElement('div'); board.id = 'score';
  board.innerHTML = `<div><b>한타</b><small></small></div><strong></strong><div><b></b><small></small></div>`;
  document.body.append(board); ui.cards.replaceChildren(el);
  board.lastElementChild.firstChild.textContent = lv.name;

  let res, over = false, clock = 0, typeT = 0, tk = 0, tt = 0, lastKey = -9, mark = 0, swung = null, tauntT = 8, flight = null, live = false, rate = 1, bounced = true, teach = first ? 2 : 0, aiming = null;
  const done = new Promise((r) => { res = r; }), beats = [0, 0], goal = [V(0, 0, 2.15), V(0, 0, -2.15)];
  const talk = createTalk(TALK[lv.key]);
  const next = (i, said) => (i ? talk.say() : talk.reply(said) ?? drawQuote(rand(['jab', 'body', 'upper']), { max: first ? 21 : 34, mask: lv.mask, now: clock }));
  const word = (_, kind) => wordCard(kind);
  const ball0 = lv.ball ?? 1;
  const D = createRally({ next, word, speed: save.speed * (first ? 0.7 : 1) * ball0, target: lv.endless ? LIVES : 5, endless: lv.endless, emit: (t, e) => on[t](e) });
  const cpu = createRallyCpu(D, 1, { cps: save.speed * lv.ratio, react: lv.react }), [me, him] = D.S;

  /* ----- 공 ----- */
  const phys = createBallPhysics(RAPIER);
  // 회전이 보이도록 무늬를 넣는다
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; { const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#c9ccd4'; x.fillRect(0, 29, 128, 6); x.fillRect(20, 0, 5, 64); x.fillRect(84, 0, 5, 64); }
  const skin = new THREE.CanvasTexture(cv); skin.colorSpace = THREE.SRGBColorSpace;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R * 1.25, 24, 16), new THREE.MeshStandardMaterial({ map: skin, emissive: '#ffffff', emissiveIntensity: 0.28, roughness: 0.4 })), squash = new THREE.Group();
  ball.castShadow = true; squash.add(ball); squash.visible = false; stage.scene.add(squash);
  const dot = new THREE.SphereGeometry(R * 1.1, 10, 8), trail = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(dot, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.visible = false; stage.scene.add(m); return m; }), past = [];
  let flat = 0;
  phys.solve({ x: 0, y: 1, z: 1.7 }, -1, 'hit', 0); // 첫 공에서 멈칫하지 않도록 한 번 돌려 둔다
  // 물리 엔진으로 미리 날려 본 궤적을 게임의 박자(T)에 맞춰 재생한다. 받는 사람은 공이 올 자리로 뛰어간다
  function launch(by, kind, T) {
    const to = 1 - by, s = sgn[to], old = flight?.path.end, from = kind === 'serve' || !old ? { x: sgn[by] * 0.3, y: 1.05, z: sgn[by] * 1.7 } : { ...old };
    const path = phys.solve(from, s, kind, (Math.random() - 0.5) * 1.05);
    flight = { path, T, t: 0, kind, to }; live = false; bounced = false; past.length = 0; squash.visible = true;
    goal[to].set(path.end.x - s * 0.34, 0, path.end.z + s * 0.52); goal[by].set(0, 0, sgn[by] * 2.2); tint(kind);
  }
  function tint(kind) { const c = COLOR[kind]; ball.material.color.set(c); ball.material.emissive.set(c); ball.material.emissiveIntensity = kind === 'smash' ? 4 : 0.28; trail.forEach((m, i) => { m.material.color.set(c); m.material.opacity = (kind === 'smash' ? 0.5 : 0.2) * (1 - i / 12); }); }
  // 치자마자 빠르고, 받는 사람 앞에서 조금 느려진다
  const ease = (u) => u * 1.3 - 0.3 * u * u;
  function moveBall(dt) {
    if (!flight) return;
    if (live) {
      const k = phys.advance(dt * rate, squash.position, ball.quaternion); rate += (1 - rate) * Math.min(1, dt * 2);
      if (k > 0.5) { audio.pock(Math.min(1, k / 7)); flat = Math.min(0.4, k / 14); }
    } else {
      const f = flight, u = Math.min((f.t += dt) / f.T, 1), at = ease(u) * f.path.time;
      phys.sample(f.path, at, squash.position, ball.quaternion);
      if (!bounced && at / (1 / 240) >= f.path.bounce) { bounced = true; flat = f.kind === 'smash' ? 0.45 : 0.3; audio.pock(f.kind === 'smash' ? 0.9 : 0.6); if (f.kind === 'smash') stage.wave(squash.position, 0.6, COLOR.smash); }
    }
    flat *= Math.exp(-16 * dt); squash.scale.set(1 + flat * 0.5, 1 - flat, 1 + flat * 0.5); // 튕기는 순간 납작해진다
    past.unshift(squash.position.clone()); past.length = Math.min(past.length, 26);
    trail.forEach((m, i) => { const q = past[i * 2 + 2]; m.visible = !!q && (flight.kind === 'smash' || i < 6); if (q) { m.position.copy(q); m.scale.setScalar(1 - i / 14); } });
  }
  // 못 받은 공은 그 속도 그대로 실시간 물리로 넘긴다. 스매시라면 몸에 맞고 튕긴다
  function release(vel, spin, who) {
    const h = who?.worldPos('head'), c = who?.worldPos('torso'); live = true; rate = Math.max(0.45, (flight.path.time / flight.T) * 0.7);
    phys.live(squash.position, vel, spin, who && { head: { x: h.x, y: h.y + 0.17 * who.c.s, z: h.z }, chest: { x: c.x, y: c.y + 0.25, z: c.z } });
  }

  /* ----- 일어난 일 ----- */
  const note = (t, s, sec) => banner(t, s, false, sec);
  const on = {
    key({ i }) {
      F[i].nudge(++beats[i] % 2 ? 1 : -1);
      if (i) return
      audio.key(me.mode === 'sent' ? me.k : me.wk + 8); if (clock - lastKey < 1.2) { typeT += clock - lastKey; tt += clock - lastKey; tk++; } lastKey = clock; drawMe();
    },
    bad({ i }) {
      if (i) return;
      audio.bad(); card.shake();
      me.sent.hide?.clear(); if (lv.mistake) D.heat += 0.6;
      drawMe();
    },
    swap() { audio.pock(0.2); drawMe(); },
    charge({ i, card: c, miss }) {
      if (miss) { mark = me.keys; typeT = 0; foe.play('taunt'); audio.bad(); note('헛소리', `맞는 말은 “${c.answer}”`, 1.6); return drawMe(); }
      if (!i && c.claim) { mark = me.keys; typeT = 0; }
      if (!i) {
        audio.ding(['E5', 'B5']); pop(c.right ? '정곡. 스매시 준비' : '스매시 준비', hero.worldPos('head').add({ x: 0, y: 0.3, z: 0 }), true); stage.fx.hype = Math.min(1, stage.fx.hype + 0.3);
        if (!c.hide.size && typeT > 0.5) { save.speed = clamp(save.speed * 0.75 + ((me.keys - mark) / typeT) * 0.25, 1.2, 14); cpu.cps = save.speed * lv.ratio; if (!first) D.speed = save.speed * ball0; mark = me.keys; typeT = 0; }
      } else { foe.talk = 0.8; pop('스매시 준비', foe.worldPos('head').add({ x: 0, y: 0.3, z: 0 })); audio.tick(); }
      drawMe(); scoreboard();
    },
    ready({ i }) { if (!i) { audio.ding(['A5']); if (teach === 1) { teach = 0; note('받을 준비 끝', '남는 시간에 문장을 치면 스매시가 됩니다', 3); } } drawMe(); },
    send({ by, to, kind, T, card: c }) {
      const hitAt = flight && !live ? squash.position.clone() : F[by].worldPos('gloveR'), smash = kind === 'smash', v = sgn[to];
      if (kind === 'serve') F[by].play('drive');
      launch(by, kind, T); swung = aiming = null;
      audio.pock(smash ? 1.4 : 1); audio.whoosh();
      if (c) stage.burst(c.text, hitAt, { x: 0, z: -v * 0.2 }, smash ? 2.6 : 1, by === 0 && smash);
      if (smash) {
        audio.punch(0.5); stage.wave(hitAt, 1.2, by ? '#ff3b30' : '#ff5a3c'); stage.fx.shake = 0.8; stage.fx.hit = 0.7; stage.fx.hype = 1; stage.fx.punch = 0.6; stage.fx.flash = 0.16; stage.sparks(hitAt, { x: 0, z: -v }, 22, 3.5); g.buzz(by ? 0 : 18); hold(0.09);
        pop('스매시', hitAt, true);
      }
      if (lv.endless) { if (by === 0 && D.total && D.total % 10 === 0) { audio.cheer(1); note(`${D.total}번 넘김`, '점점 빨라집니다. 스매시를 치면 숨을 돌립니다', 1.4); } } else if (D.rally > 0 && D.rally % 5 === 0) { audio.cheer(0.7); note(`랠리 ${D.rally}번`, '', 1); }
      if (to === 0) {
        audio.tick();
        if (teach === 2) { teach = 1; note('공이 온다', '하얀 카드의 단어를 치면 받아칩니다', 2.6); }
        if (smash && lv.interrupt && me.k > 3) { me.k -= 3; pop(lv.interrupt, foe.worldPos('head').add({ x: 0, y: 0.45, z: 0 })); }
      }
      drawMe(); scoreboard();
    },
    point(e) { point(e).catch((x) => console.error(x)); },
  };

  /* ----- 화면 ----- */
  function drawMe() {
    const w = me.mode !== 'sent', smash = D.ball?.kind === 'smash';
    card.draw({ ...target(me), word: w, now: clock, label: w ? (me.smash ? '스매시로 받아치기' : '받아치기') : me.sent.claim ? '받아치고 스매시 준비' : '명언으로 스매시 준비', note: w ? (smash ? '빠른 공이다' : '공이 오기 전에 치세요') : me.sent.opts ? '이 말에 맞는 대꾸를 골라 치세요' : me.sent.from ? '잘못 골랐으면 지우기 키' : me.smash ? `${me.smash}번 준비됨. 더 모을 수 있다` : '다 치면 다음 공이 스매시' });
    card.el.classList.toggle('timed', w);
    away.textContent = w ? '공이 온다' : me.ready ? '받을 준비 끝. 공은 저절로 받아친다' : D.paused ? '' : '공이 상대에게 가 있다';
    away.hidden = !away.textContent;
  }
  function scoreboard() {
    $('strong', board).textContent = lv.endless ? `${D.total}` : `${me.score} : ${him.score}`;
    if (lv.endless) { const s = board.querySelectorAll('small'), left = LIVES - him.score; s[0].textContent = `기회 ${left}번${me.smash ? ` · 스매시 ${me.smash}` : ''}`; s[1].textContent = him.smash ? `스매시 ${him.smash}` : ''; return; }
    [me, him].forEach((s, i) => { board.querySelectorAll('small')[i].textContent = s.smash ? `스매시 ${s.smash}` : ''; });
  }

  /* ----- 점수와 마무리 ----- */
  async function point({ by, kind, over: last }) {
    const lose = F[1 - by], v = sgn[1 - by], smash = kind === 'smash';
    // 못 받은 공은 지나가고, 스매시는 얼굴에 맞는다
    if (smash) { sleep(0.06).then(() => lose.play('hitHead', 1)); lose.pain = 1; audio.punch(0.4); stage.wave(lose.worldPos('head'), 0.8, '#ff5a3c'); stage.fx.shake = 0.7; if (by) stage.fx.hurt = 0.8; }
    if (by) g.buzz(45);
    const from = squash.position, h = lose.worldPos('head').add({ x: 0, y: 0.17, z: 0 });
    if (smash) release(h.sub(from).normalize().multiplyScalar(9), flight.path.spin, lose); else release(flight.path.vel, flight.path.spin);
    F[by].play(by ? 'taunt' : 'drive'); audio.cheer(by ? 0.4 : 1); if (!by) stage.fx.hype = 1;
    scoreboard(); drawMe();
    if (last) return by ? lost() : won();
    banner(by ? '실점' : '득점', lv.endless ? `기회 ${LIVES - him.score}번 남음` : D.rally > 4 ? `랠리 ${D.rally}번` : '', !!by, 0.9); if (by) { foe.talk = 1.2; pop(rand(lv.taunts), foe.worldPos('head').add({ x: 0, y: 0.45, z: 0 })); }
    await sleep(1.0); if (over) return;
    if (D.time > 12) D.speed = save.speed * ball0;
    D.serve(by);
  }
  async function won() {
    el.hidden = true; foe.stance = 'tired'; stage.fx.slow = 1; g.ts = 0.5; shot('low', 6); await sleep(0.5);
    banner('마지막 한마디', '', true, 1.2);
    const n = toKeys(lv.finish.text).flat().length, c = await g.typeOne(lv.finish, '끝내기', '', (n / save.speed) * 2.2 + 3);
    g.ts = 1; stage.fx.slow = 0;
    hero.play('smashP', 1, () => {
      if (over) return;
      const a = hero.worldPos('gloveR'), b = foe.worldPos('head'), T = 0.22;
      flight.kind = 'smash'; tint('smash'); past.length = 0; squash.position.copy(a);
      const aim = b.clone().add({ x: 0, y: 0.17 * foe.c.s, z: 0 }).sub(a), vel = aim.divideScalar(T); vel.y += 4.9 * T; release(vel, FLOAT, foe); rate = 1;
      audio.pock(1.5); audio.punch(0.6); stage.fx.shake = 1; stage.fx.hit = 0.8;
      sleep(T).then(() => {
        audio.punch(1); audio.cheer(1); audio.bell(3); stage.fx.hype = 1; stage.fx.shake = 2.2; stage.fx.hit = 1.4; stage.wave(b, 2.2, '#ff5a3c'); stage.sparks(b, { x: 0, z: -1 }, 60, 6); stage.fx.flash = 0.5; g.buzz(60); stage.burst(lv.finish.text, b, { x: 0, z: -1 }, 4.5, true);
        foe.ragdoll({ x: 0.7, y: c ? 5.6 : 3.2, z: c ? -4.6 : -2.6 }, 11); g.ts = 0.2; stage.fx.slow = 0.6; shot('ko', 6); banner('경기 끝', c ? '공 하나에 날아갔다' : '', true, 2);
      });
    });
    await sleep(1.8); g.ts = 0.7; stage.fx.slow = 0; await sleep(0.7); g.ts = 1; hero.stance = 'win'; await sleep(0.7); end(true);
  }
  async function lost() {
    el.hidden = true; banner(lv.endless ? '여기까지' : '패배', '', true, 1.6); hero.ragdoll({ x: 0.5, y: 2.6, z: 2.4 }, 6); foe.stance = 'win'; stage.fx.hurt = 1.6; audio.bell(3); shot('down', 5); await sleep(1.7); end(false);
  }
  function end(win, quit = false) {
    if (over) return; over = true; ui.banner.textContent = ''; ui.cards.replaceChildren(); board.remove(); g.ts = 1; stage.fx.slow = stage.fx.hurt = 0;
    stage.scene.remove(squash, ...trail); trail.forEach((m) => m.material.dispose()); dot.dispose(); ball.geometry.dispose(); ball.material.dispose(); skin.dispose(); phys.free();
    for (const f of F) { f.group.position.set(0, 0, f.homeZ); f.group.rotation.y = f === hero ? Math.PI : 0; }
    res({ win, quit, n: D.total, keys: me.keys, errs: me.errs, tk, tt, rate: Math.round((tt > 1 ? tk / tt : me.keys ? save.speed : 0) * 60), acc: Math.round((100 * me.keys) / Math.max(me.keys + me.errs, 1)), best: me.best, time: Math.round(D.time), extra: [D.longest, '최장 랠리'], line: `${lv.name}, ${me.score} 대 ${him.score}` });
  }

  // 라켓이 공이 오는 바로 그 자리를 지나가게 한다
  function swing(i, k, left) {
    const f = F[i]; f.play(SWING[k]);
    const [a, b] = f.clip.keys, r = Math.max(left, 0.05) / (a[0] + b[0]); a[0] *= r; b[0] *= r; aiming = { f, clip: f.clip, b }; aim(); // 늦게 준비돼도 공과 동시에 닿는다
  }
  function aim() {
    if (!aiming || aiming.f.clip !== aiming.clip || live) { aiming = null; return; }
    const { f, b } = aiming, p = flight.path.end; f.group.updateMatrixWorld();
    const l = f.group.worldToLocal(V(p.x, p.y, p.z)); b[1] = { ...b[1], gR: [clamp(l.x, -0.6, 0.35), l.y - 0.2, clamp(l.z - 0.1, 0.3, 0.95)] };
  }

  /* ----- 매 프레임 ----- */
  function tick(dt) {
    clock += dt; if (over) return; aim();
    if (!D.paused) {
      cpu.tick(dt); D.tick(dt);
      const b = D.ball, s = D.S[b.to];
      if (!D.paused && s.ready && swung !== b) { const k = s.smash ? 'smash' : 'hit'; if (b.T - b.t < LEAD[k]) { swung = b; swing(b.to, k, b.T - b.t); } }
      card.time(me.mode !== 'sent' && !D.paused ? clamp(1 - b.t / b.T, 0, 1) : 0);
      if (me.sent.hide?.size && !me.sent.shown && clock - me.sent.born > 1.4) { me.sent.shown = true; drawMe(); }
      if ((tauntT -= dt) < 0) { tauntT = 10 + Math.random() * 6; foe.talk = 1.2; }
    }
    moveBall(dt * (live ? g.ts : 1));
    F.forEach((f, i) => {
      if (f.bodies) return;
      const p = f.group.position, k = 1 - Math.exp(-(flight?.to === i && !live ? Math.max(4.5, 5 / flight.T) : 4.5) * dt); // 빠른 공일수록 빨리 뛴다
      p.x += (goal[i].x - p.x) * k; p.z += (goal[i].z - p.z) * k; f.group.rotation.y = (i ? 0 : Math.PI) + clamp(-p.x * 0.18 * sgn[i], -0.3, 0.3);
    });
  }

  hero.stance = foe.stance = 'ready'; shot('fight', 7); drawMe(); scoreboard();
  banner(lv.name, lv.gimmick, false, first ? 2.6 : 2);
  sleep(first ? 2.2 : 1.1).then(() => { audio.bell(1); audio.cheer(0.8); stage.fx.hype = 1; D.serve(0); });
  const want = () => { if (el.hidden || over || D.paused) return []; const { card: c, k } = target(me); return c.opts && me.mode === 'sent' ? c.opts.map((o) => o.flat[0]) : [c.flat[k]]; };
  return { done, tick, D, cpu, want, quit: () => end(false, true), back: () => D.back(0), key: (j) => D.key(0, j) };
}
