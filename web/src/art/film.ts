// "A short example": a 22 second story. Everything is filmFrame(t), so scrubbing is exact.
import { add, bump, clamp, ease, mix, n, out, rot, seg, soft, track, type Point } from './draw';
import { WRIST } from './hands';
import { cover, HOLD, PHONE, REST } from './hero';
import { drawPerson, room, type Phone, type Pose } from './person';
import { appScreen } from './filmPhone';
import { fade, recordedCard, stages } from './filmStages';
import type { Recording } from './recording';
import { scanScreen, shell, text } from './screen';

export const FILM_WIDTH = 960, FILM_HEIGHT = 540, FILM_SECONDS = 22;
export const POSTER_TIME = 21.8;
export const ENDING_TIME = 21.1; // when the two closing buttons appear
const DESK_PHONE: Point = [220, 419], DESK_ROTATION = -85;
const RESTING: Point = [288, 409]; // the holding hand before it takes the phone

/* ---------- acting ---------- */
function acting(t: number): Pose {
  const br = Math.sin(t * Math.PI / 2) * 1.5;
  const blink = Math.max(...[.45, 1.9, 4.3, 6.7, 9, 12, 15.9, 19.9, 21.5].map((a) => bump(t, a, a + .22)));

  /* phone: flat on the desk, then picked up */
  const lift = ease(t, 2.75, 3.6);
  const phone: Phone = { x: mix(DESK_PHONE[0], PHONE.x, lift), y: mix(DESK_PHONE[1], PHONE.y, lift) - 8 * Math.sin(Math.PI * lift),
    rot: mix(DESK_ROTATION, PHONE.rot, lift), flat: 1 - ease(t, 2.8, 3.4), held: t >= 2.75 };
  const grab = add(DESK_PHONE, rot(WRIST, DESK_ROTATION)); // where the wrist is as it takes the phone
  const rest = mix(RESTING, grab, ease(t, 2.15, 2.75));

  /* eyes: desk, up to us, the phone, then the screen */
  const look = track(t, [[0, [1, 5]], [.35, [1, 5]], [.8, [0, 0]], [1.55, [0, 0]], [1.95, [5, 6]], [2.8, [5, 6]], [3.6, [4, 2]]]);
  const light = ease(t, 6.25, 6.5) * (1 - ease(t, 12.2, 12.5)); // on for as long as the app scans
  let pose: Pose = {
    breath: br, blink, look, tilt: track(t, [[0, 0], [.8, -3], [1.55, -3], [2.1, 4], [3.6, 2]]),
    brow: Math.max(bump(t, .7, 1.6), bump(t, 1.7, 2.4)), smile: track(t, [[0, .1], [.6, .1], [1.1, .85], [1.8, .6], [2.4, .2]]),
    point: { elbow: REST.elbow, wrist: REST.wrist, angle: REST.angle, ext: 0 },
    hold: { elbow: HOLD.elbow, rest, restAngle: 178 }, phone: { ...phone, light }, mug: [56, 402],
  };

  /* covering the camera: the same gesture as the home loop */
  if (t > 6.2 && t < 19) {
    const k = ease(t, 7.2, 8.5), settle = t > 8.5 && t < 9.2 ? Math.sin((t - 8.5) * 13) * Math.exp(-(t - 8.5) * 6) : 0;
    const c = cover(k, { antic: bump(t, 6.9, 7.5), settle, br });
    pose = { ...pose, smile: .25, point: { ...c.point, press: ease(t, 8.4, 8.62) }, phone: { ...c.phone, light }, lift: 6 * k, tilt: 2 + 3 * k };
  }

  /* the ending: phone lowered, hand resting, eyes to the viewer, a smile and a small nod */
  if (t >= 19) {
    const away = ease(t, 19.5, 20), nod = Math.max(bump(t, 20.4, 20.9), .6 * bump(t, 20.9, 21.3));
    pose = { ...pose, look: [mix(4, 0, away), mix(2, 0, away) + 4 * nod], tilt: mix(3, -3, away),
      smile: mix(.3, 1, away), brow: bump(t, 19.7, 20.6), breath: br - 2 * nod,
      phone: { x: 262, y: 366, rot: 12, held: true } };
  }
  return pose;
}

/* ---------- camera ---------- [x, y, zoom] of the world point in the middle */
const view = (t: number) => track(t, [[0, [200, 300, 1.45]], [1.6, [200, 300, 1.48]], [2.8, [208, 302, 1.5]], [3.6, [215, 280, 1.85]], [6.2, [220, 282, 1.95]],
  [7.3, [216, 284, 2.1]], [9.4, [218, 282, 2.16]], [18.99, [218, 282, 2.16]], [19, [292, 272, 1.66]], [22, [296, 272, 1.6]]]);

