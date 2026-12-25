"""Train both networks again from the cleaned data, then print their errors on the validation recordings.

python -m models.train --output runs/first
"""

import argparse
import os
import random
from pathlib import Path

import numpy as np
import torch
from torch.nn import functional as F
from torch.utils.data import DataLoader, TensorDataset

from models.dataset import load_split
from models.networks import NETWORKS, load_networks, predict, predict_blend, scale_inputs

SEED = 2026
BATCH = 256
# Chosen earlier by stopping when recordings held out of the training group stopped improving.
EPOCHS = {"resnet": 29, "cnn": 48}
# Upper edges of the first four pressure ranges, in mmHg; the fifth is everything above.
RANGES = {"sbp": [90, 120, 140, 180], "dbp": [60, 80, 90, 120]}


def fix_randomness():
    """Make a run repeatable on the same machine."""
    os.environ.setdefault("CUBLAS_WORKSPACE_CONFIG", ":4096:8")
    random.seed(SEED)
    np.random.seed(SEED)
    torch.manual_seed(SEED)
    torch.set_num_threads(2)
    torch.use_deterministic_algorithms(True)


def fit_scaling(inputs, pressures):
    """Means and spreads of the training data only."""
    return {
        "channel_mean": np.mean(inputs, axis=(0, 2), dtype=np.float64).tolist(),
        "channel_scale": np.std(inputs, axis=(0, 2), dtype=np.float64).tolist(),
        "target_mean": pressures.mean(axis=0).tolist(),
        "target_scale": pressures.std(axis=0).tolist(),
    }


def pressure_ranges(pressures):
    columns = zip(RANGES.values(), pressures.T)
    return np.column_stack([np.searchsorted(edges, values) for edges, values in columns])


def loss_of(name, network, inputs, pressures, ranges):
    if name == "cnn":
        return F.mse_loss(network(inputs), pressures)
    # The ResNet learns the pressures and, with a smaller weight, their ranges.
    predicted, sbp_range, dbp_range = network.forward_with_ranges(inputs)
    naming = F.cross_entropy(sbp_range, ranges[:, 0]) + F.cross_entropy(dbp_range, ranges[:, 1])
    return (predicted - pressures).abs().mean() + 0.2 * naming / 2


def train(name, inputs, pressures, epochs, device="cpu"):
    """Return the trained network and the scaling it needs."""
    fix_randomness()
    scaling = fit_scaling(inputs, pressures)
    targets = (pressures - scaling["target_mean"]) / scaling["target_scale"]
    data = TensorDataset(
        torch.from_numpy(scale_inputs(inputs, scaling)),
        torch.from_numpy(targets.astype(np.float32)),
        torch.from_numpy(pressure_ranges(pressures)),
    )
    order = torch.Generator().manual_seed(SEED)
    batches = DataLoader(data, batch_size=BATCH, shuffle=True, generator=order)
    network = NETWORKS[name]().to(device)
    optimizer = torch.optim.AdamW(network.parameters(), lr=0.001, weight_decay=0.0001)

    for epoch in range(1, epochs + 1):
        network.train()
        total = 0.0
        for batch in batches:
            loss = loss_of(name, network, *(part.to(device) for part in batch))
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()
            total += loss.item() * len(batch[0])
        print(f"{name} epoch {epoch}/{epochs}: loss {total / len(data):.4f}", flush=True)
    return network.cpu().eval(), scaling


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--output", type=Path, required=True, help="a new folder for the weights")
    parser.add_argument("--device", choices=("cpu", "cuda"), default="cpu")
    parser.add_argument("--quick", action="store_true", help="a few recordings and one epoch, to check that it runs")
    args = parser.parse_args()
    args.output.mkdir(parents=True)  # stops if it exists, so that weights are never overwritten
    limit = 40 if args.quick else None

    inputs, pressures = load_split("train", limit)
    for name, epochs in EPOCHS.items():
        network, scaling = train(name, inputs, pressures, 1 if args.quick else epochs, args.device)
        torch.save({"state_dict": network.state_dict(), "preprocessing": scaling}, args.output / f"{name}.pt")
    del inputs

    inputs, actual = load_split("validation", limit)
    networks = load_networks(args.output)
    answers = {name: predict(network, inputs, scaling) for name, (network, scaling, _) in networks.items()}
    answers["both"] = predict_blend(networks, inputs)
    for name, predicted in answers.items():
        sbp, dbp = np.abs(predicted - actual).mean(axis=0)
        print(f"{name}: average error {sbp:.2f} / {dbp:.2f} mmHg")


if __name__ == "__main__":
    main()
