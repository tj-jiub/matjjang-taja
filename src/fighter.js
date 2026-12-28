import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import CHARS from './chars.json';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UA = 0.27, FA = 0.25, TH = 0.43, SH = 0.42;
const IDLE = { hip: [0, -0.05, 0], rot: [0.12, -0.35, 0], head: [0, 0.3, 0], gL: [0.12, 1.42, 0.4], gR: [-0.13, 1.4, 0.3] };
const PARTS = ['torso', 'head', ...['upperArm', 'foreArm', 'glove', 'thigh', 'shin', 'foot'].flatMap((n) => [n + 'L', n + 'R'])];
const t1 = V(), t2 = V(), t3 = V(), bx = V(), by = V(), bz = V(), m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler();

// 각 동작은 [시간, 자세, 반응 속도, 타격 순간 여부]의 나열이다. s는 때리는 손(+1 왼손, -1 오른손)
export const MOVES = {
  jab: (s) => [[0.07, { rot: [0.1, 0.25 * s, 0], hip: [0, -0.08, -0.08] }, 24], [0.1, { hip: [0, -0.06, 0.34], rot: [0.22, -0.75 * s, 0], [s > 0 ? 'gL' : 'gR']: [0.02, 1.58, 1.15] }, 34, 1], [0.12, { hip: [0, -0.06, 0.3], [s > 0 ? 'gL' : 'gR']: [0.02, 1.5, 1.0] }, 20]],
  body: (s) => [[0.1, { rot: [0.3, 0.5 * s, 0.1 * s], hip: [0.1 * s, -0.24, 0], [s > 0 ? 'gL' : 'gR']: [0.35 * s, 1.0, 0.1] }, 24], [0.1, { hip: [0, -0.26, 0.42], rot: [0.35, -0.8 * s, 0], [s > 0 ? 'gL' : 'gR']: [0, 1.12, 1.15] }, 34, 1], [0.14, { hip: [0, -0.2, 0.36] }, 16]],
  upper: (s) => [[0.17, { rot: [0.45, 0.8 * s, 0.1 * s], hip: [0.12 * s, -0.36, 0.05], [s > 0 ? 'gL' : 'gR']: [0.3 * s, 0.85, 0.05] }, 20], [0.12, { hip: [0, 0.03, 0.44], rot: [-0.12, -0.9 * s, 0], [s > 0 ? 'gL' : 'gR']: [0.02, 1.95, 0.85] }, 36, 1], [0.22, { hip: [0, 0.02, 0.38], rot: [-0.2, -0.9 * s, 0], [s > 0 ? 'gL' : 'gR']: [0.02, 2.15, 0.5] }, 14]],
  hook: (s) => [[0.09, { rot: [0.1, 0.9 * s, 0], [s > 0 ? 'gL' : 'gR']: [0.75 * s, 1.55, -0.1] }, 26], [0.12, { hip: [0, -0.06, 0.4], rot: [0.2, -1.0 * s, 0], [s > 0 ? 'gL' : 'gR']: [-0.12 * s, 1.55, 1.0] }, 30, 1], [0.18, { hip: [0, -0.06, 0.3], rot: [0.2, -1.2 * s, 0], [s > 0 ? 'gL' : 'gR']: [-0.5 * s, 1.5, 0.6] }, 14]],
  duck: () => [[0.5, { hip: [0, -0.5, 0.05], rot: [0.55, -0.2, 0], head: [-0.2, 0, 0], gL: [0.14, 1.0, 0.55], gR: [-0.14, 1.0, 0.5] }, 26]],
  dodge: () => [[0.5, { hip: [0.5, -0.14, -0.1], rot: [0.05, -0.5, -0.4], head: [0, 0.2, 0.2] }, 24]],
  guard: () => [[0.55, { hip: [0, -0.16, -0.06], rot: [0.3, 0, 0], head: [0.25, 0, 0], gL: [0.085, 1.3, 0.42], gR: [-0.085, 1.3, 0.42] }, 28]],
  hitHead: (s) => [[0.14, { hip: [0, -0.04, -0.28], rot: [-0.45, 0.6 * s, 0.2 * s], head: [-0.6, 0.7 * s, 0.3 * s], gL: [0.4, 1.35, 0.3], gR: [-0.4, 1.3, 0.25] }, 40], [0.25, { hip: [0, -0.1, -0.2], rot: [-0.1, 0.2 * s, 0] }, 10]],
  hitBody: () => [[0.18, { hip: [0, -0.16, -0.36], rot: [0.75, 0, 0], head: [0.3, 0, 0], gL: [0.1, 1.05, 0.35], gR: [-0.1, 1.05, 0.35] }, 38], [0.3, { hip: [0, -0.14, -0.22], rot: [0.5, 0, 0] }, 9]],
  hitUp: () => [[0.2, { hip: [0, 0.1, -0.38], rot: [-0.7, 0, 0], head: [-0.9, 0, 0], gL: [0.55, 1.5, 0.1], gR: [-0.55, 1.5, 0.1] }, 40], [0.3, { hip: [0, -0.12, -0.2], rot: [-0.15, 0, 0] }, 9]],
  block: () => [[0.16, { hip: [0, -0.08, -0.14], rot: [0.05, 0, 0], gL: [0.08, 1.45, 0.3], gR: [-0.08, 1.45, 0.3] }, 36]],
  flick: (s) => [[0.09, { hip: [0.03 * s, -0.07, 0.12], rot: [0.16, -0.45 * s, 0], [s > 0 ? 'gL' : 'gR']: [0.04 * s, 1.52, 0.8] }, 30], [0.08, { hip: [0, -0.06, 0.05] }, 18]],
  slip: (s) => [[0.2, { hip: [0.2 * s, -0.2, -0.02], rot: [0.22, -0.3, -0.34 * s], head: [0, 0.25, 0.12 * s] }, 24], [0.1, { hip: [0.08 * s, -0.1, 0] }, 14]],
  lean: () => [[0.18, { hip: [0, -0.08, -0.2], rot: [-0.22, -0.3, 0], head: [-0.1, 0.3, 0] }, 24], [0.1, {}, 14]],
  drive: () => [[0.1, { hip: [-0.05, -0.2, 0], rot: [0.3, -0.8, 0], gR: [-0.62, 1.0, 0.0], gL: [0.3, 1.1, 0.4] }, 28], [0.1, { hip: [0, -0.16, 0.12], rot: [0.28, 0.4, 0], gR: [-0.2, 1.2, 0.78] }, 34, 1], [0.2, { hip: [0, -0.14, 0.1], rot: [0.2, 0.75, 0], gR: [0.22, 1.55, 0.55] }, 16]],
  smashP: () => [[0.2, { hip: [-0.05, 0.04, -0.1], rot: [-0.25, -0.95, 0], gR: [-0.5, 1.95, -0.15], gL: [0.25, 1.7, 0.45] }, 24], [0.1, { hip: [0, -0.05, 0.28], rot: [0.5, 0.5, 0], gR: [-0.1, 1.35, 0.85] }, 38, 1], [0.26, { hip: [0, -0.16, 0.2], rot: [0.6, 0.85, 0], gR: [0.3, 0.8, 0.55] }, 18]],
  lobP: () => [[0.14, { hip: [-0.05, -0.34, 0.05], rot: [0.45, -0.4, 0], gR: [-0.35, 0.72, 0.35] }, 26], [0.1, { hip: [0, -0.12, 0.08], rot: [0.05, 0, 0], gR: [-0.25, 1.35, 0.65] }, 30, 1], [0.22, { rot: [-0.1, 0.1, 0], gR: [-0.2, 1.85, 0.45], head: [-0.4, 0, 0] }, 14]],
  taunt: () => [[0.25, { rot: [0, -0.5, 0.1], gL: [0.5, 1.75, 0.3], head: [-0.15, 0.2, 0.2] }, 12], [0.2, { rot: [0, -0.3, -0.1], gL: [0.62, 1.5, 0.35], head: [-0.15, 0.2, -0.2] }, 14], [0.25, { rot: [0, -0.5, 0.1], gL: [0.5, 1.78, 0.3], head: [-0.15, 0.2, 0.2] }, 14]],
};
// 유지되는 자세
const STANCE = {
  idle: {},
  high: { gL: [0.1, 1.56, 0.36], gR: [-0.1, 1.56, 0.33], rot: [0.08, -0.15, 0] },
  low: { gL: [0.12, 1.12, 0.38], gR: [-0.12, 1.12, 0.36], rot: [0.28, -0.15, 0] },
  windHook: { rot: [0, 1.0 * -1, 0.12], hip: [-0.1, -0.12, -0.2], gR: [-0.75, 1.65, -0.25], gL: [0.2, 1.3, 0.45], head: [0, 0.7, 0] },
  windBody: { rot: [0.5, -0.8, -0.15], hip: [-0.05, -0.36, -0.15], gR: [-0.4, 0.85, -0.2], gL: [0.2, 1.3, 0.4], head: [-0.3, 0.6, 0] },
  windStraight: { rot: [-0.12, -0.9, 0], hip: [0, -0.05, -0.38], gR: [-0.32, 1.45, -0.25], gL: [0.1, 1.5, 0.72], head: [0.1, 0.8, 0] },
  cover: { hip: [0, -0.16, -0.06], rot: [0.3, 0, 0], head: [0.25, 0, 0], gL: [0.085, 1.34, 0.4], gR: [-0.085, 1.34, 0.4] },
  ready: { hip: [0, -0.2, 0], rot: [0.36, -0.12, 0], head: [-0.22, 0.1, 0], gL: [0.32, 1.05, 0.36], gR: [-0.34, 1.05, 0.44] },
  win: { rot: [-0.1, 0, 0], hip: [0, 0, 0], gL: [0.42, 2.15, 0.02], gR: [-0.42, 2.15, 0.02], head: [-0.25, 0, 0] },
  pose: { rot: [0.05, 0.35, 0], hip: [0, -0.02, 0], gL: [0.16, 1.22, 0.42], gR: [-0.2, 1.16, 0.36], head: [0.05, -0.3, 0] },
  relax: { rot: [0, 0, 0], hip: [0, -0.01, 0], gL: [0.36, 0.98, 0.1], gR: [-0.36, 0.98, 0.1], head: [0, 0, 0] },
  tired: { rot: [0.45, -0.2, 0], hip: [0, -0.12, 0], gL: [0.2, 1.05, 0.35], gR: [-0.2, 1.0, 0.3], head: [0.15, 0.2, 0] },
};

function shadowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vP=-mv.xyz; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vP; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
      void main(){
        float rim=pow(1.-abs(dot(normalize(vN),normalize(vP))),2.2);
        float glitch=step(.94,h(vec2(floor(vW.y*38.),floor(uTime*9.))));
        float scan=.5+.5*sin(vW.y*160.-uTime*7.);
        vec3 c=vec3(.012,.012,.02)+vec3(1.,.09,.05)*(rim*(1.1+.5*scan)+glitch*.55);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export class Fighter {
  constructor(gltfScene, key, z, facing, world) {
    this.key = key;
    this.c = CHARS[key === 'shadow' ? 'hero' : key];
    this.world = world;
    this.group = new THREE.Group();
    this.group.position.z = this.homeZ = z;
    this.group.rotation.y = facing;
    this.group.scale.setScalar(this.c.s);
    const src = gltfScene.clone(true);
    this.p = {};
    if (key === 'shadow') this.shadowMat = shadowMaterial();
    src.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      if (this.shadowMat) o.material = /eye/.test(o.name) || /eye/.test(o.parent?.name) ? (this.eyeMat ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.5, 0.3) })) : this.shadowMat;
    });
    for (const n of PARTS) { this.p[n] = src.getObjectByName(n); }
    for (const n of PARTS) this.group.add(this.p[n]);
    const f = (n) => this.p.head.getObjectByName(n);
    this.face = { eyes: [f('eyeL'), f('eyeR')], brows: [f('browL'), f('browR')].filter(Boolean), mouth: f('mouth') };
    this.cur = structuredClone(IDLE);
    this.stance = 'idle';
    this.clip = null;
    this.t = Math.random() * 10;
    this.talk = 0;
    this.pain = 0;
    this.recover = 0;
    this.bodies = null;
  }

  play(name, side = 1, onHit) {
    if (this.bodies) { onHit?.(); return; }
    if (this.clip?.onHit) this.clip.onHit(); // 겹친 동작의 타격은 놓치지 않는다
    this.clip = { keys: MOVES[name](side), i: 0, t: 0, onHit };
  }

  // 글자 하나마다 몸이 튀는 스텝. 자세는 곧 제자리로 돌아온다
  nudge(s) {
    if (this.bodies) return;
    const a = Math.sign(s) * Math.min(Math.abs(s), 3), c = this.cur;
    c.hip[0] += a * 0.028; c.hip[1] -= Math.abs(a) * 0.022; c.rot[1] += a * 0.05; c.rot[2] -= a * 0.03; c.gL[1] += a * 0.02; c.gR[1] -= a * 0.02;
    this.t += 0.06;
  }

  update(dt, time) {
    this.t += dt;
    if (this.shadowMat) this.shadowMat.uniforms.uTime.value = time;
    this.updateFace(dt);
    if (this.bodies) return this.syncRagdoll();
    let over = {}, k = 9;
    const c = this.clip;
    if (c) {
      const key = c.keys[c.i];
      over = key[1]; k = key[2];
      c.t += dt;
      if (c.t >= key[0]) {
        c.t = 0; c.i++;
        if (key[3]) { const h = c.onHit; c.onHit = null; h?.(); }
        if (c.i >= c.keys.length && this.clip === c) this.clip = null;
      }
    }
    const st = STANCE[this.stance], a = 1 - Math.exp(-k * dt), bob = Math.sin(this.t * 5.2);
    for (const n in IDLE) {
      const g = over[n] ?? st[n] ?? IDLE[n];
      for (let i = 0; i < 3; i++) this.cur[n][i] += (g[i] - this.cur[n][i]) * a;
    }
    const lively = this.stance === 'relax' ? 0.25 : 1;
    this.solve(bob * lively);
    if (this.stance === 'win') this.group.position.y = Math.abs(Math.sin(this.t * 6)) * 0.16; else this.group.position.y *= 0.8;
    if (this.recover > 0) this.blendRecover(dt);
  }

  solve(bob) {
    const { hip, rot, head, gL, gR } = this.cur, P = this.p, sh = this.c.shoulder;
    const hp = t1.set(hip[0], 0.92 + hip[1] + bob * 0.014, hip[2]).clone();
    const q = P.torso.quaternion.setFromEuler(e1.set(rot[0], rot[1], rot[2] + bob * 0.015, 'YXZ'));
    P.torso.position.copy(hp);
    P.head.position.copy(t1.set(0, 0.64, 0).applyQuaternion(q).add(hp));
    P.head.quaternion.identity().slerp(q, 0.55).multiply(q1.setFromEuler(e1.set(head[0], head[1], head[2])));
    for (const [n, s, g] of [['L', 1, gL], ['R', -1, gR]]) {
      const A = V(s * sh, 0.5, 0).applyQuaternion(q).add(hp);
      const G = V(g[0], g[1] + bob * 0.02 * s, g[2] + hip[2] * 0.5);
      const E = this.ik(A, G, UA, FA, t2.set(s * 0.8, -1, -0.35));
      this.limb(P['upperArm' + n], A, E, t2.set(0, 0, 1));
      this.limb(P['foreArm' + n], E, G, t2.set(0, 1, 0.2));
      P['glove' + n].position.copy(G);
      P['glove' + n].quaternion.copy(P['foreArm' + n].quaternion);
      const H = V(s * 0.09 * Math.min(this.c.bulk, 1.2), -0.04, 0).applyQuaternion(q2.setFromAxisAngle(t2.set(0, 1, 0), rot[1] * 0.5)).add(hp);
      const step = s > 0 ? 0.95 : 0.45;
      const F = V(s * 0.15 * Math.max(1, this.c.bulk) + hip[0] * (s > 0 ? 0.95 : 0.7), 0.07 + Math.max(0, bob * s) * 0.02, s * 0.15 + hip[2] * step);
      const K = this.ik(H, F, TH, SH, t2.set(s * 0.25, 0, 1));
      this.limb(P['thigh' + n], H, K, t2.set(0, 0, 1));
      this.limb(P['shin' + n], K, F, t2.set(0, 0, 1));
      P['foot' + n].position.copy(F);
      P['foot' + n].quaternion.setFromEuler(e1.set(0, s > 0 ? 0.1 : -0.5, 0));
    }
  }

  // 두 뼈 IK. 닿지 않으면 target을 닿는 거리로 당긴다
  ik(a, target, l1, l2, pole) {
    const d = t3.copy(target).sub(a);
    const len = Math.min(Math.max(d.length(), 0.12), l1 + l2 - 0.004);
    d.normalize();
    target.copy(a).addScaledVector(d, len);
    const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const perp = pole.addScaledVector(d, -pole.dot(d)).normalize();
    return V().copy(a).addScaledVector(d, x).addScaledVector(perp, h);
  }

  limb(o, a, b, hint) {
    by.copy(a).sub(b).normalize();
    bz.copy(hint).addScaledVector(by, -hint.dot(by));
    if (bz.lengthSq() < 1e-4) bz.set(1, 0, 0).addScaledVector(by, -by.x);
    bz.normalize();
    bx.crossVectors(by, bz);
    o.position.copy(a);
    o.quaternion.setFromRotationMatrix(m4.makeBasis(bx, by, bz));
  }

  updateFace(dt) {
    this.pain = Math.max(0, this.pain - dt);
    this.talk = Math.max(0, this.talk - dt);
    const blink = this.t % 3.4 < 0.11 ? 0.12 : 1, hurt = this.pain > 0, out = !!this.bodies;
    for (const e of this.face.eyes) if (e) e.scale.y = out || hurt ? 0.22 : blink;
    this.face.brows.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * (hurt || out ? -0.75 : 0.1); });
    const m = this.face.mouth;
    if (m) m.scale.set(hurt ? 0.8 : 1, out || hurt ? 2.6 : this.talk > 0 ? 1 + 1.6 * Math.abs(Math.sin(this.t * 17)) : 0.8, 1);
  }

  worldPos(part, out = V()) { return this.p[part].getWorldPosition(out); }

  ragdoll(vel, spin = 4) {
    if (this.bodies) return;
    this.clip = null;
    this.group.updateMatrixWorld(true);
    const s = this.c.s, w = this.world, B = {}, GROUP = (0x0002 << 16) | 0x0005;
    const make = (n, col, damp = 1) => {
      const p = this.p[n].getWorldPosition(V()), q = this.p[n].getWorldQuaternion(new THREE.Quaternion());
      const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q).setLinvel(vel.x, vel.y, vel.z).setAngvel({ x: -spin * Math.sign(vel.z || 1) * -1, y: (Math.random() - 0.5) * spin, z: (Math.random() - 0.5) * spin }).setAngularDamping(damp).setLinearDamping(0.12).setCcdEnabled(true));
      col.forEach((c) => w.createCollider(c.setCollisionGroups(GROUP).setFriction(0.8).setRestitution(0.35).setDensity(80), b));
      B[n] = b;
    };
    const cap = (l, r) => RAPIER.ColliderDesc.capsule((l / 2 - r * 0.6) * s, r * s).setTranslation(0, (-l / 2) * s, 0);
    const bl = this.c.bulk;
    make('torso', [RAPIER.ColliderDesc.capsule(0.16 * s, 0.15 * s * bl).setTranslation(0, 0.24 * s, 0)], 1.4);
    make('head', [RAPIER.ColliderDesc.ball(0.19 * s).setTranslation(0, 0.2 * s, 0)], 2);
    for (const n of ['L', 'R']) {
      make('upperArm' + n, [cap(UA, 0.05)]);
      make('foreArm' + n, [cap(FA, 0.045), RAPIER.ColliderDesc.ball(0.1 * s).setTranslation(0, -(FA + 0.12) * s, 0)]);
      make('thigh' + n, [cap(TH, 0.07)]);
      make('shin' + n, [cap(SH, 0.055), RAPIER.ColliderDesc.ball(0.07 * s).setTranslation(0, -SH * s, 0.05 * s)]);
    }
    const J = (a, b, pa, pb) => w.createImpulseJoint(RAPIER.JointData.spherical({ x: pa[0] * s, y: pa[1] * s, z: pa[2] * s }, { x: pb[0] * s, y: pb[1] * s, z: pb[2] * s }), B[a], B[b], true);
    J('torso', 'head', [0, 0.64, 0], [0, 0, 0]);
    for (const [n, d] of [['L', 1], ['R', -1]]) {
      J('torso', 'upperArm' + n, [d * this.c.shoulder, 0.5, 0], [0, 0, 0]);
      J('upperArm' + n, 'foreArm' + n, [0, -UA, 0], [0, 0, 0]);
      J('torso', 'thigh' + n, [d * 0.09, -0.04, 0], [0, 0, 0]);
      J('thigh' + n, 'shin' + n, [0, -TH, 0], [0, 0, 0]);
    }
    this.bodies = B;
  }

  syncRagdoll() {
    const inv = q1.copy(this.group.quaternion).invert();
    for (const n in this.bodies) {
      const b = this.bodies[n], o = this.p[n];
      o.position.copy(b.translation()).sub(this.group.position).applyQuaternion(inv).divideScalar(this.c.s);
      o.quaternion.copy(b.rotation()).premultiply(inv);
    }
    for (const n of ['L', 'R']) {
      const f = this.p['foreArm' + n], g = this.p['glove' + n], sh = this.p['shin' + n], ft = this.p['foot' + n];
      g.position.copy(t1.set(0, -FA, 0).applyQuaternion(f.quaternion).add(f.position)); g.quaternion.copy(f.quaternion);
      ft.position.copy(t1.set(0, -SH, 0).applyQuaternion(sh.quaternion).add(sh.position)); ft.quaternion.copy(sh.quaternion);
    }
  }

  standUp() {
    if (!this.bodies) return;
    this.syncRagdoll();
    this.from = PARTS.map((n) => [this.p[n].position.clone(), this.p[n].quaternion.clone()]);
    for (const n in this.bodies) this.world.removeRigidBody(this.bodies[n]);
    this.bodies = null;
    this.recover = 1;
  }

  blendRecover(dt) {
    this.recover = Math.max(0, this.recover - dt / 0.8);
    const k = this.recover * this.recover * (3 - 2 * this.recover);
    PARTS.forEach((n, i) => { this.p[n].position.lerp(this.from[i][0], k); this.p[n].quaternion.slerp(this.from[i][1], k); });
  }

  dispose(scene) {
    if (this.bodies) for (const n in this.bodies) this.world.removeRigidBody(this.bodies[n]);
    this.bodies = null;
    scene.remove(this.group);
    // 그림자 상대만 재질을 따로 만든다. 다른 상대는 모델의 재질을 같이 쓰므로 버리지 않는다
    this.shadowMat?.dispose(); this.eyeMat?.dispose();
  }
}
