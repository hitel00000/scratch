import { oth } from '../util.js';

/* ───────── 보간 ───────── */
export const EASE = {
  io: u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
  out: u => 1 - Math.pow(1 - u, 4),
};
export function mix(a, b, u, seg) {
  const L = (x, y) => x + (y - x) * u;
  const P = { th: L(a.th, b.th), twist: L(a.twist, b.twist), look: L(a.look || 0, b.look || 0), open: L(a.open || 0, b.open || 0), kw: { L: L(a.kw.L, b.kw.L), R: L(a.kw.R, b.kw.R) },
    pel: { x: L(a.pel.x, b.pel.x), z: L(a.pel.z, b.pel.z), h: L(a.pel.h, b.pel.h) }, feet: {}, arms: {} };
  const w = Math.sin(Math.PI * u);
  for (const k of ['L', 'R']) {
    const fa = a.feet[k], fb = b.feet[k];
    const f = { x: L(fa.x, fb.x), z: L(fa.z, fb.z), y: L(fa.y, fb.y), yaw: L(fa.yaw, fb.yaw), pitch: L(fa.pitch, fb.pitch),
      kneeYaw: L(fa.kneeYaw ?? fa.yaw, fb.kneeYaw ?? fb.yaw), point: L(fa.point || 0, fb.point || 0), roll: L(fa.roll || 0, fb.roll || 0) };
    if (seg.step === k) {
      const sa = a.feet[oth(k)], sb = b.feet[oth(k)], sx = L(sa.x, sb.x), sz = L(sa.z, sb.z);
      if (seg.turn) {
        /* 디딤발 기준 방위를 보간. 반 바퀴 가까이 돌 때는 몸이 도는 쪽으로 돌아가게 한다 */
        const x0 = fa.x - sa.x, z0 = fa.z - sa.z, x1 = fb.x - sb.x, z1 = fb.z - sb.z;
        const h0 = Math.atan2(-x0, -z0), h1 = Math.atan2(-x1, -z1);
        let dh = h1 - h0; dh -= Math.round(dh / (2 * Math.PI)) * 2 * Math.PI;
        if (Math.abs(dh) > 0.75 * Math.PI && Math.sign(dh) !== Math.sign(seg.turn)) dh += Math.sign(seg.turn) * 2 * Math.PI;
        const h = h0 + dh * u, r = L(Math.hypot(x0, z0), Math.hypot(x1, z1));
        f.x = sx - Math.sin(h) * r; f.z = sz - Math.cos(h) * r;
      } else { f.x += (sx - f.x) * 0.42 * w; f.z += (sz - f.z) * 0.42 * w; }
      f.y += 0.07 * w;
    }
    P.feet[k] = f;
    const A = a.arms[k], B = b.arms[k];
    const p = [L(A.p[0], B.p[0]), L(A.p[1], B.p[1]), L(A.p[2], B.p[2])];
    if (seg.arc) p[2] += 0.05 * w;
    P.arms[k] = { p, palm: [L(A.palm[0], B.palm[0]), L(A.palm[1], B.palm[1]), L(A.palm[2], B.palm[2])],
      pole: [L(A.pole[0], B.pole[0]), L(A.pole[1], B.pole[1]), L(A.pole[2], B.pole[2])], open: L(A.open, B.open) };
  }
  return P;
}
export function evalMove(M, t) {
  const K = M.keys;
  if (t <= 0) return K[0].pose;
  for (let i = 1; i < K.length; i++) {
    if (t <= K[i].t) {
      const a = K[i - 1], b = K[i], span = b.t - a.t;
      const u = span > 0 ? (t - a.t) / span : 1;
      return mix(a.pose, b.pose, EASE[b.ease || 'io'](u), b);
    }
  }
  return K[K.length - 1].pose;
}
