"""Write the website's model, example recordings and test answers. Run: python -m export.website"""

import json
from pathlib import Path

import numpy as np
import onnx
import pandas as pd
import torch

from models.networks import load_networks, predict_blend
from models.signals import model_inputs

SAMPLES = Path(__file__).parent / "samples"  # 36 validation windows, one per recording, picked at random
WEB = Path(__file__).resolve().parents[1] / "web"
FIXTURE_IDS = [1, 18, 36]


class Ensemble(torch.nn.Module):
    """Both networks with their input scaling and output un-scaling: N x 3 x 625 to mmHg."""

    def __init__(self, networks):
        super().__init__()
        self.models = torch.nn.ModuleList(network for network, _, _ in networks.values())
        self.scalings = [scaling for _, scaling, _ in networks.values()]
        self.shares = [share for _, _, share in networks.values()]

    def forward(self, x):
        total = 0
        for model, scaling, share in zip(self.models, self.scalings, self.shares):
            mean = x.new_tensor(scaling["channel_mean"])[None, :, None]
            spread = x.new_tensor(scaling["channel_scale"])[None, :, None]
            output = model((x - mean) / spread)
            mmhg = output * output.new_tensor(scaling["target_scale"])
            total = total + share * (mmhg + output.new_tensor(scaling["target_mean"]))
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


def floats(values):
    """Shortest decimals that read back as the same float32 values."""
    return [float(str(value)) for value in np.asarray(values, dtype=np.float32)]


def fixture(name, raw):
    return {"name": name, "raw": floats(raw), "expected": [floats(c) for c in model_inputs(raw[None])[0]]}


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n", newline="\n")


def main():
    with np.load(SAMPLES / "ppg.npz", allow_pickle=False) as data:
        signals, window_ids = data["ppg"], data["window_ids"].astype(str)
    references = pd.read_csv(SAMPLES / "references.csv").set_index("window_id").loc[window_ids]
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
        for i, (sbp, dbp) in enumerate(predict_blend(networks, model_inputs(signals)), start=1)
    ]
    write_json(WEB / "src/signal/fixtures.json", {"inputs": cases, "estimates": estimates})


if __name__ == "__main__":
    main()
