"""Turn raw finger-sensor windows into what the networks read. web/src/signal/preprocess.ts is the same."""

import numpy as np
from scipy.signal import butter, savgol_filter, sosfiltfilt

from cleaning.pipeline import interpolate_zeros

RATE = 125  # samples a second
SAMPLES = 625  # 5 seconds
PADDING = 250  # samples added at each end, so that the filter settles before the window begins
BAND_PASS = butter(2, [0.5, 8], btype="bandpass", fs=RATE, output="sos")


def model_inputs(ppg):
    """N x 625 raw samples in; N x 3 x 625 out: filtered pulse, slope and curvature."""
    ppg = np.asarray(ppg, dtype=np.float32)
    if ppg.ndim != 2 or ppg.shape[1] != SAMPLES:
        raise ValueError("Expected N x 625 samples")
    filled = np.stack([interpolate_zeros(window) for window in ppg])  # a zero is a missing reading
    padded = np.pad(filled, ((0, 0), (PADDING, PADDING)), mode="reflect", reflect_type="odd")
    # Forward and backward, so that peaks do not shift in time. Rounded to float32 as in training.
    filtered = sosfiltfilt(BAND_PASS, padded, axis=1).astype(np.float32)
    channels = [filtered] + [
        savgol_filter(filtered.astype(np.float64), 11, 3, deriv=order, delta=1 / RATE, axis=1)
        for order in (1, 2)
    ]
    result = np.stack(channels, axis=1)[:, :, PADDING:-PADDING].astype(np.float32)
    if not np.isfinite(result).all():
        raise ValueError("The signal has values that are not numbers")
    return result
