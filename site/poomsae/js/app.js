import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.150.1/build/three.module.js';
import { $, clamp, css, em } from './util.js';
import { STANCE, WIDE } from './data/stances.js';
import { FORMS } from './data/forms.js';
import { buildForm } from './motion/build.js';
import { evalMove } from './motion/interp.js';
import { camera, canvas, embuGroup, embuLines, floor, floorLabel, labelMeshes, paintFloor, prints, renderer, rim, scene, setPrints, sun, vp } from './scene/stage.js';
import { applyPose } from './scene/figure.js';

/* 화면 상태·조작·카메라·렌더 루프 */
/* ───────── 상태 ───────── */
const S = { form: 0, mi: 0, t: 0, playing: false, once: false, wait: 0, speed: 1, gap: 0.5, loop: false, voice: false, view: 'follow', mirror: false };
let moves = [], totalDur = 1, startTimes = [], pathC = new THREE.Vector3(), pathR = 4;
let lastPose = null;

function loadForm(i) {
  S.form = i; moves = buildForm(FORMS[i]);
  startTimes = []; let acc = 0; for (const m of moves) { startTimes.push(acc); acc += m.dur; } totalDur = acc;
  // 경계
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const m of moves) for (const k of m.keys) for (const f of ['L', 'R']) {
    const F = k.pose.feet[f]; minX = Math.min(minX, F.x); maxX = Math.max(maxX, F.x); minZ = Math.min(minZ, F.z); maxZ = Math.max(maxZ, F.z);
  }
  pathC.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  pathR = Math.max(maxX - minX, maxZ - minZ);
  floor.position.set(Math.round(pathC.x), 0, Math.round(pathC.z));
  // 연무선
  embuGroup.clear(); embuLines.length = 0;
  moves.forEach((m, idx) => {
    if (!m.line) { embuLines[idx] = null; return; }
    const L = m.line.feet.L, R = m.line.feet.R, dx = R.x - L.x, dz = R.z - L.z;
    /* 옆으로 선 서기는 두 발을 잇는 방향, 나머지는 진행 방향으로 선을 긋는다 */
    const wide = WIDE.has(m.line.st), len = (wide ? Math.hypot(dx, dz) : STANCE[m.line.st].len) + 0.3;
    const geo = new THREE.PlaneGeometry(len, 0.035); geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: css('--embu'), transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    mesh.position.set((L.x + R.x) / 2, 0.002, (L.z + R.z) / 2);
    mesh.rotation.y = wide ? Math.atan2(-dz, dx) : m.line.th + Math.PI / 2; mesh.renderOrder = 1;
    embuGroup.add(mesh); embuLines[idx] = mesh;
  });
  labelMeshes.forEach(m => scene.remove(m)); labelMeshes.length = 0;
  const mkLabels = () => {
    labelMeshes.forEach(m => scene.remove(m)); labelMeshes.length = 0;
    floorLabel('가', pathC.x, minZ - 0.9, 0.7); floorLabel('나', pathC.x, maxZ + 0.75, 0.7);
    tintLabels();
  };
  mkLabels();
  if (document.fonts && document.fonts.load) document.fonts.load('200px "Black Han Sans"', '가나').then(mkLabels).catch(() => {});
  renderForms(); renderMoves();
  goTo(0, false);
}
function tintLabels() { labelMeshes.forEach(m => { m.material.color.set(css('--embu')); m.material.opacity = 0.9; }); }

