# Plan: Camera-Based Blood Pressure Predictor

Predict blood pressure from a fingertip or face, using a camera. Laptop visitors get a QR code that opens the finger scan on their phone, so the phone layout matters as much as the laptop one.

Updated 2026-12-24. An educational portfolio project, to finish in one sitting of 5 to 6 hours. Work through the steps in order and commit after each one.

## What a visitor gets

A website that uses the camera to read a pulse from a fingertip or face, then runs our neural networks on that signal, live, in the visitor's browser.

| Page | What it does |
| --- | --- |
| **Live prediction** (home) | Explains the app first. The visitor chooses to scan a finger or face for 15 seconds and gets an experimental blood pressure prediction, plus heart rate. |
| **Examples** | Illustrated people with made-up names, each paired with a real anonymous hospital recording. Run the model and compare with the measured pressure. No camera needed. |
| **How it works** | A clickable process: data collection, signal extraction, data cleaning, ensemble AI model, blood pressure prediction. |
| **About** | What was added independently, the dataset, then short credits at the bottom. No personal names and no links to the earlier repositories. |

**Finger first, face second.** A fingertip gives a stronger signal and is closer to the hospital finger sensors the model learned from, but works best on a phone with a flash. Face works on any laptop.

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
Mockups A and B were reviewed. B was dropped. `mockups/BRIEF_C.md` describes version C, built from A and the review.

- [ ] User approves version C.

### 3. Finger and face capture
- [ ] Fingertip scanning with the phone flash, sharing the face code's checks.
- [x] Average the color of the forehead and both cheeks in every frame, with real timestamps.
- [x] Turn color into a pulse with the POS method, oriented so blood volume points up.
- [x] Heart rate from the strongest frequency between 0.7 and 3.5 Hz, checked against the spacing between peaks.
- [x] Quality check: face lost, movement, poor light, dropped frames, weak pulse. Each gives one plain instruction.
- [x] Stop the camera on finish, cancel, error and page change.
- [x] Tests with synthetic pulses: correct rate for clean ones, rejection of flat and random ones.
- [ ] User tries it a few times on a laptop and compares heart rate with the cuff.

### 4. Build the site
- [ ] QR code made in the browser from the site's own address, opening the finger scan directly.
- [ ] All four pages in the approved design, plus the demo video player. The demo never starts by itself or covers the page.
- [ ] How it works includes the two tables above and the errors at extremes: about 28 mmHg too low above 180 systolic, about 22 mmHg too high at 90 or below.

### 5. Tidy the repository
- [ ] Remove the Streamlit app, its test and `app/requirements.txt` once step 1 passes.
- [ ] Remove `models/verification_status.py`, which nothing imports, and the comparison experiments: `feature_importance`, `train_waveform_comparison`, `classification_metrics`, with their tests. Move any shared helper that is still needed first. Results stay in `DECISIONS.md`.
- [ ] Split `train_feature_mlp.py` (650 lines): keep only the data helpers other files import.
- [ ] Remove `eda/neurokit_feature_starter.ipynb`.
- [ ] Rewrite `reports/camera_stress.py` readably, for the two networks only.
- [ ] Short docstring at the top of every remaining file. README gets a one-screen map of the folders.
- [ ] Remove links to the earlier repositories and demo from `README.md` and `SETUP.md`. Remove team members' names and handles from `README.md` too; keep a general thank-you and the dataset citation.
- [ ] Remaining Python tests pass.

### 6. Check and publish
- [ ] Browser tests: camera denied, cancel, examples page, walkthrough.
- [ ] Keyboard, contrast and reduced motion.
- [ ] Ask before creating the GitHub repository, pushing or deploying.
- [ ] Try the live site on a laptop and a phone. Delete this plan.

## Not doing
Retraining, accounts, database, uploads, large camera datasets, formal validation study.

## Ask first
Deleting data or model weights, creating or pushing to GitHub, deploying, anything that costs money. Local commits are approved.
