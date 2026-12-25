"""Reproduce frozen fits and evaluate saved models on development recordings."""

import json
import shutil
from pathlib import Path

import pandas as pd
import torch

from models.comparison_training import fit_and_save, write_json
from models.inference import (
    DEFAULT_CONFIG,
    MODEL_NAMES,
    ROOT,
    component_directory,
    load_selected_model,
)
from models.pressure_metrics import pressure_errors, pressure_groups
from models.runtime import TARGETS, digest, seed_training
from models.selected_inputs import load_prepared_split
from models.train_feature_mlp import regression_metrics
from models.train_waveform_comparison import fit_wave


def seal_bundle(directory):
    directory = Path(directory)
    files = {
        p.relative_to(directory).as_posix(): digest(p)
        for p in directory.rglob("*")
        if p.is_file() and p != directory / "manifest.json"
    }
    write_json(directory / "manifest.json", dict(format_version=1, sha256=files))


class FixedRun:
    def check(self, selection=True):
        pass


def train_selected(
    data_dir,
    inputs_dir,
    output,
    model="recommended",
    seeds=(2026,),
    device="cpu",
    config_path=DEFAULT_CONFIG,
):
    """Refit only frozen settings/durations, without a search or validation stopping."""
    config = json.loads(Path(config_path).read_text())
    if (
        model not in (*MODEL_NAMES, "all")
        or not seeds
        or any(s not in config["seeds"] for s in seeds)
    ):
        raise ValueError("Unknown model or seed")
    output = Path(output)
    if output.exists():
        raise FileExistsError(
            "Choose a new training output directory; frozen runs are never overwritten"
        )
    if device == "cuda" and not torch.cuda.is_available():
        raise RuntimeError("CUDA requested but unavailable")
    train, cache = load_prepared_split(data_dir, inputs_dir, config, "train")
    names = MODEL_NAMES if model == "all" else (model,)
    needed = sorted({n for m in names for n in config["models"][m]})
    output.mkdir(parents=True)
    shutil.copyfile(config_path, output / "config.json")
    provenance = dict(
        source_table_sha256=config["source_table_sha256"],
        label_version=config["label_version"],
        input_preparation=config["waveform_preparation"],
        selection="frozen fixed-duration reproduction",
        test_accessed=False,
        code_sha256={p.name: digest(p) for p in (ROOT / "models").glob("*.py")},
    )
    for seed in dict.fromkeys(seeds):
        seed_training(seed, device)
        for name in needed:
            spec = config["components"][name]
            directory = component_directory(output, name, seed)
            duration = spec["durations"][str(seed)]
            if spec["family"] == "cnn":
                fit_wave(
                    train,
                    None,
                    cache,
                    spec["parameters"],
                    seed,
                    device,
                    directory,
                    FixedRun(),
                    duration=duration[0],
                    provenance=provenance,
                )
            else:
                fit_and_save(
                    "lightgbm",
                    train,
                    spec["feature_names"],
                    spec["parameters"],
                    seed,
                    {"device": "cpu"},
                    directory,
                    duration=duration,
                    provenance=provenance,
                )
    write_json(
        output / "reproduction.json",
        dict(models=list(names), seeds=list(dict.fromkeys(seeds)), provenance=provenance),
    )
    seal_bundle(output)
    return output


def evaluate_selected(
    data_dir,
    inputs_dir,
    artifact_dir,
    output,
    model="recommended",
    seeds=(2026,),
    splits=("validation",),
    device="cpu",
):
    if any(s not in ("train", "validation") for s in splits):
        raise ValueError("Test evaluation is not part of this workflow")
    output = Path(output)
    if output.exists():
        raise FileExistsError("Choose a new evaluation output directory")
    config = json.loads((Path(artifact_dir) / "config.json").read_text())
    names = MODEL_NAMES if model == "all" else (model,)
    output.mkdir(parents=True)
    metrics, pressure = [], []
    for split in dict.fromkeys(splits):
        frame, cache = load_prepared_split(data_dir, inputs_dir, config, split)
        for name in names:
            for seed in dict.fromkeys(seeds):
                predictor = load_selected_model(name, seed, artifact_dir, device)
                predictions = predictor.predict_prepared(frame, cache)
                saved = frame[["window_id", "source_record_id", "split", "sbp", "dbp"]].copy()
                saved[["predicted_sbp", "predicted_dbp"]] = predictions
                saved.to_csv(output / f"{name}_{seed}_{split}_predictions.csv", index=False)
                row = dict(
                    model=name,
                    seed=seed,
                    split=split,
                    **regression_metrics(predictions, frame[TARGETS].to_numpy(float)),
                )
                for j, t in enumerate(TARGETS):
                    row[t + "_bias"] = float((predictions[:, j] - frame[t].to_numpy()).mean())
                    errors = pd.Series(
                        abs(predictions[:, j] - frame[t].to_numpy()), index=frame.source_record_id
                    )
                    row["recording_macro_" + t + "_mae"] = float(
                        errors.groupby(level=0).mean().mean()
                    )
                metrics.append(row)
                pressure.extend(
                    dict(model=name, seed=seed, split=split, **r)
                    for r in pressure_errors(
                        predictions, frame[TARGETS].to_numpy(float), pressure_groups(frame)
                    )
                )
                del predictor
    pd.DataFrame(metrics).to_csv(output / "metrics.csv", index=False)
    pd.DataFrame(pressure).to_csv(output / "pressure_metrics.csv", index=False)
    write_json(
        output / "evaluation.json",
        dict(test_accessed=False, source_table_sha256=config["source_table_sha256"]),
    )
    return pd.DataFrame(metrics)
