import json
import unittest
from pathlib import Path

import numpy as np
import torch

from models.networks import NETWORKS, load_networks, predict, predict_blend
from models.signals import model_inputs
from models.train import pressure_ranges, train

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = json.loads((ROOT / "web/src/signal/fixtures.json").read_text())  # shared with the website's tests


class SignalTests(unittest.TestCase):
    def test_inputs_match_the_website_fixtures(self):
        for case in FIXTURES["inputs"]:
            raw = np.array(case["raw"], dtype=np.float32)[None]
            np.testing.assert_allclose(model_inputs(raw)[0], case["expected"], rtol=1e-4, atol=1e-3)

    def test_wrong_length_is_rejected(self):
        with self.assertRaises(ValueError):
            model_inputs(np.zeros((1, 624)))


class NetworkTests(unittest.TestCase):
    def test_saved_weights_give_the_website_estimates(self):
        with np.load(ROOT / "export/samples/ppg.npz") as samples:
            predicted = predict_blend(load_networks(), model_inputs(samples["ppg"]))
        expected = [[row["sbp"], row["dbp"]] for row in FIXTURES["estimates"]]
        np.testing.assert_allclose(predicted, expected, atol=0.01)

    def test_output_is_two_pressures_per_window(self):
        for build in NETWORKS.values():
            self.assertEqual(build().eval()(torch.zeros(4, 3, 625)).shape, (4, 2))


class TrainingTests(unittest.TestCase):
    def test_range_edges_belong_to_the_lower_range(self):
        ranges = pressure_ranges(np.array([[90.0, 60.0], [90.1, 121.0], [181.0, 85.0]]))
        self.assertEqual(ranges.tolist(), [[0, 0], [1, 4], [4, 2]])

    def test_training_learns_a_simple_rule_and_repeats_exactly(self):
        rng = np.random.default_rng(0)
        size = rng.uniform(0.5, 2, 256)
        inputs = (size[:, None, None] * np.sin(np.arange(625) / 15 + np.arange(3)[:, None])).astype(np.float32)
        pressures = np.column_stack([80 + 40 * size, 50 + 20 * size])
        for name in NETWORKS:
            network, scaling = train(name, inputs, pressures, epochs=25)
            again, _ = train(name, inputs, pressures, epochs=25)
            error = np.abs(predict(network, inputs, scaling) - pressures).mean()
            guess = np.abs(pressures.mean(axis=0) - pressures).mean()
            self.assertLess(error, guess)
            for first, second in zip(network.state_dict().values(), again.state_dict().values()):
                self.assertTrue(torch.equal(first, second))


if __name__ == "__main__":
    unittest.main()
