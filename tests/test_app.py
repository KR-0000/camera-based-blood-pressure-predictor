"""Exercise the live UI against the selected ensemble bundle."""
import json
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = ROOT / "app/assets"


def bundled_examples():
    import numpy as np

    with np.load(BUNDLE / "samples/ppg.npz", allow_pickle=False) as data:
        return data["ppg"], data["window_ids"].astype(str)


class AppTests(unittest.TestCase):
    def start_app(self):
        from streamlit.testing.v1 import AppTest

        app = AppTest.from_file(str(ROOT / "app/streamlit_app.py"), default_timeout=120).run()
        self.assertFalse(app.exception)
        return app

    def test_ensemble_predictions_follow_selected_window(self):
        from models.inference import load_selected_model

        signals, ids = bundled_examples()
        predictor = load_selected_model(artifact_dir=BUNDLE)
        expected = predictor.predict_ppg(signals[:2], ids[:2])
        app = self.start_app()
        self.assertEqual(len(app.metric), 0)
        for index, prediction in expected.iterrows():
            if index:
                app.selectbox[0].select(index).run()
                self.assertEqual(len(app.metric), 0)
            app.button[0].click().run()
            self.assertFalse(app.exception)
            self.assertFalse(app.error)
            self.assertEqual([m.label for m in app.metric], ["Systolic", "Diastolic"])
            self.assertEqual([m.value for m in app.metric],
                             [f"{prediction.predicted_sbp:.1f} mmHg", f"{prediction.predicted_dbp:.1f} mmHg"])

    def test_missing_component_shows_no_partial_estimate(self):
        import streamlit as st

        st.cache_resource.clear()
        self.addCleanup(st.cache_resource.clear)
        with self.assertLogs(level="ERROR"), patch("models.inference.load_selected_model", side_effect=ValueError("missing checkpoint")):
            app = self.start_app()
            app.button[0].click().run()
        self.assertEqual(len(app.error), 1)
        self.assertEqual(len(app.metric), 0)

    def test_bundle_matches_ensemble_and_rejects_flat_signal(self):
        import numpy as np
        import pandas as pd
        from models.inference import load_selected_model

        config = json.loads((BUNDLE / "config.json").read_text())
        full = json.loads((ROOT / "configs/selected_models.json").read_text())
        weights = full["models"]["recommended"]
        self.assertEqual(config["models"], {"recommended": weights})
        self.assertEqual(set(config["components"]), set(weights))
        self.assertEqual(config["seeds"], [2026])
        for name in weights:
            self.assertEqual(set((BUNDLE / "components" / name).iterdir()),
                             {BUNDLE / "components" / name / "seed_2026"})
        signals, ids = bundled_examples()
        predictor = load_selected_model(artifact_dir=BUNDLE)
        results = predictor.predict_ppg(signals, ids)
        self.assertTrue(results.rejection_reason.eq("").all())
        self.assertTrue(np.isfinite(results[["predicted_sbp", "predicted_dbp"]]).all().all())
        rejected = predictor.predict_ppg(np.zeros((1, 625)), ["flat"])
        self.assertTrue(rejected.rejection_reason.iloc[0])
        self.assertTrue(rejected[["predicted_sbp", "predicted_dbp"]].isna().all().all())
        references = pd.read_csv(BUNDLE / "samples/references.csv")
        provenance = json.loads((BUNDLE / "samples/provenance.json").read_text())
        self.assertEqual(provenance["split"], "validation")
        self.assertEqual(len(signals), 36)
        self.assertTrue(references["split"].eq("validation").all())
        self.assertEqual(references.source_record_id.nunique(), 36)
        self.assertEqual(list(ids), references.window_id.tolist())



if __name__ == "__main__":
    unittest.main()
