"""Export the numbers and signals shown on the website's About page.

Run after preparing the data (SETUP.md): python reports/export_about.py
"""

import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import numpy as np
import pandas as pd

from app.export_web import load_networks, write_json
from cleaning.clean_data import read_record
from cleaning.pipeline import clean_abp
from data.bp_utils import complete_beats
from models.pressure_metrics import CUTS
from models.runtime import predict_array
from models.signals import scale_waveforms, waveform_channels

PREPARED = ROOT / "data/derived/prepared"
VALIDATION = ROOT / "data/derived/selected_inputs/validation"
OUTPUT = ROOT / "web/src/components/about/data.json"

KEPT = "Part_1:record_2350:window_29"  # a slow drift that the filter visibly removes
REMOVED = "Part_2:record_1601:window_8"  # the pressure sensor hit its limit
REASONS = {
    "abp:repeated_maximum_saturation_plateaus": "saturated",
    "label:insufficient_complete_beats": "too_few_beats",
    "label:dbp_outside_range": "impossible_pressure",
    "ppg:excess_zeros": "missing_readings",
}  # anything else is "unreadable": the pulse finder failed
HISTOGRAM_EDGES = {"sbp": range(60, 201, 10), "dbp": range(40, 151, 10)}


def window_signals(window_id, records):
    record_id, index = window_id.rsplit(":window_", 1)
    start = int(index) * 625
    return read_record(records[record_id])[start : start + 625, :2].T.astype(np.float32)


def rounded(values, digits):
    return [round(float(value), digits) for value in values]


def predict_validation():
    """Each network's estimates for the saved validation inputs, then the weighted blend."""
    filtered = np.load(VALIDATION / "bandpass.npy", mmap_mode="r")
    edges = np.load(VALIDATION / "c_edges.npy", mmap_mode="r")
    networks = load_networks()
    batches = []
    for start in range(0, len(filtered), 4000):
        rows = slice(start, start + 4000)
        x = waveform_channels(filtered[rows], "derivatives")
        x[:, 1:, :5], x[:, 1:, -5:] = edges[rows][:, :, :5], edges[rows][:, :, 5:]
        batches.append([predict_array(m, scale_waveforms(x, state), state) for m, state, _ in networks])
    resnet, cnn = (np.concatenate(parts) for parts in zip(*batches))
    weights = [weight for _, _, weight in networks]
    return resnet, cnn, weights[0] * resnet + weights[1] * cnn, weights


def main():
    summary = json.loads((PREPARED / "preparation_summary.json").read_text())
    test = json.loads((ROOT / "reports/final/demo_test_evaluation.json").read_text())
    records = {record["source_record_id"]: record for record in summary["records"]}

    # Counts. The preparation covers training and validation; the test pieces were counted separately.
    splits = {row["split"]: row["included"] for row in summary["coverage"]}
    splits["test"] = test["accepted_windows"]
    removed = Counter()
    for reasons in (summary["exclusions"], test["exclusions"]):
        for reason, count in reasons.items():
            removed[REASONS.get(reason, "unreadable")] += count

    table = pd.read_csv(PREPARED / "model_table.csv", usecols=["split", "usable", "sbp", "dbp"])
    table = table[table["usable"]]
    histograms = {
        target: {"edges": list(edges), "counts": np.histogram(table[target], list(edges))[0].tolist()}
        for target, edges in HISTOGRAM_EDGES.items()
    }
    assert all(sum(h["counts"]) == len(table) for h in histograms.values())

    # Errors on the validation recordings, in mmHg.
    actual = pd.read_csv(VALIDATION / "ids.csv", usecols=["sbp", "dbp"]).to_numpy()
    guess = table[table["split"] == "train"][["sbp", "dbp"]].median().to_numpy()
    resnet, cnn, both, weights = predict_validation()
    estimates = {"guess": np.broadcast_to(guess, actual.shape), "cnn": cnn, "resnet": resnet, "both": both}
    errors = {name: rounded(np.abs(e - actual).mean(axis=0), 2) for name, e in estimates.items()}
    group = np.searchsorted(CUTS["sbp"], actual[:, 0], side="left")
    ranges = [
        {
            "windows": int((group == i).sum()),
            "error": round(float(np.abs(both - actual)[group == i, 0].mean()), 2),
            "bias": round(float((both - actual)[group == i, 0].mean()), 2),
        }
        for i in range(len(CUTS["sbp"]) + 1)
    ]

    ppg, abp = window_signals(KEPT, records)
    pressure = clean_abp(abp)
    peaks, lows = complete_beats(pressure)
    write_json(OUTPUT, {
        "splits": splits,
        "removed": dict(removed.most_common()),
        "histograms": histograms,
        "guess": rounded(guess, 1),
        "weights": rounded(weights, 3),
        "errors": errors,
        "systolicRanges": {"cuts": CUTS["sbp"], "groups": ranges},
        "example": {
            "ppg": rounded(ppg, 4),
            "abp": rounded(pressure, 1),
            "peaks": peaks[1:].tolist(),  # the first peak has no low before it, so it is not used
            "lows": lows.tolist(),
        },
        "removedExample": rounded(window_signals(REMOVED, records)[1], 1),
    })


if __name__ == "__main__":
    main()
