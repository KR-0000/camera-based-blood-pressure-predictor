// The one camera drawing: the corner of the phone back the character holds, seen close, with a finger sliding onto it.
import { limb, mix, n, path, uniqueId } from './draw';
import { SKIN } from './hands';

export const VIEW_RADIUS = 40;

/* A round view centred on 0,0. near: 0 the finger is away, 1 it covers the main lens and the light. The light is on, as it is during a real scan. */
export function cameraView(near: number) {
  const id = uniqueId();
  const lens = (x: number, y: number, r: number) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#0a1022" stroke="#5a4c61" stroke-width="1.8"/><circle cx="${n(x - r * .3)}" cy="${n(y - r * .3)}" r="${n(r * .3)}" fill="#9db4e8"/>`;
  /* the finger pad comes in from the lower left */
  const finger = path(limb([13, -8], [-48, 34], [15, 17, 19]), SKIN.base)
    + path(limb([14, -10], [4, -4], [8, 8]), SKIN.light)
    + path(limb([15, -10], [5, -4], [9, 7]), '#f58d68', `opacity="${n(.85 * near)}"`);
  return `<clipPath id="${id}"><circle r="${VIEW_RADIUS}"/></clipPath><g clip-path="url(#${id})">
<circle r="${VIEW_RADIUS}" fill="#e9e2ec"/>
<rect x="-35" y="-28" width="100" height="120" rx="18" fill="#3d2d45"/>
<path d="M-35-10a18 18 0 0 1 18-18h8c-23 8-27 60-23 100h-3z" fill="#55415e"/>
<rect x="-26" y="-19" width="33" height="53" rx="12" fill="#291d2f"/>
${lens(-10, 0, 10.5)}${lens(-10, 22, 7)}
<circle cx="18" cy="-10" r="19" fill="#ffe9a0" opacity=".35"/><circle cx="18" cy="-10" r="11" fill="#fff0b8" opacity=".65"/><circle cx="18" cy="-10" r="4.8" fill="#fffdf2"/>
<g transform="translate(${n(mix(-46, 0, near))} ${n(mix(40, 0, near))})">${finger}</g></g>`;
}
