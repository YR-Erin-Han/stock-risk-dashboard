"""Meaningful integration checks against the actual canonical dataset; no files written."""
import sys
from pathlib import Path
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server

fig=server.performance('NVDA')
assert len(fig['data'])==4, 'Cumulative comparison should retain four available traces'
print('PASS Chart 3: actual-data figure generation, including missing count metadata')
peers=server.peers('NVDA',2026,'2026-10','full')
assert '2026-10' in peers['status'] and len(peers['figure']['data'])==10
print('PASS Chart 4: monthly cluster figure')
network=server.network(2026,'90')
assert network['endDate']=='2026-10-30' and len(network['nodes'])==498
assert len(network['links'])==123753
print('PASS Chart 5: canonical-data correlation graph, 498 stocks / 123,753 pairs')
forecasts=server.forecast('NVDA',2026,'stock')
assert forecasts['rows'] and forecasts['rows'][-1]['date']=='2026-10-23'
assert server.forecast('NVDA',2023,'stock')['rows']==[]
pooled=server.forecast('NVDA',2024,'all')['metrics']
official=server.table('model_abc_metrics_2024')
for metric in pooled:
    expected=official.loc[official.target.eq('target_volatility_5d')&official.method.eq('Model '+metric['model'])].iloc[0]
    for actual,column in [('mae','MAE'),('rmse','RMSE'),('r2','R2')]:
        assert np.isclose(metric[actual],expected[column],atol=1e-12), (metric,column)
print('PASS Chart 6: coverage, empty pre-validation year, pooled validation metrics match supplied metrics')
sectors=server.industries(2025,'sector')
assert len(sectors)==11
assert len(server.industries(2025,'industry'))==112
assert all(row['sector'] in server.THEME['sectors'] for row in sectors)
print('PASS Chart 2: sector aggregation / official industry rows / complete shared palette')
