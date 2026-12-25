"""Run the selected ensemble on example PPG windows. Run from the repository root with streamlit run."""
import hashlib
import logging
import sys
from pathlib import Path
from threading import Lock
from time import perf_counter

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import numpy as np
import pandas as pd
import streamlit as st

ASSETS = Path(__file__).resolve().parent / "assets"

st.set_page_config(page_title="CufflessAI | Ensemble prediction", page_icon="〰️", layout="wide")
st.markdown("""<style>
.stApp {background: #f5f8fb;}
.block-container {max-width: 1120px; padding-top: 2.5rem;}
h1, h2, h3 {color: #133b50;}
div[data-testid="stMetric"] {background: white; border: 1px solid #dce6eb;
 border-radius: 12px; padding: 18px;}
.stButton > button[kind="primary"] {background: #087e8b; border: 0; border-radius: 8px;}
</style>""", unsafe_allow_html=True)
st.title("CufflessAI")
st.subheader("From a pulse waveform to a pressure estimate")
st.write("Select a five-second validation example to estimate systolic and diastolic pressure.")
st.info("Educational prototype. These estimates are not for medical decisions.")


@st.cache_resource
def predictor_resource():
    from models.inference import load_selected_model

    return load_selected_model("recommended", seed=2026, artifact_dir=ASSETS)


@st.cache_resource
def prediction_lock():
    return Lock()


@st.cache_data
def examples(bundle_version):
    with np.load(ASSETS / "samples/ppg.npz", allow_pickle=False) as data:
        signals, ids = data["ppg"], data["window_ids"].astype(str)
    references = pd.read_csv(ASSETS / "samples/references.csv").set_index("window_id")
    if not references["split"].eq("validation").all() or list(ids) != list(references.index):
        raise ValueError("Examples must be ID-aligned validation windows")
    return signals, ids, references


signals, ids, references = examples(hashlib.sha256((ASSETS / "manifest.json").read_bytes()).hexdigest())
selected = st.selectbox("Example PPG signal", range(len(ids)), format_func=lambda i: f"Validation sample {i + 1:02d}")
window_id = ids[selected]
with st.expander("Sample source"):
    st.write(f"Validation recording `{references.loc[window_id, 'source_record_id']}` / window `{window_id}`")
st.caption(f"{len(ids)} validation samples | {references.source_record_id.nunique()} distinct recordings | 5 seconds each | 125 Hz")
st.line_chart(pd.DataFrame({"Time (seconds)": np.arange(625) / 125,
                            "PPG (source units)": signals[selected]}),
              x="Time (seconds)", y="PPG (source units)")

if st.button("Predict blood pressure", type="primary"):
    window = signals[selected : selected + 1]
    try:
        with st.spinner("Estimating blood pressure..."), prediction_lock():
            predictor = predictor_resource()
            started = perf_counter()
            result = predictor.predict_ppg(window, [window_id]).iloc[0]
            elapsed = perf_counter() - started
    except (OSError, ValueError, RuntimeError, ImportError):
        logging.exception("Ensemble inference failed")
        st.error("The ensemble is unavailable. Check the installed packages and model files.")
    else:
        if result.rejection_reason:
            st.warning(f"This signal could not be processed: {result.rejection_reason}")
        else:
            st.subheader("Ensemble estimate")
            systolic, diastolic = st.columns(2)
            systolic.metric("Systolic", f"{result.predicted_sbp:.1f} mmHg")
            diastolic.metric("Diastolic", f"{result.predicted_dbp:.1f} mmHg")
            reference = references.loc[window_id]
            st.write(f"Reference for this example: **{reference['sbp']:.1f} / {reference['dbp']:.1f} mmHg**.")
            st.caption(f"Prediction took {elapsed:.2f} seconds after model loading.")

with st.expander("How the estimate works"):
    st.write("The ensemble combines a multitask ResNet (80%), a short CNN (13%) and "
             "LightGBM (7%). The networks read the waveform and its derivatives. "
             "LightGBM uses 16 pulse features. All components use seed 2026.")
    st.write("The mean absolute errors across three validation runs were 11.38 mmHg "
             "for systolic pressure and 5.81 mmHg for diastolic pressure. "
             "We kept each recording in a single split. Patient identity is unknown.")
