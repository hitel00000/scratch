import { DEG, KO, LRS, clone, em, fwd, oth, rgt } from '../util.js';
import { STANCE, WIDE, stanceName } from '../data/stances.js';
import { ARM, BOTH, KICK_NAME, TECH, TECH_NAME, chestA, readyA, readyUp, sideA } from '../data/techniques.js';

/* ───────── 동작 → 키프레임 ───────── */
export function startPose() {
  return { th: 0, twist: 0, st: 'moa', lead: 'L', kw: { L: 0, R: 0 },
    feet: { L: { x: 0.03, z: 0, y: 0, yaw: 0, pitch: 0 }, R: { x: 0.15, z: 0, y: 0, yaw: 0, pitch: 0 } },
    pel: { x: 0.09, z: 0, h: 0.95 }, arms: { L: sideA(-1), R: sideA(1) } };
}
export function settle(Q) {
  const st = STANCE[Q.st];
  for (const k of ['L', 'R']) { const F = Q.feet[k]; F.y = 0; F.pitch = 0; delete F.kneeYaw; delete F.point; delete F.roll; }
  if (WIDE.has(Q.st)) {
    Q.feet.L.yaw = Q.feet.R.yaw = Q.th; Q.open = 0;
    Q.pel = { x: (Q.feet.L.x + Q.feet.R.x) / 2, z: (Q.feet.L.z + Q.feet.R.z) / 2, h: st.h };
  } else {
    const F = Q.feet[Q.lead], b = oth(Q.lead), B = Q.feet[b];
    F.yaw = Q.th; B.yaw = Q.th - LRS[b] * st.back;
    Q.open = -LRS[b] * (st.open || 0);
    /* 앞꿈치로 설 때는 뒤꿈치를 들고 발목을 조금 올린다 */
    const toe = st.heel === 'front' ? F : st.heel === 'back' ? B : null;
    if (toe) { toe.pitch = -0.5; toe.y = 0.045; }
    Q.pel = { x: B.x + (F.x - B.x) * st.frac, z: B.z + (F.z - B.z) * st.frac, h: st.h };
  }
}
export function placeStance(Q, mv) {
  const st = STANCE[mv.st], f = fwd(Q.th), s = rgt(Q.th);
  const m = mv.f, sg = LRS[m], S = Q.feet[oth(m)], M = Q.feet[m];
  if (WIDE.has(mv.st)) {
    M.x = S.x + s[0] * st.w * sg; M.z = S.z + s[1] * st.w * sg;
    Q.track = { x: (M.x + S.x) / 2, z: (M.z + S.z) / 2 };
  } else {
    /* 연무선(track)을 사이에 두고 두 발이 반씩 갈라 서도록, 옮기는 발은 선에서 w/2 떨어진 곳에 둔다 */
    const T = Q.track || S, lat = (T.x - S.x) * s[0] + (T.z - S.z) * s[1] + sg * st.w / 2;
    const dir = m === mv.lead ? 1 : -1;
    M.x = S.x + f[0] * st.len * dir + s[0] * lat;
    M.z = S.z + f[1] * st.len * dir + s[1] * lat;
  }
  M.y = 0; M.pitch = 0; Q.st = mv.st; Q.lead = mv.lead;
  settle(Q);
}
export function seq(P0) {
  const keys = [{ t: 0, pose: clone(P0) }]; let t = 0;
  return { keys, get t() { return t; },
    add(dt, mod, seg) { const Q = clone(keys[keys.length - 1].pose); if (mod) mod(Q); t += dt; keys.push(Object.assign({ t, pose: Q }, seg || {})); return Q; } };
}
export const perpTurn = t => Math.abs((((t || 0) % 180) + 180) % 180) === 90;
export const newLine = (Q, t, moving) => { if (perpTurn(t)) { const S = Q.feet[oth(moving)]; Q.track = { x: S.x, z: S.z }; } };
export const turnText = t => (t > 0 ? `왼쪽으로 ${t}° 돌며 ` : t < 0 ? `오른쪽으로 ${-t}° 돌며 ` : '');
export function describe(mv) {
  if (mv.note) return mv.note;
  if (mv.pivot) return `발은 그대로 두고 ${mv.t > 0 ? '왼쪽' : '오른쪽'}으로 ${Math.abs(mv.t)}° 돌아 ${KO(mv.lead)}앞굽이로`;
  if (mv.shift) return `${KO(mv.lead)}발을 ${KO(oth(mv.lead))}발 앞으로 꼬아 디딘 뒤 ${KO(oth(mv.lead))}발을 뒤로 빼기`;
  if (mv.kick) {
    const k = KO(mv.f), kn = KICK_NAME[mv.kick === true ? 'ap' : mv.kick];
    if (mv.kick === 'dubal') return `${k}발로 차고 뛰어올라 ${KO(oth(mv.f))}발로 한 번 더 차기`;
    if (mv.kick === 'ttwieo') return `${k}발 앞차기 후 그 발을 내리지 않고 ${KO(oth(mv.f))}발로 뛰어 앞차기`;
    if (mv.jump) return `${k}발 ${kn} 후 앞으로 뛰어 꼬아서기로 내려서기`;
    if (mv.back && mv.step) return `${k}발 ${kn} 후 제자리로, ${KO(mv.step)}발을 뒤로 빼기`;
    if (mv.back) return `${k}발 ${kn} 후 차던 발을 제자리로 되돌리기`;
    if (mv.step) return `${k}발 ${kn} 후 앞에 내리고, ${turnText(mv.t)}${KO(mv.step)}발 옮기기`;
    if (mv.st === 'juchum') return `${k}발 ${kn} 후 앞에 내리며 몸을 돌려 주춤서기`;
    return `${k}발 ${kn} 후 그 발을 앞으로 내딛기`;
  }
  if (!mv.f) return '발은 그대로, 제자리에서';
  if (mv.t) return `${turnText(mv.t)}${KO(mv.f)}발 옮기기`;
  if (WIDE.has(mv.st)) return `${KO(mv.f)}발 옮기기`;
  return `${KO(mv.f)}발 한 걸음 ${mv.f === mv.lead ? '앞으로' : '뒤로'}`;
}
export const guardArms = Q => { Q.arms.L = chestA(-1); Q.arms.R = chestA(1); Q.twist = 0; };
/* 차기 한 동작을 키프레임으로. 차기 정점 시각을 돌려준다(기합 타이밍용).
   공통 흐름: 무릎 접어 올리기 → 빠르게 뻗기 → 정점에서 잠깐 멈춤 → 다시 접기 → 내려딛기 */
