// 음원 파일 없이 전부 합성한다. 소리 도구는 첫 화면이 뜬 뒤에 따로 받는다.
let Tone = null, loading = null, building = false, S = null, level = 2, tune = true, want = [false, false];
export const preload = () => (loading ??= import('tone').then((m) => { Tone = m; }).catch(() => { loading = null; }));
const mute = () => new URLSearchParams(location.search).has('mute');
export function setup(sound, music) { level = sound; tune = music; if (S) { apply(); } }
function apply() { const d = Tone.getDestination(); d.mute = level === 0; d.volume.value = [-60, -14, 0][level]; music(...want); }
// 누를 때마다 불러도 된다. 휴대폰이 소리를 잠그면 다시 깨운다
export async function start() {
  if (mute()) return;
  if (S) { if (Tone.getContext().state !== 'running') Tone.start().catch(() => {}); return; }
  await preload(); if (!Tone || building) return;
  building = true; await Tone.start();
  const lim = new Tone.Limiter(-2).toDestination(), rev = new Tone.Freeverb({ roomSize: 0.75, dampening: 2600, wet: 1 }).connect(new Tone.Gain(0.22).connect(lim));
  const out = (n, v = 0, wet = true) => { const g = new Tone.Volume(v).connect(lim); if (wet) g.connect(rev); n.connect(g); return n; };
  S = {
    key: out(new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.022, sustain: 0 } }).connect(new Tone.Filter(3200, 'bandpass')), -60, false),
    thock: out(new Tone.MembraneSynth({ pitchDecay: 0.008, octaves: 2, envelope: { attack: 0.001, decay: 0.05, sustain: 0 } }), -13, false),
    boom: out(new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 5, envelope: { attack: 0.001, decay: 0.35, sustain: 0 } }), -1),
    smack: new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.09, sustain: 0 } }),
    whoosh: new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.05, decay: 0.16, sustain: 0 } }),
    bell: out(new Tone.MetalSynth({ harmonicity: 3.1, modulationIndex: 12, resonance: 2600, octaves: 0.6, envelope: { attack: 0.001, decay: 1.6, release: 0.5 } }), -16),
    bad: out(new Tone.Synth({ oscillator: { type: 'square' }, envelope: { attack: 0.001, decay: 0.1, sustain: 0 } }), -20, false),
    ding: out(new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.002, decay: 0.25, sustain: 0, release: 0.2 } }), -13),
  };
  out(S.smack.connect(new Tone.Filter(1500, 'lowpass')), -60, false);
  S.smack.connect(new Tone.Filter(1700, 'lowpass').connect(new Tone.Volume(-3).connect(lim)));
  S.whoosh.connect(new Tone.Filter(900, 'bandpass').connect(new Tone.Volume(2).connect(lim)));
  // 관중: 걸러 낸 잡음 두 겹
  S.crowd = new Tone.Gain(0.05).connect(lim);
  S.crowd.connect(rev);
  const n = new Tone.Noise('pink').start();
  n.connect(new Tone.Filter(520, 'bandpass').connect(S.crowd));
  const lfo = new Tone.Gain(0.6).connect(S.crowd);
  n.connect(new Tone.Filter(1150, 'bandpass').connect(lfo));
  new Tone.LFO(0.35, 0.2, 0.9).connect(lfo.gain).start();
  // 배경 음악
  S.music = new Tone.Volume(-60).connect(lim);
  const kick = new Tone.MembraneSynth({ pitchDecay: 0.03, octaves: 4, envelope: { attack: 0.001, decay: 0.22, sustain: 0 }, volume: -5 }).connect(S.music);
  const hat = new Tone.NoiseSynth({ envelope: { attack: 0.001, decay: 0.03, sustain: 0 }, volume: -19 }).connect(new Tone.Filter(7000, 'highpass').connect(S.music));
  const clap = new Tone.NoiseSynth({ envelope: { attack: 0.001, decay: 0.13, sustain: 0 }, volume: -11 }).connect(new Tone.Filter(1800, 'bandpass').connect(S.music));
  const bass = new Tone.MonoSynth({ oscillator: { type: 'sawtooth' }, filter: { Q: 3 }, filterEnvelope: { attack: 0.002, decay: 0.12, sustain: 0.15, baseFrequency: 90, octaves: 3 }, envelope: { attack: 0.004, decay: 0.16, sustain: 0.1, release: 0.05 }, volume: -9 }).connect(S.music);
  const lead = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'square' }, envelope: { attack: 0.004, decay: 0.12, sustain: 0, release: 0.05 }, volume: -23 }).connect(S.music);
  const line = ['E1', null, 'E1', 'E2', null, 'E1', 'G1', null, 'A1', null, 'A1', 'A2', null, 'B1', 'G1', 'D1'];
  const arp = [['E4', 'B4'], null, null, 'G4', null, null, 'A4', null, null, 'B4', null, null, ['D5', 'G4'], null, 'B4', null];
  let i = 0;
  Tone.getTransport().bpm.value = 124;
  Tone.getTransport().scheduleRepeat((t) => {
    const k = i++ % 16;
    try {
    if (k % 4 === 0) kick.triggerAttackRelease('C1', '16n', t);
    if (k % 8 === 4) clap.triggerAttackRelease('16n', t);
    if (k % 2) hat.triggerAttackRelease('32n', t);
    if (line[k]) bass.triggerAttackRelease(line[k], '16n', t);
    if (S.hot && arp[k]) lead.triggerAttackRelease(arp[k], '16n', t);
    } catch { /* 화면이 잠깐 멈춰 박자가 겹치면 그 음만 건너뛴다 */ }
  }, '16n');
  Tone.getTransport().start('+0.1'); apply();
}
let last = 0;
const at = () => (last = Math.max(Tone.now() + 0.002, last + 0.004)); // 같은 시각에 겹쳐 울리는 오류 방지
const safe = (f) => { if (S) try { f(at()); } catch { /* 소리는 놓쳐도 게임은 계속 */ } };
export const key = (n) => safe((t) => { S.thock.triggerAttackRelease(150 + Math.min(n, 30) * 9, '64n', t); });
export const pock = (a) => safe((t) => S.thock.triggerAttackRelease(520 + a * 260, '64n', t, Math.min(1, 0.5 + a * 0.4)));
export const bad = () => safe((t) => S.bad.triggerAttackRelease('C2', '32n', t));
export const whoosh = () => safe((t) => S.whoosh.triggerAttackRelease('8n', t));
export const punch = (w) => safe((t) => { S.boom.triggerAttackRelease(95 - w * 45, '8n', t, 0.5 + w * 0.5); S.smack.triggerAttackRelease(0.05 + w * 0.08, t, 0.5 + w * 0.5); cheer(w * 0.3); });
export const block = () => safe((t) => S.boom.triggerAttackRelease(130, '16n', t, 0.4));
export const ding = (notes) => safe((t) => S.ding.triggerAttackRelease(notes, '8n', t));
export const bell = (n = 1) => { if (S) for (let i = 0; i < n; i++) setTimeout(() => safe((t) => S.bell.triggerAttackRelease(420, '2n', t)), i * 260); };
export const tick = () => safe((t) => S.boom.triggerAttackRelease(60, '8n', t, 0.7));
export const cheer = (a) => { if (!S) return; const g = S.crowd.gain; g.cancelScheduledValues(Tone.now()); g.rampTo(0.05 + a * 0.45, 0.08); g.rampTo(0.05, 1.6 + a, Tone.now() + 0.35); };
export const music = (on, hot = false) => { want = [on, hot]; if (!S) return; S.hot = hot; S.music.volume.rampTo(on && tune ? -9 : -60, 0.6); };
// 멈추면 음악과 관중 소리도 멈춘다
export const freeze = (on) => { if (S) Tone.getDestination().mute = on || level === 0; };
export const debug = () => S && { state: Tone.getContext().state };
