// The home loop: everything on screen is sceneAt(t), one 8 second cycle.
import { add, bez, bump, ease, mix, n, out, rot, seg, smooth, soft, uniqueId, type Point } from './draw';
import { cameraView } from './cameraView';
import { TIP } from './hands';
import { camera, drawPerson, room, wristFor, type Pose } from './person';
import { scanScreen, shell, text, trace, wave, type ScanState } from './screen';

export const LOOP_SECONDS = 8;
/* the moment shown to people who asked for less motion: finger on the camera, pulse drawn */
export const COVERED = 4.6;
const ON = 2.35, OFF = 5.45;

export const PHONE = { x: 240, y: 322, rot: -5, held: true };
export const REST = { wrist: [142, 409] as Point, angle: 2, elbow: [96, 404] as Point };
const COVER_ELBOW: Point = [100, 412];
const AIM = -30; // finger direction while covering
export const HOLD = { elbow: [322, 408] as Point };

/* 0 = hand resting, 1 = on the camera. In quicker than out. */
const reach = (t: number) => t < 3 ? ease(t, .75, ON) : 1 - ease(t, OFF, 7.75, (x) => soft(smooth(x) * .5 + x * .5));

/* k: 0 resting .. 1 covering. The phone comes to meet the finger and gives a little. */
export function cover(k: number, { antic = 0, settle = 0, br = 0 } = {}) {
  const phone = { ...PHONE, x: PHONE.x - 3 * k, y: PHONE.y - 5 * k - br * .5 + settle * 1.8, rot: PHONE.rot - 2 * k + settle * 1.2 };
  const cam = camera(phone), dir = rot([1, 0], AIM);
  const restTip = add(REST.wrist, rot(TIP, REST.angle));
  const tip = bez(restTip, [restTip[0] - 12, restTip[1] - 50], [cam[0] - dir[0] * 34, cam[1] - dir[1] * 34], cam, k);
  const angle = mix(REST.angle, AIM, out(k)) - 8 * bump(k, 0, .75) + antic * 6;
  const wrist = wristFor([tip[0] - antic * 3, tip[1] + antic * 6], angle);
  return { phone, point: { elbow: mix(REST.elbow, COVER_ELBOW, k), wrist, angle, ext: ease(k, .06, .45) } };
}

function heroPose(t: number): Pose & { k: number } {
  const k = reach(t);
  const antic = bump(t, .35, 1.05); // small dip before lifting
  const settle = t > ON && t < ON + .7 ? Math.sin((t - ON) * 13) * Math.exp(-(t - ON) * 6) : 0;
  const press = ease(t, ON - .12, ON + .12) * (1 - ease(t, OFF - .05, OFF + .18));
  const br = Math.sin(t / LOOP_SECONDS * Math.PI * 4) * 1.5;
  const c = cover(k, { antic, settle, br });
  const blink = Math.max(bump(t, 1.5, 1.72), bump(t, 4.1, 4.32), bump(t, 6.9, 7.12));
  const glance = ease(t, .1, .7) * (1 - ease(t, 7.2, 7.9));
  return {
    breath: br, lift: 6 * k - antic * 2, tilt: 1 + 4 * ease(t, .5, ON) * (1 - ease(t, OFF + .2, 7.8)) + br * .25,
    look: [2 + 3 * glance - k, 1 + 2.5 * glance], blink,
    smile: .15 + .25 * ease(t, ON + .2, ON + 1) * (1 - ease(t, OFF, OFF + 1)), brow: bump(t, ON, ON + .9),
    point: { ...c.point, press }, hold: HOLD, phone: c.phone, mug: [62, 402], k,
  };
}

function screenState(t: number): ScanState {
  const on = ease(t, ON, ON + .45, soft) * (1 - ease(t, OFF + .1, OFF + .7, soft));
  return { near: reach(t), on, t, time: Math.min(9, Math.max(0, t - ON - .25)), progress: seg(t, ON + .3, OFF) };
}

