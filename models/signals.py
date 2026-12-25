"""Shared transforms for five-second PPG windows at 125 Hz."""

import warnings

import numpy as np
import pandas as pd
from scipy.signal import butter, savgol_filter, sosfiltfilt

from cleaning.pipeline import ALL_FEATURE_NAMES, interpolate_zeros, ppg_features, raw_signal_reason

PREPARATION = dict(
    version="ppg_boundaries_v1",
    samples=625,
    sampling_rate=125,
    padding=250,
    reflection="odd",
    lowcut=0.5,
    highcut=8,
    order=2,
    derivative_window=11,
    derivative_polynomial=3,
    calculation="float64",
    storage="float32",
    zero_interpolation="existing per-window np.interp before reflection",
    filtered_extension="quantized float32 before derivatives",
)
SOS = butter(
    PREPARATION["order"],
    [PREPARATION["lowcut"], PREPARATION["highcut"]],
    btype="bandpass",
    fs=PREPARATION["sampling_rate"],
    output="sos",
)
PADDING = PREPARATION["padding"]
WINDOW = slice(PADDING, PADDING + PREPARATION["samples"])


def _filtered_windows(original):
    windows = np.asarray(original, dtype=np.float32)
    if windows.ndim != 2 or windows.shape[1] != PREPARATION["samples"]:
        raise ValueError("Expected N x 625")
    raw = np.stack([interpolate_zeros(window) for window in windows])
    extended = np.pad(raw, ((0, 0), (PADDING, PADDING)), mode="reflect", reflect_type="odd")
    filtered = sosfiltfilt(SOS, extended, axis=1).astype(np.float32)
    return raw, extended, filtered


def _derivative_channels(signal):
    # Match the saved checkpoints: quantize first, then fit polynomials in float64.
    signal = np.asarray(signal, dtype=np.float32)
    channels = [signal]
    precise = signal.astype(np.float64)
    for order in (1, 2):
        derivative = savgol_filter(
            precise,
            PREPARATION["derivative_window"],
            PREPARATION["derivative_polynomial"],
            deriv=order,
            delta=1 / PREPARATION["sampling_rate"],
            axis=1,
            mode="interp",
        )
        channels.append(derivative)
    return np.stack(channels, axis=1).astype(np.float32)


def input_c(ppg):
    """Compute the filtered waveform and its two derivatives before trimming padding."""
    _, _, filtered = _filtered_windows(ppg)
    channels = _derivative_channels(filtered)[:, :, WINDOW].copy()
    if not np.isfinite(channels).all():
        raise ValueError("Nonfinite input preparation")
    return channels


def _derivative_edges(extended):
    # Only the first and last five samples depend on the reflected extension.
    derivatives = _derivative_channels(extended)[:, 1:, WINDOW]
    return np.concatenate([derivatives[:, :, :5], derivatives[:, :, -5:]], axis=2)


def prepare_values(original):
    """Cache the waveform and boundary samples needed by the training comparisons."""
    raw, extended, filtered = _filtered_windows(original)
    result = {
        "minimal": raw.astype(np.float32),
        "bandpass": filtered[:, WINDOW].copy(),
        "c_edges": _derivative_edges(filtered),
        "d_edges": _derivative_edges(extended),
    }
    if not all(np.isfinite(value).all() for value in result.values()):
        raise ValueError("Nonfinite input preparation")
    return result


def waveform_channels(ppg, representation="ppg"):
    ppg = np.asarray(ppg, dtype=np.float32)
    if ppg.ndim != 2 or ppg.shape[1] != PREPARATION["samples"] or not np.isfinite(ppg).all():
        raise ValueError("Expected finite N x 625 cached PPG")
    if representation == "ppg":
        return ppg[:, None, :]
    if representation == "derivatives":
        return _derivative_channels(ppg)
    raise ValueError("Unknown representation")


