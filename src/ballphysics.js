// 탁구공 물리. 공만을 위한 별도의 Rapier 세계에서 중력, 공기 저항, 회전(마그누스 힘), 탁구대의 튕김과 마찰을 계산한다.
export const R = 0.04, TABLE = 0.76, NET = 0.9125, DT = 1 / 240;
const DRAG = 0.12, MAGNUS = 0.006;
// t1: 첫 바운드까지 걸리는 시간, spin: 전진 회전(초당 라디안), land: 떨어뜨릴 깊이, reach: 받는 사람이 서는 깊이
const SHOT = { serve: { t1: 0.46, spin: 20, land: 0.85, reach: 1.85 }, hit: { t1: 0.42, spin: 70, land: 0.95, reach: 1.95 }, smash: { t1: 0.2, spin: 40, land: 0.8, reach: 2.75 } };

export function createBallPhysics(RAPIER) {
  const w = new RAPIER.World({ x: 0, y: -9.8, z: 0 }); w.timestep = DT;
  const C = RAPIER.ColliderDesc, solid = (d, x, y, z, e, f) => w.createCollider(d.setTranslation(x, y, z).setRestitution(e).setFriction(f));
  solid(C.cuboid(0.7625, 0.02, 1.37), 0, TABLE - 0.02, 0, 0.93, 0.35);
  const net = solid(C.cuboid(0.915, 0.076, 0.006), 0, TABLE + 0.076, 0, 0.1, 0.6);
  solid(C.cuboid(3.6, 0.5, 4.8), 0, -0.5, 0, 0.78, 0.5);
  for (const s of [-1, 1]) { solid(C.cuboid(0.05, 0.36, 4.8), s * 3.62, 0.36, 0, 0.5, 0.4); solid(C.cuboid(3.6, 0.36, 0.05), 0, 0.36, s * 4.82, 0.5, 0.4); }
  const head = solid(C.ball(0.21), 0, -9, 0, 0.8, 0.4), chest = solid(C.capsule(0.22, 0.2), 0, -9, 0, 0.35, 0.5);
  const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setCanSleep(false));
  w.createCollider(C.ball(R).setRestitution(0.93).setFriction(0.35).setDensity(400), b);

  function put(p, v, a) { b.setTranslation(p, true); b.setLinvel(v, true); b.setAngvel(a, true); }
  function step() {
    const v = b.linvel(), a = b.angvel(), d = 1 - DRAG * Math.hypot(v.x, v.y, v.z) * DT, m = MAGNUS * DT;
    b.setLinvel({ x: v.x * d + (a.y * v.z - a.z * v.y) * m, y: v.y * d + (a.z * v.x - a.x * v.z) * m, z: v.z * d + (a.x * v.y - a.y * v.x) * m }, true);
    w.step();
  }
  // 한 번 날려 보고 궤적을 기록한다
  function run(from, v, a, side, reach) {
    put(from, v, a);
    const path = [], out = { path, land: null, bounce: 0, ok: false, why: 'time' };
    let last = from.z, vy = v.y;
    for (let i = 0; i < 700; i++) {
      step(); const p = b.translation(), u = b.linvel(), q = b.rotation();
      path.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w);
      if (last * p.z <= 0 && !out.land) { if (p.y < NET + R + 0.015) { out.why = 'net'; out.dy = NET - p.y; return out; } }
      last = p.z;
      if (vy < -0.3 && u.y > 0) { // 튕겼다
        if (p.y > TABLE + 0.2 || p.y < TABLE - 0.1) { out.why = 'out'; out.land ??= { x: p.x, z: p.z }; return out; }
        if (out.land) { out.why = 'double'; return out; }
        out.land = { x: p.x, z: p.z }; out.bounce = i;
      }
      vy = u.y; const z = p.z * side;
      if (out.land && z > 1.5 && (z >= reach || (u.y < 0 && p.y < 1.0))) { out.ok = p.y > 0.8 && p.y < 1.75; out.why = 'height'; return out; }
      if (p.y < 0.2) { out.why = 'floor'; return out; }
    }
    return out;
  }
  // 첫 바운드까지는 아무것에도 안 닿으므로 엔진 없이 같은 식으로 계산한다. 조준은 이걸로 하고 엔진은 확정된 공에만 쓴다
  function fly(f, v0, a) {
    let { x, y, z } = f, vx = v0.x, vy = v0.y, vz = v0.z, clear = true; const m = MAGNUS * DT;
    for (let i = 0; i < 500; i++) {
      const d = 1 - DRAG * Math.hypot(vx, vy, vz) * DT, ny = vy * d - a.x * vz * m - 9.8 * DT, nz = vz * d + a.x * vy * m; // 회전은 x축뿐이다
      vx *= d; vy = ny; vz = nz; const oz = z; x += vx * DT; y += vy * DT; z += vz * DT;
      if ((oz * z <= 0 || Math.abs(z) < R + 0.02) && y < NET + R + 0.03) clear = false;
      if (vy < 0 && y <= TABLE + R) return { x, z, clear };
    }
    return null;
  }
  // 원하는 자리에 튕기도록 처음 속도를 맞춘다. 네트에 걸리면 더 높이 띄운다
  function solve(from, side, kind, x) {
    const S = SHOT[kind], a = { x: side * S.spin, y: 0, z: 0 }; let t = S.t1, land = S.land, r = null, vEnd = null;
    for (let tries = 0; tries < 40; tries++) {
      const goal = { x: x * 0.8, z: side * land }, v = { x: (goal.x - from.x) / t, y: (TABLE + R - from.y + 4.9 * t * t) / t, z: (goal.z - from.z) / t };
      let hit = null;
      for (let n = 0; n < 8; n++) {
        hit = fly(from, v, a); if (!hit) break;
        const ex = goal.x - hit.x, ez = goal.z - hit.z; if (Math.hypot(ex, ez) < 0.02) break;
        v.x += ex / t; v.z += ez / t;
      }
      if (!hit?.clear && tries < 39) { t *= 1.06; continue; }
      r = run(from, v, a, side, S.reach);
      if (r.ok) break;
      if (r.why === 'double') land = Math.min(1.2, land + 0.08); else if (r.why === 'height') t *= 1.06; else t *= 1.09;
    }
    r.time = (r.path.length / 7) * DT; r.kind = kind; vEnd = b.linvel(); r.vel = { ...vEnd }; r.spin = { ...b.angvel() };
    const n = r.path.length - 7; r.end = { x: r.path[n], y: r.path[n + 1], z: r.path[n + 2] };
    return r;
  }
  function sample(r, time, pos, quat) {
    const n = r.path.length / 7, f = Math.min(Math.max(time / DT - 1, 0), n - 1), i = Math.floor(f), j = Math.min(i + 1, n - 1), u = f - i, P = r.path;
    pos.set(P[i * 7] + (P[j * 7] - P[i * 7]) * u, P[i * 7 + 1] + (P[j * 7 + 1] - P[i * 7 + 1]) * u, P[i * 7 + 2] + (P[j * 7 + 2] - P[i * 7 + 2]) * u);
    quat.set(P[i * 7 + 3], P[i * 7 + 4], P[i * 7 + 5], P[i * 7 + 6]);
  }
  // 못 받은 공: 여기서부터는 실시간으로 계산해 몸, 탁구대, 바닥에 부딪힌다
  let acc = 0;
  function live(p, v, a, body) {
    acc = 0; put(p, v, a);
    if (body) { head.setTranslation(body.head); chest.setTranslation(body.chest); } else { head.setTranslation({ x: 0, y: -9, z: 0 }); chest.setTranslation({ x: 0, y: -9, z: 0 }); }
  }
  function advance(dt, pos, quat) {
    let hit = 0; acc += Math.min(dt, 0.05);
    for (; acc >= DT; acc -= DT) { const v = b.linvel(); step(); const u = b.linvel(); hit = Math.max(hit, Math.hypot(u.x - v.x, u.y - v.y, u.z - v.z) - 0.3); }
    pos.copy(b.translation()); quat.copy(b.rotation()); return hit;
  }
  return { solve, sample, live, advance, net, free: () => w.free() };
}