/* where the big phone stands in the wide scene: right of the person, on the desk */
const BIG = { x: 350, y: 126, s: .78 };
export const SCENE = { left: 32, right: BIG.x + 180 * BIG.s, height: 312 };
/* on a phone there is only room for the part of that screen that matters */
const CLOSE = { x: 330, y: 150, w: 190, h: 258 };
export const CLOSE_SCENE = { left: 78, right: CLOSE.x + CLOSE.w, height: 300 };

/* the finger on the camera, and the pulse it gives, without the small print */
function closeUp(t: number) {
  const { near = 0, on = 0, time = 0, progress = 0 } = screenState(t), cx = CLOSE.x + CLOSE.w / 2;
  const ring = (color: string, extra = '') => `<circle cx="${cx}" cy="${CLOSE.y + 82}" r="69" fill="none" stroke="${color}" stroke-width="7" ${extra}/>`;
  return `<rect x="${CLOSE.x}" y="${CLOSE.y}" width="${CLOSE.w}" height="${CLOSE.h}" rx="26" fill="#fbfdfe" stroke="#3d2d45" stroke-width="7"/>`
    + `<g transform="translate(${cx} ${CLOSE.y + 82}) scale(1.55)">${cameraView(near)}</g>` + ring('#dcd5e0')
    + (progress ? ring('#613c69', `stroke-linecap="round" pathLength="100" stroke-dasharray="${n(progress * 100)} 100" transform="rotate(-90 ${cx} ${CLOSE.y + 82})" opacity="${n(on)}"`) : '')
    + (on < .3 ? `<g opacity="${n(1 - on / .3)}">${text(cx, CLOSE.y + 190, 'Place your finger', 21)}${text(cx, CLOSE.y + 217, 'on the camera', 21)}</g>` : '')
    + (on > .3 ? `<g opacity="${n((on - .3) / .7)}">${trace(wave(CLOSE.x + 20, CLOSE.x + CLOSE.w - 20, CLOSE.y + 212, 34, t, { reveal: time / 1.4, beat: 56 }), 6)}</g>` : '');
}

/** The person at the desk, with the wall and desk running to the edges and the phone's screen enlarged beside them. */
export function sceneAt(t: number, narrow = false) {
  const pose = heroPose(t);
  const light = ease(t, .3, .55) * (1 - ease(t, 7.3, 7.6));
  pose.phone = { ...pose.phone, light };
  if (narrow) pose.mug = null;
  const { x, y } = pose.phone;
  const far = narrow ? [CLOSE.x + 12, CLOSE.y + 8, CLOSE.y + CLOSE.h - 8] : [BIG.x + 12, BIG.y + 10, BIG.y + 370 * BIG.s - 10];
  /* two edges opening from the phone in the hand to the big one: this is that screen, seen close */
  const beam = `<path d="M${n(x + 10)} ${n(y - 30)}L${far[0]} ${far[1]}V${far[2]}L${n(x + 10)} ${n(y + 30)}Z" fill="#fff" opacity=".42"/>`;
  const screen = narrow ? closeUp(t) : `<g transform="translate(${BIG.x} ${BIG.y}) scale(${BIG.s})">${shell(scanScreen(screenState(t)))}</g>`;
  return room(false) + beam + drawPerson(pose, false) + screen; // the big phone stands where the plant would
}

/** Only the wall and the desk, for screens too small for the person. */
export const emptyDesk = () => `<rect x="-9000" y="-9000" width="18000" height="9999" fill="#dde7da"/><rect x="-9000" y="420" width="18000" height="13" fill="#c89f69"/><rect x="-9000" y="433" width="18000" height="9000" fill="#ecd6b0"/>`;

/** The person looking into the camera, their face filling the circle. 200 x 200. */
export function faceScene() {
  const id = uniqueId();
  const pose: Pose = { ...heroPose(0), look: [0, 0], tilt: 0, smile: .5, mug: null };
  return `<clipPath id="${id}"><circle cx="100" cy="100" r="92"/></clipPath><g clip-path="url(#${id})"><g transform="translate(100 104) scale(1.12) translate(-200 -208)">${room(false)}${drawPerson(pose, false)}</g>`
    + '<rect x="40" y="28" width="120" height="140" rx="9" fill="none" stroke="#fff" stroke-width="3"/></g><circle cx="100" cy="100" r="95" fill="none" stroke="#613c69" stroke-width="5"/>';
}