function goTo(i, play) {
  S.mi = clamp(i, 0, moves.length - 1); S.t = 0; S.wait = 0;
  if (play === 'once') { S.playing = true; S.once = true; }
  else if (play === true) { S.playing = true; S.once = false; }
  else if (play === false) { S.playing = false; S.once = false; }
  onMoveStart();
}
const NUM = ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열하나', '열둘', '열셋', '열넷', '열다섯', '열여섯', '열일곱', '열여덟', '열아홉', '스물'];
function say(text) {
  if (!S.voice || !('speechSynthesis' in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 1.15; speechSynthesis.speak(u); } catch (e) {}
}
function onMoveStart() {
  const M = moves[S.mi], cnt = FORMS[S.form].moves.filter(m => !m.cont).length;
  $('hNum').textContent = M.label;
  $('hNum').classList.toggle('word', M.kind !== 'move');
  $('hOf').textContent = M.kind === 'move' ? `/ ${cnt}` : FORMS[S.form].name;
  $('hDraft').hidden = !FORMS[S.form].draft;
  $('hStance').innerHTML = M.stance;
  $('hTech').innerHTML = M.tech + (M.kihap ? ' <em class="R">· 기합</em>' : '');
  $('hTip').textContent = M.tip;
  document.querySelectorAll('#moves button').forEach(b => {
    const on = +b.dataset.i === S.mi; b.setAttribute('aria-current', on ? 'true' : 'false');
    if (on) { const list = $('moves'); const r = b.getBoundingClientRect(), lr = list.getBoundingClientRect();
      if (r.left < lr.left || r.right > lr.right) list.scrollTo({ left: list.scrollLeft + r.left - lr.left - (lr.width - r.width) / 2, behavior: 'smooth' });
      if (r.top < lr.top || r.bottom > lr.bottom) list.scrollTo({ top: list.scrollTop + r.top - lr.top - (lr.height - r.height) / 2, behavior: 'smooth' }); }
  });
  embuLines.forEach((m, idx) => { if (!m) return; const cur = idx === S.mi;
    m.material.color.set(css(cur ? '--hong' : '--embu')); m.scale.z = cur ? 2.2 : 1; m.material.opacity = cur ? 1 : 0.75; });
  setPrints(M.kind === 'move' || M.kind === 'end' ? M.keys[M.keys.length - 1].pose : null);
  if (S.playing) say(M.kind === 'move' ? NUM[M.n - 1] : M.label);
  syncPlay();
}
function syncPlay() {
  $('playLabel').textContent = S.playing ? '일시정지' : (atEnd() ? '다시' : '재생');
  $('playIcon').innerHTML = S.playing ? '<path d="M7 5h4v14H7zm6 0h4v14h-4z"/>' : '<path d="M7 5v14l12-7z"/>';
  $('hint').hidden = S.playing || S.mi !== 0 || S.t > 0;
}
const atEnd = () => S.mi === moves.length - 1 && S.t >= moves[S.mi].dur;
function flashKihap() { const k = $('kihap'); k.classList.remove('on'); void k.offsetWidth; k.classList.add('on'); }

function tick(dt) {
  const M = moves[S.mi];
  if (S.playing) {
    if (S.wait > 0) {
      S.wait -= dt;
      if (S.wait <= 0) { if (S.loop) S.t = 0; else S.mi++; S.t = 0; onMoveStart(); }
    } else {
      const prev = S.t; S.t = Math.min(M.dur, S.t + dt * S.speed);
      if (M.kihap && prev < M.kihapT && S.t >= M.kihapT) flashKihap();
      if (S.t >= M.dur) {
        if (S.once && !S.loop) { S.playing = false; S.once = false; syncPlay(); }
        else if (S.mi === moves.length - 1 && !S.loop) { S.playing = false; syncPlay(); }
        else S.wait = Math.max(1e-4, S.gap);
      }
    }
  }
  $('prog').style.width = `${((startTimes[S.mi] + S.t) / totalDur * 100).toFixed(2)}%`;
  lastPose = evalMove(moves[S.mi], S.t);
  return applyPose(lastPose);
}

/* ───────── 카메라 ───────── */
const cam = { tgt: new THREE.Vector3(0, 0.95, 0), yaw: 0, yawOff: 0, pitchOff: 0, zoom: 1, init: false };
const _goal = new THREE.Vector3();
function updateCam(dt, pel, th) {
  const k = cam.init ? 1 - Math.exp(-dt * 4) : 1; cam.init = true;
  const top = S.view === 'top';
  if (top) _goal.set(pathC.x, 0.3, pathC.z); else _goal.set(pel.x, 0.95, pel.z);
  cam.tgt.lerp(_goal, k);
  const base = S.view === 'chase' ? th : S.view === 'front' ? Math.PI : 0;
  cam.yaw += (base - cam.yaw) * k;
  const yaw = cam.yaw + cam.yawOff, aspect = camera.aspect;
  const pitch = clamp((top ? 1.15 : 0.30) + cam.pitchOff, 0.04, 1.5);
  /* 세로로 긴 화면에서는 가로 시야가 좁아지므로 그만큼 물러난다 */
  const fit = Math.min(1, aspect * 1.15);
  const dist = (top ? (pathR * 1.15 + 3.2) / fit : 4.6 / Math.max(0.82, Math.min(1, aspect + 0.12))) * cam.zoom;
  camera.position.set(cam.tgt.x + Math.sin(yaw) * Math.cos(pitch) * dist, cam.tgt.y + Math.sin(pitch) * dist, cam.tgt.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  camera.lookAt(cam.tgt);
  sun.position.set(pel.x + 2.2, 6, pel.z + 3.2); sun.target.position.set(pel.x, 0.8, pel.z);
  rim.position.set(pel.x - 3, 3, pel.z - 4);
}

/* ───────── 입력 ───────── */
const ptrs = new Map(); let pinch0 = 0, zoom0 = 1;
const pdist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { pinch0 = pdist(); zoom0 = cam.zoom; } canvas.style.cursor = 'grabbing';
});
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size === 1) {
    const mir = S.view === 'front' && S.mirror ? -1 : 1;
    cam.yawOff -= dx * 0.008 * mir; cam.pitchOff = clamp(cam.pitchOff + dy * 0.005, -0.3, 1.2);
  } else if (ptrs.size === 2 && pinch0) cam.zoom = clamp(zoom0 * pinch0 / pdist(), 0.45, 2.4);
});
const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; if (!ptrs.size) canvas.style.cursor = 'grab'; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.zoom = clamp(cam.zoom * Math.exp(e.deltaY * 0.0012), 0.45, 2.4); }, { passive: false });

