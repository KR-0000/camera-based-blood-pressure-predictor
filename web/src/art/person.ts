// The character, their desk and the things on it, drawn from a pose. Flat shapes, no outlines.
// World units, desk top at y = 420.
import { add, clip, limb, line, mix, n, path, place, rot, type Point } from './draw';
import { holdBehind, holdFront, pointHand, SKIN, TIP, WRIST } from './hands';

export interface Phone { x: number; y: number; rot: number; flat?: number; held: boolean; light?: number }
export interface Pose {
  breath?: number; lift?: number; tilt?: number; look?: number[]; blink?: number; smile?: number; brow?: number;
  point: { elbow: Point; wrist: Point; angle: number; ext: number; press?: number }; // arm on the viewer's left
  hold: { elbow: Point; rest?: Point; restAngle?: number }; // viewer's right; rest is used while not holding
  phone: Phone;
  mug?: Point | null;
}

const HAIR = { base: '#2a2d45', shade: '#1f2136', light: '#3b3f5e' };
export const TOP = { base: '#80588a', shade: '#66436f', light: '#92699c' };
const INK = '#2b1d22', DESK = 420;
const SHOULDER_L: Point = [128, 316], SHOULDER_R: Point = [272, 316];
const FORE = 110;                                          // longest a forearm is drawn: 1.1 H
const CAM: Point = [-7, -23];                                     // rear camera, phone coordinates

/* where the camera of a phone pose sits in the world */
export const camera = (ph: Phone) => add([ph.x, ph.y], rot(CAM, ph.rot));

/* ---------- head, centred on the middle of the face, 80 x 108 ---------- */
const FACE = 'M-40 -8C-40 -40 -23 -54 0 -54S40 -40 40 -8C40 16 34 33 22 44C14 51 7 54 0 54S-14 51 -22 44C-34 33 -40 16 -40 -8Z';
const hairBack = path('M0 -65C35 -66 53 -40 52 -8C51 10 56 22 50 34C43 41 33 35 28 26L-28 26C-33 35 -43 41 -50 34C-57 22 -51 8 -52 -8C-53 -40 -35 -66 0 -65Z', HAIR.shade);
/* side-swept: parted on the right, the fringe falls across to the left */
const hairFront = path('M18 -63C40 -59 53 -40 51 -15C50 -2 51 6 49 14C43 11 40 2 39 -6C37 -20 32 -28 22 -36C12 -18 -12 -9 -34 -10C-38 -6 -39 1 -39 8C-42 13 -46 18 -52 20C-49 8 -53 -2 -51 -15C-49 -46 -27 -66 2 -65C8 -65 13 -64 18 -63Z', HAIR.base)
  + path('M-41 -28C-37 -48 -19 -58 3 -58C-15 -51 -29 -43 -41 -28Z', HAIR.light)
  + path('M27 -52C38 -46 44 -36 45 -24C40 -34 35 -41 25 -47Z', HAIR.light);

function head(p: Pose) {
  const [lx, ly] = p.look || [0, 0], blink = p.blink || 0, smile = p.smile || 0, brow = p.brow || 0;
  const open = Math.max(.1, 1 - blink);
  const eye = (x: number) => blink > .75
    ? line(`M${x - 4.500} 5q4.500 3.500 9 0`, INK, 2.4)
    : `<ellipse cx="${x}" cy="5" rx="3.600" ry="${n(4.600 * open)}" fill="${INK}"/>`
      + (open > .6 ? `<circle cx="${x + 1.200}" cy="3.200" r="1.200" fill="#fff"/>` : '');
  const mouth = smile > .55
    ? path(`M-12 28Q0 ${n(29 + 2 * smile)} 12 28Q10 ${n(30 + 11 * smile)} 0 ${n(30 + 11 * smile)}Q-10 ${n(30 + 11 * smile)} -12 28Z`, '#7a352f')
      + path('M-9.500 29.200Q0 31 9.500 29.200Q8 33 0 33.500Q-8 33 -9.500 29.200Z', '#fbf1ec')
    : line(`M${n(-9 - smile * 4)} ${n(30 - 2 * smile)}Q0 ${n(33 + 11 * smile)} ${n(9 + smile * 4)} ${n(30 - 2 * smile)}`, '#8a463c', 3);
  /* the features slide toward the point of attention, which reads as the head turning */
  return `<g fill="${SKIN.base}"><ellipse cx="${n(-40 - lx * .3)}" cy="9" rx="7" ry="10"/><ellipse cx="${n(40 - lx * .3)}" cy="9" rx="7" ry="10"/><path d="${FACE}"/></g>`
    + clip(FACE, path('M-37 -12C-14 -10 10 -19 22 -38C32 -26 38 -12 40 4L44 -60L-44 -60Z', SKIN.shade, 'transform="translate(0 3)"'))
    + hairFront
    + `<g transform="translate(${n(lx)} ${n(ly)})">`
    + `<g transform="translate(0 ${n(-brow * 3.5)})">${line('M-23 -7Q-16 -11 -8 -8M8 -8Q16 -11 23 -7', HAIR.base, 3.6)}</g>`
    + eye(-15.5) + eye(15.5)
    + path('M1 9C3 14 7 18 5.500 21C4 23.500 -1 23 -3.500 21.500C1 21 2 19 1 9Z', SKIN.shade)
    + mouth + '</g>';
}