def scale_waveforms(values, state):
    waveforms = np.asarray(values, dtype=np.float32)
    scale = np.asarray(state["channel_scale"])[None, :, None]
    if state["normalization"] == "window":
        if waveforms.shape[1] != 1:
            raise ValueError("Window scaling is a PPG-only comparison")
        mean = waveforms.mean(axis=2, keepdims=True)
        scale = np.maximum(waveforms.std(axis=2, keepdims=True), 1e-6 * scale)
    else:
        mean = np.asarray(state["channel_mean"])[None, :, None]
    return ((waveforms - mean) / scale).astype(np.float32)


def pulse_additions(clean, peaks, fs=125, shift=(0, 0)):
    """Measure the post-peak area fraction and normalized upstroke of complete pulses."""
    feet = [a + int(np.argmin(clean[a : b + 1])) for a, b in zip(peaks[:-1], peaks[1:])]
    values = []
    for left, peak, right in zip(feet[:-1], peaks[1:-1], feet[1:]):
        left = max(0, left + shift[0])
        right = min(len(clean) - 1, right + shift[1])
        if not left < peak < right:
            continue
        baseline = np.linspace(clean[left], clean[right], right - left + 1)
        pulse = np.maximum(clean[left : right + 1] - baseline, 0)
        offset = peak - left
        height = pulse[offset]
        area = np.trapezoid(pulse, dx=1 / fs)
        if height <= 1e-12 or area <= 1e-12:
            continue
        fraction = np.trapezoid(pulse[offset:], dx=1 / fs) / area
        slope = (offset / fs) * np.max(np.diff(pulse[: offset + 1]) * fs) / height
        values.append([fraction, slope])
    return np.median(values, axis=0) if values else np.full(2, np.nan)


EXTRA_FEATURES = ["median_post_peak_area_fraction", "median_normalized_max_upstroke_slope"]


def _extract_features(original, nk):
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        signals, _ = nk.ppg_process(
            interpolate_zeros(original), sampling_rate=PREPARATION["sampling_rate"], method="elgendi"
        )
    clean = signals["PPG_Clean"].to_numpy(dtype=float)
    peaks = np.flatnonzero(signals["PPG_Peaks"].to_numpy() > 0)
    if not np.isfinite(clean).all():
        raise ValueError("Nonfinite cleaned PPG")
    basic, _ = ppg_features(clean, peaks)
    additions = pulse_additions(clean.astype(np.float32), peaks)
    row = np.r_[basic, additions]
    if np.isinf(row).any() or np.isnan(row).all():
        raise ValueError("Unusable PPG features")
    return row


def prepare_prediction_inputs(ppg, *, features=True, waveforms=True):
    """Return retained positions, Input C, feature rows, and per-input failure reasons.

    Features 1-14 use the original float64 NeuroKit result; additions 15-16 use
    its float32 cache representation, exactly as the completed comparison did.
    ABP-dependent training eligibility cannot be established during inference.
    """
    values = np.asarray(ppg, dtype=np.float32)
    if values.ndim != 2 or values.shape[1] != PREPARATION["samples"]:
        raise ValueError("PPG must have shape N x 625 at 125 Hz")
    positions, rows = [], []
    reasons = [""] * len(values)
    for index, original in enumerate(values):
        reason = raw_signal_reason(original)
        if reason:
            reasons[index] = "ppg:" + reason
            continue
        if features:
            import neurokit2 as nk

            try:
                rows.append(_extract_features(original, nk))
            except Exception as error:
                reasons[index] = "ppg:feature_extraction:" + type(error).__name__
                continue
        positions.append(index)
    positions = np.asarray(positions, dtype=int)
    inputs = (
        input_c(values[positions])
        if waveforms and len(positions)
        else np.empty((0, 3, PREPARATION["samples"]), np.float32)
    )
    frame = (
        pd.DataFrame(rows, columns=ALL_FEATURE_NAMES + EXTRA_FEATURES)
        if features
        else pd.DataFrame(index=range(len(positions)))
    )
    return positions, inputs, frame, reasons
