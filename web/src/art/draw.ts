// Small helpers for drawing and timing with SVG strings. No DOM.

export type Point = [number, number];

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const smooth = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);          // ease in and out
export const soft = (x: number) => .5 - .5 * Math.cos(Math.PI * x);
export const out = (x: number) => 1 - Math.pow(1 - x, 3);
export const ease = (t: number, a: number, b: number, f = smooth) => f(seg(t, a, b));
export const bump = (t: number, a: number, b: number) => Math.sin(Math.PI * seg(t, a, b)) ** 2;  // 0 -> 1 -> 0
export function mix<T extends number | number[]>(a: T, b: T, k: number): T {
  if (Array.isArray(a)) return a.map((v, i) => v + ((b as number[])[i] - v) * k) as T;
  return ((a as number) + ((b as number) - (a as number)) * k) as T;
}
/* keys: [[time, value], ...]; values are numbers or arrays */
export function track<T extends number | number[]>(t: number, keys: [number, T][], f = smooth): T {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++)
    if (t <= keys[i][0]) return mix(keys[i - 1][1], keys[i][1], f(seg(t, keys[i - 1][0], keys[i][0])));
  return keys[keys.length - 1][1];
}
export const bez = (p0: Point, p1: Point, p2: Point, p3: Point, k: number) => p0.map((_, i) => (1 - k) ** 3 * p0[i] + 3 * (1 - k) ** 2 * k * p1[i] + 3 * (1 - k) * k * k * p2[i] + k ** 3 * p3[i]) as Point;
export const rot = ([x, y]: Point, deg: number): Point => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
export const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]];
export const n = (v: number) => +v.toFixed(2);

export const path = (d: string, fill: string, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
export const line = (d: string, color: string, w: number, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
export const place = (body: string, at: Point, deg = 0, sx = 1, sy = sx) => `<g transform="translate(${n(at[0])} ${n(at[1])}) rotate(${n(deg)}) scale(${n(sx)} ${n(sy)})">${body}</g>`;
let ids = 0;
/* many drawings share one page, so clip names must never repeat */
export const uniqueId = () => `art${++ids}`;
/* body, visible only inside the shape d */
export const clip = (d: string, body: string) => { const id = uniqueId(); return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${body}</g>`; };

/* closed curve through points (Catmull-Rom) */
function blob(p: Point[]) {
  const m = p.length, at = (i: number) => p[(i + m) % m];
  let d = `M${n(p[0][0])} ${n(p[0][1])}`;
  for (let i = 0; i < m; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return d + 'Z';
}

/* A soft limb from a to b. radii are spread evenly along it, bend bows the middle sideways. */
export function limb(a: Point, b: Point, radii: number[], bend = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  const u = [dx / L, dy / L], v = [-u[1], u[0]], N = 10, left: Point[] = [], right: Point[] = [];
  const radius = (k: number) => { const x = k * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(x)); return mix(radii[i], radii[i + 1], soft(x - i)); };
  for (let i = 0; i <= N; i++) {
    const k = i / N, r = radius(k), s = bend * Math.sin(Math.PI * k);
    const c = [a[0] + dx * k + v[0] * s, a[1] + dy * k + v[1] * s];
    left.push([c[0] + v[0] * r, c[1] + v[1] * r]);
    right.push([c[0] - v[0] * r, c[1] - v[1] * r]);
  }
  const cap = (c: number[], r: number, from: number) => [1, 2, 3].map((i): Point => { const g = from - i * Math.PI / 4; return [c[0] + r * Math.cos(g), c[1] + r * Math.sin(g)]; });
  const side = Math.atan2(v[1], v[0]);
  return blob([...left, ...cap(b, radius(1), side), ...right.reverse(), ...cap(a, radius(0), side + Math.PI)]);
}
