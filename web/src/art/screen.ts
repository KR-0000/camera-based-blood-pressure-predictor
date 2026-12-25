// The phone screen as the character sees it. 180 x 370 units, origin top left.
import { cameraView } from './cameraView';
import { clamp, line, n } from './draw';

const BEAT = 8 / 9; // seconds; divides the home loop exactly

/* one camera pulse: quick rounded rise, slower fall with a small shoulder */
function pulse(phase: number) {
  let v = 0;
  for (let k = -1; k <= 1; k++) {
    const x = phase - Math.floor(phase) + k;
    v += Math.exp(-(((x - .24) / (x < .24 ? .085 : .17)) ** 2)) + .3 * Math.exp(-(((x - .58) / .12) ** 2));
  }
  return v;
}

/* a trace scrolling leftward; reveal draws it on from the left */
export function wave(x0: number, x1: number, mid: number, amp: number, t: number, { reveal = 1, beat = 62 } = {}) {
  const end = x0 + (x1 - x0) * clamp(reveal);
  let d = '';
  for (let x = x0; x <= end + .01; x += 2) {
    const phase = (x - x0) / beat + t / BEAT;
    d += `${d ? 'L' : 'M'}${n(x)} ${n(mid - amp * (pulse(phase) - .4))}`;
  }
  return d;
}

export const trace = (d: string, w = 3.4) => line(d, '#d9705f', w);
export const text = (x: number, y: number, s: string, size = 15, fill = '#0e2348', weight = 600) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="middle">${s}</text>`;

export const shell = (body: string) => `<rect x="0" y="0" width="180" height="370" rx="30" fill="#2d3f63"/><rect x="7" y="7" width="166" height="356" rx="24" fill="#fbfdfe"/>
${body}<rect x="64" y="13" width="52" height="13" rx="6.5" fill="#2d3f63"/>`;

/* near: finger approaching 0..1, on: covered 0..1, time: seconds since contact */
export interface ScanState { t: number; near?: number; on?: number; time?: number; progress?: number }

export function scanScreen({ near = 0, on = 0, time = 0, t, progress = 0 }: ScanState) {
  const before = n(1 - clamp(on * 2)), after = n(clamp(on * 2 - 1));
  let s = text(90, 50, 'With your finger', 13, '#46587a', 400);
  s += `<g opacity="${before}" transform="translate(90 114)">${cameraView(near)}</g>`;
  s += `<g opacity="${after}"><circle cx="90" cy="114" r="40" fill="#f4e3da"/>${line('M76 115l10 10 19-21', '#2a65a8', 6)}</g>`;
  s += `<circle cx="90" cy="114" r="47" fill="none" stroke="#d8e2ec" stroke-width="5"/>`;
  if (progress > 0) s += `<circle cx="90" cy="114" r="47" fill="none" stroke="#2a65a8" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="${n(progress * 100)} 100" transform="rotate(-90 90 114)" opacity="${after}"/>`;
  s += `<g opacity="${before}">${text(90, 193, 'Place your finger', 16.5)}${text(90, 214, 'on the camera', 16.5)}</g>`;
  s += `<g opacity="${after}">${text(90, 193, 'Measuring', 16.5)}${text(90, 214, 'blood pressure', 16.5)}</g>`;
  s += `<rect x="18" y="236" width="144" height="92" rx="10" fill="#f0f5f9"/>`;
  s += line('M28 292H152', '#d3dfea', 2);
  if (on > .3) s += `<g opacity="${n(clamp((on - .3) * 2))}">${trace(wave(28, 152, 289, 30, t, { reveal: time / 1.4 }))}</g>`;
  return s + text(90, 348, on > .5 ? 'Hold still' : 'Rest your finger gently', 11, '#46587a', 400);
}
