import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.150.1/build/three.module.js';
import { LRS, clamp } from '../util.js';
import { scene } from './stage.js';

/* ───────── 시연자 (도복) ───────── */
export const M_ = (color, rough) => new THREE.MeshStandardMaterial({ color, roughness: rough });
export const matDobok = M_(0xf3f2ee, 0.9), matBelt = M_(0x16161b, 0.55), matSkin = M_(0xd8a580, 0.6), matHair = M_(0x17130f, 0.7);
export const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 16);
export function mk(geo, mat, parent) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; (parent || scene).add(m); return m; }
export const UP = new THREE.Vector3(0, 1, 0);
export const rig = { thigh: {}, shin: {}, foot: {}, upper: {}, fore: {}, hand: {}, fist: {}, knife: {} };
for (const k of ['L', 'R']) {
  rig.thigh[k] = mk(cap(0.078, 0.43), matDobok);
  rig.shin[k] = mk(cap(0.066, 0.43), matDobok);
  const foot = new THREE.Group(); foot.rotation.order = 'YXZ'; scene.add(foot);
  const fg = cap(0.042, 0.15); fg.rotateX(Math.PI / 2);
  const fm = mk(fg, matSkin, foot); fm.scale.set(1.12, 0.7, 1); fm.position.set(0, -0.042, -0.065);
  rig.foot[k] = foot;
  rig.upper[k] = mk(cap(0.058, 0.29), matDobok);
  rig.fore[k] = mk(cap(0.05, 0.26), matDobok);
  const hand = new THREE.Group(); scene.add(hand);
  const fist = mk(new THREE.SphereGeometry(0.048, 18, 14), matSkin, hand); fist.scale.set(1.02, 1.2, 0.9); fist.position.y = 0.045;
  const knife = mk(cap(0.038, 0.11), matSkin, hand); knife.scale.set(1, 1, 0.34); knife.position.y = 0.09;
  rig.hand[k] = hand; rig.fist[k] = fist; rig.knife[k] = knife;
}
export const pelvisG = new THREE.Group(); scene.add(pelvisG);
mk(new THREE.SphereGeometry(0.155, 24, 16), matDobok, pelvisG).scale.set(1.1, 0.9, 0.8);
export const belt = mk(new THREE.CylinderGeometry(0.152, 0.152, 0.055, 32, 1, true), matBelt, pelvisG);
belt.material = matBelt.clone(); belt.material.side = THREE.DoubleSide; belt.scale.z = 0.8; belt.position.y = 0.12;
mk(new THREE.BoxGeometry(0.06, 0.045, 0.03), matBelt, pelvisG).position.set(0, 0.12, -0.125);
for (const sx of [-1, 1]) { const t = mk(new THREE.BoxGeometry(0.034, 0.17, 0.012), matBelt, pelvisG); t.position.set(sx * 0.022, 0.035, -0.128); t.rotation.z = sx * 0.18; }
export const abdomen = mk(cap(0.135, 0.12), matDobok); abdomen.scale.set(1.05, 1, 0.78);
export const chestG = new THREE.Group(); scene.add(chestG);
mk(cap(0.15, 0.14), matDobok, chestG).scale.set(1.22, 1, 0.74);
chestG.children[0].position.y = -0.02;
for (const sx of [-1, 1]) {
  mk(new THREE.SphereGeometry(0.07, 18, 12), matDobok, chestG).position.set(sx * 0.17, 0.05, 0);
  const lap = mk(new THREE.BoxGeometry(0.028, 0.27, 0.012), matBelt, chestG);
  lap.position.set(sx * 0.052, 0.04, -0.106); lap.rotation.z = -sx * 0.42;
}
export const neck = mk(new THREE.CylinderGeometry(0.048, 0.05, 0.12, 16), matSkin);
export const headG = new THREE.Group(); scene.add(headG);
mk(new THREE.SphereGeometry(0.105, 28, 20), matSkin, headG).scale.set(0.9, 1.05, 0.98);
export const hair = mk(new THREE.SphereGeometry(0.112, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), matHair, headG);
hair.rotation.x = 0.5; hair.position.set(0, 0.012, 0.004);
for (const sx of [-1, 1]) {
  mk(new THREE.SphereGeometry(0.012, 10, 8), matHair, headG).position.set(sx * 0.035, 0.012, -0.094);
  const ear = mk(new THREE.SphereGeometry(0.022, 10, 8), matSkin, headG); ear.scale.set(0.5, 1, 0.8); ear.position.set(sx * 0.095, 0, 0.005);
}

