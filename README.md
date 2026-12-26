# Camera-Based Blood Pressure Predictor

**[Try it live](https://camera-based-blood-pressure-predictor.onrender.com/)**

A website that reads your pulse from a fingertip or face through a camera, then predicts your blood pressure with two small neural networks. If the signal is not clear enough for that, which is common, it shows your heart rate only. Real pulse recordings are included to try without a camera. Everything runs in the browser, and the video never leaves your device.

![The home page](docs/home.png)

> **Educational prototype.** The live camera predictions are experimental and have not been checked against a blood pressure monitor. Not for medical use.

Built by [Kushagra Dhall](https://kushagra-dhall.vercel.app).

## Results

Average error in mmHg on 75,601 five-second windows from 1,769 validation recordings the networks did not train on. Lower is better.

| | Systolic (top) | Diastolic (bottom) |
| --- | ---: | ---: |
| Always guessing the typical value | 17.85 | 8.52 |
| Short CNN | 13.08 | 6.54 |
| ResNet | 11.45 | 5.84 |
| **Both together, used on the website** | **11.35** | **5.80** |

Three things to know about these numbers:

- They come from hospital finger sensors, not cameras. Camera signals are noisier, so expect larger errors.
- The validation recordings also helped choose the models. This exact pair has not been scored on the held-out test recordings.
- Errors grow at the extremes. Above 180 mmHg, the average prediction is 27 too low.

## How it works

1. **Read the pulse.** The browser averages the color of the skin in every video frame for 15 seconds, or longer if the pulse is not clear yet. Each heartbeat changes it slightly.
2. **Check it.** Weak, shaky or badly lit recordings are rejected, with one tip for the next try. Heart rate needs no machine learning.
3. **Clean it.** A band-pass filter keeps 0.5 to 8 Hz. The networks read the filtered pulse, its slope and its curvature.
4. **Predict.** A ResNet (61,042 parameters) and a short CNN (13,378) each predict both pressures, and the website mixes their answers 86% to 14%.

[docs/code-tour.md](docs/code-tour.md) walks through the data, the models and the website's code, and [DECISIONS.md](DECISIONS.md) explains why it is built this way.

## Run the website

Needs [Node.js](https://nodejs.org) 22.12 or newer.

```sh
cd web
npm install
npm run dev      # open the address it prints
npm test
npm run build    # writes the finished site to web/dist
```

Browsers only allow the camera on `localhost` or an `https` address.

The site is hosted on Render as a free static site, set up by [render.yaml](render.yaml). Every push to `main` that changes `web/` publishes it again.

## Where things are

| Folder | What is in it |
| --- | --- |
| `web/src/capture` | Camera, finger and face reading, one scan from start to finish |
| `web/src/signal` | Pulse extraction, quality checks, cleaning, running the networks |
| `web/src/pages`, `components`, `art` | The pages, their parts and the drawings |
| `data`, `cleaning` | Load the hospital recordings, clean them, work out the true pressures |
| `models` | The two networks, their saved weights and their training |
| `export` | Writes the model, examples and charts that the website uses |
| `eda` | First look at the raw data |
| `reports` | Saved scores, and how camera-like signals affect the predictions |
| `tests` | Python tests (the website's tests sit next to its code) |

## Run the Python side

Only needed to retrain the networks or change what the website shows. Uses Python 3.13; the commands are for PowerShell.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install torch==2.14.1 --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
python -m unittest discover -s tests
python -m export.website        # model and examples for the website
```

To start from the raw data, download the [UCI dataset](https://doi.org/10.24432/C5B602) and put `Part_1.mat` to `Part_4.mat` in `data/raw`. Then run these in order:

```powershell
python data/load_files.py                     # cut into 5-second windows and split by recording
python -m cleaning.clean_data --config configs/pipeline.json --output data/derived/prepared   # about 50 minutes
python -m models.train --output runs/first    # add --quick for a short trial, --device cuda for a GPU
python -m export.about                        # numbers and charts on the About page
```

`models.train` writes new weights to the folder you name. To use them on the website, copy them to `models/weights` and run both `export` commands.

## Credits

This started as a Break Through Tech AI Studio team project with Microsoft. Thank you to the team, advisors and coaches. The camera reading, the browser models and this website were added independently afterwards.

Data: [Cuff-Less Blood Pressure Estimation](https://doi.org/10.24432/C5B602), UCI Machine Learning Repository, shared under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The recordings were cut into windows, filtered, and given pressure labels.
