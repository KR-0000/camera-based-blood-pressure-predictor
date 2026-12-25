"""Checkpoint loading and numerical operations shared by fitting and prediction."""

import hashlib
import os
import random
from pathlib import Path

import numpy as np
import torch

from models.cnn_model import build_wave_model

TARGETS = ["sbp", "dbp"]


def digest(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def seed_training(seed, device):
    """Use the deterministic settings recorded for the released models."""
    os.environ.setdefault("CUBLAS_WORKSPACE_CONFIG", ":4096:8")
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.set_num_threads(2)
    torch.use_deterministic_algorithms(True)
    if device == "cuda":
        torch.backends.cuda.matmul.allow_tf32 = False
        torch.backends.cudnn.allow_tf32 = False
        torch.backends.cudnn.benchmark = False
        torch.set_float32_matmul_precision("highest")


def load_wave_model(directory, device="cpu"):
    path = Path(directory) / "model.pt"
    bundle = torch.load(path, map_location=device, weights_only=False)
    model = build_wave_model(bundle["parameters"]).to(device)
    model.load_state_dict(bundle["state_dict"])
    model.eval()
    return model, bundle["preprocessing"], bundle


def predict_array(model, values, preprocessing, batch_size=256):
    """Predict cached standardized features, also used by permutation inspection."""
    if batch_size < 1 or len(values) == 0:
        raise ValueError("Prediction needs nonempty inputs and positive batch size")
    model.eval()
    device = next(model.parameters()).device
    if isinstance(values, torch.Tensor):
        inputs = values.to(device=device, dtype=torch.float32)
    else:
        inputs = torch.from_numpy(np.ascontiguousarray(values)).to(device)
    predictions = []
    with torch.no_grad():
        for start in range(0, len(values), batch_size):
            predictions.append(model(inputs[start : start + batch_size]))
    result = (
        torch.cat(predictions).cpu().numpy() * preprocessing["target_scale"]
        + preprocessing["target_mean"]
    )
    if not np.isfinite(result).all():
        raise ValueError("Prediction became nonfinite")
    return result


def tree_inputs(frame, preprocessing):
    values = frame[preprocessing["feature_names"]].to_numpy(float)
    return np.asarray(
        np.where(np.isnan(values), preprocessing["feature_medians"], values), np.float32
    )
