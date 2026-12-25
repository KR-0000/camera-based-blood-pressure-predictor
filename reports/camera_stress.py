"""How much worse do predictions get when finger-sensor windows are made to look like camera signals?

Run after preparing the data (README.md): python -m reports.camera_stress
"""

import numpy as np
import pandas as pd
from scipy.interpolate import CubicSpline
from scipy.signal import sosfiltfilt

from models.dataset import PREPARED, TARGETS, raw_windows, recordings
from models.networks import load_networks, predict_blend
from models.signals import BAND_PASS, PADDING, RATE, SAMPLES, model_inputs

WINDOWS = 1200  # one per validation recording
TIMES = np.arange(SAMPLES) / RATE
TRAINING_SPREAD = 0.5554  # of the filtered pulse in the training data


def pulse_spread(ppg):
    padded = np.pad(ppg, ((0, 0), (PADDING, PADDING)), mode="reflect", reflect_type="odd")
    return sosfiltfilt(BAND_PASS, padded, axis=1)[:, PADDING:-PADDING].std(axis=1, keepdims=True)


def film(ppg, fps):
    """Average over each video frame, keep one value per frame, then draw a smooth line through them."""
    frame = round(RATE / fps)
    padded = np.pad(ppg, ((0, 0), (frame, frame)), mode="edge")
    blurred = [np.convolve(row, np.ones(frame) / frame, "same")[frame:-frame] for row in padded]
    frames = np.arange(0, 5 + 1 / fps, 1 / fps)
    return np.array([CubicSpline(frames, np.interp(frames, TIMES, row))(TIMES) for row in blurred])


def remove_units(ppg):
    """A camera has no hospital sensor units, so every window gets the same pulse size."""
    centered = ppg - ppg.mean(axis=1, keepdims=True)
    return centered / np.maximum(pulse_spread(ppg), 1e-9) * TRAINING_SPREAD


def add_noise(ppg, decibels):
    noise = sosfiltfilt(BAND_PASS, np.random.default_rng(0).standard_normal(ppg.shape), axis=1)
    noise /= noise.std(axis=1, keepdims=True)
    return ppg + noise * pulse_spread(ppg) * 10 ** (-decibels / 20)


def main():
    columns = ["window_id", "source_record_id", "split", "usable", *TARGETS]
    table = pd.read_csv(PREPARED / "model_table.csv", usecols=columns)
    table = table[table["usable"] & table["split"].eq("validation")]
    chosen = table.sample(frac=1, random_state=7).drop_duplicates("source_record_id").head(WINDOWS)
    records = recordings()
    ppg = np.stack([
        raw_windows(records[row.source_record_id])[int(row.window_id.rsplit("_", 1)[1]), :, 0]
        for row in chosen.itertuples()
    ]).astype(float)
    actual = chosen[TARGETS].to_numpy()

    filmed = film(ppg, fps=30)
    signals = {
        "original": ppg,
        "30 frames a second": filmed,
        "30 frames a second, no sensor units": remove_units(filmed),
        "30 frames a second, no sensor units, 10 dB noise": remove_units(add_noise(filmed, 10)),
    }
    networks = load_networks()
    answers = {name: predict_blend(networks, model_inputs(signal)) for name, signal in signals.items()}
    answers["always guessing the median"] = np.median(actual, axis=0)
    for name, predicted in answers.items():
        sbp, dbp = np.abs(predicted - actual).mean(axis=0)
        print(f"{name:50} {sbp:6.2f} {dbp:6.2f} mmHg")


if __name__ == "__main__":
    main()