export function addKick(q, P, mv, ready) {
  const k = mv.f, o = oth(k), sg = LRS[k], th0 = P.th, f = fwd(th0), s = rgt(th0), S0 = P.feet[o];
  const type = mv.kick === true ? 'ap' : mv.kick, side = type === 'yeop';
  const px = S0.x + (side ? 0 : f[0] * 0.06), pz = S0.z + (side ? 0 : f[1] * 0.06);
  const at = (d, l, y, pitch, yaw = th0, knee) => ({ x: px + f[0] * d + s[0] * sg * l, z: pz + f[1] * d + s[1] * sg * l, y, yaw, pitch, kneeYaw: knee });
  const lift = (Q, h = 0.86) => { Q.pel = { x: px, z: pz, h }; Q.kw[k] = 1; Q.open = 0; for (const g of ['L', 'R']) if (g !== k) { Q.feet[g].y = 0; Q.feet[g].pitch = 0; } };
  const guardHi = Q => { Q.arms.L = ARM([-0.10, 0.14, 0.30], [0.8, 0, 0.4], [-1, -1, -0.2]); Q.arms.R = ARM([0.10, 0.14, 0.30], [-0.8, 0, 0.4], [1, -1, -0.2]); Q.twist = 0; };
  let kickT;
  if (side) {
    /* 옆차기: 몸을 옆으로 틀고(차는 쪽 옆구리가 목표), 디딤발 뒤꿈치를 목표 쪽으로 돌린다 */
    const thb = th0 + sg * Math.PI / 2, sy = thb + sg * 0.7;
    const arms = Q => { Q.arms[k] = ARM([sg * 0.44, -0.24, 0.06], [0, -1, 0], [sg * 0.3, -0.2, -0.9]); Q.arms[o] = ARM([sg * 0.06, 0.12, 0.26], [sg, 0, 0], [-sg, -1, 0]); Q.twist = 0; };
    q.add(0.30, Q => { lift(Q); Q.th = thb; Q.feet[o].yaw = sy; Q.feet[k] = at(0.04, 0, 0.64, 0.3, thb, th0); arms(Q); }, { ease: 'io' });
    q.add(0.13, Q => { Q.pel = { x: px - f[0] * 0.10, z: pz - f[1] * 0.10, h: 0.86 }; Q.feet[k] = at(1.02, 0, 1.02, 0.1, thb, th0); }, { ease: 'out' });
    kickT = q.t; q.add(0.08);
    q.add(0.16, Q => { Q.pel = { x: px, z: pz, h: 0.86 }; Q.feet[k] = at(0.06, 0, 0.60, 0.3, thb, th0); }, { ease: 'io' });
  } else if (type === 'dollyeo') {
    /* 돌려차기: 무릎을 옆으로 접어 목표를 겨누고, 디딤발을 축으로 골반을 돌리며 발등으로 옆에서 쓸어 찬다 */
    const fy = th0, ext = (F, roll) => Object.assign(F, { point: 1, roll });
    /* 1) 무릎을 옆으로 들어 정강이를 수평으로 접는다 (발은 엉덩이 옆 높이) */
    q.add(0.28, Q => { lift(Q); Q.th = th0 + sg * 0.6; Q.feet[o].yaw = th0 + sg * 1.2; Q.feet[k] = ext(at(0.06, 0.52, 0.74, 0.1, th0 + sg * 0.9, th0 + sg * 0.35), -sg * 0.8); guardHi(Q); }, { ease: 'io' });
    /* 2) 디딤발을 축으로 골반을 돌리며 발이 옆에서 둥글게 들어온다 */
    q.add(0.08, Q => { Q.th = th0 + sg * 1.1; Q.feet[o].yaw = th0 + sg * 2.0; Q.feet[k] = ext(at(0.55, 0.42, 1.06, 0, fy, th0 + sg * 0.6), -sg * 1.3); }, { ease: 'io' });
    /* 3) 발등으로 목표를 쓸어 찬다 */
    q.add(0.08, Q => { Q.th = th0 + sg * 1.45; Q.feet[o].yaw = th0 + sg * 2.5; Q.feet[k] = ext(at(0.86, -0.04, 1.14, 0, fy, th0 + sg * 0.9), -sg * 1.5); }, { ease: 'out' });
    kickT = q.t; q.add(0.06);
    q.add(0.16, Q => { Q.th = th0 + sg * 0.8; Q.feet[o].yaw = th0 + sg * 1.6; Q.feet[k] = ext(at(0.10, 0.46, 0.70, 0.1, th0 + sg * 0.9, th0 + sg * 0.35), -sg * 0.8); }, { ease: 'io' });
  } else {
    if (type === 'pyojeok') {
      q.add(0.30, Q => { lift(Q); Q.feet[k] = at(0.30, 0.34, 0.62, 0.4);
        Q.arms[o] = ARM([sg * 0.02, -0.18, 0.52], [sg, 0, 0], [-sg * 0.6, -1, -0.2], 1); Q.arms[k] = chestA(sg); }, { ease: 'io' });
      q.add(0.18, Q => { Q.feet[k] = at(0.70, -0.10, 0.98, -0.1); }, { ease: 'out' });
    } else if (type === 'mureup') {
      q.add(0.26, Q => { lift(Q); Q.feet[k] = at(0.16, 0.08, 0.22, 0.6);
        Q.arms.L = ARM([-0.12, 0.22, 0.44], [0, -1, 0], [-1, -1, 0], 1); Q.arms.R = ARM([0.12, 0.22, 0.44], [0, -1, 0], [1, -1, 0], 1); }, { ease: 'io' });
      q.add(0.16, Q => { Q.feet[k] = at(0.30, 0.06, 0.62, 1.35);
        Q.arms.L = ARM([-0.10, -0.26, 0.38], [0, -1, 0], [-1, -1, 0]); Q.arms.R = ARM([0.10, -0.26, 0.38], [0, -1, 0], [1, -1, 0]); }, { ease: 'out' });
    } else {
      /* 앞차기: 무릎을 가슴 높이로 접어 올렸다가 앞축으로 명치~가슴 높이를 차고 곧바로 되접는다 */
      q.add(0.26, Q => { lift(Q); Q.feet[k] = at(0.30, 0.08, 0.52, 1.0); }, { ease: 'io' });
      q.add(0.12, Q => { Q.feet[k] = at(0.90, 0.03, 1.10, -0.3); }, { ease: 'out' });
    }
    kickT = q.t;
    if (type === 'dubal' || type === 'ttwieo') {
      /* 두 번째 발은 공중에서 찬다 */
      const at2 = (d, l, y, pitch) => ({ x: px + f[0] * d - s[0] * sg * l, z: pz + f[1] * d - s[1] * sg * l, y, yaw: th0, pitch });
      q.add(0.14, Q => { Q.pel = { x: px + f[0] * 0.30, z: pz + f[1] * 0.30, h: 1.0 }; Q.kw[o] = 1;
        Q.feet[k] = at(0.45, 0.10, 0.30, 0.8); Q.feet[o] = at2(0.30, 0.10, 0.46, 1.0); }, { ease: 'io' });
      q.add(0.12, Q => { Q.pel.h = 1.06; Q.feet[o] = at2(1.10, 0.04, 1.16, -0.3); Q.feet[k] = at(0.42, 0.10, 0.20, 0.6); }, { ease: 'out' });
      kickT = q.t; q.add(0.05);
      q.add(0.15, Q => { Q.feet[o] = at2(0.70, 0.10, 0.44, 0.9); }, { ease: 'io' });
    } else if (mv.jump) {
      q.add(0.20, Q => { Q.pel = { x: px + f[0] * 0.5, z: pz + f[1] * 0.5, h: 1.02 }; Q.kw[o] = 1;
        Q.feet[k] = at(0.80, 0.06, 0.32, 0.4); Q.feet[o] = at(0.22, -0.18, 0.30, 0.6); }, { ease: 'io' });
    } else {
      if (type === 'ap') q.add(0.06);
      q.add(0.15, Q => { Q.th = th0; Q.feet[o].yaw = th0; Q.feet[k] = at(0.32, 0.08, 0.50, 0.9); }, { ease: 'io' });
    }
  }
  if (type === 'dubal' || type === 'ttwieo' || mv.jump) {
    /* 착지: 먼저 찬 발(두발당성) 또는 찬 발(뛰어 꼬아서기)을 디딘 뒤 반대 발 배치 */
    q.add(0.28, Q => {
      Q.th = th0; Q.kw.L = Q.kw.R = 0;
      const d = type === 'dubal' ? 0.55 : type === 'ttwieo' ? 1.2 : type === 'mureup' ? 0.6 : 0.9;
      Q.feet[k] = { x: px + f[0] * d, z: pz + f[1] * d, y: 0, yaw: th0, pitch: 0 };
      placeStance(Q, { f: o, st: mv.st, lead: mv.lead }); ready(Q);
    }, { ease: 'out' });
  } else {
    q.add(0.32, Q => {
      Q.th = th0; Q.kw[k] = 0; delete Q.feet[k].kneeYaw; delete Q.feet[k].point; delete Q.feet[k].roll;
      if (mv.back) { if (mv.st && !mv.step) placeStance(Q, mv); else { Q.feet[k] = clone(P.feet[k]); settle(Q); } }
      else if (mv.step) placeStance(Q, { f: k, st: mv.land || 'ap', lead: k });
      else { Q.th = th0 + (mv.t || 0) * DEG; placeStance(Q, mv); }
      if (mv.step) guardArms(Q); else ready(Q);
    }, { ease: 'io' });
    if (mv.step) q.add(0.42 + Math.abs(mv.t || 0) / 360 * 0.4, Q => {
      Q.th += (mv.t || 0) * DEG; newLine(Q, mv.t, mv.step); placeStance(Q, { f: mv.step, st: mv.st, lead: mv.lead }); ready(Q);
    }, { ease: 'io', step: mv.step, turn: (mv.t || 0) * DEG });
  }
  return kickT;
}
export function buildForm(F) {
  const out = []; let P = startPose(); let n = 0;
  { const q = seq(P);
    q.add(0.3);
    q.add(1.1, Q => { placeStance(Q, { f: 'L', st: 'naranhi', lead: 'L' }); Q.arms.L = readyUp(-1); Q.arms.R = readyUp(1); }, { ease: 'io', step: 'L' });
    q.add(1.3, Q => { Q.arms.L = readyA(-1); Q.arms.R = readyA(1); }, { ease: 'io' });
    q.add(0.45);
    out.push({ kind: 'ready', label: '준비', stance: '모아서기 → 나란히서기', tech: '기본준비',
      tip: '왼발을 옆으로 벌리며 편 손을 명치까지 천천히 올렸다가, 주먹을 쥐며 아랫배 앞으로 내리기', keys: q.keys, dur: q.t });
    P = q.keys[q.keys.length - 1].pose;
  }
  for (const mv of F.moves) {
    if (!mv.cont) n++;
    const q = seq(P);
    const techs = mv.tech.map(([k, h, lv]) => ({ k, h, lv, d: TECH[k](LRS[h], lv) }));
    const stKey = mv.st || P.st, lead = mv.st ? mv.lead : P.lead, stw = STANCE[stKey].tw;
    const setArms = (Q, ph, tc) => { Q.arms[tc.h] = clone(ph.A); if (ph.O) Q.arms[oth(tc.h)] = clone(ph.O); Q.look = 0; };
    const ready = Q => { setArms(Q, techs[0].d.prep, techs[0]); Q.twist = techs[0].d.twP * stw; };
    const turnDur = t => 0.46 + Math.abs(t || 0) / 360 * 0.45;
    let kickT = null;
    if (mv.kick) kickT = addKick(q, P, mv, ready);
    else if (mv.pivot) q.add(turnDur(mv.t), Q => { Q.th += mv.t * DEG; Q.st = mv.st; Q.lead = mv.lead; settle(Q); ready(Q); }, { ease: 'io' });
    else if (mv.shift) {
      /* 앞발을 뒷발 앞으로 꼬아 디딘 뒤 뒷발을 뒤로 빼서, 같은 서기로 한 보폭 물러난다 */
      const lf = mv.lead, bf = oth(lf);
      q.add(0.42, Q => {
        const B = Q.feet[bf], f = fwd(Q.th), s = rgt(Q.th), c = -LRS[lf] * 0.14;
        Q.feet[lf] = { x: B.x + f[0] * 0.06 + s[0] * c, z: B.z + f[1] * 0.06 + s[1] * c, y: 0, yaw: Q.th, pitch: 0 };
        Q.pel = { x: B.x, z: B.z, h: 0.86 };
      }, { ease: 'io', step: lf });
      q.add(0.42, Q => { placeStance(Q, { f: bf, st: mv.st, lead: lf }); ready(Q); }, { ease: 'io', step: bf });
    } else if (mv.f) q.add(turnDur(mv.t), Q => { Q.th += mv.t * DEG; newLine(Q, mv.t, mv.f); placeStance(Q, mv); ready(Q); }, { ease: 'io', step: mv.f, turn: (mv.t || 0) * DEG });
    if (mv.draw) q.add(0.3, Q => {
      /* 중심이 앞으로 실리며 뒷발을 앞발 쪽으로 끌어 온다 */
      const fr = Q.feet[mv.lead], bk = Q.feet[oth(mv.lead)];
      Q.feet[oth(mv.lead)] = { ...bk, x: bk.x + (fr.x - bk.x) * mv.draw, z: bk.z + (fr.z - bk.z) * mv.draw };
      settle(Q);
    }, { ease: 'io', step: oth(mv.lead) });
    const moved = !!(mv.kick || mv.pivot || mv.shift || mv.f);
    techs.forEach((tc, j) => {
      if (!(j === 0 && moved)) q.add(j > 0 ? 0.14 : 0.2, Q => { setArms(Q, tc.d.prep, tc); Q.twist = tc.d.twP * stw; }, { ease: 'io' });
      const slow = tc.d.slow;
      q.add(slow || 0.22, Q => { setArms(Q, tc.d.fin, tc); Q.twist = tc.d.twF * stw; Q.look = tc.d.lookF || 0; }, slow ? { ease: 'io' } : { ease: 'out', arc: true });
    });
    const kihapT = mv.kihap === 'kick' && kickT != null ? kickT : q.t;
    q.add(0.42);

    const nameOf = tc => tc.k === 'punch'
      ? `${tc.lv === 'h' ? '얼굴' : '몸통'}${tc.h === lead ? '반대' : '바로'}지르기` : TECH_NAME[tc.k];
    const handed = tc => (BOTH.has(tc.k) ? nameOf(tc) : `${em(tc.h)} ${nameOf(tc)}`);
    const slowMark = tc => (tc.d.slow ? ' (천천히)' : '');
    let tech = (techs.length === 2 && techs.every(x => x.k === 'punch'))
      ? '몸통두번지르기' : techs.map(tc => handed(tc) + slowMark(tc)).join(' → ');
    const kType = mv.kick === true ? 'ap' : mv.kick;
    const guardOnly = techs.length === 1 && techs[0].k === 'guard';
    if (mv.kick) {
      const kl = `${em(mv.f)} ${KICK_NAME[kType]}${mv.jump ? ' → 뛰어' : ''}`;
      tech = guardOnly ? kl : `${kl} → ${tech}`;
    }
    const short = (techs.length === 2 && techs.every(x => x.k === 'punch')) ? '두번지르기'
      : techs.map(tc => tc.k === 'punch' ? (tc.lv === 'h' ? '얼굴지르기' : '지르기') : TECH_NAME[tc.k].replace('한손날 몸통바깥막기', '한손날막기')).join('+');
    const end = q.keys[q.keys.length - 1].pose;
    const mo = { kind: 'move', n, label: String(n).padStart(2, '0'), stance: stanceName(stKey, lead), tech,
      chipTech: (mv.kick && !guardOnly ? KICK_NAME[kType] + '+' : '') + short, tip: describe(mv), kihap: !!mv.kihap, kihapT,
      keys: q.keys, dur: q.t, line: (mv.f || mv.shift) ? { th: end.th, st: end.st, feet: end.feet } : null };
    const prev = out[out.length - 1];
    if (mv.cont && prev && prev.kind === 'move') {
      /* 같은 번호의 다음 단계: 앞 단계 끝의 멈춤을 빼고 이어 붙인다 */
      prev.keys.pop(); const off = prev.keys[prev.keys.length - 1].t;
      prev.keys = prev.keys.concat(mo.keys.slice(1).map(K => Object.assign({}, K, { t: K.t + off })));
      if (mo.kihap) { prev.kihap = true; prev.kihapT = off + mo.kihapT; }
      prev.dur = off + mo.dur;
      prev.tech += ' → ' + mo.tech; prev.chipTech += '+' + mo.chipTech; prev.tip += ' · ' + mo.tip;
      if (prev.stance !== mo.stance) prev.stance += ' → ' + mo.stance;
      if (mo.line) prev.line = mo.line;
    } else out.push(mo);
    P = end;
  }
  { const q = seq(P);
    const target = Math.round(P.th / (2 * Math.PI)) * 2 * Math.PI, turn = target - P.th;
    /* 바로: 품새마다 옮기는 발이 다르다 (6장은 오른발을 뒤로 빼서 모은다) */
    const ef = F.endFoot || 'L';
    q.add(0.75, Q => { Q.th = target; placeStance(Q, { f: ef, st: 'naranhi', lead: ef }); Q.twist = 0; Q.look = 0; Q.arms.L = readyA(-1); Q.arms.R = readyA(1); }, { ease: 'io', step: ef, turn });
    q.add(0.6);
    out.push({ kind: 'end', label: '바로', stance: '나란히서기', tech: '바로',
      tip: `${Math.abs(turn) > 1e-3 ? `${turn >= 0 ? '왼쪽' : '오른쪽'}으로 ${Math.round(Math.abs(turn) / DEG)}° 돌아 ` : ''}${KO(ef)}발을 ${F.endFoot ? '뒤로 빼' : '당겨'} 준비 자세로`, keys: q.keys, dur: q.t });
  }
  return out;
}
