"""Validate static publication artifacts against canonical-data calculations."""
import gzip
import json
import re
import sys
from pathlib import Path
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import server
OUT=ROOT/'dist'
def load(path):return json.loads(gzip.decompress((OUT/'data/precomputed'/path).read_bytes()))
assert 'data-mode="static"' in (OUT/'index.html').read_text()
for f in (OUT/'web').rglob('*'):
    if f.suffix not in ['.js','.mjs','.html','.css'] or 'vendor' in f.parts:continue
    text=f.read_text()
    assert not re.search(r'''(?:fetch\(|d3.csv\(|src=|href=)["']/(?:api|data|web)/''',text), f
for ticker in ['NVDA','VYLR','FISV','CVNA','SYM','GEV']:
    expected=server.performance(ticker)
    actual=load(f'performance/{ticker}.json.gz')
    assert actual['data']==expected['data'],f'{ticker} cumulative traces differ'
    assert actual['layout']['annotations']==expected['layout']['annotations']
print('PASS static cumulative-return traces vs original Python calculations for six representative tickers')
network=load('networks/2026-90.json.gz');original=server.network(2026,'90')
assert network==original
returns=load('returns/2026.json.gz');assert returns['dates'][-1]=='2026-10-30'
print('PASS static network vs original pairwise calculation')
fixtures={'peers':[],'forecasts':[]}
for ticker,year,month,view in [('NVDA',2026,'2026-10','full'),('NVDA',2026,'2026-10','focus'),('AAPL',2018,'2018-05','focus'),('GEV',2018,'2018-05','full')]:
    expected=server.peers(ticker,year,month,view)
    traces=expected['figure']['data']
    labels=expected['figure']['layout'].get('annotations',[])
    fixtures['peers'].append({'params':dict(ticker=ticker,year=year,month=month,view=view),'labels':[a['text'] for a in labels],
        'labelCoordinates':[[a['ax'],a['ay']] for a in labels],
        'ranges':[expected['figure']['layout'][axis]['range'] for axis in ['xaxis','yaxis']],
        'status':expected['status'],'groups':[[r[0] for r in t['customdata']] for t in traces]})
for ticker,year,scope,start,end in [('NVDA',2024,'all','',''),('NVDA',2025,'stock','2025-06-01','2025-12-31'),('NVDA',2026,'all','2026-05-01','2026-08-31'),('AAPL',2026,'stock','',''),('NVDA',2023,'all','','')]:
    expected=server.forecast(ticker,year,scope,start,end)
    fixtures['forecasts'].append({'params':dict(ticker=ticker,year=year,scope=scope,start=start,end=end),'metrics':expected['metrics'],'rows':len(expected['rows'])})
(OUT/'data/precomputed/validation.json').write_text(json.dumps(server.clean(fixtures),allow_nan=False))
files=[f for f in OUT.rglob('*') if f.is_file()]
assert sum(f.stat().st_size for f in files)<950*1024**2
assert not list(OUT.rglob('*.csv.gz')), 'Canonical large CSVs should not be shipped to the browser'
print('PASS site size, deployment path checks; wrote Python reference fixtures for browser data adapter')
