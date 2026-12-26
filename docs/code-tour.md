# A tour of the code

Start here if you want to understand the project, or if you are coming back to it after a while.

## The big picture

There are two halves, and they never run at the same time.

- **Python (already done).** Hospital recordings were cleaned and used to train two small networks. The result is one file, `web/public/model/bp.onnx`.
- **The website (what runs today).** Plain files with no server. The camera, the signal processing and the networks all run in the visitor's browser.

```text
Python, once:    raw recordings -> cleaning -> training -> weights -> bp.onnx
                 data/             cleaning/   models/     models/    export/

Website, live:   camera -> colors -> scan -> pulse -> heart rate
                 camera.ts Reader.ts scan.ts pulse.ts     |
                                                          +-> clear enough? -> bp.onnx -> blood pressure
                                                                               model.ts
```

One idea explains most of the code: **heart rate needs only the rhythm, but blood pressure needs the exact shape of each beat.** Noise ruins the shape long before it ruins the rhythm. So every scan tries for both, and often ends with a heart rate only.

## If you read only six files

Read them in this order, all in `web/src`.

| File | What it does |
| --- | --- |
| `components/scan/useScan.ts` | Connects a scan screen to the code below: ready, live, analyzing, done |
| `capture/scan.ts` | One scan from start to finish. It decides when to record, when to stop and what to show |
| `capture/camera.ts` | Turns the camera on and off, and calls a function for every new video frame |
| `capture/fingerReader.ts` | Turns one frame into 12 average colors, and tells whether a finger covers the lens |
| `signal/pulse.ts` | Turns colors over time into a pulse, and rejects bad ones. The longest file |
| `signal/model.ts` | Runs the networks on 5 seconds of pulse |

## What happens in a finger scan

1. `camera.ts` opens the back camera and its light.
2. `exposure.ts` takes over the phone's brightness, because its automatic corrections are larger than a pulse.
3. `fingerReader.ts` makes a `Sample` from every frame: the time, 12 colors and whether the finger is on.
4. `scan.ts` waits for 3 steady seconds, then records. From 15 seconds on, it looks for a clear pulse once a second.
5. If the pulse is clear, recording stops and the networks predict blood pressure.
6. If it is still unclear after 35 seconds, `steadyRate.ts` looks for a rhythm in the whole recording.
7. `Results.tsx` shows both numbers, the heart rate only, or one tip for the next try.

A face scan is the same with `faceReader.ts` instead: it finds the face and reads the forehead and cheeks. If its pulse stays unclear, it uses the clearest 15 seconds.

## The most important pieces of code

**Is a finger on the lens?** Light through a finger is mostly red, and out of focus, so it changes smoothly. (`capture/fingerReader.ts`)

```ts
const red = r >= RED_OVER_OTHERS * b && (r >= RED_OVER_OTHERS * g || r >= CEILING)
return { regions: patches.map(mean), finger: { covered: red && step <= MAX_STEP * r } }
```

**Is it clear enough for blood pressure?** This one check decides between the two results. The limits are 18 frames a second and 10 dB, which means ten times more pulse than noise. (`capture/scan.ts`)

```ts
const clearEnough = (samples: Sample[], pulse: Pulse) =>
  frameRate(samples) >= MIN_MODEL_FPS && pulse.snrDb > MIN_MODEL_SNR_DB
```

**Finding a very faint rhythm.** Try every heart rate from 42 to 210, add up how strongly each one appears in overlapping 15-second pieces, and accept the winner only if it clearly stands out. (`signal/steadyRate.ts`)

```ts
rates.forEach((bpm, i) => (total[i] += (power(piece, bpm) + 0.5 * power(piece, 2 * bpm)) / strength))
...
const clear = total[best] >= MIN_HEIGHT * median(total) && total[best] >= MIN_LEAD * next
return clear ? rates[best] : null
```

**What the networks read.** Not the raw pulse, but three versions of it: filtered, its slope and its curvature. The website must do exactly what training did, so this exists twice: in `models/signals.py` and in `web/src/signal/preprocess.ts`. A test compares them. (`signal/preprocess.ts`)

```ts
channels.set(filtered.subarray(PADDING, PADDING + SAMPLES), 0)
channels.set(derivative(filtered, FIRST_DERIVATIVE), SAMPLES)
channels.set(derivative(filtered, SECOND_DERIVATIVE), 2 * SAMPLES)
```

**Running the networks.** 3 x 625 numbers go in, two pressures come out. (`signal/model.ts`)

```ts
const input = new ort.Tensor('float32', preprocess(raw), [1, 3, SAMPLES])
const { pressure } = await (await session).run({ waveforms: input })
const [sbp, dbp] = pressure.data as Float32Array
```

**The ResNet's building block.** The input is added back to the output, so each block only learns a correction. (`models/networks.py`)

```python
def forward(self, x):
    return self.activation(self.body(x) + self.shortcut(x))
```

**Mixing the two networks.** 86% ResNet and 14% short CNN. (`models/networks.py`)

```python
def predict_blend(networks, inputs):
    return sum(share * predict(network, inputs, scaling) for network, scaling, share in networks.values())
```

## Where to change things

| To change | Open |
| --- | --- |
| What a scan says while it runs, or when it fails | `web/src/components/scan/words.ts` |
| The result screen | `web/src/components/scan/Results.tsx` |
| When a blood pressure is shown | The limits at the top of `web/src/capture/scan.ts` |
| The home page | `web/src/pages/Home.tsx` |
| The drawings and the walkthrough | `web/src/art/` (`film.ts` holds the walkthrough's scenes) |
| The people on the Real examples page | `web/src/components/examples/people.ts` |
| The networks | `models/networks.py`, then train and export as in the [README](../README.md) |
| Hosting and security headers | `render.yaml` |

Files written by a program, so do not edit them by hand: `web/public/model/bp.onnx`, `web/public/data/examples.json`, `web/src/signal/fixtures.json` and `web/src/components/about/data.json`. They come from `export/`.

The reasons behind the choices, with their numbers, are in [DECISIONS.md](../DECISIONS.md).
