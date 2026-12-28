import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const FINAL = {
  uniforms: { tDiffuse: { value: null }, uHit: { value: 0 }, uSlow: { value: 0 }, uHurt: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uHit,uSlow,uHurt,uFlash,uTime; varying vec2 vUv;
    void main(){
      vec2 d=vUv-.5; float r=dot(d,d);
      vec2 o=d*(uHit*.035+uSlow*.012)*(.3+r*2.);
      vec3 c=vec3(texture2D(tDiffuse,vUv-o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv+o).b);
      float g=dot(c,vec3(.299,.587,.114));
      c=mix(c,mix(vec3(g),c,.35)*1.08,uSlow*.8);
      c*=1.-r*(1.05+uSlow*.7);
      c=mix(c,vec3(.75,.03,.02),clamp(uHurt*r*2.6,0.,.75));
      c=mix(c,vec3(1.,.96,.9),clamp(uFlash,0.,.6));
      c+=(fract(sin(dot(vUv+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;
      gl_FragColor=vec4(c,1.);
    }`,
};

// onLoad(0~1): 받은 만큼 알려 준다, phone: 가벼운 화면으로 시작한다
export async function createStage({ onLoad = () => {}, phone = false } = {}) {
  let got = 0; const ALL = 15, step = (p) => p.then((v) => { onLoad(++got / ALL); return v; });
  await step(RAPIER.init());
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#07070b');
  scene.fog = new THREE.FogExp2('#0a0910', 0.042);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80);

  const gl = new GLTFLoader(), names = ['hero', 'egg', 'boss', 'spoiler', 'bot', 'arena', 'keycap', 'pong', 'paddle'], models = {};
  const tl = new THREE.TextureLoader();
  const tex = async (path, rep) => { const t = await step(tl.loadAsync(`./textures/${path}.jpg`)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; return t; };
  const [hdr, weave, map, normalMap, roughnessMap] = await Promise.all([
    step(new HDRLoader().loadAsync('./hdri/gym_01_1k.hdr')), tex('cotton_jersey/nor', 7), ...['diff', 'nor', 'arm'].map((n) => tex(`concrete_floor_02/${n}`, 12)),
    ...names.map(async (n) => { models[n] = (await step(gl.loadAsync(`./models/${n}.glb`))).scene; }),
  ]);
  map.colorSpace = THREE.SRGBColorSpace;
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = hdr;
  scene.environmentIntensity = 0.32;

  // 링
  const arena = models.arena;
  arena.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = o.name !== 'truss' && !/^truss/.test(o.parent?.name ?? ''); } });
  scene.add(arena);
  const ringParts = ['mat', 'apron', 'posts', 'ropes', 'stairs'].map((n) => arena.getObjectByName(n)).filter(Boolean), pong = models.pong;
  pong.traverse((o) => { if (o.isMesh) o.receiveShadow = o.castShadow = true; }); pong.visible = false; scene.add(pong);
  const logo = document.createElement('canvas');
  logo.width = logo.height = 1024;
  const g = logo.getContext('2d');
  await document.fonts.load('200px "Black Han Sans"', '맞짱타자');
  g.fillStyle = '#b4b8c0'; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = '#d9252f'; g.lineWidth = 18; g.beginPath(); g.arc(512, 512, 440, 0, 7); g.stroke();
  g.fillStyle = '#17181d'; g.textAlign = 'center'; g.font = '290px "Black Han Sans"'; g.fillText('맞짱', 512, 500); g.fillText('타자', 512, 770);
  const lt = new THREE.CanvasTexture(logo); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8;
  const canvas = new THREE.Mesh(new THREE.CircleGeometry(2.9, 64).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ map: lt, normalMap: weave, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.92 }));
  canvas.position.y = 0.004; canvas.receiveShadow = true; scene.add(canvas); ringParts.push(canvas);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, color: '#565a66' }));
  floor.position.y = -1; floor.receiveShadow = true; scene.add(floor);

  // 조명
  const key = new THREE.SpotLight('#fff0dc', 150, 16, 0.62, 0.55, 2);
  key.position.set(1.6, 7, 2.6); key.target.position.set(0, 0.6, 0); key.castShadow = true;
  key.shadow.mapSize.setScalar(phone ? 512 : 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  scene.add(key, key.target);
  const rimA = new THREE.SpotLight('#ff4a3a', 150, 14, 0.8, 0.8, 2), rimB = new THREE.SpotLight('#4a7cff', 170, 14, 0.8, 0.8, 2);
  rimA.position.set(-4.5, 3.6, -4); rimB.position.set(4.6, 3.4, -4.4);
  for (const l of [rimA, rimB]) { l.target.position.set(0, 1.1, 0); scene.add(l, l.target); }
  scene.add(new THREE.HemisphereLight('#9fb0e0', '#4a3028', 0.8));

  const front = new THREE.SpotLight('#ffe2c8', 45, 9, 0.7, 0.9, 2);
  front.position.set(2.6, 2.4, -2.6); front.target.position.set(0, 1.2, 0.64); scene.add(front, front.target);

  // 빛기둥 (GLSL)
  const coneMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){ vUv=uv; vec4 m=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vP=-m.xyz; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
      void main(){ float e=pow(clamp(abs(dot(normalize(vN),normalize(vP+1e-5))),0.,1.),2.5); float d=.8+.2*sin(vUv.x*40.+uTime*.6+vUv.y*7.); gl_FragColor=vec4(vec3(1.,.9,.75)*e*pow(clamp(vUv.y,0.,1.),1.6)*.085*d,1.); }`,
  });
  for (const x of [-2.4, 0, 2.4]) for (const z of [-3.4, 3.4]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1.5, 5, 24, 1, true).translate(0, -2.5, 0), coneMat);
    c.position.set(x, 4.85, z * 0.95); c.rotation.x = z > 0 ? 0.42 : -0.42; scene.add(c);
  }

  // 관중: 한 번에 그리고 정점 셰이더에서 뛰게 한다
  const uHype = { value: 0.2 }, uTime = { value: 0 };
  const N = 420, body = new THREE.CapsuleGeometry(0.2, 0.42, 3, 8), head = new THREE.SphereGeometry(0.15, 10, 8).translate(0, 0.52, 0);
  const mkCrowd = (geo, colors) => {
    const mt = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    mt.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uHype, uCT: uTime });
      s.vertexShader = 'uniform float uHype; uniform float uCT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph=fract(sin(float(gl_InstanceID)*12.9898)*43758.5)*6.283;
        transformed.y+=abs(sin(uCT*(3.+uHype*5.)+ph))*(.02+uHype*.26); transformed.x+=sin(uCT*2.+ph)*.03;`);
    };
    const m = new THREE.InstancedMesh(geo, mt, N), d = new THREE.Object3D(), col = new THREE.Color();
    m.frustumCulled = false;
    for (let i = 0; i < N; i++) {
      const row = i % 5, a = (i / N) * Math.PI * 2 * 5 + row * 0.13, r = 6 + row * 1.05;
      const sq = Math.min(1.25, 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))));
      d.position.set(Math.cos(a) * r * sq, -0.45 + row * 0.36, Math.sin(a) * r * sq);
      d.rotation.y = Math.atan2(-d.position.x, -d.position.z); d.scale.setScalar(0.9 + ((i * 37) % 10) / 40); d.updateMatrix();
      m.setMatrixAt(i, d.matrix); m.setColorAt(i, col.set(colors[(i * 7) % colors.length]));
    }
    scene.add(m);
  };
  mkCrowd(body, ['#3a3f52', '#5a2f34', '#2f4a5a', '#4a4a4a', '#5c4a2c', '#2e2e40', '#6a6a72']);
  mkCrowd(head, ['#d8a384', '#b57a58', '#e8bfa0', '#8a5a40']);
  mkCrowd(new THREE.SphereGeometry(0.168, 10, 6, 0, 6.283, 0, 1.75).rotateX(-0.45).translate(0, 0.545, -0.012), ['#17130f', '#2b1c12', '#4a2f1c', '#121218', '#7a1f28', '#20304a', '#8a8a90']);
  // 카메라 플래시
  const fg = new THREE.BufferGeometry(), fp = [], fs = [];
  for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, r = 7 + Math.random() * 5; fp.push(Math.cos(a) * r, 0.2 + (r - 6) * 0.4, Math.sin(a) * r); fs.push(Math.random()); }
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('aS', new THREE.Float32BufferAttribute(fs, 1));
  const flash = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uHype },
    vertexShader: `attribute float aS; uniform float uTime,uHype; varying float vA; void main(){ float t=floor(uTime*7.+aS*7.); float h=fract(sin(t*.37+aS*917.)*43758.5); vA=step(1.-.012-uHype*.09,h)*(1.-fract(uTime*7.+aS*7.)); vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=vA*330./-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.97,.9)*vA*pow(max(0.,1.-d*2.),2.5)*3.,1.); }` }));
  flash.frustumCulled = false; scene.add(flash);

  // 물리: 바닥, 링 밖 바닥, 탄성 있는 로프
  const world = new RAPIER.World({ x: 0, y: -9.8, z: 0 });
  const wall = (x, y, z, px, py, pz, rest, gr) => world.createCollider(RAPIER.ColliderDesc.cuboid(x, y, z).setTranslation(px, py, pz).setRestitution(rest).setFriction(0.9).setCollisionGroups(gr));
  const ST = (0x0001 << 16) | 0xffff;
  const ringWalls = [wall(3.65, 0.5, 3.65, 0, -0.5, 0, 0.35, ST)];
  wall(30, 0.5, 30, 0, -1.5, 0, 0.2, ST);
  for (const s of [-1, 1]) ringWalls.push(wall(0.08, 0.66, 3.2, s * 3.18, 0.66, 0, 1.1, ST), wall(3.2, 0.66, 0.08, 0, 0.66, s * 3.18, 1.1, ST));
  const pongWalls = [wall(3.6, 0.5, 4.8, 0, -0.5, 0, 0.35, ST), wall(0.76, 0.03, 1.37, 0, 0.74, 0, 0.5, ST)];
  for (const s of [-1, 1]) pongWalls.push(wall(0.05, 0.36, 4.8, s * 3.62, 0.36, 0, 0.5, ST), wall(3.6, 0.36, 0.05, 0, 0.36, s * 4.82, 0.5, ST));
  // 테마에 맞는 경기장만 보이고 부딪히게 한다
  function setTheme(name) {
    const p = name === 'pong';
    ringParts.forEach((o) => { o.visible = !p; }); pong.visible = p;
    ringWalls.forEach((c) => c.setEnabled(!p)); pongWalls.forEach((c) => c.setEnabled(p));
    key.angle = p ? 0.78 : 0.62; key.intensity = p ? 190 : 150;
  }
  setTheme('boxing');

  // 글자 키캡: 맞는 순간 문장이 부서져 쏟아진다
  // 글자 그림은 최근에 쓴 GLYPHS개만 남긴다. 판을 거듭해도 그래픽 메모리가 계속 늘지 않게 오래된 것부터 버린다
  const capSrc = models.keycap.getObjectByProperty('isMesh', true), CAP = 0.2, POOL = 56, GLYPHS = 160, caps = [], glyphs = new Map();
  const glyph = (ch, red) => {
    const id = ch + (red ? 1 : 0), had = glyphs.get(id);
    if (had) { glyphs.delete(id); glyphs.set(id, had); return had; }
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = red ? '#e02430' : '#f4f1ea'; x.fillRect(0, 0, 128, 128); x.fillStyle = red ? '#ffffff' : '#17181d'; x.font = '96px "Black Han Sans"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 });
    glyphs.set(id, m);
    for (const [k, g] of glyphs) { if (glyphs.size <= GLYPHS) break; if (g === m || caps.some((c) => c.face.material === g)) continue; glyphs.delete(k); g.map.dispose(); g.dispose(); }
    return m;
  };
  const plate = () => new THREE.PlaneGeometry(0.62, 0.62);
  const top = mergeGeometries([plate().rotateX(-Math.PI / 2).translate(0, 0.425, -0.03), plate().rotateX(-0.12).translate(0, -0.02, 0.485), plate().rotateX(-0.2).rotateY(Math.PI).translate(0, -0.02, -0.5), plate().rotateX(-0.16).rotateY(Math.PI / 2).translate(0.49, -0.02, 0), plate().rotateX(-0.16).rotateY(-Math.PI / 2).translate(-0.49, -0.02, 0)]);
  const capMats = [capSrc.material, Object.assign(capSrc.material.clone(), { color: new THREE.Color('#e02430') })];
  for (let i = 0; i < POOL; i++) {
    const m = new THREE.Mesh(capSrc.geometry, capMats[0]); m.castShadow = true; m.scale.setScalar(CAP); m.visible = false;
    const face = new THREE.Mesh(top, capMats[0]); m.add(face); scene.add(m);
    const b = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, -20 - i, 0).setEnabled(false).setAngularDamping(0.4));
    world.createCollider(RAPIER.ColliderDesc.cuboid(CAP * 0.46, CAP * 0.44, CAP * 0.46).setRestitution(0.4).setFriction(0.7).setDensity(30).setCollisionGroups((0x0004 << 16) | 0x0007), b);
    caps.push({ m, b, face, life: 0 });
  }
  let capI = 0;
  function burst(text, pos, dir, power, red) {
    for (const ch of [...text].filter((c) => c !== ' ')) {
      const c = caps[capI++ % POOL], r = () => Math.random() - 0.5;
      c.life = 7; c.m.visible = true; c.m.material = capMats[red ? 1 : 0]; c.face.material = glyph(ch, red); c.b.setEnabled(true);
      c.b.setTranslation({ x: pos.x + r() * 0.35, y: Math.max(0.2, pos.y + r() * 0.35), z: pos.z + r() * 0.35 }, true);
      c.b.setRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2 + r(), r() * 3, r())), true);
      c.b.setLinvel({ x: dir.x * power * 0.5 + r() * power, y: 1.5 + Math.random() * power * 0.8, z: dir.z * power * 0.6 + r() * power }, true);
      c.b.setAngvel({ x: r() * 18, y: r() * 18, z: r() * 18 }, true);
    }
  }

  // 충격파
  const waves = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 1 }, c: { value: new THREE.Color() } },
      vertexShader: `varying vec2 v; void main(){ v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float t; uniform vec3 c; varying vec2 v; void main(){ float r=length(v)*2.,a=atan(v.y,v.x); float ring=smoothstep(.12,0.,abs(r-t))*(1.-t); float ray=pow(.5+.5*sin(a*13.+sin(a*5.)*2.),9.)*smoothstep(t*1.1,t*.35,r)*smoothstep(0.,.12,r)*(1.-t)*1.2; float core=smoothstep(.32*(1.-t),0.,r)*(1.-t); gl_FragColor=vec4((c*(ring+ray)*1.1+vec3(1.,.9,.8)*core*.9),1.); }` }));
    m.visible = false; m.renderOrder = 5; scene.add(m); return m;
  });
  let wi = 0;
  function wave(pos, size, color) { const w = waves[wi++ % 4]; w.position.copy(pos); w.scale.setScalar(size); w.material.uniforms.t.value = 0; w.material.uniforms.c.value.set(color); w.visible = true; }

  // 불꽃: 맞은 자리에서 튀는 점
  const SN = 90, sp = new Float32Array(SN * 3), sl = new Float32Array(SN), sv = Array.from({ length: SN }, () => [0, 0, 0]), sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aL', new THREE.BufferAttribute(sl, 1));
  const spark = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aL; varying float vL; void main(){ vL=aL; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=aL*70./-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying float vL; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(vec3(1.,.25,.12),vec3(1.,.95,.85),vL)*pow(max(0.,1.-d),1.5)*3.*step(.01,vL),1.); }` }));
  spark.frustumCulled = false; scene.add(spark);
  let si = 0;
  function sparks(pos, dir, n, power) {
    for (; n > 0; n--) { const i = si++ % SN, r = () => Math.random() - 0.5; sp.set([pos.x, pos.y, pos.z], i * 3); sl[i] = 0.6 + Math.random() * 0.4; sv[i] = [dir.x * power + r() * power * 1.6, 1 + Math.random() * power * 0.8, dir.z * power + r() * power * 1.6]; }
  }
  function moveSparks(dt) {
    let on = false;
    for (let i = 0; i < SN; i++) if (sl[i] > 0) { on = true; sl[i] = Math.max(0, sl[i] - dt * 2.2); sv[i][1] -= 9 * dt; for (let k = 0; k < 3; k++) sp[i * 3 + k] += sv[i][k] * dt; }
    if (on) sg.attributes.position.needsUpdate = sg.attributes.aL.needsUpdate = true;
  }

  // 경기 중에 처음 쓰는 재료 때문에 멈칫하지 않도록 미리 준비한다
  function warm() {
    const on = [caps[0].m, caps[1].m, ...waves]; caps[0].face.material = glyph('말', false); caps[1].face.material = glyph('말', true); caps[1].m.material = capMats[1];
    const all = [...on, caps[0].face, caps[1].face]; on.forEach((m) => { m.visible = true; }); all.forEach((m) => { m.frustumCulled = false; }); comp.render(); on.forEach((m) => { m.visible = false; }); all.forEach((m) => { m.frustumCulled = true; });
  }

  // 후처리
  // 휴대폰은 다중 샘플(MSAA)을 끈다. 합성기의 두 화면 모두 매 프레임 풀어 써야 해서 안드로이드에서 무겁다
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: phone ? 0 : 2 });
  const comp = new EffectComposer(renderer, rt);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.45, 1.0), final = new ShaderPass(FINAL);
  comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); comp.addPass(new OutputPass()); comp.addPass(final);
  // 화면 크기와 상관없이 그리는 점의 수를 맞춘다
  const TOP = phone ? 0.8e6 : 2.1e6, LOW = phone ? 0.35e6 : 0.9e6;
  let budget = TOP, ratio = 1;
  // 자판과 카드에 가려지지 않는 자리(위 top, 아래 bottom을 뺀 나머지)의 가운데에 장면을 둔다
  const ins = { top: 0, bottom: 0 }, goal = { top: 0, bottom: 0 };
  function inset(top, bottom, now) { goal.top = top; goal.bottom = bottom; if (now) { Object.assign(ins, goal); view(); } }
  function view() { const w = innerWidth, h = innerHeight, f = Math.max(120, h - ins.top - ins.bottom); camera.aspect = w / f; if (ins.top + ins.bottom > 1) camera.setViewOffset(w, f, 0, -ins.top, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); }
  function resize() {
    ratio = Math.min(devicePixelRatio, phone ? 1.5 : 3, Math.sqrt(budget / Math.max(1, innerWidth * innerHeight)));
    renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight); comp.setPixelRatio(ratio); comp.setSize(innerWidth, innerHeight);
    const b = phone ? 0.3 : 0.5; bloom.setSize(innerWidth * ratio * b, innerHeight * ratio * b); // 번짐은 휴대폰에서 더 작게 그린다
    view();
  }
  addEventListener('resize', resize); resize();

  const fx = { shake: 0, hit: 0, slow: 0, hurt: 0, hype: 0.2, punch: 0, flash: 0, calm: false };
  const cam = { pos: new THREE.Vector3(6, 3, 6), look: new THREE.Vector3(0, 1, 0), p: new THREE.Vector3(6, 3, 6), l: new THREE.Vector3(0, 1, 0), fov: 40, speed: 4 };
  // 느리면 점의 수를 줄이고, 줄여도 안 빨라지면(배터리 절약 등) 되돌린 뒤 그대로 둔다
  let acc = 0, frames = 0, spent = 0, before = 0, locked = false, easy = 0;
  function tuneQ(real) {
    if (real > 0.2 || !real) return; frames++; spent += real; if (frames < 90) return;
    const avg = spent / frames; frames = spent = 0;
    if (before) { if (avg > before * 0.92) { budget = Math.min(TOP, budget / 0.7); locked = true; resize(); } before = 0; return; }
    if (avg > 1 / 44) { easy = 0; if (!locked && budget > LOW) { before = avg; budget = Math.max(LOW, budget * 0.7); resize(); } } else if (avg < 1 / 56 && budget < TOP && ++easy >= 6) { easy = 0; budget = Math.min(TOP, budget * 1.2); resize(); }
  }
  function update(dt, real, time) {
    uTime.value = time; coneMat.uniforms.uTime.value = time;
    fx.shake *= Math.exp(-6 * real); fx.hit *= Math.exp(-7 * real); fx.hurt *= Math.exp(-1.6 * real); fx.punch *= Math.exp(-9 * real); fx.flash *= Math.exp(-14 * real); moveSparks(Math.max(dt, Math.min(real, 0.05) * 0.5)); fx.hype += (0.15 - fx.hype) * (1 - Math.exp(-0.7 * real));
    uHype.value = Math.min(fx.hype, 1);
    acc = Math.min(acc + dt, 0.08);
    for (; acc >= 1 / 120; acc -= 1 / 120) { world.timestep = 1 / 120; world.step(); }
    for (const c of caps) if (c.life > 0) {
      c.life -= dt; c.m.position.copy(c.b.translation()); c.m.quaternion.copy(c.b.rotation()); c.m.scale.setScalar(CAP * Math.min(1, c.life * 2));
      if (c.life <= 0) { c.m.visible = false; c.b.setEnabled(false); }
    }
    for (const w of waves) if (w.visible) { const u = w.material.uniforms.t; u.value += Math.max(dt, Math.min(real, 0.05) * 0.8) * 2.8; w.quaternion.copy(camera.quaternion); if (u.value >= 1) w.visible = false; }
    const k = 1 - Math.exp(-cam.speed * real);
    cam.p.lerp(cam.pos, k); cam.l.lerp(cam.look, k);
    if (Math.abs(ins.top - goal.top) + Math.abs(ins.bottom - goal.bottom) > 0.5) { ins.top += (goal.top - ins.top) * k; ins.bottom += (goal.bottom - ins.bottom) * k; view(); }
    const m = fx.calm ? 0.15 : 1, s = fx.shake * m, n = (f) => Math.sin(time * f) * Math.sin(time * f * 1.7 + 1);
    camera.position.copy(cam.p).lerp(cam.l, fx.punch * m * 0.14).add({ x: n(47) * s * 0.12, y: n(53) * s * 0.12, z: 0 }); camera.lookAt(cam.l); camera.rotateZ(n(41) * s * 0.03);
    const fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov - fx.hit * 4 * m) / 2) * THREE.MathUtils.clamp(1.35 / camera.aspect, 1, 1.7)));
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov += (fov - camera.fov) * Math.min(1, k * 2); camera.updateProjectionMatrix(); }
    const u = final.uniforms; u.uHit.value = fx.hit; u.uSlow.value += (fx.slow - u.uSlow.value) * 0.15; u.uHurt.value = fx.hurt; u.uFlash.value = fx.flash * m; u.uTime.value = time % 10;
    comp.render();
    tuneQ(real);
  }
  // 지금 화면을 그림으로 (결과 나누기용)
  function photo() { comp.render(); const c = document.createElement('canvas'), k = Math.min(1, 1400 / Math.max(renderer.domElement.width, 1)); c.width = renderer.domElement.width * k; c.height = renderer.domElement.height * k; c.getContext('2d').drawImage(renderer.domElement, 0, 0, c.width, c.height); return c; }
  return { inset, sparks, photo, get budget() { return budget; }, setTheme, renderer, scene, camera, world, models, fx, cam, burst, wave, warm, update, rimA, get ratio() { return ratio; } };
}
