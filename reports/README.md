# Saved results

[Validation metrics](final/selected_metrics.csv) and [CNN comparisons](final/cnn_metrics.csv) supply the benchmark table and notebook. The [pressure summary](final/pressure_summary.csv) shows how errors vary by pressure range. The [plots](final/plots/) display those comparisons and the training curves.

[Held-out scores](final/demo_test_metrics.csv) and [evaluation provenance](final/demo_test_evaluation.json) describe the original two standalone models. Their [evaluation script](evaluate_standalone.py) expects the original two-checkpoint bundle in `artifacts/standalone-v1`. The app now uses the ensemble and reads no report files.

The [decision summary](../DECISIONS.md) explains which experiments informed the ensemble. The original experiment runners and full comparison reports are available locally in `artifacts/history-v1.zip`. For the main ensemble, use [the current reproduction workflow](../SETUP.md).
