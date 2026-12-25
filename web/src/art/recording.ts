// The real recording that the film and the "How it works" drawings show being cleaned.
import { useEffect, useState } from 'react';
import { preprocess, SAMPLES } from '../signal/preprocess';

const ID = 4; // a calm recording of about 77 beats a minute, whose beats visibly differ

/* every series runs from 0 to 1 and covers 5 seconds at 125 samples a second */
export interface Recording { noisy: number[]; pulse: number[]; slope: number[]; curve: number[] }

function unit(values: ArrayLike<number>) {
  const all = Array.from(values);
  const low = Math.min(...all), range = Math.max(...all) - low || 1;
  return all.map((v) => (v - low) / range);
}

/* repeatable jitter between -0.5 and 0.5, changing every few samples so it reads as jagged */
function jitter(i: number) {
  const at = (k: number) => { const s = Math.sin(k * 12.9898) * 43758.5453; return s - Math.floor(s) - .5; };
  const k = Math.floor(i / 6), part = i / 6 - k;
  return at(k) * (1 - part) + at(k + 1) * part;
}

async function load(): Promise<Recording> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/examples.json`);
  if (!response.ok) throw new Error(`examples.json: ${response.status}`);
  const examples: { id: number; ppg: number[] }[] = await response.json();
  const raw = unit(examples.find((e) => e.id === ID)!.ppg);
  const channels = preprocess(Float32Array.from(raw));
  const channel = (i: number) => unit(channels.subarray(i * SAMPLES, (i + 1) * SAMPLES));
  /* "before" is the same recording with slow drift and camera noise added */
  const noisy = unit(raw.map((v, i) => v + .55 * Math.sin((i / SAMPLES) * 4.2 + .6) + .45 * jitter(i)));
  return { noisy, pulse: channel(0), slope: channel(1), curve: channel(2) };
}

let loading: Promise<Recording> | null = null;

/** null until the recording has arrived; drawings show a quiet placeholder meanwhile. */
export function useRecording() {
  const [recording, setRecording] = useState<Recording | null>(null);
  useEffect(() => {
    loading ??= load();
    let shown = true;
    loading.then(
      (r) => shown && setRecording(r),
      () => (loading = null), // try again on the next visit
    );
    return () => { shown = false; };
  }, []);
  return recording;
}

/** SVG path of a 0..1 series drawn inside the box x, y, w, h. */
export const linePath = (values: number[], x: number, y: number, w: number, h: number) =>
  values.map((v, i) => `${i ? 'L' : 'M'}${(x + (i / (values.length - 1)) * w).toFixed(1)} ${(y + h - v * h).toFixed(1)}`).join('');
