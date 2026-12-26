# A tour of the code

How the project works, from hospital recordings to a prediction in the browser.

## The big picture

There are two halves, and they never run at the same time.

- **Python, run once.** Hospital recordings are cleaned, labeled and split, then used to train two small networks. The result is one file, `web/public/model/bp.onnx`.
- **The website, run live.** Plain files with no server. The camera, the signal processing and the networks all run in the visitor's browser.

```text
Python:    raw recordings -> clean and label -> split -> train -> bp.onnx
           data/             cleaning/          data/    models/  export/

Website:   camera -> colors -> pulse -> heart rate
           web/src/capture     signal/    |
                                          +-> clear enough? -> bp.onnx -> blood pressure
```

**Contents:** [Part 1: data and machine learning](#part-1-data-and-machine-learning) · [Part 2: the website](#part-2-the-website) · [Where to change things](#where-to-change-things)

---

## Part 1: Data and machine learning

### The task

Predict two numbers, systolic and diastolic pressure in mmHg, from 5 seconds of a pulse signal. This is **supervised regression on a time series**, with one model giving both numbers.

The pulse signal is called PPG (photoplethysmography): light shines through a finger, and the amount that comes back changes as blood flows. Pressure affects the shape of that wave, for example how steeply it rises. The link is indirect and differs between people, which is why the task is hard.

| Step | File |
| --- | --- |
| Cut recordings into windows, find duplicates, split | `data/load_files.py` |
| Turn the artery signal into the true pressures | `data/bp_utils.py` |
| Reject bad windows | `cleaning/pipeline.py`, run by `cleaning/clean_data.py` |
| Make the network inputs | `models/signals.py` |
| Define and mix the networks | `models/networks.py` |
| Train | `models/train.py` |
| Export for the browser | `export/website.py` |

### The data

The [UCI cuff-less blood pressure dataset](https://doi.org/10.24432/C5B602): 12,000 hospital recordings, 125 samples a second. Each has a finger PPG and, at the same moment, the pressure measured inside an artery (ABP). The PPG is the input. The ABP is used only to work out the right answer.

Recordings are cut into 5-second windows of 625 samples that do not overlap. A leftover piece at the end is dropped, not padded, because padding would invent signal.

| | Recordings | Windows |
| --- | ---: | ---: |
| Training | 8,273 | 363,965 |
| Validation | 1,769 | 75,601 |
| Test | 1,777 | 77,202 |

The counts are after cleaning. The typical training pressure is 128 / 64 (median).

### Getting the labels right

The dataset has no labels, only the artery waveform. Taking its highest and lowest points would be simple, but one spike would then set the answer. Counting every small bump as a beat, such as the dip after each main peak, is wrong too.

So the label comes from whole heartbeats. A peak must stand out by at least 10 mmHg and by half the height of the wave, each beat is paired with the low before it, and the label is the **median over beats**. (`data/bp_utils.py`)

```python
prominence = max(MIN_PROMINENCE, RELATIVE_PROMINENCE * (high - low))
peaks, _ = find_peaks(x, prominence=prominence, distance=max(1, int(round(MIN_PEAK_DISTANCE_S * fs))))
lows = np.array([a + np.argmin(x[a:b]) for a, b in zip(peaks[:-1], peaks[1:])], dtype=int)
```

### Cleaning

About 2% of the windows were removed: 11,360 of 528,128.

| Reason | Windows |
| --- | ---: |
| The pressure sensor hit its limit, so the tops are cut off | 9,579 |
| Fewer than two complete heartbeats | 1,567 |
| No pulse could be found | 88 |
| Diastolic pressure outside 30 to 150 | 73 |
| Too many missing readings | 53 |

The rules were chosen by looking at waveforms, not at model scores, so they were not tuned to improve results.

### Splitting without leakage

Windows from one recording look alike. If some were in training and others in validation, a model could recognize the recording instead of learning about pressure, and the score would look better than it is.

- The split is **by recording**, 70 / 15 / 15, never by window.
- 14 recordings were exact copies of others and were left out.
- Recordings studied by eye during exploration were placed in training.
- Input scaling is computed from training data only.
- The code refuses to open test recordings during preparation (`read_record` in `cleaning/clean_data.py`).

One gap remains: the dataset has no patient names or numbers. Two recordings of one patient could be on different sides, which would make the scores too good.

### What the networks read

Three channels of 625 numbers each: the filtered pulse, its slope and its curvature. (`models/signals.py`)

```python
filtered = sosfiltfilt(BAND_PASS, padded, axis=1).astype(np.float32)
channels = [filtered] + [
    savgol_filter(filtered.astype(np.float64), 11, 3, deriv=order, delta=1 / RATE, axis=1)
    for order in (1, 2)
]
```

- **Band-pass, 0.5 to 8 Hz.** Removes slow drift and fast noise, and keeps the heartbeat with its first few overtones.
- **Forward and backward filtering** (`sosfiltfilt`). A normal filter delays the signal; running it both ways cancels the delay, so peaks stay where they were.
- **Slope and curvature.** A network could learn these itself, but giving them directly helps a small one. A Savitzky-Golay filter smooths while it differentiates, because plain differences amplify noise.
- **Pad, filter, then trim.** A filter is unreliable at the ends of a signal. Doing the trim last improved the short CNN from 13.30 / 6.68 to 12.99 / 6.59.

### The two networks

Both are one-dimensional convolutional networks (`models/networks.py`). They slide small learned filters along the signal, so a shape is recognized wherever it occurs.

| | Short CNN | ResNet |
| --- | --- | --- |
| Structure | 3 convolutions with max pooling | 1 convolution, then 3 residual blocks |
| Parameters | 13,378 | 61,042 |
| Signal seen by one final feature | 38 samples, 0.3 seconds | 139 samples, 1.1 seconds |
| Loss | Squared error | Absolute error, plus naming the pressure range |
| Validation error | 13.08 / 6.54 | 11.45 / 5.84 |

The ResNet's features can cover a whole heartbeat, while the short CNN's see only part of one. That is a likely reason for its lead, though it also has more parameters and a different loss.

A **residual block** adds its input back to its output, so it only has to learn a correction, and gradients flow easily during training.

```python
def forward(self, x):
    return self.activation(self.body(x) + self.shortcut(x))
```

**Global average pooling** at the end averages each feature over time. It keeps the network small, and the answer barely depends on where in the window a beat falls.

### Training

AdamW, learning rate 0.001, weight decay 0.0001, batches of 256, fixed random seed. The ResNet trains for 29 epochs and the short CNN for 48; both numbers came from early stopping on recordings held out of the training group. (`models/train.py`)

The ResNet also learns a second task, **multitask learning**: naming which of five ranges each pressure is in. That part is used only in training and is not in the website's model.

```python
naming = F.cross_entropy(sbp_range, ranges[:, 0]) + F.cross_entropy(dbp_range, ranges[:, 1])
return (predicted - pressures).abs().mean() + 0.2 * naming / 2
```

### Mixing the two

The final answer is a weighted average, 86% ResNet and 14% short CNN. Averaging helps when models make different mistakes.

```python
def predict_blend(networks, inputs):
    return sum(share * predict(network, inputs, scaling) for network, scaling, share in networks.values())
```

The gain is small: 11.45 to 11.35. The shares come from an earlier mix of 80% ResNet, 13% CNN and 7% LightGBM. The LightGBM part was dropped because it added a 69 MB file to improve the error by 0.06.

### Results

On the 75,601 validation windows, as systolic / diastolic:

| | Average error (MAE) | RMSE | R² |
| --- | ---: | ---: | ---: |
| Always guessing the training median | 17.85 / 8.52 | 21.98 / 11.48 | about 0 |
| Short CNN | 13.08 / 6.54 | 17.36 / 9.40 | 0.38 / 0.30 |
| ResNet | 11.45 / 5.84 | 15.75 / 8.96 | 0.49 / 0.36 |
| **Both** | **11.35 / 5.80** | **15.60 / 8.88** | **0.50 / 0.37** |

- **Always compare with a simple guess.** 5.80 mmHg for diastolic sounds good, until you see that guessing gives 8.52. Diastolic pressure simply varies less.
- **MAE** is the average miss in mmHg. **RMSE** punishes large misses more. **R²** is the share of the variation explained: about half for systolic, about a third for diastolic.
- 58% of systolic and 84% of diastolic predictions are within 10 mmHg.

### What the errors say

**Predictions are pulled toward the middle.** Low pressures come out too high and high ones too low.

| True systolic | Windows | Average error | Bias |
| --- | ---: | ---: | ---: |
| Up to 90 | 1,383 | 21.3 | +21.0 |
| 90 to 120 | 27,986 | 12.2 | +10.4 |
| 120 to 140 | 24,156 | 8.2 | +2.0 |
| 140 to 180 | 21,034 | 12.4 | -8.7 |
| Over 180 | 1,042 | 28.2 | -27.4 |

There are two causes. Extreme pressures are rare, and when the signal does not settle the answer, a prediction near the average is the safest way to keep the error low. Counting rare pressures more in training was tried with the short CNN and made the overall error worse, 13.37 / 6.77.

**The ResNet overfits.** Its error is about 7.8 / 3.8 on training recordings (the first 1,200) and 11.45 / 5.84 on new ones. The short CNN has a much smaller gap, 11.7 / 5.6 against 13.1 / 6.5, but is worse on both. More training would not help; more varied patients or stronger regularization might.

**It is not good enough for medical use.** The AAMI standard for blood pressure monitors asks for an average bias within 5 mmHg and a standard deviation within 8. The bias here is +2.1 / -0.7, but the standard deviation is 15.5 / 8.9.

### What else was tried

The first three come from the original team project. All used the same labels and validation recordings.

| Approach | Validation error |
| --- | ---: |
| Ridge regression on hand-made features | 17.06 / 8.38 |
| Small neural network on 14 hand-made features | 15.49 / 7.58 |
| LightGBM on hand-made features | 13.69 / 6.98 |
| ResNet on the signal | 11.45 / 5.84 |

The hand-made features include pulse width, rise time and area (`ppg_features` in `cleaning/pipeline.py`). Networks that read the signal itself did better, which suggests that its shape holds more than those features capture.

### From hospital sensor to camera

The networks learned from hospital finger sensors, but the website gives them a camera signal. A change like this between training and use is called **domain shift**. To measure it, validation signals were altered step by step (`reports/camera_stress.py`):

| Signal | Error |
| --- | ---: |
| Original | 11.72 / 6.04 |
| Slowed to 30 frames a second | 11.77 / 6.14 |
| Also without the sensor's units | 13.35 / 6.78 |
| Also with 10 dB of added noise | 18.71 / 10.81 |
| *Always guessing* | *17.85 / 8.69* |

- **Frame rate hardly matters.** The useful part of a pulse is slower than 8 Hz, and 30 frames a second can capture up to 15 Hz.
- **Units matter.** A camera cannot know how large the pulse would be on a hospital sensor, so every signal is rescaled to the same size. That loses real information.
- **Noise is the real problem.** It distorts the shape of the beat, which is what the networks read.

### Limits, and what would help most

- **No camera data with known pressures.** Recording camera and cuff together would allow both an honest test and fine-tuning. This matters more than a better network.
- **The validation set was used many times** to choose models, so its scores are a little optimistic. This exact pair has not been scored on the test set. Two earlier single models have: ResNet 11.48 / 5.70 and short CNN 13.29 / 6.36, close to their validation scores.
- **Windows are not independent.** 75,601 windows come from only 1,769 recordings, so there is less evidence than the large number suggests.
- **One reading per person would help.** A single cuff reading could correct for differences between people, which a pulse alone cannot show.
- **No measure of confidence.** The networks give one number even when they are unsure. Predicting a range would be more honest.

### From PyTorch to the browser

`export/website.py` wraps both networks, their input scaling and the mixing into one ONNX file, so the browser needs a single call. Preparing the signal could not be exported this way, so it exists twice: `models/signals.py` and `web/src/signal/preprocess.ts`. If they differed, the networks would quietly give wrong answers. Python therefore writes test signals with the expected result, and both sides are tested against the same file, `web/src/signal/fixtures.json`.

---

## Part 2: The website

One idea explains most of this code: **heart rate needs only the rhythm, but blood pressure needs the exact shape of each beat.** Noise ruins the shape long before it ruins the rhythm. So every scan tries for both, and often ends with a heart rate only.

### Six files to read first

In this order, all in `web/src`.

| File | What it does |
| --- | --- |
| `components/scan/useScan.ts` | Connects a scan screen to the code below: ready, live, analyzing, done |
| `capture/scan.ts` | One scan from start to finish. It decides when to record, when to stop and what to show |
| `capture/camera.ts` | Turns the camera on and off, and calls a function for every new video frame |
| `capture/fingerReader.ts` | Turns one frame into 12 average colors, and tells whether a finger covers the lens |
| `signal/pulse.ts` | Turns colors over time into a pulse, and rejects bad ones. The longest file |
| `signal/model.ts` | Runs the networks on 5 seconds of pulse |

### What happens in a finger scan

1. `camera.ts` opens the back camera and its light.
2. `exposure.ts` takes over the phone's brightness, because its automatic corrections are larger than a pulse.
3. `fingerReader.ts` makes a `Sample` from every frame: the time, 12 colors and whether the finger is on.
4. `scan.ts` waits for 3 steady seconds, then records. From 15 seconds on, it looks for a clear pulse once a second.
5. If the pulse is clear, recording stops and the networks predict blood pressure.
6. If it is still unclear after 35 seconds, `steadyRate.ts` looks for a rhythm in the whole recording.
7. `Results.tsx` shows both numbers, the heart rate only, or one tip for the next try.

A face scan is the same with `faceReader.ts` instead: it finds the face and reads the forehead and cheeks. If its pulse stays unclear, it uses the clearest 15 seconds.

### Key pieces of code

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

---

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
