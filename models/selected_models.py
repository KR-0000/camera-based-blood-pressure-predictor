"""Prepare inputs, train, evaluate, or predict from a saved PPG model."""

import argparse
import json
from pathlib import Path

import numpy as np

from models.inference import (
    DEFAULT_ARTIFACTS,
    DEFAULT_CONFIG,
    MODEL_NAMES,
    SelectedPredictor,
    load_selected_model,
)

__all__ = ["SelectedPredictor", "load_selected_model", "main"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    prepare = commands.add_parser(
        "prepare", help="Explicitly build selected inputs after shared cleaning"
    )
    prepare.add_argument("--data-dir", type=Path, required=True)
    prepare.add_argument("--output", type=Path, required=True)
    prepare.add_argument("--workers", type=int, default=4)
    for name in ("train", "evaluate"):
        command = commands.add_parser(name)
        command.add_argument("--data-dir", type=Path, required=True)
        command.add_argument("--inputs-dir", type=Path, required=True)
        command.add_argument("--output", type=Path, required=True)
        command.add_argument("--model", choices=(*MODEL_NAMES, "all"), default="recommended")
        command.add_argument(
            "--seeds", nargs="+", type=int, choices=(2026, 2027, 2028), default=[2026]
        )
        command.add_argument("--device", choices=("cpu", "cuda"), default="cpu")
        if name == "evaluate":
            command.add_argument("--artifacts", type=Path, default=DEFAULT_ARTIFACTS)
            command.add_argument(
                "--split", nargs="+", choices=("train", "validation"), default=["validation"]
            )
    predict = commands.add_parser("predict")
    predict.add_argument(
        "--input", type=Path, required=True, help="NPZ containing ppg and window_ids"
    )
    predict.add_argument("--output", type=Path, required=True)
    predict.add_argument("--artifacts", type=Path, default=DEFAULT_ARTIFACTS)
    predict.add_argument("--model", choices=MODEL_NAMES, default="recommended")
    predict.add_argument("--seed", type=int, choices=(2026, 2027, 2028), default=2026)
    predict.add_argument("--device", choices=("cpu", "cuda"), default="cpu")
    args = parser.parse_args()
    if args.command == "prepare":
        from models.selected_inputs import prepare_selected_inputs

        prepare_selected_inputs(
            args.data_dir, args.output, json.loads(DEFAULT_CONFIG.read_text()), args.workers
        )
    elif args.command == "train":
        from models.training import train_selected

        output = train_selected(
            args.data_dir, args.inputs_dir, args.output, args.model, args.seeds, args.device
        )
        print(output)
    elif args.command == "evaluate":
        from models.training import evaluate_selected

        metrics = evaluate_selected(
            args.data_dir,
            args.inputs_dir,
            args.artifacts,
            args.output,
            args.model,
            args.seeds,
            args.split,
            args.device,
        )
        print(metrics.to_string(index=False))
    else:
        if args.output.exists():
            raise FileExistsError("Prediction output already exists")
        model = load_selected_model(args.model, args.seed, args.artifacts, args.device)
        with np.load(args.input, allow_pickle=False) as data:
            result = model.predict_ppg(data["ppg"], data["window_ids"])
        args.output.parent.mkdir(parents=True, exist_ok=True)
        result.to_csv(args.output, index=False)
        print(result.to_string(index=False))


if __name__ == "__main__":
    main()
