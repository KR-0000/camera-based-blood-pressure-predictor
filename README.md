# CufflessAI | Blood pressure estimation from PPG

Estimate systolic and diastolic blood pressure from five seconds of photoplethysmography (PPG). The app runs the selected ensemble on a saved contact PPG waveform. This educational prototype is unsuitable for medical decisions.

## Run the app

From the repository root in PowerShell, start the app in the [project environment](SETUP.md).

```powershell
.\.venv\Scripts\python.exe -m streamlit run app/streamlit_app.py
```

Choose one of the 36 validation examples and click **Predict blood pressure**. The app shows one systolic and diastolic estimate next to the reference pressures. Each example comes from a different recording.

[Run one prediction in Python](models/README.md) | [Reproduce the experiment](SETUP.md) | [Open the notebook](notebooks/project_walkthrough.ipynb) | [Original fellowship demo](https://microsoft-1d-blood-pressure-estimation.streamlit.app/)

## Follow one prediction

1. [The app](app/streamlit_app.py) reads the signal and its ID. It caches one ensemble per server process.
2. [SelectedPredictor.predict_ppg](models/inference.py) keeps the window ID and records a reason if it rejects the signal.
3. [Signal processing](models/signals.py) turns 625 samples at 125 Hz into a filtered waveform, two derivatives, and 16 pulse features.
4. [The predictor](models/inference.py) combines the three component estimates in mmHg. Reference pressures appear separately after prediction.

## Results

Each number is mean absolute error in mmHg. Lower values mean smaller errors.

| Model | Evaluation | Systolic | Diastolic |
| --- | --- | ---: | ---: |
| Training median | Validation | 17.85 | 8.52 |
| LightGBM, 16 features | Validation | 13.69 | 6.96 |
| Short CNN | Validation | 12.99 | 6.59 |
| ResNet | Validation | 11.51 | 5.97 |
| **Ensemble** | **Validation** | **11.38** | **5.81** |
| ResNet | Held-out test | 11.48 | 5.70 |
| Short CNN | Held-out test | 13.29 | 6.36 |

The [ensemble validation scores](reports/final/selected_metrics.csv) and [CNN scores](reports/final/cnn_metrics.csv) average errors across three seeds on 75,601 windows from 1,769 recordings. The ensemble combines 80% multitask ResNet, 13% Short CNN, and 7% LightGBM. The [test scores](reports/final/demo_test_metrics.csv) cover the two original standalone checkpoints at seed 2026 on 77,202 windows from 1,777 recordings. The ensemble has validation scores only.

The pipeline excludes 14 duplicate recordings and splits by recording. Patient identities are unavailable. Errors increase at pressure extremes. See the [pressure-range results](reports/final/plots/selected_pressure_ranges.png).

## Reproduce the models

Follow [SETUP.md](SETUP.md) for the complete commands. The [model configuration](configs/selected_models.json) records the feature order, ensemble weights, seeds, and training durations.

| Task | Start here |
| --- | --- |
| Load recordings and assign splits | [data/load_files.py](data/load_files.py) |
| Clean windows and derive reference pressures | [cleaning/pipeline.py](cleaning/pipeline.py) |
| Build training inputs | [models/selected_inputs.py](models/selected_inputs.py) |
| Fit and evaluate the selected models | [models/training.py](models/training.py) |
| Check the saved predictions | [tests/check_selected_artifacts.py](tests/check_selected_artifacts.py) |

Read [why the team selected the ensemble](DECISIONS.md) and [where it makes the largest errors](reports/final/pressure_summary.csv).

## Verify a change

Run the complete tests in the same environment as the app. Use the [saved-model replay](SETUP.md#verification) to check the released predictions.

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests
```

## Project history and data

The original team developed this project for the Microsoft challenge in Break Through Tech AI Studio. This independent continuation builds on the team's signal processing, model comparisons, and evaluation work.

- [UCI Cuff-Less Blood Pressure Estimation dataset](https://archive.ics.uci.edu/dataset/340/cuff%2Bless%2Bblood%2Bpressure%2Bestimation)

Kachuee, Kiani, Mohammadzade, and Shabany (2015) released the [dataset](https://doi.org/10.24432/C5B602) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This project segments recordings, filters PPG, and derives reference pressures from complete arterial pressure beats. The original project has no code license on file.
