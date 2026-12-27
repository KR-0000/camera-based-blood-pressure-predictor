// The middle of the film: the recorded pulse is cleaned, prepared, and read by the models.
import { clamp, ease, line, mix, n, seg, soft, uniqueId } from './draw';
import { linePath, type Recording } from './recording';
import { text, trace, wave } from './screen';

const INK = '#33263a', MUTED = '#5a4c61';
const PANELS = [30, 350, 670], TOP_Y = 112, WIDE = 260, TALL = 308;
const MIDDLE = TOP_Y + 180;
const CARD_SETTLED = 13.05;

export const fade = (body: string, opacity: number) => opacity <= 0 ? '' : `<g opacity="${n(clamp(opacity))}">${body}</g>`;
const card = (x: number, y: number, w: number, h: number) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="12" fill="#fff" stroke="#dcd5e0" stroke-width="2"/>`;
const signal = (values: number[], x: number, y: number, w: number, h: number, width = 3) =>
  trace(linePath(values, x, y, w, h), width);

/* a short beat that carries the eye from one stage to the next */
function travel(t: number, from: number, to: number, start: number) {
  const k = seg(t, start, start + .6);
  if (k <= 0 || k >= 1) return '';
  const x = mix(from - 10, to - 40, k);
  return trace(wave(x, x + 50, MIDDLE, 20, 0, { beat: 50 }), 4);
}

/* 1: a cleaning line sweeps across, leaving the smooth pulse behind it */
function cleaning(t: number, r: Recording) {
  const x = PANELS[0] + 18, w = WIDE - 36, k = ease(t, 13.1, 14.5), sweep = x + w * k, id = uniqueId(), rest = uniqueId();
  return `<clipPath id="${id}"><rect x="0" y="0" width="${n(sweep)}" height="540"/></clipPath><clipPath id="${rest}"><rect x="${n(sweep)}" y="0" width="960" height="540"/></clipPath>
<g clip-path="url(#${rest})">${line(linePath(r.noisy, x, MIDDLE - 55, w, 110), MUTED, 2)}</g>
<g clip-path="url(#${id})">${signal(r.pulse, x, MIDDLE - 55, w, 110)}</g>
${k > 0 && k < 1 ? line(`M${n(sweep)} ${MIDDLE - 70}V${MIDDLE + 70}`, '#613c69', 2.5) : ''}`;
}

/* 2: the pulse opens into three lines */
function preparing(t: number, r: Recording) {
  const x = PANELS[1] + 18, w = WIDE - 36, apart = ease(t, 15.3, 16.2);
  const rows: [string, number[]][] = [['Slope', r.slope], ['Curvature', r.curve], ['Pulse', r.pulse]];
  return fade(rows.map(([name, values], i) => {
    const row = [1, 2, 0][i], y = mix(MIDDLE - 30, TOP_Y + 76 + row * 78, apart);
    return fade(text(x + w / 2, n(y - 6), name, 17, MUTED, 400), 3 * apart - 2)
      + fade(signal(values, x, y, w, mix(70, 44, apart), 2.5), name === 'Pulse' ? 1 : apart);
  }).join(''), ease(t, 14.9, 15.2));
}

/* 3: connected dots light up from left to right */
function models(t: number) {
  const x = PANELS[2], columns = [[-50, 0, 50], [-70, -24, 24, 70], [-50, 0, 50], [0]];
  const dot = (column: number, i: number): [number, number] => [x + 45 + column * 57, MIDDLE + columns[column][i]];
  const lit = (column: number) => ease(t, 17.4 + column * .3, 17.7 + column * .3);
  let links = '', dots = '';
  columns.forEach((rows, column) => rows.forEach((_, i) => {
    const [cx, cy] = dot(column, i);
    columns[column + 1]?.forEach((_, j) => {
      const [bx, by] = dot(column + 1, j), d = `M${cx} ${cy}L${bx} ${by}`;
      links += line(d, '#dcd5e0', 2) + fade(line(d, '#b79dbd', 2), lit(column + 1));
    });
    dots += `<circle cx="${cx}" cy="${cy}" r="11" fill="#cfdccb"/>` + fade(`<circle cx="${cx}" cy="${cy}" r="11" fill="#613c69"/>`, lit(column));
  }));
  return links + dots;
}

export function stages(t: number, r: Recording | null) {
  const titles = ['Data cleaning', 'Preprocessing', 'Machine learning models'];
  const shown = [ease(t, 12.6, 13), ease(t, 13, 13.4), ease(t, 13.2, 13.6)];
  let s = titles.map((title, i) => fade(
    (i ? card(PANELS[i], TOP_Y, WIDE, TALL) + line(`M${PANELS[i] - 40} ${MIDDLE}h20m-8-8l8 8l-8 8`, '#b79dbd', 4) : '')
    + text(PANELS[i] + WIDE / 2, TOP_Y + 40, title, 21, INK), shown[i])).join('');
  /* the first stage takes over the line once the large card has become its panel */
  if (r) s += (t >= CARD_SETTLED ? cleaning(t, r) : '') + preparing(t, r);
  return s + fade(models(t), shown[2]) + travel(t, PANELS[0] + WIDE, PANELS[1], 14.7) + travel(t, PANELS[1] + WIDE, PANELS[2], 16.7);
}

/* the recorded pulse: large as it arrives, then it becomes the first stage's card */
export function recordedCard(t: number, r: Recording | null) {
  const shrink = ease(t, 12.2, 12.9, soft);
  const [x, y, w, h] = mix([130, 96, 700, 330], [PANELS[0], TOP_Y, WIDE, TALL], shrink);
  const reveal = seg(t, 10.4, 11.9), id = uniqueId();
  const pulse = r && line(linePath(r.noisy, x + w * .06, mix(y + h * .3, MIDDLE - 55, shrink), w * .88, mix(h * .5, 110, shrink)), MUTED, mix(3, 2, shrink));
  return card(x, y, w, h)
    + (pulse && t < CARD_SETTLED ? `<clipPath id="${id}"><rect x="0" y="0" width="${n(x + w * reveal)}" height="540"/></clipPath><g clip-path="url(#${id})">${pulse}</g>` : '')
    + fade(text(n(x + w / 2), n(y + 46), 'Your pulse', 26, MUTED, 400), 1 - 2 * shrink);
}
