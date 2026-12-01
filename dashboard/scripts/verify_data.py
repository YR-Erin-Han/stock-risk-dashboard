"""Verify the one canonical data snapshot against its supplied export manifest."""
import hashlib
import gzip
import json
from pathlib import Path

root=Path(__file__).resolve().parents[2]
data=root/'data/dashboard'
manifest=json.loads((data/'export_manifest.json').read_text())
for name,record in manifest.items():
    path=data/name
    content=path.read_bytes() if path.exists() else gzip.decompress(Path(str(path)+'.gz').read_bytes())
    assert len(content)==record['bytes'], name
    assert hashlib.sha256(content).hexdigest()==record['sha256'], name
all_csv=[*data.glob('*.csv'),*data.glob('*.csv.gz')]
assert len(all_csv)==len(manifest), 'Unexpected additional CSV in data/dashboard'
assert all(p.parent==data for p in all_csv)
print(f'PASS: {len(manifest)} original CSVs, hashes unchanged, canonical snapshot in data/dashboard.')
