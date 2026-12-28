import '@fontsource/black-han-sans/korean-400.css';
import '@fontsource/ibm-plex-sans-kr/400.css';
import '@fontsource/ibm-plex-sans-kr/600.css';
import './style.css';
import * as THREE from 'three';
import { keyToJamo, toKeys } from './hangul.js';
import { load, store as write, tune, record, readDare, TASTE } from './settings.js';
import { endlessFoe, endlessPong, HEAL } from './endless.js';
import { createKeyboard } from './keyboard.js';
import { createNative } from './native.js';
import { drawCard, blobOf, send, copy, saveFile } from './share.js';
import { createFocus, flatCard } from './cards.js';
import { LEVELS, PROLOGUE, EPILOGUE, LAST_WORDS, NAMES, PONG, PONG_INTRO, PONG_END } from './story.js';
import { createStage } from './stage.js';
import { Fighter } from './fighter.js';
import { startBout } from './boxing.js';
import { startRally } from './pingpong.js';
import * as audio from './audio.js';

const $ = (s) => document.querySelector(s);
const ui = { bars: $('#bars'), combo: $('#combo'), banner: $('#banner'), count: $('#count'), pops: $('#pops'), cards: $('#cards'), talk: $('#talk'), screen: $('#screen'), msg: $('#msg'), btns: $('#btns'), set: $('#set'), share: $('#share'), pz: $('#pz'), tap: $('#tap') };
// 놀이 시계를 따르는 기다림. 멈추면 함께 멈추고, 그만두면 버려진다
const timers = [], sleep = (s) => new Promise((res) => timers.push({ t: s, res }));
const clamp = THREE.MathUtils.clamp;
const PHONE = matchMedia('(pointer: coarse)').matches, LIGHT = PHONE || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent), URL0 = `${location.origin}${location.pathname}`;
const save = load(PHONE ? 2.6 : 4.5);
let dare = readDare(location.search), paused = false;
// 테마마다 경기장, 규칙, 상대, 이야기가 다르다
const THEMES = {
  boxing: { name: '복싱', desc: '시비에는 맞는 말로, 틈이 나면 명언으로 때린다', home: 0.64, start: startBout, levels: LEVELS, intro: PROLOGUE, level: 'level', seen: 'seen3' },
  pong: { name: '탁구', desc: '공이 오면 단어, 공이 가면 문장을 친다', home: 2.2, start: startRally, levels: LEVELS.map((l) => ({ ...l, ...PONG[l.key] })), intro: PONG_INTRO, level: 'pong', seen: 'pongSeen3' },
};
let theme = 'boxing';
const store = () => write(save);

let stage, hero, foe, bout = null, solo = null, talking = null, ts = 1, clock = 0;

/* ---------- 한 문장 카드 (일어서기, 끝내기, 마지막 댓글) ---------- */
function typeOne(q, label, note, limit, onTime) {
  return new Promise((res) => {
    const card = createFocus(), c = flatCard(q.text, 'solo', q.by);
    card.el.classList.toggle('timed', !!limit); ui.cards.replaceChildren(card.el);
    solo = { c, k: 0, card, limit, left: limit, res, onTime, draw() { card.draw({ card: c, k: this.k, label, note: note || q.by }); } }; solo.draw();
  });
}
function endSolo(v) { const c = solo; solo = null; ui.cards.replaceChildren(); c.res(v); }

/* ---------- 입력 ---------- */
function press(j) {
  if (paused || talking) return;
  const c = solo;
  if (!c) return bout?.key(j);
  if (c.c.flat[c.k] !== j) { if (j !== ' ') { audio.bad(); c.card.shake(); } return; }
  audio.key(++c.k >> 1);
  if (c.k >= c.c.n) endSolo(c); else c.draw();
}

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!ui.share.hidden) { if (e.code === 'Escape') ui.share.hidden = true; return; }
  if (e.code === 'Escape' && !ui.set.hidden) return closeSet();
  if (!ui.set.hidden || phone.focused()) return; // 기본 자판으로 칠 때는 입력 칸이 받는다
  if (e.code === 'Escape' && bout && !talking) return openSet();
  if (!ui.screen.hidden) return; // 메뉴에서는 버튼이 받는다
  if (talking) {
    if (e.repeat) return;
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); talking.next(); }
    if (e.code === 'Escape') talking.skip();
    return;
  }
  if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Tab') { e.preventDefault(); if (!e.repeat && !solo) bout?.enter?.(); return; }
  if (e.code === 'Backspace') { e.preventDefault(); if (!e.repeat && !solo) bout?.back?.(); return; }
  const j = keyToJamo(e);
  if (!j) return;
  e.preventDefault();
  if (!e.repeat) press(j);
});

