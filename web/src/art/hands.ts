// The two hands: one pointing, one holding the phone.
import { clip, line, mix, n, path, type Point } from './draw';

export const SKIN = { base: '#d29b7c', shade: '#b97f63', light: '#ddab8d' };

/* The pointing hand, seen from the back. Wrist at 0,0, fingers along +x, 72 long.
   One outline for palm, index and curled fingers. ext 1: index out, 0: relaxed. */
export const TIP: Point = [71, -6];
export function pointHand(press = 0, ext = 1) {
  const x = mix(49, TIP[0], ext), y = mix(1.500, -6, ext), fat = 1 + .12 * press;
  const hand = `M-6 -9.5C3 -10 9 -13.500 19 -14.500C27 -15.200 33 -13.500 38 -12.200`
    + `C${n(mix(43, 47, ext))} ${n(mix(-10, -11, ext))} ${n(x - 9)} ${n(y - 5.200 * fat)} ${n(x - 4)} ${n(y - 4.600 * fat)}`
    + `C${n(x + 1.500)} ${n(y - 3.800 * fat)} ${n(x + 1.500)} ${n(y + 4.200 * fat)} ${n(x - 4.500)} ${n(y + 4.800 * fat)}`
    + `C${n(mix(44, 58, ext))} ${n(mix(4.500, 0, ext))} ${n(mix(46, 50, ext))} ${n(mix(4.500, -.8, ext))} 43 1`
    + `C48.500 1.500 50 8.500 44.500 10C47.500 13 45.500 18 40 17.500C38 21 31 21 24 18C15 15 8 10.500 -6 9.5Z`;
  const thumb = 'M10 -10C17 -18 28 -18.500 35 -15.500C39 -13.500 37.500 -9 32 -9.500C25 -10 18 -8 12 -6Z';
  return path(hand, SKIN.base)
    + path(thumb, SKIN.base)
    + line('M15 -8.200C21 -9.800 26 -10.400 32 -9.500', SKIN.shade, 1.5)
    + line('M43 1.600Q38 2 34 .8M44 10.200Q39 10.800 35 9.400', SKIN.shade, 1.4);
}

/* The holding hand, in the phone's coordinates (34 x 68, centred). Palm behind the phone,
   the four fingers lie across its back as one shape. The thumb is out of sight. */
export const WRIST: Point = [28, 45];
export const holdBehind = () => path('M10 -1C17 -5 23 1 24.500 9C26.500 19 31 28 36 40L22 52C17 46 8 40 5 31C3 20 5 6 10 -1Z', SKIN.base);
const fingers = 'M22 3C15 0 8 -.5 3 .5C-2 1.500 -2 7.500 3 8.200C-4 8 -5 15.500 1 16.200C-4.500 17 -3.500 23.500 2 23.500C-.500 26 1 30 6 30C11 31.500 17 33 24 31C28 22 27 10 22 3Z';
export function holdFront() {
  return clip('M-17 -34h34v68h-34Z', path(fingers, '#2c2033', 'transform="translate(-1.500 2)"'))
    + path(fingers, SKIN.base)
    + line('M3 8.200Q8 8.700 13 10M1.500 16.200Q7 16.400 12.500 17.800M2.500 23.500Q7 23.500 11.500 24.800', SKIN.shade, 1.1);
}
