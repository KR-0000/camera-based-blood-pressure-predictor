// The home loop: everything on screen is heroScene(t), one 8 second cycle.
import { add, bez, bump, ease, mix, n, out, rot, seg, smooth, soft, uniqueId, type Point } from './draw';
import { TIP } from './hands';
import { camera, drawPerson, room, wristFor, type Pose } from './person';
import { scanScreen, shell, type ScanState } from './screen';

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

/* wide is the side by side composition; narrow is for a phone screen */
export const LAYOUT = {
  wide: { w: 606, h: 470, panel: [404, 470], crop: '44 106 312 363', screen: [416, 36, 1.04], link: 'M340 214C372 188 396 188 418 196', minHeight: 180 },
  narrow: { w: 400, h: 430, panel: [240, 430], crop: '74 46 256 458', screen: [240, 40, .87], link: 'M196 208C214 184 228 184 244 196', minHeight: 190 },
};

export function heroScene(t: number, narrow: boolean) {
  const c = LAYOUT[narrow ? 'narrow' : 'wide'];
  const pose = heroPose(t);
  if (narrow) pose.mug = null; // no room for the mug on a phone
  const push = 1 + .06 * pose.k, cx = 220, cy = 310;
  const tap = bump(t, ON - .05, ON + .55), cam = camera(pose.phone);
  const ring = tap ? `<circle cx="${n(cam[0])}" cy="${n(cam[1])}" r="${n(7 + 12 * out(seg(t, ON - .05, ON + .55)))}" fill="none" stroke="#2a65a8" stroke-width="1.8" opacity="${n(tap * .8)}"/>` : '';
  const id = uniqueId();
  return `<clipPath id="${id}"><rect width="${c.panel[0]}" height="${c.panel[1]}" rx="12"/></clipPath>
<g clip-path="url(#${id})"><svg width="${c.panel[0]}" height="${c.panel[1]}" viewBox="${c.crop}" preserveAspectRatio="xMidYMax slice"><g transform="translate(${cx} ${cy}) scale(${n(push)}) translate(${-cx} ${-cy})">${room(false)}${drawPerson(pose)}${ring}</g></svg></g>
<path d="${c.link}" fill="none" stroke="#2a65a8" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="1 8"/>
<g transform="translate(${c.screen[0]} ${c.screen[1]}) scale(${c.screen[2]})">${shell(scanScreen(screenState(t)))}</g>`;
}
