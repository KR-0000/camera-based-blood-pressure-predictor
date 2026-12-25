"""Export the website's model, examples and test fixtures. Run: python app/export_web.py"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import numpy as np
import onnx
import pandas as pd
import torch

from models.runtime import load_wave_model, predict_array
from models.signals import input_c, scale_waveforms

ASSETS = ROOT / "app/assets"
WEB = ROOT / "web"
NETWORKS = ["multitask_resnet", "cnn_c"]  # LightGBM is too large for the website.
FIXTURE_IDS = [1, 18, 36]


def load_networks():
    """Return (model, preprocessing, weight) per network, weights rescaled to sum to one."""
    config = json.loads((ASSETS / "config.json").read_text())
    weights = [config["models"]["recommended"][name] for name in NETWORKS]
    networks = []
    for name, weight in zip(NETWORKS, weights):
        model, state, _ = load_wave_model(ASSETS / "components" / name / "seed_2026")
        networks.append((model, state, weight / sum(weights)))
    return networks


class Ensemble(torch.nn.Module):
    """Both networks with their input scaling and output un-scaling: N x 3 x 625 to mmHg."""

    def __init__(self, networks):
        super().__init__()
        self.models = torch.nn.ModuleList(model for model, _, _ in networks)
        self.states = [state for _, state, _ in networks]
        self.weights = [weight for _, _, weight in networks]

    def forward(self, x):
        total = 0
        for model, state, weight in zip(self.models, self.states, self.weights):
            mean = x.new_tensor(state["channel_mean"])[None, :, None]
            scale = x.new_tensor(state["channel_scale"])[None, :, None]
            output = model((x - mean) / scale)
            mmhg = output * output.new_tensor(state["target_scale"])
            total = total + weight * (mmhg + output.new_tensor(state["target_mean"]))
        return total


def export_onnx(networks, path):
    program = torch.onnx.export(
        Ensemble(networks).eval(),
        (torch.zeros(2, 3, 625),),
        dynamo=True,
        verbose=False,  # its progress emoji crash a Windows cp1252 console
        input_names=["waveforms"],
        output_names=["pressure"],
        dynamic_shapes=({0: torch.export.Dim("batch")},),
    )
    proto = program.model_proto
    # The exporter records local file paths in these fields; keep them off the public site.
    graph = proto.graph
    for item in [proto, graph, *graph.node, *graph.value_info, *graph.input, *graph.output,
                 *graph.initializer]:
        item.doc_string = ""
        del item.metadata_props[:]
    onnx.checker.check_model(proto)
    path.parent.mkdir(parents=True, exist_ok=True)
    onnx.save(proto, path)


def python_estimates(networks, inputs):
    """The reference answer: the same ensemble through the existing PyTorch path."""
    return sum(
        weight * predict_array(model, scale_waveforms(inputs, state), state)
        for model, state, weight in networks
    )


def floats(values):
    """Shortest decimals that read back as the same float32 values."""
    return [float(str(value)) for value in np.asarray(values, dtype=np.float32)]


def fixture(name, raw):
    return {"name": name, "raw": floats(raw), "expected": [floats(c) for c in input_c(raw[None])[0]]}


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n", newline="\n")


def main():
    with np.load(ASSETS / "samples/ppg.npz", allow_pickle=False) as data:
        signals, window_ids = data["ppg"], data["window_ids"].astype(str)
    references = pd.read_csv(ASSETS / "samples/references.csv").set_index("window_id").loc[window_ids]
    networks = load_networks()
    export_onnx(networks, WEB / "public/model/bp.onnx")

    examples = [
        {"id": i, "ppg": floats(raw), "sbp": float(row.sbp), "dbp": float(row.dbp)}
        for i, (raw, row) in enumerate(zip(signals, references.itertuples()), start=1)
    ]
    write_json(WEB / "public/data/examples.json", examples)

    # None of the examples need zero interpolation, so add one with gaps at both ends and inside.
    gaps = signals[0].copy()
    gaps[:4] = gaps[100:110] = gaps[-3:] = 0
    cases = [fixture(f"example {i}", signals[i - 1]) for i in FIXTURE_IDS]
    cases.append(fixture("zero gaps", gaps))
    estimates = [
        {"id": i, "sbp": float(sbp), "dbp": float(dbp)}
        for i, (sbp, dbp) in enumerate(python_estimates(networks, input_c(signals)), start=1)
    ]
    write_json(WEB / "src/signal/fixtures.json", {"inputs": cases, "estimates": estimates})


if __name__ == "__main__":
    main()
