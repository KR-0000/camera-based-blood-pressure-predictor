// The five "How it works" steps. Each draws itself at progress u (0..1) inside w x h screen pixels.
import { clamp, line, n, type Point } from './draw';
import { linePath, type Recording } from './recording';

export interface Step {
  name: string;
  ms: number;
  text: string;
  label: string;
  draw: (w: number, h: number, u: number, r: Recording) => string;
}

const RATE = 125; // samples a second in the recording

const text = (x: number, y: number, s: string, size = 16, { weight = 400, muted = false, anchor = 'middle' } = {}) =>
  `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${muted ? '#5a4c61' : '#33263a'}">${s}</text>`;
const pulseLine = (d: string) => line(d, '#c4553f', 2.4);
const thinLine = (d: string) => line(d, '#5a4c61', 1.6, 'opacity="0.7"');
const wire = (d: string, extra = '') => line(d, '#cfc3d4', 2.5, extra);
const box = (x: number, y: number, w: number, h: number, stroke = '#dcd5e0', fill = '#fff') =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`;
const ease = (u: number) => { const k = clamp(u); return k * k * (3 - 2 * k); };

/* a small heartbeat shape riding along a wire; head runs from 0 to 1 + its own length */
function travelling(at: (k: number) => Point, head: number) {
  const LENGTH = .4;
  let d = '';
  for (let i = 0; i <= 24; i++) {
    const part = i / 24, k = head - LENGTH * (1 - part);
    if (k < 0 || k > 1) continue;
    const beat = Math.exp(-(((part - .55) / .13) ** 2)) - .3 * Math.exp(-(((part - .28) / .1) ** 2));
    const [x, y] = at(k);
    d += `${d ? 'L' : 'M'}${n(x)} ${n(y - 16 * beat)}`;
  }
  return d && line(d, '#c4553f', 3);
}

/* the point at k along a cubic curve */
const curve = ([a, b, c, d]: Point[]) => (k: number): Point => {
  const m = 1 - k;
  return [0, 1].map((i) => m ** 3 * a[i] + 3 * m * m * k * b[i] + 3 * m * k * k * c[i] + k ** 3 * d[i]) as Point;
};
const curvePath = ([a, b, c, d]: Point[]) => `M${a}C${b} ${c} ${d}`;

/* where each heartbeat peaks */
function peaks(values: number[]) {
  const found: number[] = [];
  for (let i = 1; i < values.length - 1; i++) {
    const top = values[i] > .6 && values[i] > values[i - 1] && values[i] >= values[i + 1];
    if (top && (!found.length || i - found[found.length - 1] > RATE * .4)) found.push(i);
  }
  return found;
}

const MODELS = ['ResNet', 'CNN'];

export const STEPS: Step[] = [
  {
    name: 'Data extraction', ms: 4000,
    text: 'The camera reads the average color of your skin many times a second. Blood absorbs light, so the color changes slightly with each heartbeat.',
    label: 'A patch of skin changes color slightly with each heartbeat, and each reading becomes one dot of a signal',
    draw(w, h, u, r) {
      const count = 50, seen = Math.max(1, Math.round(u * count));
      const frames = Array.from({ length: count }, (_, i) => r.pulse[Math.round((i * RATE) / 30)]); // 30 frames a second
      const side = Math.min(h - 70, w * .3), top = (h - side - 30) / 2 + 6;
      const color = (k: number) => `hsl(${21 - k * 5},${48 + k * 6}%,${68 - k * 7}%)`;
      const gx = side + 44, gw = w - gx - 14;
      const point = (i: number): Point => [gx + (i / (count - 1)) * gw, top + side - 8 - frames[i] * (side - 16)];
      let out = `<rect x="14" y="${n(top)}" width="${n(side)}" height="${n(side)}" rx="16" fill="${color(frames[seen - 1])}"/>` + text(14 + side / 2, top + side + 26, 'Your skin');
      out += wire(frames.slice(0, seen).map((_, i) => `${i ? 'L' : 'M'}${point(i)}`).join(''));
      for (let i = 0; i < seen; i++) out += `<circle cx="${n(point(i)[0])}" cy="${n(point(i)[1])}" r="${w < 500 ? 3 : 4.5}" fill="${color(frames[i])}"/>`;
      return out + text(gx + gw / 2, top + side + 26, 'One color value per frame');
    },
  },
  {
    name: 'Data cleaning', ms: 3200,
    text: 'Slow drift from light and movement, and fast camera noise, are filtered out, leaving the pulse.',
    label: 'A noisy signal above becomes a clean pulse below',
    draw(w, h, u, r) {
      const rowHeight = h / 2 - 34, width = w - 28;
      const cut = Math.max(2, Math.round(ease(u) * r.pulse.length));
      return text(14, 20, 'Before', 16, { anchor: 'start' }) + thinLine(linePath(r.noisy, 14, 30, width, rowHeight))
        + text(14, h / 2 + 20, 'After', 16, { anchor: 'start' })
        + pulseLine(linePath(r.pulse.slice(0, cut), 14, h / 2 + 30, width * ((cut - 1) / (r.pulse.length - 1)), rowHeight));
    },
  },
  {
    name: 'Heart rate', ms: 3600,
    text: 'The site finds the rhythm that repeats most strongly in the pulse and counts it per minute. No machine learning is needed for this step.',
    label: 'A pulse with each repeat marked, giving its number of beats per minute',
    draw(w, h, u, r) {
      const width = w - 28, marks = peaks(r.pulse);
      const height = Math.min(h - 130, width * .5); // a tall narrow card must not stretch the beats
      const spare = (h - 130 - height) / 2;
      const gap = (marks[marks.length - 1] - marks[0]) / (marks.length - 1) / RATE; // seconds
      const at = (i: number) => 14 + (i / (r.pulse.length - 1)) * width;
      const shown = Math.floor(u * (marks.length + 1));
      let out = pulseLine(linePath(r.pulse, 14, 20, width, height));
      marks.slice(0, shown).forEach((i, k) => {
        out += line(`M${n(at(i))} 12V${n(28 + height)}`, '#613c69', 1.6)
          + (k ? line(`M${n(at(marks[k - 1]))} ${n(38 + height)}H${n(at(i))}`, '#613c69', 1.6) : '');
      });
      if (shown > 1) out += text(w / 2, height + 60, `Repeats every ${gap.toFixed(2)} seconds`);
      if (u > .75) out += text(w / 2, height + 114, `${Math.round(60 / gap)} beats per minute`, 26, { weight: 600 });
      return `<g transform="translate(0 ${n(spare)})">${out}</g>`;
    },
  },
  {
    name: 'Machine learning models', ms: 3600,
    text: 'Small neural networks, about 75,000 parameters in total, each read 5 seconds of pulse, its slope and its curvature. Nothing else goes in: no photo, no age, no name.',
    label: 'Pulse, slope and curvature go into neural networks',
    draw(w, h, u, r) {
      const width = w * .46, row = (h - 20) / 3;
      const boxX = w * .68, boxW = w - boxX - 8, boxH = Math.min(86, h / 2 - 22);
      const start = width + 20, fork = start + (boxX - start) * .4, mid = h / 2;
      let out = '';
      ([['Pulse', r.pulse], ['Slope', r.slope], ['Curvature', r.curve]] as const).forEach(([name, values], i) => {
        const y = 8 + i * row;
        out += text(12, y + 14, name, 16, { anchor: 'start' }) + (i ? thinLine : pulseLine)(linePath(values, 12, y + 24, width, row - 38));
      });
      /* one pulse runs along the shared wire, then splits into both branches */
      const trunk = (k: number): Point => [start + (fork - start) * k, mid];
      out += wire(`M${start} ${mid}H${fork}`);
      const lit = ease((u - .72) / .2);
      MODELS.forEach((name, i) => {
        const y = mid + (i ? 10 : -10 - boxH);
        const branch: Point[] = [[fork, mid], [(fork + boxX) / 2, mid], [(fork + boxX) / 2, y + boxH / 2], [boxX - 4, y + boxH / 2]];
        out += wire(curvePath(branch)) + box(boxX, y, boxW, boxH)
          + `<g opacity="${n(lit)}">${box(boxX, y, boxW, boxH, '#613c69', '#e9e2ec')}</g>`
          + text(boxX + boxW / 2, y + boxH / 2 - 2, name, 18, { weight: 600 })
          + text(boxX + boxW / 2, y + boxH / 2 + 20, 'network', 14, { muted: true })
          + (u > .42 ? travelling(curve(branch), ((u - .42) / .36) * 1.4) : '');
      });
      return out + (u < .5 ? travelling(trunk, (u / .42) * 1.2) : '');
    },
  },
  {
    name: 'Prediction', ms: 3000,
    text: 'Their answers are combined (this is called an ensemble) into two numbers, the top and bottom of your blood pressure.',
    label: 'The answers of the networks combine into one example prediction, 117 over 64',
    draw(w, h, u) {
      const boxW = Math.min(170, w * .36), cardW = Math.min(320, w - 40);
      const tight = h < 230 ? 12 : 0; // tightens the card on short phones
      const cardY = Math.max(96, h - 140 + 2 * tight);
      let out = '';
      MODELS.forEach((name, i) => {
        const x = w / 2 + (i ? 14 : -14 - boxW), from = x + boxW / 2;
        const path: Point[] = [[from, 62], [from, cardY - 14], [w / 2, 66], [w / 2, cardY - 2]];
        out += box(x, 8, boxW, 54, '#613c69', '#e9e2ec') + text(from, 41, name, 18, { weight: 600 })
          + wire(curvePath(path)) + (u < .65 ? travelling(curve(path), (u / .6) * 1.4) : '');
      });
      return out + `<g opacity="${n(ease((u - .55) / .4))}">${box(w / 2 - cardW / 2, cardY, cardW, 132 - 2 * tight)}
${text(w / 2, cardY + 62 - tight, '117 / 64', w <= 420 ? 42 : 48, { weight: 600 })}
${text(w / 2 - 52, cardY + 92 - 1.5 * tight, 'top', 14, { muted: true })}${text(w / 2 + 52, cardY + 92 - 1.5 * tight, 'bottom', 14, { muted: true })}
${text(w / 2, cardY + 118 - 1.6 * tight, 'mmHg, an example', 14, { muted: true })}</g>`;
    },
  },
];
