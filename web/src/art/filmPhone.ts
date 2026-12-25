// The film's large phone screen: the app's first page, a tap, then the finger screen sliding in.
import { add, bump, ease, limb, mix, n, out, path, place, rot, soft, track, uniqueId, type Point } from './draw';
import { pointHand, TIP } from './hands';
import { TOP } from './person';
import { scanScreen, shell, text, trace, wave } from './screen';

export function appScreen(t: number) {
  const down = ease(t, 5.25, 5.38) * (1 - ease(t, 5.45, 5.65)), chosen = ease(t, 5.35, 5.5);
  const swap = ease(t, 5.75, 6.05, soft);
  const button = (y: number, label: string, fill: string, ink: string, scale = 1) =>
    `<g transform="translate(90 ${y}) scale(${n(scale)})"><rect x="-68" y="-22" width="136" height="44" rx="10" fill="${fill}"/>${text(0, 5, label, 14, ink)}</g>`;
  const home = text(90, 66, 'Blood Pressure', 17) + text(90, 88, 'Predictor', 17)
    + trace(wave(38, 142, 130, 24, 0, { beat: 46 }), 3)
    + button(204, 'With your finger', chosen ? '#20518b' : '#2a65a8', '#fff', 1 - .07 * down)
    + button(258, 'With your face', '#e3edf6', '#15396b')
    + `<circle cx="90" cy="204" r="${n(8 + 56 * out(Math.min(1, Math.max(0, (t - 5.35) / .45))))}" fill="#fff" opacity="${n(.35 * bump(t, 5.35, 5.8))}"/>`;

  /* a fingertip comes in from below, taps once and leaves */
  const tip = track<Point>(t, [[4.4, [190, 420]], [5.15, [112, 224]], [5.35, [106, 212]], [5.55, [114, 228]], [6, [200, 430]]]);
  const angle = -118, reach = rot([TIP[0] * 1.6, TIP[1] * 1.6], angle);
  const at: Point = [tip[0] - reach[0], tip[1] - reach[1]];
  const hand = path(limb(add(at, rot([-170, 0], angle)), add(at, rot([-12, 0], angle)), [30, 26, 17]), TOP.base)
    + place(pointHand(down), at, angle, 1.6);

  /* the next screen slides in, as an app would */
  const x = mix(0, 180, swap), id = uniqueId();
  return `${shell('')}<clipPath id="${id}"><rect x="7" y="7" width="166" height="356" rx="24"/></clipPath><g clip-path="url(#${id})">
<g transform="translate(${n(-x)} 0)">${home}</g>${swap > 0 ? `<g transform="translate(${n(180 - x)} 0)">${scanScreen({ t })}</g>` : ''}</g>
<rect x="64" y="13" width="52" height="13" rx="6.5" fill="#2d3f63"/>${t > 4.4 ? `<g opacity="${n(1 - ease(t, 5.75, 6))}">${hand}</g>` : ''}`;
}
