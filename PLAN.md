# Plan: pulse and blood pressure from a webcam

Updated 2026-12-24. An educational portfolio project, to finish in one sitting of 5 to 6 hours. Work through the steps in order and commit after each one.

## What a visitor gets

A website that uses the webcam to read a pulse from the face, then runs our neural networks on that signal, live, in the visitor's browser.

| Page | What it does |
| --- | --- |
| **Live** (home) | Walkthrough, then a 15-second face recording. Shows the pulse waveform, heart rate, signal quality and an experimental blood pressure estimate. |
| **Examples** | Pick one of 36 saved hospital recordings, run the same model on it, and compare the estimate with the true pressure. Works without a camera. |
| **How it works** | Camera to pulse to model, with interactive charts, results and limits. |
| **About** | The fellowship, the original team's credits, and what was added independently afterwards. No links to the earlier repositories. |

**Face, not fingertip.** Most visitors will open this on a laptop, and fingertip capture needs a phone with a flashlight. A fingertip signal would be cleaner, but fewer people could try it.

## The model

The site runs the ResNet and the short CNN, about 75,000 parameters together. LightGBM is left out of the site: it is 69 MB, needs a Python feature library, and adds almost nothing.

| Error on 75,601 validation windows (mmHg) | Systolic | Diastolic |
| --- | ---: | ---: |
| Full ensemble | 11.29 | 5.77 |
| **ResNet + CNN, used on the site** | **11.36** | **5.80** |
| ResNet alone | 11.45 | 5.84 |

Weights are 0.80/0.93 for the ResNet and 0.13/0.93 for the CNN. No retraining.

### What to expect from camera input

The same two networks on 1,200 validation windows, altered to resemble a camera:

| Input | Systolic error | Diastolic error |
| --- | ---: | ---: |
| Original | 11.72 | 6.04 |
| 30 frames per second | 11.77 | 6.15 |
| 30 fps, sensor units removed | 13.35 | 6.78 |
| 30 fps, sensor units removed, moderate noise (10 dB) | 18.71 | 10.81 |
| *Always guessing the median* | *17.85* | *8.69* |

Frame rate is fine. Camera signals have no hospital sensor units, so they are rescaled to the training spread. Noise is the main risk, and real face signals are often noisy. So the live estimate is a demonstration of the pipeline, not a measurement, and the page must say so:

- Label it **Experimental estimate** beside the number, with "Not validated on camera signals. Not for medical use."
- Show it only when the pulse passes the quality check. Otherwise explain what went wrong and offer a retry or an example.
- Never adjust or invent a number to make it look plausible.

## Timing

The model always receives 5 seconds: 625 samples at 125 Hz. A recording lasts 15 seconds because heart rate is steadier over a longer stretch. The model runs on each clean 5-second section, one second apart, and the page shows the median and the range.

## Stack and hosting

React, TypeScript, Vite and Tailwind in `web/`. MediaPipe Face Landmarker finds the face. ONNX Runtime Web runs the networks. Both load from our own site.

Host as a **Render static site**, which is free and does not go to sleep. There is no server: the visitor's browser does the work, and video never leaves the device. Every push to GitHub redeploys the site.

## Steps

### 1. Model in the browser
- [x] Export both networks to ONNX and the 36 examples to JSON with one script, `app/export_web.py`.
- [x] Port `input_c` from `models/signals.py` to TypeScript: reflect padding, band-pass forward and backward as SciPy does it, two derivatives, scaling.
- [x] Test: all 36 estimates match Python within 0.1 mmHg.

### 2. Clickable mockups, then choose
Two versions in the browser with simulated data, both with the full walkthrough, on laptop and phone sizes. Use the `frontend-design` skill, then `design:design-critique`.

- **A. Guided:** light and calm, one action at a time, large face guide, results revealed in sequence.
- **B. Signal studio:** dark, with the live waveform as the centerpiece beside the camera.

**Walkthrough,** about six steps: position your face, hold still, watch the pulse appear, see it cleaned, see the model estimate, compare with a real example. It opens with a short animated preview offering "Start walkthrough" and "Explore on my own". Each step spotlights the real interface with a short callout and a moving cursor. Controls: Previous, Pause, Next, Exit. It is labeled simulated and ends on "Try it with your camera".

**Motion** should explain something: the waveform draws in as it is measured, the noisy signal morphs into the clean one, numbers count up once. Respect the reduced-motion setting.

**Stop for the user to choose A, B or a mix.**

### 3. Face capture
- [ ] Average the color of the forehead and both cheeks in every frame, with real timestamps.
- [ ] Turn color into a pulse with the POS method, oriented so blood volume points up.
- [ ] Heart rate from the strongest frequency between 0.7 and 3.5 Hz, checked against the spacing between peaks.
- [ ] Quality check: face lost, movement, poor light, dropped frames, weak pulse. Each gives one plain instruction.
- [ ] Stop the camera on finish, cancel, error and page change.
- [ ] Tests with synthetic pulses: correct rate for clean ones, rejection of flat and random ones.
- [ ] User tries it a few times on a laptop and compares heart rate with the cuff.

### 4. Build the site
- [ ] All four pages in the chosen design, plus the walkthrough.
- [ ] Examples page includes gain and noise sliders that rerun the model live.
- [ ] How it works includes the two tables above and the errors at extremes: about 28 mmHg too low above 180 systolic, about 22 mmHg too high at 90 or below.

### 5. Tidy the repository
- [ ] Remove the Streamlit app, its test and `app/requirements.txt` once step 1 passes.
- [ ] Remove `models/verification_status.py`, which nothing imports, and the comparison experiments: `feature_importance`, `train_waveform_comparison`, `classification_metrics`, with their tests. Move any shared helper that is still needed first. Results stay in `DECISIONS.md`.
- [ ] Split `train_feature_mlp.py` (650 lines): keep only the data helpers other files import.
- [ ] Remove `eda/neurokit_feature_starter.ipynb`.
- [ ] Rewrite `reports/camera_stress.py` readably, for the two networks only.
- [ ] Short docstring at the top of every remaining file. README gets a one-screen map of the folders.
- [ ] Remove links to the earlier repositories and demo from `README.md` and `SETUP.md`. Keep the team credits and the dataset citation.
- [ ] Remaining Python tests pass.

### 6. Check and publish
- [ ] Browser tests: camera denied, cancel, examples page, walkthrough.
- [ ] Keyboard, contrast and reduced motion.
- [ ] Choose a project name. Ask before creating the GitHub repository, pushing or deploying.
- [ ] Try the live site on a laptop and a phone. Delete this plan.

## Not doing
Fingertip mode, retraining, accounts, database, uploads, large camera datasets, formal validation study.

## Ask first
Deleting data or model weights, creating or pushing to GitHub, deploying, anything that costs money. Local commits are approved.