/* ---------- body ---------- */
function torso(br: number, lift: number) {
  const l = -br - lift, r = -br;
  return `M178 ${n(262 + r)}C168 ${n(277 + l)} 150 ${n(277 + l)} 134 ${n(283 + l)}C117 ${n(291 + l)} 106 ${n(310 + l)} 105 ${n(334 + l)}`
    + `C106 356 114 374 118 394C121 408 120 430 119 480L281 480C280 430 279 408 282 394C286 374 299 352 295 ${n(334 + r)}`
    + `C294 ${n(310 + r)} 283 ${n(291 + r)} 266 ${n(283 + r)}C250 ${n(277 + r)} 232 ${n(277 + r)} 222 ${n(262 + r)}Z`;
}
function body(p: Pose) {
  const br = p.breath || 0, lift = p.lift || 0;
  const headAt = `translate(200 ${n(203 - br)}) rotate(${n(p.tilt || 0)} 0 48)`;
  return `<g transform="${headAt}">${hairBack}</g>`
    + path(torso(br, lift), TOP.base)
    + path(`M180 ${n(232 - br)}C181 ${n(250 - br)} 180 ${n(258 - br)} 176 ${n(264 - br)}Q200 ${n(292 - br)} 224 ${n(264 - br)}C220 ${n(258 - br)} 219 ${n(250 - br)} 220 ${n(232 - br)}Z`, SKIN.base)
    + path(`M180 ${n(240 - br)}Q200 ${n(268 - br)} 220 ${n(240 - br)}L220 ${n(248 - br)}Q200 ${n(278 - br)} 180 ${n(248 - br)}Z`, SKIN.shade)
    + line(`M175 ${n(265 - br)}Q200 ${n(294 - br)} 225 ${n(265 - br)}`, TOP.shade, 7)
    + `<g transform="${headAt}">${head(p)}</g>`;
}

/* An arm from three joints: a full upper sleeve, a soft elbow, a gathered forearm and a cuff.
   The only separation from what is behind it is a shadow tone. */
function arm(shoulder: Point, elbow: Point, wrist: Point, inward: number, behind: string) {
  const d = Math.hypot(wrist[0] - elbow[0], wrist[1] - elbow[1]) || 1;
  const u = [(wrist[0] - elbow[0]) / d, (wrist[1] - elbow[1]) / d];
  const cuffStart: Point = [wrist[0] - u[0] * 17, wrist[1] - u[1] * 17];
  const upper = limb(shoulder, elbow, [17, 21, 19, 17, 17], -inward * 2);
  const fore = limb(elbow, cuffStart, [17, 17.500, 14, 10], inward * 2);
  const along = (k: number): Point => [mix(shoulder[0], elbow[0], k), mix(shoulder[1], elbow[1], k)];
  const shadow = (dd: string, dx: number, dy: number) => path(dd, TOP.shade, `transform="translate(${dx} ${dy})"`);
  const inner = (k: number, r: number): Point => [along(k)[0] + inward * r, along(k)[1]];
  /* the fold between arm and body: thin at the armpit, wider toward the elbow */
  return path(upper, TOP.base)
    + path(limb(inner(.2, 17), inner(.9, 16), [.3, 2.500, 4, 4.500, 2], -inward * 3), TOP.shade)
    + clip(upper, shadow(limb([mix(elbow[0], wrist[0], .22), mix(elbow[1], wrist[1], .22)], cuffStart, [13, 16, 11.5]), inward * 2, 5))
    + clip(behind, shadow(limb(elbow, cuffStart, [13, 17, 14, 11.5], inward * 2), inward * 3, 6))
    + path(fore, TOP.base)
    + place(`<rect x="-13" y="-11.500" width="11" height="23" rx="4" fill="${TOP.shade}"/>`, wrist, Math.atan2(u[1], u[0]) * 180 / Math.PI);
}
/* keep a forearm from being drawn longer than it is */
const reachable = (elbow: Point, wrist: Point): Point => {
  const d = Math.hypot(wrist[0] - elbow[0], wrist[1] - elbow[1]);
  return d <= FORE ? elbow : [mix(wrist[0], elbow[0], FORE / d), mix(wrist[1], elbow[1], FORE / d)];
};

