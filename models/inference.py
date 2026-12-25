"""Load a saved model and predict systolic and diastolic pressure from PPG."""

import json
from pathlib import Path

import numpy as np
import pandas as pd
import torch

from models.runtime import (
    TARGETS,
    digest,
    load_wave_model,
    predict_array,
    seed_training,
    tree_inputs,
)
from models.signals import prepare_prediction_inputs, scale_waveforms

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CONFIG = ROOT / "configs/selected_models.json"
DEFAULT_ARTIFACTS = ROOT / "artifacts/selected-v1"
MODEL_NAMES = ("recommended", "resnet_l1", "lightgbm_16")


def component_directory(root, name, seed):
    return Path(root) / "components" / name / f"seed_{seed}"


class SelectedPredictor:
    """Loaded weights and fitted preprocessing, reusable across prediction calls."""

    def __init__(self, directory=DEFAULT_ARTIFACTS, model="recommended", seed=2026, device="cpu"):
        self.directory, self.device = Path(directory), device
        self.config = json.loads((self.directory / "config.json").read_text())
        if model not in self.config["models"] or seed not in self.config["seeds"]:
            raise ValueError("Unknown selected model or seed")
        if device == "cuda" and not torch.cuda.is_available():
            raise RuntimeError("CUDA requested but unavailable; choose --device cpu")
        self.model_name, self.seed = model, seed
        self.weights = self.config["models"][model]
        families = {self.config["components"][name]["family"] for name in self.weights}
        self.needs_wave = "cnn" in families
        self.needs_features = "lightgbm" in families
        self._verify_artifacts()
        seed_training(seed, device)
        self.components = {name: self._load_component(name) for name in self.weights}

    def _verify_artifacts(self):
        """Check every required file before deserializing the first checkpoint."""
        manifest = json.loads((self.directory / "manifest.json").read_text())["sha256"]
        required = ["config.json"]
        for name in self.weights:
            base = component_directory(self.directory, name, self.seed)
            names = (
                ["model.pt"]
                if self.config["components"][name]["family"] == "cnn"
                else ["sbp.txt", "dbp.txt", "preprocessing.json"]
            )
            required.extend((base / n).relative_to(self.directory).as_posix() for n in names)
        for name in required:
            path = self.directory / name
            if name not in manifest or not path.is_file() or digest(path) != manifest[name]:
                raise ValueError("Missing or changed model artifact: " + name)

    def _load_component(self, name):
        directory = component_directory(self.directory, name, self.seed)
        spec = self.config["components"][name]
        if spec["family"] == "cnn":
            net, state, bundle = load_wave_model(directory, self.device)
            if bundle["parameters"] != spec["parameters"] or bundle["seed"] != self.seed:
                raise ValueError(
                    "Checkpoint parameters/seed differ from the selected configuration"
                )
            if bundle["duration"] != spec["durations"][str(self.seed)]:
                raise ValueError("Checkpoint duration differs from the frozen duration")
            return net, state

        import lightgbm as lgb

        state = json.loads((directory / "preprocessing.json").read_text())
        if state["feature_names"] != spec["feature_names"]:
            raise ValueError("LightGBM feature order changed")
        trees = [lgb.Booster(model_file=str(directory / f"{target}.txt")) for target in TARGETS]
        return trees, state

    def _predict(self, frame, waveform_values):
        """Apply the saved weights to paired systolic and diastolic estimates."""
        result = np.zeros((len(frame), 2), dtype=float)
        for name, weight in self.weights.items():
            model, state = self.components[name]
            spec = self.config["components"][name]
            if spec["family"] == "cnn":
                values = scale_waveforms(waveform_values, state)
                prediction = predict_array(model, values, state, spec["parameters"]["batch_size"])
            else:
                values = tree_inputs(frame, state)
                prediction = np.column_stack([m.predict(values, num_threads=2) for m in model])
            result += weight * prediction
        if not np.isfinite(result).all():
            raise ValueError("Nonfinite selected-model prediction")
        return result

    def predict_prepared(self, frame, cache):
        """Predict from existing ID-aligned development features and Input C."""
        parts = []
        for start in range(0, len(frame), 8192):
            batch = frame.iloc[start : start + 8192]
            values = cache.values(batch, "derivatives") if self.needs_wave else None
            parts.append(self._predict(batch, values))
        return np.concatenate(parts) if parts else np.empty((0, 2))

    def predict_ppg(self, ppg: np.ndarray, window_ids) -> pd.DataFrame:
        """Return ID-matched SBP/DBP in mmHg; invalid PPG rows retain a reason.

        Inputs are N x 625 source-amplitude PPG samples at 125 Hz. ABP, labels,
        ECG, and dataset split information are not prediction inputs.
        """
        ids = np.asarray(window_ids, dtype=str)
        if ids.ndim != 1 or len(ids) != len(ppg) or len(set(ids)) != len(ids):
            raise ValueError("Supply one unique window ID per PPG row")
        positions, values, frame, reasons = prepare_prediction_inputs(
            ppg, features=self.needs_features, waveforms=self.needs_wave
        )
        result = pd.DataFrame(
            {
                "window_id": ids,
                "predicted_sbp": np.nan,
                "predicted_dbp": np.nan,
                "rejection_reason": reasons,
            }
        )
        if len(positions):
            result.loc[positions, ["predicted_sbp", "predicted_dbp"]] = self._predict(frame, values)
        return result


def load_selected_model(
    model="recommended", seed=2026, artifact_dir=DEFAULT_ARTIFACTS, device="cpu"
):
    """Load once, then call predictor.predict_ppg(ppg, window_ids) repeatedly."""
    return SelectedPredictor(artifact_dir, model, seed, device)
