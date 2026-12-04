import { em, oth } from '../util.js';

/* ───────── 서기 ───────── */
export const STANCE = {
  /* len 보폭, w 발 너비, frac 뒷발→앞발 사이 체중 위치, h 골반 높이, back 뒷발 바깥 각도,
     open 몸통을 뒷발 쪽으로 트는 각(반몸), heel 앞꿈치로 서는 발 */
  ap:      { len: 0.62, w: 0.10, frac: 0.50, h: 0.90, back: 0.45, tw: 0.45 },
  gubi:    { len: 1.00, w: 0.22, frac: 0.62, h: 0.70, back: 0.45, tw: 1.0 },
  dwit:    { len: 0.68, w: 0.04, frac: 0.30, h: 0.76, back: Math.PI / 2, tw: 1.0, open: 0.7 },
  beom:    { len: 0.34, w: 0.04, frac: 0.12, h: 0.78, back: 0.45, tw: 0.8, open: 0.4, heel: 'front' },
  kkoa:    { len: 0.20, w: -0.12, frac: 0.85, h: 0.74, back: 0.6, tw: 0.6, heel: 'back' },
  naranhi: { w: 0.30, h: 0.93, tw: 0.3 },
  moa:     { w: 0.12, h: 0.95, tw: 0.3 },
  seo:     { len: 0.30, w: 0.0, frac: 0.5, h: 0.93, back: Math.PI / 2, tw: 0.4 },
  juchum:  { w: 0.66, h: 0.72, tw: 0.3 },
};
/* 두 발이 몸 옆으로 나란한 서기 (몸 방향 = th) */
export const WIDE = new Set(['naranhi', 'moa', 'juchum']);
export const stanceName = (st, lead) => ({
  ap: `${em(lead)}앞서기`, gubi: `${em(lead)}앞굽이`, dwit: `${em(oth(lead))}뒷굽이`, beom: `${em(lead)}범서기`,
  kkoa: `${em(lead)}뒤꼬아서기`, seo: `${em(lead)}서기`, juchum: '주춤서기', naranhi: '나란히서기', moa: '모아서기' })[st];