const back = () => !paused && !talking && !solo && !!bout?.back?.(), wants = () => (paused || talking ? [] : solo ? [solo.c.flat[solo.k]] : bout?.want() ?? []);
const kb = createKeyboard({ onJamo: press, onBack: back });
document.body.append(kb.el);
// 휴대폰은 기본 자판, 원하면 게임 자판. 기본 자판은 누른 순간에만 열 수 있어서(아이폰) 화면을 누를 때마다 살핀다
const phone = createNative({ want: wants, press, back, enter: () => { if (!paused && !talking && !solo) bout?.enter?.(); } });
const kbOn = () => save.keys === 'on', native = () => PHONE && !kbOn(), free = () => ui.screen.hidden && ui.set.hidden && ui.share.hidden && !talking;
document.addEventListener('click', (e) => { if (native() && free() && !e.target.closest('.quit, #pz')) phone.open(true); });
document.addEventListener('mousedown', (e) => { if (phone.focused() && !e.target.closest('button')) e.preventDefault(); });
let was = false, still = false, stillT = 0;
// 칠 차례인데 자판이 닫혀 있으면 경기를 세우고, 화면을 눌러 달라고 한다
function hold(dt) {
  const need = native() && free() && !!(bout || solo); if (need && !was) phone.open(); was = need;
  still = need && !phone.ready(); stillT = still ? stillT + dt : 0; ui.tap.hidden = stillT < 0.7;
}
let M = { full: innerHeight, top: 0, vis: innerHeight, cover: 0 };
const isTall = () => innerWidth < M.full * 0.8, turned = () => PHONE && innerWidth > M.full && M.full <= 500;
// 지금 화면에 무엇이 있느냐에 따라 자판을 켜고, 장면이 가려지지 않게 옮긴다
let lay = '', kbH = 0;
function layout(force) {
  const typing = !!(bout || solo) && !talking && ui.screen.hidden, pad = typing && kbOn(), show = pad || M.vis < M.full - 150, tall = isTall(), id = `${typing}${pad}${show}${!!talking}${ui.screen.hidden}${tall}${innerWidth}x${innerHeight},${M.top},${M.vis},${M.cover}`;
  if (id === lay && !force) return; lay = id;
  for (const [k, v] of Object.entries({ kb: show, pad, tall, short: show && !pad && M.vis < 480, tiny: show && !pad && M.vis < 340, turned: turned() })) document.body.classList.toggle(k, v); ui.pz.hidden = !(bout && !talking && ui.screen.hidden);
  kbH = pad ? kb.el.offsetHeight : M.cover; document.documentElement.style.setProperty('--kb', `${kbH}px`); document.documentElement.style.setProperty('--top', `${M.top}px`);
  const H = innerHeight;
  if (show && !pad) stage.inset(M.top + (tall ? 60 : 0), kbH + Math.min(H * 0.29, M.vis * 0.5)); else if (show) stage.inset(tall ? 70 : 0, kbH + H * (tall ? 0.29 : 0.2)); else if (tall) stage.inset(0, ui.screen.hidden ? H * 0.24 : H * 0.5); else stage.inset(0, 0);
}

