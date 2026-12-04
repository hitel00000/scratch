import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.150.1/build/three.module.js';
import { css, fwd } from '../util.js';

/* ───────── 장면 ───────── */
export const stage = document.getElementById('stage'), vp = document.getElementById('vp'), canvas = document.getElementById('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
if (THREE.ColorManagement) { if ('legacyMode' in THREE.ColorManagement) THREE.ColorManagement.legacyMode = false; else THREE.ColorManagement.enabled = true; }
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 100);
export const hemi = new THREE.HemisphereLight(0xffffff, 0x8a96a8, 0.85); scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xffffff, 1.35);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.4, bottom: -1.2, near: 0.5, far: 14 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
export const rim = new THREE.DirectionalLight(0xbfd2ff, 0.35); scene.add(rim);

export const FLOOR = 24, MAT = 10;
export const floorCanvas = document.createElement('canvas'); floorCanvas.width = floorCanvas.height = 1536;
export const floorTex = new THREE.CanvasTexture(floorCanvas);
floorTex.encoding = THREE.sRGBEncoding; floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
export const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR, FLOOR), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

export function paintFloor() {
  const g = floorCanvas.getContext('2d'), W = floorCanvas.width, px = W / FLOOR;
  g.fillStyle = css('--scene'); g.fillRect(0, 0, W, W);
  const o = (FLOOR - MAT) / 2;
  g.fillStyle = css('--seam'); g.fillRect(o * px - 2, o * px - 2, MAT * px + 4, MAT * px + 4);
  for (let i = 0; i < MAT; i++) for (let j = 0; j < MAT; j++) {
    g.fillStyle = (i + j) % 2 ? css('--mat-a') : css('--mat-b');
    g.fillRect((o + i) * px + 1.5, (o + j) * px + 1.5, px - 3, px - 3);
  }
  floorTex.needsUpdate = true;
}

/* 연무선 · 발자국 · 글자 */
export const embuGroup = new THREE.Group(); scene.add(embuGroup);
export const embuLines = [];
export function footTexture(mirror) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
  g.translate(mirror ? 128 : 0, 0); g.scale(mirror ? -1 : 1, 1);
  g.fillStyle = '#fff';
  g.beginPath(); g.ellipse(66, 196, 30, 44, 0.05, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(58, 110, 38, 56, -0.12, 0, Math.PI * 2); g.fill();
  g.fillRect(40, 130, 50, 70);
  [[30, 46, 13], [50, 34, 11], [68, 30, 10], [84, 34, 9], [98, 44, 8]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); });
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}
export const printGeo = new THREE.PlaneGeometry(0.13, 0.27); printGeo.rotateX(-Math.PI / 2);
export const prints = {};
for (const k of ['L', 'R']) {
  const m = new THREE.Mesh(printGeo, new THREE.MeshBasicMaterial({ map: footTexture(k === 'R'), transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }));
  m.renderOrder = 2; scene.add(m); prints[k] = m;
}
export function setPrints(pose) {
  if (!pose) { prints.L.visible = prints.R.visible = false; return; }
  for (const k of ['L', 'R']) {
    const F = pose.feet[k], m = prints[k], f = fwd(F.yaw);
    m.visible = true; m.position.set(F.x + f[0] * 0.06, 0.004, F.z + f[1] * 0.06); m.rotation.y = F.yaw;
  }
}
export const labelMeshes = [];
export function floorLabel(text, x, z, size) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.font = '200px "Black Han Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 140);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  const geo = new THREE.PlaneGeometry(size, size); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  m.position.set(x, 0.003, z); m.renderOrder = 1; scene.add(m); labelMeshes.push(m); return m;
}
