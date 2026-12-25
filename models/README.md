# Reading the models

For one prediction, start with `SelectedPredictor.predict_ppg` in [inference.py](inference.py).
The app calls it once per example and reuses the same loaded ensemble.

## Trace a bundled example

Run this from the repository root in the project environment.

```python
import numpy as np
from models.inference import load_selected_model

with np.load("app/assets/samples/ppg.npz", allow_pickle=False) as examples:
    ppg = examples["ppg"][:1]
    window_ids = examples["window_ids"][:1]

predictor = load_selected_model("recommended", artifact_dir="app/assets")
print(predictor.predict_ppg(ppg, window_ids))
```

The first dimension counts windows. Each row has 625 samples. The output keeps the window ID, estimates in mmHg, and a `rejection_reason` column. A rejected signal has missing pressure values.

## Follow the signal

- [signals.py](signals.py) implements the preprocessing shared with training. `input_c` pads and filters each waveform, computes derivatives, then removes the padding. Training caches the boundary samples so the same derivatives can be reconstructed.
- [cnn_model.py](cnn_model.py) defines the networks. [runtime.py](runtime.py) loads checkpoint weights and reverses target scaling.
- [inference.py](inference.py) combines the configured component predictions. The app uses the saved 2026 weights for all three components.

## Reproduce a run

[SETUP.md](../SETUP.md) lists the commands. [selected_models.py](selected_models.py) parses them. [selected_inputs.py](selected_inputs.py) checks the frozen cohort and loads cached inputs. [training.py](training.py) fits the selected components and evaluates saved weights.
