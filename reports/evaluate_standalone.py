"""One-time held-out evaluation of the two frozen original standalone models."""

import os

os.environ["OMP_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"
from pathlib import Path
import sys
import json
import hashlib
import time
from collections import Counter
from concurrent.futures import ProcessPoolExecutor

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import numpy as np


def process(task):
    record, raw_dir = task
    import h5py
    from cleaning.pipeline import clean_window

    cfg = json.loads((ROOT / "configs/pipeline.json").read_text())["cleaning"]
    with h5py.File(Path(raw_dir) / f"Part_{record['part_number']}.mat", "r") as f:
        raw = f[f[f"Part_{record['part_number']}"][record["record_index"], 0]][()]
    h = hashlib.sha256()
    h.update(str(raw.shape).encode())
    h.update(raw.dtype.str.encode())
    h.update(raw.tobytes(order="C"))
    if h.hexdigest() != record["content_hash"]:
        raise ValueError("Source recording checksum changed")
    signals = []
    rows = []
    excluded = Counter()
    for i in range(record["window_count"]):
        w = raw[i * 625 : (i + 1) * 625].astype(np.float32)
        r = clean_window(w[:, 0], w[:, 1], cfg)
        if not r["usable"]:
            excluded[r["reason"]] += 1
            continue
        assert np.isfinite(r["features"]).any() and not np.isinf(r["features"]).any()
        signals.append(w[:, 0])
        rows.append(
            dict(
                window_id=f"{record['source_record_id']}:window_{i}",
                source_record_id=record["source_record_id"],
                sbp=r["sbp"],
                dbp=r["dbp"],
            )
        )
    return signals, rows, excluded


if __name__ == "__main__":
    import pandas as pd
    from models.inference import load_selected_model
    from models.train_feature_mlp import regression_metrics
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, required=True)
    parser.add_argument("--raw", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    out = args.output
    out.mkdir(parents=True, exist_ok=False)
    with np.load(args.archive, allow_pickle=False) as a:
        report = json.loads(a["preparation_json"].item())
    if report["split_config"] != json.loads((ROOT / "configs/split.json").read_text()):
        raise ValueError("Archive split configuration differs from the frozen split")
    records = [
        r
        for r in report["records"]
        if r["split"] == "test"
        and r["source_record_id"] == r["canonical_record_id"]
        and r["window_count"] > 0
    ]
    assert not set(r["source_record_id"] for r in records) & set(
        r["source_record_id"] for r in report["records"] if r["split"] in ("train", "validation")
    )
    started = time.time()
    signals = []
    rows = []
    exclusions = Counter()
    with ProcessPoolExecutor(max_workers=6) as pool:
        for n, (s, r, e) in enumerate(
            pool.map(process, ((r, str(args.raw)) for r in records)), 1
        ):
            signals.extend(s)
            rows.extend(r)
            exclusions.update(e)
            if n % 100 == 0:
                print(
                    f"{n}/{len(records)} test recordings prepared, {len(rows)} accepted windows, {time.time() - started:.0f}s",
                    flush=True,
                )
    frame = pd.DataFrame(rows)
    values = np.stack(signals)
    frame.to_csv(out / "references.csv", index=False)
    metrics = []
    for name in ["resnet_l1", "cnn_c"]:
        predictor = load_selected_model(
            name, seed=2026, artifact_dir=ROOT / "artifacts/standalone-v1"
        )
        parts = []
        for start in range(0, len(frame), 1024):
            result = predictor.predict_ppg(
                values[start : start + 1024], frame.window_id.iloc[start : start + 1024]
            )
            assert result.rejection_reason.eq("").all()
            parts.append(result)
        predicted = pd.concat(parts, ignore_index=True)
        saved = pd.concat([frame, predicted.drop(columns="window_id")], axis=1)
        saved.to_csv(out / f"{name}_test_predictions.csv", index=False)
        row = dict(
            model=name,
            seed=2026,
            split="test",
            windows=len(frame),
            recordings=frame.source_record_id.nunique(),
            **regression_metrics(
                predicted[["predicted_sbp", "predicted_dbp"]].to_numpy(),
                frame[["sbp", "dbp"]].to_numpy(),
            ),
        )
        metrics.append(row)
        print(row, flush=True)
    pd.DataFrame(metrics).to_csv(out / "metrics.csv", index=False)
    (out / "evaluation.json").write_text(
        json.dumps(
            dict(
                test_accessed=True,
                complete=True,
                source_checksums=report["source_checksums"],
                split_config=report["split_config"],
                artifact_manifest_sha256=hashlib.sha256(
                    (ROOT / "artifacts/standalone-v1/manifest.json").read_bytes()
                ).hexdigest(),
                models=["resnet_l1", "cnn_c"],
                seed=2026,
                recordings=len(records),
                input_windows=sum(r["window_count"] for r in records),
                accepted_windows=len(frame),
                exclusions=dict(exclusions),
                label_version="pr41_complete_beats_median_v2",
                seconds=time.time() - started,
            ),
            indent=2,
        )
    )
    print("COMPLETE", flush=True)