/* IK */
export const _d = new THREE.Vector3(), _b = new THREE.Vector3();
export function ik(A, T, l1, l2, pole, outE, outT) {
  _d.subVectors(T, A); let len = _d.length(); _d.multiplyScalar(1 / (len || 1));
  len = clamp(len, Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999);
  outT.copy(A).addScaledVector(_d, len);
  const a = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  _b.copy(pole).addScaledVector(_d, -pole.dot(_d));
  if (_b.lengthSq() < 1e-8) _b.set(0, 0, 1);
  _b.normalize();
  outE.copy(A).addScaledVector(_d, a).addScaledVector(_b, h);
}
export const _seg = new THREE.Vector3();
export function placeSeg(mesh, a, b) { mesh.position.addVectors(a, b).multiplyScalar(0.5); _seg.subVectors(b, a).normalize(); mesh.quaternion.setFromUnitVectors(UP, _seg); }
export function toWorld(out, o, yaw, p) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return out.set(o.x + p[0] * c - p[2] * s, o.y + p[1], o.z - p[0] * s - p[2] * c);
}
export function dirWorld(out, yaw, p) { return toWorld(out, { x: 0, y: 0, z: 0 }, yaw, p); }

export const V = () => new THREE.Vector3();
export const pelvisPos = V(), hip = { L: V(), R: V() }, knee = V(), ankle = V(), ankleT = V(), pole = V();
export const chestC = V(), sh = V(), tgt = V(), elbow = V(), wrist = V(), palm = V(), hx = V(), hy = V(), hz = V(), mtx = new THREE.Matrix4();
export function applyPose(P) {
  const op = P.open || 0, pyaw = P.th + op + P.twist * 0.45, cyaw = P.th + op * 0.5 + P.twist;
  pelvisPos.set(P.pel.x, 0, P.pel.z);
  for (const k of ['L', 'R']) toWorld(hip[k], pelvisPos, pyaw, [LRS[k] * 0.095, 0, 0]);
  let hipY = P.pel.h - 0.05;
  const R = 0.855;
  for (const k of ['L', 'R']) {
    const F = P.feet[k]; if (F.y > 0.03 || P.kw[k] > 0.2) continue;
    const d = Math.hypot(hip[k].x - F.x, hip[k].z - F.z);
    hipY = Math.min(hipY, 0.07 + Math.sqrt(Math.max(0, R * R - d * d)));
  }
  pelvisPos.y = hipY + 0.05; hip.L.y = hip.R.y = hipY;
  for (const k of ['L', 'R']) {
    const F = P.feet[k];
    ankleT.set(F.x, 0.07 + F.y, F.z);
    const ky = F.kneeYaw ?? F.yaw;
    pole.set(-Math.sin(ky), 0.25 + 1.2 * P.kw[k], -Math.cos(ky));
    ik(hip[k], ankleT, 0.43, 0.43, pole, knee, ankle);
    placeSeg(rig.thigh[k], hip[k], knee); placeSeg(rig.shin[k], knee, ankle);
    rig.foot[k].position.copy(ankle);
    let fyaw = F.yaw, fpit = F.pitch;
    if (F.point > 0) {
      _seg.subVectors(ankle, knee).normalize();
      const sy = Math.atan2(-_seg.x, -_seg.z), sp = -Math.asin(clamp(_seg.y, -1, 1));
      let dy = sy - fyaw; dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
      fyaw += dy * F.point; fpit += (sp - fpit) * F.point;
    }
    rig.foot[k].rotation.set(-fpit, fyaw, F.roll || 0);
  }
  pelvisG.position.copy(pelvisPos); pelvisG.rotation.y = pyaw;
  abdomen.position.set(pelvisPos.x, pelvisPos.y + 0.2, pelvisPos.z); abdomen.rotation.y = (pyaw + cyaw) / 2;
  chestC.set(pelvisPos.x, pelvisPos.y + 0.5, pelvisPos.z);
  chestG.position.copy(chestC); chestG.rotation.y = cyaw;
  neck.position.set(chestC.x, chestC.y + 0.21, chestC.z);
  headG.position.set(chestC.x, chestC.y + 0.29, chestC.z); headG.rotation.y = P.th + P.twist * 0.2 + (P.look || 0);
  for (const k of ['L', 'R']) {
    const a = P.arms[k], s = LRS[k];
    toWorld(sh, chestC, cyaw, [s * 0.19, 0.06, 0]);
    toWorld(tgt, chestC, cyaw, a.p);
    dirWorld(pole, cyaw, a.pole);
    ik(sh, tgt, 0.29, 0.26, pole, elbow, wrist);
    placeSeg(rig.upper[k], sh, elbow); placeSeg(rig.fore[k], elbow, wrist);
    hy.subVectors(wrist, elbow).normalize();
    dirWorld(palm, cyaw, a.palm);
    hz.copy(palm).addScaledVector(hy, -palm.dot(hy));
    if (hz.lengthSq() < 1e-6) hz.set(0, 1, 0).addScaledVector(hy, -hy.y);
    hz.normalize(); hx.crossVectors(hy, hz);
    mtx.makeBasis(hx, hy, hz);
    const hand = rig.hand[k]; hand.position.copy(wrist); hand.quaternion.setFromRotationMatrix(mtx);
    const open = a.open > 0.5; rig.fist[k].visible = !open; rig.knife[k].visible = open;
  }
  return pelvisPos;
}
