"""Export validation examples from the frozen cohort."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import numpy as np
import pandas as pd
from cleaning.clean_data import read_record
from models.training import seal_bundle


def build(prepared, raw, assets):
    config = json.loads((assets / 'config.json').read_text())
    table_path = prepared / 'model_table.csv'
    if hashlib.sha256(table_path.read_bytes()).hexdigest() != config['source_table_sha256']:
        raise ValueError('Source table does not match the frozen model cohort')
    table = pd.read_csv(table_path)
    validation = table.loc[table.split.eq('validation') & table.usable.eq(True)]
    # Shuffle before selecting one window per recording, without consulting predictions.
    selected = validation.sample(frac=1, random_state=2026).drop_duplicates('source_record_id').head(36)
    records = json.loads((prepared / 'preparation_summary.json').read_text())['records']
    records = {r['source_record_id']: r for r in records}
    signals = []
    for row in selected.itertuples():
        record = records[row.source_record_id]
        if record['split'] != 'validation':
            raise ValueError('Non-validation recording selected')
        waveform = read_record(record, raw)
        window = int(row.window_id.rsplit('_', 1)[1])
        signals.append(waveform[window * 625:(window + 1) * 625, 0].astype(np.float32))
    samples = assets / 'samples'
    np.savez_compressed(samples / 'ppg.npz', ppg=np.stack(signals),
                        window_ids=selected.window_id.to_numpy(dtype=str))
    selected[['window_id', 'source_record_id', 'split', 'sbp', 'dbp']].to_csv(samples / 'references.csv', index=False, lineterminator='\n')
    provenance = dict(split='validation', count=len(selected), selection_seed=2026,
                      selection='Random windows, one per recording; no prediction-based selection',
                      source_table_sha256=config['source_table_sha256'],
                      label_version=config['label_version'],
                      record_hashes={r: records[r]['content_hash'] for r in selected.source_record_id})
    (samples / 'provenance.json').write_text(json.dumps(provenance, indent=2) + '\n', newline='\n')
    seal_bundle(assets)
    manifest = assets / "manifest.json"
    manifest.write_text(manifest.read_text(), newline="\n")
    print(f'Exported {len(selected)} validation windows from distinct recordings')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--prepared', type=Path, required=True)
    parser.add_argument('--raw', type=Path, required=True)
    args = parser.parse_args()
    build(args.prepared, args.raw, Path(__file__).parent / 'assets')