/* ---------- 멈춤과 설정 ---------- */
const ROWS = [
  ['난이도', 'taste', TASTE.map((t, i) => [t.name, i])], ['소리', 'sound', [['끔', 0], ['작게', 1], ['보통', 2]]], ['음악', 'music', [['끔', false], ['켬', true]]],
  ['자판', 'keys', [['기본 자판', 'auto'], ['게임 자판', 'on']]], ['화면 흔들림', 'shake', [['끔', false], ['켬', true]]],
];
function drawSet() {
  ui.set.querySelector('h2').textContent = bout ? '잠깐 멈춤' : '설정';
  ui.set.querySelector('.rows').replaceChildren(...ROWS.map(([name, key, opts]) => {
    const row = document.createElement('div'), b = document.createElement('b'), box = document.createElement('div'); b.textContent = name; row.append(b, box); box.setAttribute('role', 'group'); box.setAttribute('aria-label', name);
    box.append(...opts.map(([label, v]) => { const o = document.createElement('button'); o.textContent = label; o.setAttribute('aria-pressed', save[key] === v); o.onclick = () => { save[key] = v; store(); applySet(); [...box.children].forEach((x) => x.setAttribute('aria-pressed', x === o)); if (key === 'taste') ui.set.querySelector('.hint').textContent = bout ? '난이도는 다음 경기부터 바뀝니다.' : ''; }; return o; }));
    return row;
  }));
  ui.set.querySelector('.hint').textContent = '';
  ui.set.querySelector('.how').textContent = kbOn() ? '빨간 글쇠를 차례로 누르면 됩니다. 대꾸를 잘못 골랐으면 지우기를 누르세요.' : PHONE ? '휴대폰 자판으로 칩니다. 틀리면 맞는 글자를 이어서 치면 됩니다. 대꾸를 잘못 골랐으면 지우기를 누르세요.' : theme === 'boxing' && bout ? 'Enter 문장과 단어 바꾸기, 지우기 키 대꾸 다시 고르기, Esc 멈춤' : '지우기 키 대꾸 다시 고르기, Esc 멈춤';
  ui.set.querySelector('.quit').hidden = !bout;
}
function applySet() { audio.setup(save.sound, save.music); if (stage) { stage.fx.calm = !save.shake; layout(true); } }
function openSet() { if (!ui.set.hidden) return; paused = !!bout; audio.freeze(paused); drawSet(); ui.set.hidden = false; ui.set.querySelector('.go').focus(); }
function closeSet() { ui.set.hidden = true; paused = false; audio.freeze(false); document.activeElement?.blur(); if (!ui.screen.hidden) ui.btns.firstChild?.focus(); }
ui.set.querySelector('.go').onclick = closeSet;
// 그만두면 기다리던 일은 모두 버리고 경기만 정리한다
ui.set.querySelector('.quit').onclick = () => { closeSet(); timers.length = 0; solo = null; ui.banner.textContent = ''; bout?.quit(); };
ui.pz.onclick = openSet;
const away = () => { if (bout && !talking && ui.screen.hidden) openSet(); };
addEventListener('blur', away); addEventListener('resize', () => { M = phone.measure(); if (turned()) away(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });

/* ---------- 화면 표시 ---------- */
let bannerId = 0;
function banner(text, sub = '', warn = false, sec = 1.6) {
  const id = ++bannerId, b = ui.banner;
  b.className = ''; b.textContent = text;
  if (sub) { const s = document.createElement('small'); s.textContent = sub; b.append(s); }
  void b.offsetWidth;
  b.className = `in${warn ? ' warn' : ''}`;
  if (sec) setTimeout(() => { if (id === bannerId) b.textContent = ''; }, sec * 1000);
}
const vp = new THREE.Vector3();
function pop(text, pos, big) {
  vp.copy(pos).project(stage.camera);
  const el = document.createElement('div');
  el.className = `pop${big ? ' big' : ''}`; el.textContent = text;
  el.style.left = `${clamp((vp.x * 0.5 + 0.5) * 100, 8, 92)}%`; el.style.top = `${clamp((-vp.y * 0.5 + 0.5) * 100 - 6, 22, 70)}%`;
  ui.pops.append(el);
  setTimeout(() => el.remove(), 950);
}
/* ---------- 카메라 ---------- */
function shot(name, speed = 6) {
  const tall = isTall(), c = stage.cam, set = (p, l, fov) => { c.pos.set(...p); c.look.set(...l); c.fov = fov; c.speed = speed; };
  const fh = foe ? 1.5 * foe.c.s : 1.5;
  ({
    fight: () => set([3.5, 1.72, 2.0], [0.15, 1.16, -0.12], 41),
    threat: () => set([2.75, 1.5, 2.15], [0.1, 1.32, -0.35], 40),
    hero: () => set([1.05, 1.62, -0.95], [-0.12, 1.36, 0.62], 34),
    foe: () => set([1.15, 1.55, 1.05], [-0.1, fh - 0.14, -0.62], 36),
    wide: () => set([3.0, 2.5, 3.9], [0, 0.72, 0], 42),
    title: () => set([0.9, 1.05, -1.75], [tall ? 0 : 0.86, 1.2, 0.62], 40),
    down: () => set([1.9, 0.7, 2.6], [0.1, 0.85, 0], 52),
    ko: () => set([2.5, 1.5, 1.7], [0, 1.4, -2.2], 48),
    low: () => set([1.5, 0.55, 1.6], [0, 1.25, -0.5], 44),
  })[name]();
  if (theme === 'pong') {
    // 탁구는 두 사람이 멀리 떨어져 있어 카메라도 따라 옮긴다
    const far = { hero: 1.56, title: 1.56, foe: -1.56, ko: -1.3, down: 1.7 }[name];
    if (far) { c.pos.z += far; c.look.z += far; } else set(...{ fight: [[3.0, 2.5, 4.5], [0.1, 0.5, -0.1], 44], wide: [[3.6, 2.6, 4.6], [0, 0.7, 0], 44], low: [[1.7, 1.25, 4.3], [-0.1, 0.95, -0.6], 40] }[name] ?? [[3.0, 2.5, 4.5], [0.1, 0.5, -0.1], 44]);
  }
}
function setTheme(name) {
  theme = name; stage.setTheme(name); for (const id in THEMES) document.body.classList.toggle(id, id === name);
  hero.homeZ = THEMES[name].home; hero.group.position.set(0, 0, hero.homeZ); hero.group.rotation.y = Math.PI; equip(hero);
}
// 탁구에서는 글러브를 손 크기로 줄이고 라켓을 쥔다
function equip(f) {
  const p = theme === 'pong';
  f.p.gloveL.scale.setScalar(p ? 0.6 : 1); f.p.gloveR.scale.setScalar(p ? 0.6 : 1);
  if (p && !f.paddle) { f.paddle = stage.models.paddle.clone(true); f.paddle.traverse((o) => { if (o.isMesh) o.castShadow = true; }); f.paddle.scale.setScalar(2.1); f.paddle.position.set(0, -0.12, 0); f.paddle.rotation.x = -1.15; f.p.gloveR.add(f.paddle); }
  if (f.paddle) f.paddle.visible = p;
}

/* ---------- 대화 ---------- */
function talk(lines, fixed) {
  phone.close();
  return new Promise((res) => {
    let i = -1, shown = 0, timer = 0, auto = 0;
    ui.talk.hidden = false; ui.talk.querySelector('small').textContent = PHONE ? '화면을 누르면 다음' : 'Enter로 다음, Esc로 건너뛰기';
    ui.talk.onclick = () => talking?.next(); ui.talk.querySelector('.skip').onclick = (e) => { e.stopPropagation(); talking?.skip(); };
    const name = ui.talk.querySelector('b'), p = ui.talk.querySelector('p');
    const done = () => { clearInterval(timer); clearTimeout(auto); talking = null; ui.talk.hidden = true; res(); };
    const next = () => {
      if (i >= 0 && shown < lines[i][1].length) { shown = lines[i][1].length; p.textContent = lines[i][1]; return; }
      if (++i >= lines.length) return done();
      const [who, text] = lines[i];
      shown = 0; clearInterval(timer); clearTimeout(auto);
      auto = setTimeout(next, 1000 + text.length * 75);
      name.textContent = who === foe?.key ? LEVELS.find((l) => l.key === who)?.name : NAMES[who] ?? '';
      p.textContent = '';
      if (!fixed) shot(who === 'hero' ? 'hero' : who === foe?.key ? 'foe' : 'wide', 6);
      timer = setInterval(() => {
        if (shown >= text.length) return clearInterval(timer);
        p.textContent = text.slice(0, ++shown);
        const f = who === 'hero' ? hero : who === foe?.key ? foe : null;
        if (f) f.talk = 0.16;
        if (shown % 2) audio.key(who === 'hero' ? 4 : 0);
      }, 18);
    };
    talking = { next, skip: done };
    next();
  });
}

function loadFoe(key) {
  foe?.dispose(stage.scene);
  foe = new Fighter(stage.models[key === 'shadow' ? 'hero' : key], key, -THEMES[theme].home, 0, stage.world);
  stage.scene.add(foe.group); equip(foe);
}

/* ---------- 경기 ---------- */
let holdT = 0;
const game = {
  ui, save, banner, pop, shot, sleep, typeOne, get touch() { return PHONE; }, buzz: (ms) => { if (ms && PHONE && save.shake) navigator.vibrate?.(ms); }, hold: (s) => { holdT = Math.max(holdT, s); },
  get stage() { return stage; }, get hero() { return hero; }, get foe() { return foe; }, get ts() { return ts; }, set ts(v) { ts = v; },
};
async function fight(lv, run) {
  const T = THEMES[theme];
  bout = T.start(game, tune(lv, save.taste), lv.hint && !save[T.seen], run);
  const r = await bout.done;
  bout = null; if (!r.quit) save[T.seen] = true; store();
  return r;
}

/* ---------- 매 프레임 ---------- */
function logic(dt) {
  if (solo?.limit) {
    solo.left -= dt;
    solo.card.time(clamp(solo.left / solo.limit, 0, 1)); solo.onTime?.(1 - Math.max(0, solo.left) / solo.limit);
    if (solo.left <= 0) endSolo(null);
  }
  bout?.tick(dt);
}
function wait(dt) { for (const t of [...timers]) if ((t.t -= dt) <= 0) { const i = timers.indexOf(t); if (i >= 0) { timers.splice(i, 1); t.res(); } } }
let last = performance.now();
function frame(now) {
  const real = Math.min((now - last) / 1000, 0.25);
  last = now;
  const step = Math.min(real, 0.05);
  M = phone.measure(); hold(real);
  if (!paused && !still) { clock += step; logic(step); wait(real); }
  layout(); kb.want(wants());
  holdT -= real;
  const dt = paused || still ? 0 : holdT > 0 ? step * 0.04 : step * ts;
  hero.update(dt, clock); foe?.update(dt, clock);
  if (foe?.bodies && stage.cam.fov === 48 && theme === 'boxing') stage.cam.look.lerp(foe.worldPos('torso'), 0.12);
  stage.update(dt, paused ? 0 : real, clock);
}

/* ---------- 메뉴와 진행 ---------- */
function menu(title, msg, buttons, html) {
  phone.close();
  return new Promise((res) => {
    ui.screen.hidden = false; const shown = performance.now(); // 치던 손이 Enter·Space를 더 눌러도 결과를 건너뛰지 않게
    ui.screen.querySelector('h1').textContent = title;
    ui.msg.textContent = msg;
    ui.screen.querySelector('.stats')?.remove();
    if (html) { const d = document.createElement('div'); d.className = 'stats'; d.innerHTML = html; ui.msg.after(d); }
    ui.btns.replaceChildren(...buttons.map(([label, value]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => { if (performance.now() - shown < 500) return; audio.start(); if (typeof value === 'function') return value(); ui.screen.hidden = true; b.blur(); res(value); };
      return b;
    }));
    ui.btns.firstChild?.focus();
  });
}
const stat = (v, l, fresh) => `<div><b>${v}</b><span>${l}${fresh ? ' <em>신기록</em>' : ''}</span></div>`;
const statHTML = (r, f = {}) => stat(r.rate, '타/분', f.rate) + stat(`${r.acc}%`, '정확도') + stat(r.best, '최대 연속', f.best) + stat(r.extra[0], r.extra[1]);
const score = (r) => { const f = record(save, theme, r); store(); return f; };
// 결과 그림을 보여 주고 나눈다
async function share(r, big, unit, line, { link = URL0, stats = [[`${r.rate}`, '타/분'], [`${r.acc}%`, '정확도'], [`${r.best}`, '최대 연속']], focus = isTall() ? 0.5 : 0.74 } = {}) {
  const text = `맞짱타자 ${THEMES[theme].name}: ${line}`, c = drawCard(stage.photo(), { theme: THEMES[theme].name, big: String(big), unit, line, stats, focus }), blob = await blobOf(c), S = ui.share, say = (t) => { S.querySelector('small').textContent = t; };
  S.querySelector('img').src = c.toDataURL('image/jpeg', 0.8); say('');
  const [a, b, d, x] = S.querySelectorAll('button'); a.hidden = !navigator.share;
  a.onclick = async () => say(await send(blob, text, link)); b.onclick = async () => say(await copy(`${text}\n${link}`)); d.onclick = () => say(saveFile(blob)); x.onclick = () => { S.hidden = true; ui.btns.firstChild?.focus(); };
  S.hidden = false; (a.hidden ? b : a).focus();
}

/* ---------- 무한 도전 ---------- */
async function endless() {
  const T = THEMES[theme], box = theme === 'boxing';
  for (;;) {
    const sum = { keys: 0, errs: 0, tk: 0, tt: 0, best: 0, time: 0 }; let n = 0, hp = 100, r;
    hero.standUp(); audio.music(true, true); if (!box) hero.group.position.set(0, 0, hero.homeZ);
    for (;;) {
      const lv = box ? endlessFoe(T.levels, n) : endlessPong(T.levels);
      loadFoe(lv.key); stage.rimA.color.set(lv.color); if (!n) stage.warm();
      r = await fight(lv, box ? { n, hp } : null);
      if (r.quit) return audio.music(false);
      for (const k of ['keys', 'errs', 'tk', 'tt', 'time']) sum[k] += r[k]; sum.best = Math.max(sum.best, r.best);
      if (!box) { n = r.n; break; } if (!r.win) break;
      n++; hp = Math.min(100, r.hp + HEAL);
    }
    audio.music(true, false); shot('down', 3);
    const res = { n, rate: Math.round((sum.tt > 1 ? sum.tk / sum.tt : save.speed) * 60), acc: Math.round((100 * sum.keys) / Math.max(1, sum.keys + sum.errs)), best: sum.best }, old = save.rec[theme].n, f = score(res);
    const unit = box ? '명' : '번', did = box ? `${n}명을 쓰러뜨렸습니다` : `${n}번 넘겼습니다`, d = dare?.id === theme ? dare : null;
    const msg = d ? (n > d.n ? `친구 기록 ${d.n}${unit}을 넘었습니다.` : n === d.n ? '친구와 비겼습니다. 한 번 더?' : `친구 기록까지 ${d.n - n}${unit} 남았습니다.`) : f.n ? (old ? `지난 기록 ${old}${unit}을 넘었습니다.` : '첫 기록입니다. 친구에게 도전장을 보내 보세요.') : `내 최고 기록은 ${old}${unit}입니다.`;
    const again = await menu(did, msg, [['다시 도전', 1], ['친구에게 도전장', () => share(res, n, unit, `무한 도전에서 ${did}`, { link: n ? `${URL0}?vs=${theme}-${n}` : URL0, focus: 0.5 })], ['처음 화면', 0]], stat(`${n}${unit}`, box ? '쓰러뜨린 상대' : '넘긴 공', f.n) + stat(res.rate, '타/분', f.rate) + stat(`${res.acc}%`, '정확도') + stat(res.best, '최대 연속', f.best));
    if (!again) return audio.music(false);
  }
}

async function play(from) {
  const T = THEMES[theme], list = T.levels; let last = null;
  hero.stance = 'relax';
  if (from === 0) { loadFoe('egg'); foe.stance = 'relax'; await talk(T.intro); }
  for (let i = from; i < list.length; i++) {
    const lv = list[i];
    for (;;) {
      if (foe?.key !== lv.key || foe.bodies) loadFoe(lv.key);
      stage.warm();
      hero.standUp(); hero.stance = foe.stance = 'relax'; stage.rimA.color.set(lv.color);
      audio.music(true, false);
      await talk([['mc', `${i + 1}번째 상대, ${lv.title}, ${lv.name}!`], ...lv.before]);
      audio.music(true, true);
      const r = await fight(lv);
      if (r.quit) return audio.music(false);
      audio.music(true, false);
      if (r.win) {
        const f = score(r);
        save[T.level] = Math.max(save[T.level], Math.min(i + 1, list.length - 1)); store();
        foe.standUp(); foe.stance = 'tired'; hero.stance = 'relax';
        await talk(lv.after);
        shot('title', 3);
        if (i < list.length - 1) await menu('승리', r.line, [['다음 상대', 1], ['결과 나누기', () => share(r, r.rate, '타/분', `${lv.name}에게 이겼습니다`, { stats: [[`${r.acc}%`, '정확도'], [`${r.best}`, '최대 연속'], [`${r.time}초`, '걸린 시간']] })]], statHTML(r, f));
        else last = r;
        break;
      }
      shot('down', 3);
      const go = await menu('다시 일어나기', save.taste ? '빠르기보다 정확하게 쳐 보세요. 어려우면 설정에서 쉬움으로 바꿀 수 있습니다.' : '빠르기보다 정확하게 쳐 보세요. 상대는 내 속도에 맞춰 칩니다.', [['다시 도전', 1], ['설정', openSet], ['처음 화면', 0]], statHTML(r));
      if (!go) return;
    }
  }
  if (theme === 'pong') {
    await talk(PONG_END); shot('title', 3); hero.stance = 'win'; stage.fx.hype = 1; audio.cheer(1);
    await menu('랠리 끝', '다음 날에도 답글은 이어졌다.', [['처음 화면', 0], ['결과 나누기', () => share(last, 5, '명', '이야기 속 상대 다섯을 모두 이겼습니다')]], statHTML(last));
    return audio.music(false);
  }
  foe.dispose(stage.scene); foe = null;
  audio.music(false); hero.stance = 'relax'; shot('hero', 2);
  await talk(EPILOGUE, true);
  await typeOne(LAST_WORDS, '1,205번째 댓글', '');
  audio.ding(['C5', 'E5', 'G5', 'C6']); audio.cheer(0.6); hero.stance = 'win'; stage.fx.hype = 0.8; stage.burst(LAST_WORDS.text, new THREE.Vector3(0, 2.6, 0.3), { x: 0, z: 0 }, 1.5, true);
  await sleep(2.6);
  hero.stance = 'relax';
  await menu('답글 1개', '“저도 고맙습니다.”\n\n한타는 그날 처음으로 새벽 세 시에 잠들었다.', [['처음 화면', 0], ['결과 나누기', () => share(last, 5, '명', '이야기 속 상대 다섯을 모두 이겼습니다')]], statHTML(last));
}

// 테마 고르기: 카드를 누르거나, 이름을 그대로 쳐도 된다
function pickTheme() {
  phone.close();
  return new Promise((res) => {
    const box = document.createElement('div'), ids = Object.keys(THEMES); box.id = 'themes';
    let cur = null; const typed = ids.map(() => 0), seq = ids.map((id) => toKeys(THEMES[id].name).flat());
    const look = (id) => { if (cur === id) return; cur = id; setTheme(id); loadFoe(id === 'pong' ? 'boss' : 'egg'); hero.stance = foe.stance = id === 'pong' ? 'ready' : 'idle'; shot('wide', 5); if (!isTall()) { stage.cam.look.x -= 1.15; stage.cam.look.z += 0.9; } };
    const done = (id) => { look(id); removeEventListener('keydown', onKey, true); box.remove(); ui.screen.hidden = true; ui.screen.classList.remove('pick'); audio.ding(['E5', 'B5']); res(id); };
    const paint = () => cards.forEach((c, i) => { const t = THEMES[ids[i]].name; let k = typed[i]; c.querySelector('b').innerHTML = [...t].map((ch) => { const n = toKeys(ch).flat().length, on = k >= n; k -= n; return on ? `<span class="now">${ch}</span>` : ch; }).join(''); });
    const cards = ids.map((id) => {
      const T = THEMES[id], c = document.createElement('button');
      c.innerHTML = `<b>${T.name}</b><span>${T.desc}</span><small>${save[T.level] ? `${save[T.level] + 1}번째 상대까지 열림` : '상대 다섯 명'}${save.rec[id].n ? `, 무한 도전 ${save.rec[id].n}${id === 'pong' ? '번' : '명'}` : ''}</small>`;
      c.onfocus = c.onmouseenter = () => look(id); c.onclick = () => done(id); return c;
    });
    const onKey = (e) => {
      if (!ui.set.hidden) return;
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code];
      if (d) { e.preventDefault(); return cards[(cards.indexOf(document.activeElement) + d + cards.length) % cards.length].focus(); }
      const j = keyToJamo(e); if (!j || j === ' ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); let hit = false;
      seq.forEach((q, i) => { typed[i] = q[typed[i]] === j ? typed[i] + 1 : q[0] === j ? 1 : 0; if (typed[i]) { hit = true; cards[i].focus(); } });
      if (hit) audio.key(typed[0] + typed[1]); else audio.bad();
      paint(); const w = seq.findIndex((q, i) => typed[i] >= q.length); if (w >= 0) done(ids[w]);
    };
    ui.screen.hidden = false; ui.screen.classList.add('pick'); ui.screen.querySelector('.stats')?.remove(); ui.btns.replaceChildren();
    ui.screen.querySelector('h1').textContent = '종목 고르기'; ui.msg.textContent = PHONE ? '하고 싶은 종목을 누르세요.' : '카드를 누르거나, 종목 이름을 그대로 치세요.';
    box.append(...cards); ui.msg.after(box); addEventListener('keydown', onKey, true); cards[0].focus();
  });
}

async function boot() {
  const bar = $('#load i');
  stage = await createStage({ phone: LIGHT, onLoad: (f) => { bar.style.transform = `scaleX(${f})`; } });
  $('#load').remove(); applySet(); audio.preload();
  stage.renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); oops('화면이 꺼졌습니다. 그래픽 메모리가 모자랐을 수 있습니다.'); });
  hero = new Fighter(stage.models.hero, 'hero', 0.64, Math.PI, stage.world);
  stage.scene.add(hero.group);
  stage.renderer.setAnimationLoop(frame);
  if (import.meta.env.DEV) window.__kw = { stage, kb, phone, timers, openSet, save, audio, get hero() { return hero; }, get foe() { return foe; }, get bout() { return bout; }, get solo() { return solo; }, get talking() { return talking; }, press, shot, loadFoe, get theme() { return theme; } };
  for (;;) {
    foe?.dispose(stage.scene); foe = null; bout = solo = null; setTheme('boxing');
    hero.standUp(); hero.stance = 'pose'; shot('title', 2); stage.rimA.color.set('#ff4a3a');
    if (dare) {
      const go = await menu('도전장', `친구가 ${THEMES[dare.id].name} 무한 도전에서 ${dare.id === 'pong' ? `공을 ${dare.n}번 넘겼습니다` : `${dare.n}명을 쓰러뜨렸습니다`}.\n넘을 수 있나요?`, [['도전 받기', 1], ['그냥 시작', 0], ['설정', openSet]]);
      if (go) { setTheme(dare.id); await endless(); dare = null; continue; }
      dare = null;
    }
    await menu('맞짱타자', '말이 주먹이 되고, 공이 되는 곳.\n명언을 정확하게 치면 때리고, 받아치고, 다시 일어섭니다.', [['시작', 1], ['설정', openSet]]);
    const id = await pickTheme(), T = THEMES[id], at = save[T.level], rec = save.rec[id], unit = id === 'pong' ? '번' : '명';
    const mode = await menu(T.name, T.desc, [...(at ? [[`${at + 1}번째 상대부터`, at], ['처음부터', 0]] : [['이야기 시작', 0]]), ['무한 도전', 'endless']], `<p>${id === 'pong' ? '무한 도전: 세 번 놓칠 때까지 몇 번이나 넘길까요?' : '무한 도전: 쓰러질 때까지 몇 명이나 이길까요?'}${rec.n ? ` 내 기록 ${rec.n}${unit}` : ''}</p>`);
    await (mode === 'endless' ? endless() : play(mode));
  }
}
function oops(t) { ui.set.hidden = ui.share.hidden = true; paused = true; ui.screen.hidden = false; ui.screen.querySelector('h1').textContent = '이런'; ui.msg.textContent = t; const b = document.createElement('button'); b.textContent = '다시 열기'; b.onclick = () => location.reload(); ui.btns.replaceChildren(b); }
boot().catch((e) => { console.error(e); oops(/WebGL/i.test(e?.message) ? '이 브라우저에서는 3D 화면을 열 수 없습니다. 크롬, 사파리, 엣지 최신 버전으로 열거나 설정에서 하드웨어 가속을 켜 주세요.' : `불러오지 못했습니다. 인터넷 연결을 확인하고 다시 열어 주세요. (${e?.message})`); });
addEventListener('error', (e) => { if (e.message && ui.screen.hidden && String(e.filename).startsWith(location.origin)) { console.error(e.error || e.message); oops('게임이 멈췄습니다. 다시 열어 주세요.'); } }); // 놀다가 오류가 나면 말없이 멈추지 않게
