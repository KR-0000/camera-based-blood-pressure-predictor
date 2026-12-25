"""Write the numbers and signals shown on the website's About page. Run: python -m export.about

Needs the cleaned data (see README.md).
"""

import json
from collections import Counter
from pathlib import Path

import numpy as np
import pandas as pd

from cleaning.pipeline import clean_abp
from data.bp_utils import complete_beats
from export.website import write_json
from models.dataset import PREPARED, load_split, raw_windows, recordings
from models.networks import load_networks, predict, predict_blend
from models.train import RANGES

ROOT = Path(__file__).resolve().parents[1]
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


def window_signals(window_id):
    record_id, index = window_id.rsplit(":window_", 1)
    return raw_windows(recordings()[record_id])[int(index)].T


def rounded(values, digits):
    return [round(float(value), digits) for value in values]


def main():
    summary = json.loads((PREPARED / "preparation_summary.json").read_text())
    test = json.loads((ROOT / "reports/final/demo_test_evaluation.json").read_text())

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
    inputs, actual = load_split("validation")
    networks = load_networks()
    guess = table[table["split"] == "train"][["sbp", "dbp"]].median().to_numpy()
    both = predict_blend(networks, inputs)
    estimates = {"guess": np.broadcast_to(guess, actual.shape)}
    for name in ("cnn", "resnet"):
        network, scaling, _ = networks[name]
        estimates[name] = predict(network, inputs, scaling)
    estimates["both"] = both
    errors = {name: rounded(np.abs(e - actual).mean(axis=0), 2) for name, e in estimates.items()}
    group = np.searchsorted(RANGES["sbp"], actual[:, 0])
    ranges = [
        {
            "windows": int((group == i).sum()),
            "error": round(float(np.abs(both - actual)[group == i, 0].mean()), 2),
            "bias": round(float((both - actual)[group == i, 0].mean()), 2),
        }
        for i in range(len(RANGES["sbp"]) + 1)
    ]

    ppg, abp = window_signals(KEPT)
    pressure = clean_abp(abp)
    peaks, lows = complete_beats(pressure)
    write_json(OUTPUT, {
        "splits": splits,
        "removed": dict(removed.most_common()),
        "histograms": histograms,
        "guess": rounded(guess, 1),
        "weights": rounded([share for _, _, share in networks.values()], 3),
        "errors": errors,
        "systolicRanges": {"cuts": RANGES["sbp"], "groups": ranges},
        "example": {
            "ppg": rounded(ppg, 4),
            "abp": rounded(pressure, 1),
            "peaks": peaks[1:].tolist(),  # the first peak has no low before it, so it is not used
            "lows": lows.tolist(),
        },
        "removedExample": rounded(window_signals(REMOVED)[1], 1),
    })


if __name__ == "__main__":
    main()
