# Recordings, splits and pressure labels

## Dataset summary

The project uses the UCI Cuff-Less Blood Pressure Estimation dataset. It contains 12,000 physiological signal records split across `Part_1.mat` through `Part_4.mat`. Each record contains synchronized PPG, ABP, and ECG signals sampled at 125 Hz.

Only PPG enters the estimator. The preparation pipeline uses ABP to calculate reference pressures. ECG remains in the original recording archive.

## Raw Record Structure

Conceptually, one raw record is a `3 x N` MATLAB matrix:

```text
                 time/sample position
             0        1        2       ...      N - 1
PPG row      ppg_0    ppg_1    ppg_2   ...      ppg_N-1
ABP row      abp_0    abp_1    abp_2   ...      abp_N-1
ECG row      ecg_0    ecg_1    ecg_2   ...      ecg_N-1
```

When read through `h5py`, each record appears as an `(N, 3)` array, so the loader uses columns `0`, `1`, and `2` for PPG, ABP, and ECG respectively.

`N` varies by record. Inspection of all four files found record lengths from 1,000 to 74,000 samples. The three channels in a record share the same `N`, which keeps them aligned at every time position.

## Observed Data Validation

A full record-by-record inspection found:

```text
Records checked:             12,000
Records with invalid shape:       0
PPG NaN values:                   0
ABP NaN values:                   0
ECG NaN values:                  16 (within one record)
Infinite values:                  0
```

The current PPG and ABP data therefore have no missing numeric values. The known missing values occur only in ECG, which is outside the current model scope. The preprocessing pipeline should still validate shapes and finite values rather than assume future copies of the data are identical.

## Five-Second Windowing

At 125 samples per second, one five-second window contains:

```text
125 samples/second x 5 seconds = 625 samples
```

The loader divides each record into non-overlapping complete windows. For example:

```text
Record with 1,000 synchronized samples

samples 0-624     -> one complete 625-sample window
samples 625-999   -> 375-sample remainder, dropped
```

Remainders are dropped from all channels together. They are not padded because artificial padding could introduce fake physiological patterns. Only 1,918 of the 12,000 records have lengths exactly divisible by 625.

After processing:

```text
528,828 windows x 625 samples/window
= 330,517,500 retained samples per channel

528,828 windows x 5 seconds/window
= 2,644,140 seconds
= 734.483 hours
= 30.603 days of synchronized recording time
```

The raw records contain 333,690,000 time positions per channel. Windowing drops 3,172,500 trailing positions across all records, equivalent to about 7.05 hours.

## Processed Arrays

`python data/load_files.py` writes archive format 2 to `data/processed_dataset.npz`. Its three original aligned arrays remain:

```text
ppg: (528828, 625)
abp: (528828, 625)
ecg: (528828, 625)
```

Each row is one five-second example and each column is a sample position from `0` through `624`:

```text
                   sample position within the window
             0        1        2       ...      624
window 0     ppg      ppg      ppg     ...      ppg
window 1     ppg      ppg      ppg     ...      ppg
window 2     ppg      ppg      ppg     ...      ppg
```

For any row index `i`, `ppg[i]`, `abp[i]`, and `ecg[i]` represent the same five-second period.

The archive also contains `window_ids`, `source_record_ids`, and `split_assignments`, each with 528,828 entries in that same row order. `format_version` is the scalar 2. `preparation_json` stores the complete recording map, exact-duplicate relationships, dropped tails, per-channel nonfinite counts, source checksums, split configuration, and package versions. None of these fields is a prediction feature.

IDs use `Part_1:record_1055:window_0`. Its source ID is `Part_1:record_1055`; local window 0 uses samples `[0, 625)`. Window `j` uses `[j * 625, (j + 1) * 625)`. Each recording's `first_npz_row` identifies its original archive offset, including duplicate copies.

Exact-record comparison includes shape, dtype, and all three channels. Keep the earliest source copy for modeling; the other 14 records / 700 windows have split `excluded`. The archive retains the original row indices. The split loader returns 11,986 recordings / 528,128 windows before signal cleaning or label/feature failures.

Canonical recordings are allocated approximately 70/15/15 using seed 2026 and largest-remainder integer rounding. Identifiable examples already reviewed in the EDA notebooks, including historical saved examples, are listed in `configs/split.json`. Their canonical recordings are forced into training, counting toward the training allocation. This is recording separation, not verified patient separation; shifted/partial overlaps remain possible. Overall EDA happened before the split was reserved.

The builder reads one recording at a time and streams NPY entries into a temporary compressed NPZ. Before replacing an existing archive, it checks every channel's shape, dtype, and full waveform-byte digest against the old file, validates metadata, and confirms source checksums have not changed. Failure leaves the existing archive intact. The command needs temporary space for another compressed archive.

## Read one split

From the repository root:

```python
from data.load_files import iter_split_windows

for batch in iter_split_windows("train", batch_size=1024):
    ppg = batch.ppg
    abp = batch.abp
    window_ids = batch.window_ids
    source_ids = batch.source_record_ids
    # Extract PPG features and ABP labels separately; retain window_ids with both.
```

Use a single row mask for each signal, label and ID so they stay aligned. The loader skips duplicate copies and streams up to 1,024 windows per batch. Fit transformations on the training split only.

## Reference labels

[The preparation pipeline](../cleaning/pipeline.py) filters the arterial pressure waveform and uses [complete beats](bp_utils.py) to establish the reference pressures. At least two complete beats are required. The targets are the medians of the systolic peaks and the corresponding diastolic minima. The [review](../configs/preprocessing_review.json) explains the accepted settings and known failure cases.

The [waveform models](../models/signals.py) use the filtered PPG and its first two derivatives. The tree model uses 16 pulse features from the same window. At inference time the app needs only PPG and a window ID. Reference pressures are displayed separately.

## Reproduce the data

[SETUP.md](../SETUP.md) lists the commands. The raw files, processed archive, prepared table and training inputs stay local. Each recording belongs to one split. Patient identities are unavailable.