/* ---------- overlays ---------- */
const window_ = (t: number, a: number, b: number, d = .3) => ease(t, a, a + d, soft) * (1 - ease(t, b - d, b, soft));

const CAPTIONS: [number, number, string][] = [
  [1, 3.8, 'Curious about your blood pressure?'], [4.1, 6.1, 'Open the app and tap “With your finger”'],
  [6.2, 7.7, 'Your phone’s light turns on'], [7.75, 9.5, 'Cover the camera and the light with a fingertip'], [9.7, 12.6, 'The app records your pulse'],
  [12.9, 14.7, 'The signal is cleaned'], [14.9, 16.7, 'It is prepared for the models'],
  [16.9, 18.9, 'Machine learning models predict your blood pressure'],
];
const captions = (t: number) => CAPTIONS.map(([a, b, words]) => {
  const w = words.length * 14.4 + 56, y = 464 + 10 * (1 - out(seg(t, a, a + .5)));
  return fade(`<rect x="${n((FILM_WIDTH - w) / 2)}" y="${n(y)}" width="${n(w)}" height="54" rx="12" fill="#fff" stroke="#dcd5e0"/>`
    + text(FILM_WIDTH / 2, n(y + 37), words, 30), window_(t, a, b));
}).join('');

/* a screen that turns out of the small phone, solid all the way: k 0 = on the phone, 1 = large */
function grown(body: string, k: number, at: number[], ph: Phone) {
  if (k <= .002) return '';
  const from = [FILM_WIDTH / 2 + (ph.x - at[0]) * at[2], FILM_HEIGHT / 2 + (ph.y - at[1]) * at[2]];
  const s = mix(68 * at[2] / 370, 1.2, k), [x, y] = mix(from, [480, 232], k);
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(ph.rot * (1 - k))}) scale(${n(s * soft(clamp(k * 6)))} ${n(s)}) translate(-90 -185)">${body}</g>`;
}

function result(t: number) {
  const k = ease(t, 19.4, 19.9, out);
  return fade(`<g transform="translate(556 ${n(72 + 24 * (1 - k))})"><rect width="344" height="224" rx="12" fill="#fff" stroke="#dcd5e0" stroke-width="2"/>
${text(172, 96, '118 / 74', 66, '#33263a', 700)}${text(172, 140, 'Predicted blood pressure', 26, '#5a4c61', 400)}
<rect x="118" y="166" width="108" height="36" rx="8" fill="#e9e2ec"/>${text(172, 191, 'Example', 22, '#4d2e54')}</g>`, k);
}

/** The whole picture at second t, as SVG content for a 960 x 540 view. */
export function filmFrame(t: number, recording: Recording | null) {
  t = clamp(t, 0, FILM_SECONDS);
  const at = view(t), pose = acting(t);
  let s = `<rect width="${FILM_WIDTH}" height="${FILM_HEIGHT}" fill="#dde7da"/><g transform="translate(${FILM_WIDTH / 2} ${FILM_HEIGHT / 2}) scale(${n(at[2])}) translate(${n(-at[0])} ${n(-at[1])})">${room()}${drawPerson(pose)}</g>`;
  /* soften the room while a screen or diagram is in front */
  const wash = Math.max(.7 * window_(t, 3.8, 6.8, .6), ease(t, 9.6, 10.5) * (1 - ease(t, 19.05, 19.4)));
  s += `<rect width="${FILM_WIDTH}" height="${FILM_HEIGHT}" fill="#eef3ec" opacity="${n(wash)}"/>`;
  if (t > 3.8 && t < 6.9) s += grown(appScreen(t), ease(t, 3.9, 4.65) * (1 - ease(t, 6.15, 6.8)), at, pose.phone);
  if (t >= 9.4 && t < 19.1) {
    const screen = shell(scanScreen({ near: 1, on: 1, t, time: t - 8.8, progress: seg(t, 8.7, 12.2) }));
    let middle = fade(grown(screen, ease(t, 9.4, 10.3), at, pose.phone), 1 - 2.5 * ease(t, 10.3, 10.9));
    if (t >= 10.3) middle += fade(recordedCard(t, recording), ease(t, 10.3, 10.7)) + stages(t, recording);
    s += fade(middle, 1 - ease(t, 18.85, 19.1));
  }
  return s + result(t) + captions(t);
}