function resetView() { cam.yawOff = 0; cam.pitchOff = 0; cam.zoom = 1; }
$('views').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  S.view = b.dataset.v; resetView();
  $('views').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
  $('mirror').hidden = S.view !== 'front'; applyMirror();
});
function applyMirror() { canvas.style.transform = S.view === 'front' && S.mirror ? 'scaleX(-1)' : ''; }
$('mirror').onclick = () => { S.mirror = !S.mirror; $('mirror').setAttribute('aria-pressed', S.mirror); applyMirror(); };
$('resetView').onclick = resetView;

function togglePlay() {
  if (S.playing) { S.playing = false; S.once = false; }
  else { if (atEnd()) { S.mi = 0; S.t = 0; onMoveStart(); } S.playing = true; S.once = false;
    if (S.t === 0 && S.wait <= 0) say(moves[S.mi].kind === 'move' ? NUM[moves[S.mi].n - 1] : moves[S.mi].label); }
  syncPlay();
}
const step = d => goTo(S.mi + d, S.playing && !S.once ? true : 'once');
$('bPlay').onclick = togglePlay;
$('bPrev').onclick = () => step(-1);
$('bNext').onclick = () => step(1);
$('bStart').onclick = () => goTo(0, false);
$('bOpts').onclick = () => { const o = $('panel').classList.toggle('open'); $('bOpts').setAttribute('aria-expanded', o); };
$('bLoop').onclick = () => { S.loop = !S.loop; $('bLoop').setAttribute('aria-pressed', S.loop); };
$('bVoice').onclick = () => { S.voice = !S.voice; $('bVoice').setAttribute('aria-pressed', S.voice); if (S.voice) say('구령 시작'); };
document.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  else if (e.key === 'ArrowRight') step(1);
  else if (e.key === 'ArrowLeft') step(-1);
});

function chipGroup(el, values, fmt, getter, setter) {
  el.innerHTML = values.map(v => `<button data-v="${v}">${fmt(v)}</button>`).join('');
  const sync = () => el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === getter() ? 'true' : 'false'));
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; setter(+b.dataset.v); sync(); };
  sync();
}
chipGroup($('speeds'), [0.5, 0.75, 1], v => `${v}×`, () => S.speed, v => (S.speed = v));
chipGroup($('gaps'), [0, 0.5, 1, 2], v => `${v}초 쉼`, () => S.gap, v => (S.gap = v));

function renderForms() {
  $('forms').innerHTML = FORMS.map((f, i) =>
    `<button data-i="${i}" aria-pressed="${i === S.form}"><span class="tri">${f.tri}</span><b>${f.key}장</b><small>${f.hanja} ${f.mean}${f.draft ? ' · 미검증' : ''}</small></button>`).join('');
}
$('forms').addEventListener('click', e => { const b = e.target.closest('button'); if (b && +b.dataset.i !== S.form) loadForm(+b.dataset.i); });
function renderMoves() {
  $('moves').innerHTML = moves.map((m, i) => {
    const st = m.kind === 'move' ? m.stance : m.kind === 'ready' ? '모아서기 → 나란히' : '나란히서기';
    const tc = m.kind === 'move' ? m.chipTech : m.kind === 'ready' ? '기본준비' : '마무리';
    return `<li><button data-i="${i}" aria-current="false"><span class="n${m.kind !== 'move' ? ' word' : ''}">${m.label}</span><span class="st">${st}</span><span class="tc">${tc}${m.kihap ? ' <span class="kh">기합</span>' : ''}</span></button></li>`;
  }).join('');
}
$('moves').addEventListener('click', e => { const b = e.target.closest('button'); if (b) goTo(+b.dataset.i, S.playing && !S.once ? true : 'once'); });

/* ───────── 테마 ───────── */
function applyTheme() {
  const bg = new THREE.Color(css('--scene'));
  scene.background = bg; scene.fog = new THREE.Fog(bg, 10, 24);
  paintFloor(); tintLabels();
  prints.L.material.color.set(css('--cheong')); prints.R.material.color.set(css('--hong'));
  if (moves.length) onMoveStart();
}
new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
if (window.matchMedia) { const mq = matchMedia('(prefers-color-scheme: dark)'); (mq.addEventListener ? mq.addEventListener('change', applyTheme) : mq.addListener(applyTheme)); }

/* ───────── 루프 ───────── */
function resize() {
  const w = vp.clientWidth, h = vp.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(vp);

loadForm(0); applyTheme(); resize();
/* 검수용: ?debug 로 열면 콘솔에서 특정 동작·시각으로 바로 이동할 수 있다 */
if (/[?&]debug\b/.test(location.search)) window.__pz = { S, FORMS, get moves() { return moves; }, loadForm, goTo,
  seek(i, t) { goTo(i, false); S.t = t == null ? moves[S.mi].dur : t; }, view(v) { S.view = v; resetView(); }, cam };
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const pel = tick(dt);
  updateCam(dt, pel, lastPose.th);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