/* ---------- things ---------- */
function phoneBack(light = 0) {
  const glow = light ? `<g opacity="${n(light)}"><circle cx="4" cy="-27" r="17" fill="#ffe9a0" opacity=".3"/><circle cx="4" cy="-27" r="9" fill="#fff0b8" opacity=".6"/><circle cx="4" cy="-27" r="3.2" fill="#fffdf2"/></g>` : '';
  return `<rect x="-17" y="-34" width="34" height="68" rx="7" fill="#3d2d45"/>
<path d="M-17 -27a7 7 0 0 1 7-7h3C-13 -20 -15 8 -13 34h3a7 7 0 0 1-7-7Z" fill="#55415e"/>
<rect x="-13.500" y="-30.500" width="13" height="21" rx="4.500" fill="#291d2f"/>
<circle cx="-7" cy="-23" r="4.200" fill="#0a1022"/><circle cx="-8.300" cy="-24.300" r="1.300" fill="#9db4e8"/>
<circle cx="-7" cy="-14" r="2.800" fill="#0a1022"/><circle cx="4" cy="-27" r="1.800" fill="#e8dfae"/>${glow}`;
}
const mug = (at: Point) => place(`<path d="M13 -9h4a9 9 0 0 1 0 18h-5" fill="none" stroke="#ded4c1" stroke-width="5"/><path d="M-15 -17h30v26a9 9 0 0 1-9 9h-12a9 9 0 0 1-9-9z" fill="#f8f3e8"/><path d="M5 -17h10v26a9 9 0 0 1-9 9h-4c2-2 3-5 3-9z" fill="#ded4c1"/><ellipse cx="0" cy="-17" rx="15" ry="3.500" fill="#7d5136"/>`, at);

export function room(pictures = true) {
  return `<rect x="-600" y="-300" width="1700" height="1100" fill="#dde7da"/>
${pictures ? `<g fill="#cfdccb"><rect x="-70" y="110" width="110" height="88" rx="8"/><rect x="372" y="92" width="82" height="108" rx="8"/></g>
<path d="M-55 180l26-34 20 22 17-15 20 27z" fill="#b9cbb5"/><circle cx="15" cy="132" r="9" fill="#b9cbb5"/>
${line('M390 120h46M390 140h34M390 160h46M390 180h24', '#b9cbb5', 7)}` : ''}
<rect x="112" y="262" width="176" height="190" rx="40" fill="#b3c6b0"/>`;
}
function desk(plant: boolean) {
  return `<rect x="-600" y="${DESK}" width="1700" height="13" rx="4" fill="#c89f69"/><rect x="-600" y="${DESK + 13}" width="1700" height="2000" fill="#ecd6b0"/>
<rect x="-600" y="${DESK + 13}" width="1700" height="9" fill="#dcc090"/>
${plant ? `<g transform="translate(-4 0)"><path d="M392 386C366 378 360 356 364 342C382 346 396 362 392 386Z" fill="#7fa48c"/><path d="M396 386C388 356 400 336 414 330C422 350 418 374 396 386Z" fill="#6c9279"/><path d="M398 388C408 370 426 362 440 364C436 382 420 392 398 388Z" fill="#7fa48c"/>
<path d="M372 382H420L414 420H378Z" fill="#c9a78c"/></g>` : ''}`;
}

/*
 pose = { breath, lift (viewer-left shoulder), tilt, look, blink, smile, brow,
   point: { elbow, wrist, angle, ext, press },      // the arm on the viewer's left
   hold:  { elbow, rest, restAngle },               // viewer's right; rest is used while not holding
   phone: { x, y, rot, flat, held },  mug: [x,y] }
*/
export function drawPerson(p: Pose, plant = true) {
  const br = p.breath || 0, lift = p.lift || 0, shape = torso(br, lift);
  const SL: Point = [SHOULDER_L[0], SHOULDER_L[1] - br - lift], SR: Point = [SHOULDER_R[0], SHOULDER_R[1] - br];
  const ph = p.phone, squash = 1 - .72 * (ph.flat || 0);
  let s = body(p) + desk(plant);
  if (p.mug) s += mug(p.mug);

  const off = rot(WRIST, ph.rot);
  const Wr = ph.held ? add([ph.x, ph.y], off) : p.hold.rest!;
  s += arm(SR, reachable(p.hold.elbow, Wr), Wr, -1, shape);
  /* lying flat, the phone is foreshortened on the desk; the hands keep their shape */
  const slab = place(place(phoneBack(ph.light), [0, 0], ph.rot), [ph.x, ph.y], 0, 1, squash);
  if (ph.held) s += place(holdBehind(), [ph.x, ph.y], ph.rot) + slab + place(holdFront(), [ph.x, ph.y], ph.rot);
  else s += slab + place(pointHand(0, 0), Wr, p.hold.restAngle ?? 175, 1, -1);
  const L = p.point;
  s += arm(SL, reachable(L.elbow, L.wrist), L.wrist, 1, shape);
  /* light shining through the fingertip */
  const lit = (ph.light || 0) * (L.press || 0);
  const through = lit ? `<ellipse cx="${TIP[0] - 8}" cy="${TIP[1]}" rx="7.500" ry="4" fill="#f58d68" opacity="${n(lit * .8)}"/>` : '';
  return s + place(pointHand(L.press || 0, L.ext ?? 1) + through, L.wrist, L.angle || 0);
}

/* wrist position that puts the fingertip exactly on a point */
export const wristFor = (tip: Point, angle: number): Point => { const o = rot(TIP, angle); return [tip[0] - o[0], tip[1] - o[1]]; };
