"""Read the cleaned training or validation windows and turn them into network inputs."""

import json
from pathlib import Path

import numpy as np
import pandas as pd

from cleaning.clean_data import read_record
from models.signals import SAMPLES, model_inputs

PREPARED = Path(__file__).resolve().parents[1] / "data/derived/prepared"  # from cleaning/clean_data.py
TARGETS = ["sbp", "dbp"]


def recordings():
    """Where each recording is in the raw files, by its ID."""
    summary = json.loads((PREPARED / "preparation_summary.json").read_text())
    return {record["source_record_id"]: record for record in summary["records"]}


def raw_windows(record):
    """All complete windows of one recording: N x 625 x 2 (finger sensor, artery pressure)."""
    count = record["window_count"]
    return read_record(record)[: count * SAMPLES, :2].reshape(count, SAMPLES, 2).astype(np.float32)


def load_split(split, record_limit=None):
    """Return the network inputs (N x 3 x 625) and the true pressures (N x 2) of "train" or "validation"."""
    columns = ["window_id", "source_record_id", "split", "usable", *TARGETS]
    table = pd.read_csv(PREPARED / "model_table.csv", usecols=columns)
    table = table[table["usable"] & table["split"].eq(split)]
    records = recordings()
    inputs, pressures = [], []
    for record_id, rows in list(table.groupby("source_record_id", sort=False))[:record_limit]:
        kept = rows["window_id"].str.rsplit("_", n=1).str[1].astype(int)
        inputs.append(model_inputs(raw_windows(records[record_id])[kept, :, 0]))
        pressures.append(rows[TARGETS].to_numpy())
    return np.concatenate(inputs), np.concatenate(pressures)
