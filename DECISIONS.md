# Why the app uses this ensemble

The app combines an 80% multitask ResNet, a 13% short CNN and a 7% LightGBM model. It runs the 2026 fit. The [saved validation results](reports/final/selected_metrics.csv) average the errors of three fits, one per seed, across 75,601 windows. For the 2026 fit alone the systolic and diastolic mean absolute errors were **11.29 and 5.77 mmHg**.

## What changed the choice

| Experiment | What we learned |
| --- | --- |
| Reference labels | Secondary peaks could distort whole-window or peak-average labels. The [reviewed rule](configs/preprocessing_review.json) takes medians across complete beats. A stricter candidate also rejected usable windows, so the team kept the reviewed rule. |
| Pulse features | Adding two shape features to the original 14 reduced LightGBM validation error from 14.53 / 7.30 to 13.69 / 6.96 mmHg. |
| Signal boundaries | Filtering and computing both derivatives before trimming the reflected signal reduced short-CNN error from 13.30 / 6.68 to 12.99 / 6.59. Increasing the receptive field with dilation helped on the inner split but failed to improve the original validation result. |
| Pressure weighting | The weighted CNN scored 13.37 / 6.77. The pressure-balanced feature network increased diastolic error by 6.16%, exceeding the preselected 3% tolerance. Both findings favored uniform weighting. |
| Ensemble | The first residual blend reached 11.61 / 5.98. The selected combination reached 11.38 / 5.81. A regression-only blend had lower systolic error and higher diastolic error. The team kept the weights fixed after selection on recordings within training. |

## What the scores cover

Five-second PPG windows contain 625 samples at 125 Hz. Exact recording duplicates were excluded and each recording stayed in one split. Patient identities are unknown. Development used 363,965 training windows and 75,601 validation windows. See [signal processing](models/signals.py), [training settings](configs/selected_models.json), and [reproduction commands](SETUP.md).

On validation windows above 180 mmHg systolic, the ensemble underestimated the reference by **28.05 mmHg** on average. At or below 90 mmHg it overestimated by **22.36 mmHg**. Those errors limit the usefulness of the overall average. [Pressure range results](reports/final/pressure_summary.csv)

The [held-out scores](reports/final/demo_test_metrics.csv) cover the original standalone ResNet and short CNN. The ensemble has validation scores only. All these measurements used contact PPG. For camera input, verify pulse quality and compare aligned recordings against reference measurements before interpreting a pressure estimate.
