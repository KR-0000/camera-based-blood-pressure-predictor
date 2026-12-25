"""The two networks. Each takes N x 3 x 625 (pulse, slope, curvature) and returns N x 2 (SBP, DBP).

Layer names must not change: the saved weights in models/weights are stored under them.
"""

from pathlib import Path

import numpy as np
import torch
from torch import nn

WEIGHTS = Path(__file__).parent / "weights"
SHARES = {"resnet": 0.80, "cnn": 0.13}  # how the two answers are mixed; rescaled to sum to one


class ShortCNN(nn.Module):
    """Three convolution blocks, a global average, and one linear output layer."""

    def __init__(self):
        super().__init__()
        self.features = nn.Sequential(
            # 16 learned filters, each 7 samples (56 ms) wide, respond to short shapes such as a
            # steep rise. Pooling keeps the strongest response of every pair: 625 -> 312 samples.
            nn.Conv1d(3, 16, kernel_size=7, padding=3), nn.ReLU(), nn.MaxPool1d(2),
            # Combine those into larger shapes: 312 -> 156.
            nn.Conv1d(16, 32, kernel_size=5, padding=2), nn.ReLU(), nn.MaxPool1d(2),
            # Larger again: 156 -> 78.
            nn.Conv1d(32, 64, kernel_size=5, padding=2), nn.ReLU(), nn.MaxPool1d(2),
            # Average over time: which shapes are present, wherever they happen in the 5 seconds.
            nn.AdaptiveAvgPool1d(1),
        )
        self.head = nn.Linear(64, 2)

    def forward(self, x):
        return self.head(self.features(x).flatten(1))


class ResidualBlock(nn.Module):
    """Two convolutions, plus a shortcut that adds the input back to the output."""

    def __init__(self, incoming, outgoing, stride=1):
        super().__init__()
        self.body = nn.Sequential(
            nn.Conv1d(incoming, outgoing, 7, stride, 3, bias=False), nn.BatchNorm1d(outgoing), nn.ReLU(),
            nn.Conv1d(outgoing, outgoing, 7, 1, 3, bias=False), nn.BatchNorm1d(outgoing),
        )
        # The shortcut needs its own layer only when the shape changes.
        self.shortcut = nn.Identity() if incoming == outgoing else nn.Sequential(
            nn.Conv1d(incoming, outgoing, 1, stride, bias=False), nn.BatchNorm1d(outgoing)
        )
        self.activation = nn.ReLU()

    def forward(self, x):
        return self.activation(self.body(x) + self.shortcut(x))


class ResNet(nn.Module):
    """A small residual network. While training it also names the pressure range (five classes each)."""

    def __init__(self):
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv1d(3, 16, 7, 2, 3, bias=False), nn.BatchNorm1d(16), nn.ReLU(),
            ResidualBlock(16, 16), ResidualBlock(16, 32, stride=2), ResidualBlock(32, 64, stride=2),
        )
        self.pool = nn.AdaptiveAvgPool1d(1)
        self.head = nn.Linear(64, 2)
        self.sbp_classifier = nn.Linear(64, 5)
        self.dbp_classifier = nn.Linear(64, 5)

    def forward(self, x):
        return self.head(self.pool(self.features(x)).flatten(1))

    def forward_with_ranges(self, x):
        shared = self.pool(self.features(x)).flatten(1)
        return self.head(shared), self.sbp_classifier(shared), self.dbp_classifier(shared)


NETWORKS = {"resnet": ResNet, "cnn": ShortCNN}


def load_networks(directory=WEIGHTS):
    """Return {name: (network, scaling, share)}, ready to predict."""
    loaded = {}
    for name, build in NETWORKS.items():
        saved = torch.load(Path(directory) / f"{name}.pt", map_location="cpu", weights_only=True)
        network = build()
        network.load_state_dict(saved["state_dict"])
        loaded[name] = (network.eval(), saved["preprocessing"], SHARES[name] / sum(SHARES.values()))
    return loaded


def scale_inputs(inputs, scaling):
    """Give each of the three channels the mean 0 and spread 1 of the training data."""
    mean = np.asarray(scaling["channel_mean"])[None, :, None]
    spread = np.asarray(scaling["channel_scale"])[None, :, None]
    return ((np.asarray(inputs, dtype=np.float32) - mean) / spread).astype(np.float32)


def predict(network, inputs, scaling, batch_size=256):
    """Pressures in mmHg, one row of (SBP, DBP) per window."""
    device = next(network.parameters()).device
    network.eval()
    parts = []
    with torch.no_grad():
        for start in range(0, len(inputs), batch_size):
            batch = scale_inputs(inputs[start : start + batch_size], scaling)
            parts.append(network(torch.from_numpy(batch).to(device)).cpu().numpy())
    return np.concatenate(parts) * scaling["target_scale"] + scaling["target_mean"]


def predict_blend(networks, inputs):
    """The website's answer: both networks, mixed by their shares."""
    return sum(share * predict(network, inputs, scaling) for network, scaling, share in networks.values())
