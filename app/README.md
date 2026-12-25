# Streamlit application

Run `.\.venv\Scripts\python.exe -m streamlit run app/streamlit_app.py` from the repository root. [Setup](../SETUP.md) covers local installation.

Use `app/streamlit_app.py` as the Streamlit entry point with Python 3.13. The host reads [requirements.txt](requirements.txt) next to the entry point. The app imports [models](../models), [cleaning](../cleaning), and [data](../data) from the project root.

[The bundle](assets) contains the three components for the recommended ensemble at seed 2026, their preprocessing settings, and 36 validation examples. The loader verifies checkpoint hashes. If any component fails, the app withholds both estimates.

[Sample provenance](assets/samples/provenance.json) records the sampling procedure and source hashes. To rebuild the examples from the original prepared table and raw files, run `python app/build_validation_samples.py --prepared PATH --raw data/raw`. This replaces the bundled samples and updates their checksums.
