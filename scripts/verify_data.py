"""Verify the one canonical data snapshot against its supplied export manifest."""
import hashlib
import gzip
import json
from pathlib import Path

root=Path(__file__).resolve().parents[1]
manifest=json.loads((root/'data/export_manifest.json').read_text())
for name,record in manifest.items():
    path=root/'data'/name
    content=path.read_bytes() if path.exists() else gzip.decompress(Path(str(path)+'.gz').read_bytes())
    assert len(content)==record['bytes'], name
    assert hashlib.sha256(content).hexdigest()==record['sha256'], name
all_csv=[*root.glob('data/*.csv'),*root.glob('data/*.csv.gz')]
assert len(all_csv)==len(manifest), 'Unexpected additional CSV outside canonical data directory'
assert all(p.parent==root/'data' for p in all_csv)
print(f'PASS: {len(manifest)} original CSVs, hashes unchanged, one data directory, no duplicate CSV copies.')
