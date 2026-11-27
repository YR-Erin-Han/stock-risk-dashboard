"""Local dashboard server. One canonical data directory; no internet or generated data files."""
import argparse
import gzip
import json
import math
from functools import lru_cache
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import RLock
from urllib.parse import parse_qs, urlparse

import numpy as np
import pandas as pd
from plotly.utils import PlotlyJSONEncoder
from backend import chart3, chart4
from backend.correlations import build_network

ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'data'
THEME = json.loads((ROOT / 'web/theme.json').read_text())
LOCK = RLock()

def data_path(name):
    path=DATA / name
    return path if path.exists() else DATA / (name + '.gz')



@lru_cache(maxsize=None)
def table(name):
    with LOCK:
        if name == 'comparison':
            return chart3.load_data(data_path('comparison_daily_returns.csv'))
        if name == 'peers':
            return chart4.load_data(DATA)
        if name == 'forecasts':
            cols = ['ticker','date','target_end_date','target_volatility_5d',
                    'prediction_A_volatility_5d','prediction_B_volatility_5d','prediction_C_volatility_5d']
            return pd.read_csv(data_path('model_abc_forecasts_2024.csv'), usecols=cols)
        return pd.read_csv(data_path(name + '.csv'))


def clean(value):
    if isinstance(value, dict): return {str(k): clean(v) for k,v in value.items()}
    if isinstance(value, (list, tuple)): return [clean(v) for v in value]
    if isinstance(value, np.generic): return clean(value.item())
    if isinstance(value, float) and not math.isfinite(value): return None
    return value


def figure_json(fig):
    # Plotly 6 may serialize arrays as binary objects; Plotly.js 3 supports these.
    return json.loads(fig.to_json())


@lru_cache(maxsize=32)
def performance(ticker):
    fig = chart3.build_chart(table('comparison'), ticker)
    sector = company(ticker).get('sector')
    colors = [THEME['sectors'].get(sector, THEME['sectors']['Unknown']),
              THEME['metrics']['market'],THEME['sectors'].get(sector, '#0d9488'),THEME['metrics']['peers']]
    dashes = ['solid','solid','dash','dot']
    for trace,color,dash in zip(fig.data,colors,dashes): trace.update(line={'color':color,'dash':dash})
    return figure_json(fig)


def company(ticker):
    rows = table('companies').loc[lambda d:d.ticker.eq(ticker)]
    if rows.empty: raise ValueError('Unknown ticker')
    return clean(rows.iloc[0].to_dict())


@lru_cache(maxsize=32)
def peers(ticker, year, month, view):
    # Cluster colors encode cluster IDs, not industry membership.
    chart4.COLORS = THEME['clusters']
    fig,status = chart4.build_chart(table('peers'), ticker=ticker,year=year,month=month or None,view=view)
    return {'figure':figure_json(fig),'status':status,'note':chart4.CHART_NOTE + ' Cluster IDs are not comparable across months.'}


@lru_cache(maxsize=8)
def network(year, window):
    returns = table('comparison')[['date','ticker','stock_return_1d']]
    dates = returns.loc[returns.date.dt.year.eq(year),'date']
    if dates.empty: raise ValueError('No network data for this year')
    end=dates.max()
    start=pd.Timestamp(year=year,month=1,day=1) if window=='year' else end-pd.Timedelta(days=int(window)-1)
    daily=returns.merge(table('companies'),on='ticker',how='left',validate='many_to_one')
    daily['ticker']=daily.ticker.astype('string')
    payload=build_network(daily,end,start)
    payload.update(year=year,window=window)
    return payload



@lru_cache(maxsize=8)
def returns_window(year, window):
    graph=network(year,window)
    daily=table('comparison')
    window_rows=daily.loc[daily.date.between(graph['startDate'],graph['endDate'])]
    values=window_rows.pivot(index='date',columns='ticker',values='stock_return_1d')
    return {'dates':values.index.strftime('%Y-%m-%d').tolist(),
            'returns':{node['id']:clean(values[node['id']].tolist()) for node in graph['nodes']}}

def metrics(rows):
    actual=rows.target_volatility_5d.to_numpy()
    result=[]
    for name in 'ABC':
        predicted=rows[f'prediction_{name}_volatility_5d'].to_numpy()
        mask=np.isfinite(actual)&np.isfinite(predicted);a=actual[mask];p=predicted[mask]
        denom=np.sum((a-a.mean())**2) if len(a) else 0
        result.append({'model':name,'count':len(a),'mae':float(np.mean(np.abs(p-a))) if len(a) else None,
                       'rmse':float(np.sqrt(np.mean((p-a)**2))) if len(a) else None,
                       'r2':float(1-np.sum((p-a)**2)/denom) if denom>0 else None})
    return result


@lru_cache(maxsize=64)
def forecast(ticker,year,scope,start="",end=""):
    allrows=table('forecasts');selected=allrows.loc[allrows.ticker.eq(ticker)&allrows.date.str.startswith(str(year))]
    evaluated=allrows.loc[allrows.date.str.startswith(str(year))] if scope=='all' else selected
    if start: evaluated=evaluated.loc[evaluated.date.ge(start)]
    if end: evaluated=evaluated.loc[evaluated.date.le(end)]
    cols=['date','target_end_date','target_volatility_5d','prediction_A_volatility_5d','prediction_B_volatility_5d','prediction_C_volatility_5d']
    return {'rows':clean(selected.sort_values('date')[cols].to_dict('records')),
            'metrics':metrics(evaluated),'scope':scope,'split':'validation' if year==2024 else 'test',
            'note':'Historical evaluation. Five-day volatility is not annualized. Forecast reference dates end 2026-10-23; observed windows end 2026-10-30. No live forecast is generated.'}


@lru_cache(maxsize=20)
def industries(year,level):
    if level=='industry':
        rows=table('industry_risk_return').loc[lambda d:d.year.eq(year)]
        return clean(rows.to_dict('records'))
    # Sector summaries use eligible stock-year rows, never an unweighted mean of industry means.
    rows=table('stock_risk_return').loc[lambda d:d.year.eq(year)].copy()
    valid=np.isfinite(rows.annualized_return)&np.isfinite(rows.annualized_volatility)&rows.annualized_volatility.ge(0)
    rows=rows.loc[valid&rows.sector.notna()&rows.sector.ne('')]
    result=rows.groupby('sector').agg(mean_annualized_return=('annualized_return','mean'),
        mean_annualized_volatility=('annualized_volatility','mean'),company_count=('ticker','size')).reset_index()
    result['industry']=result.sector
    return clean(result.to_dict('records'))


class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(ROOT),**kwargs)

    def end_headers(self):
        self.send_header('Cache-Control','no-cache')
        super().end_headers()

    def do_GET(self):
        parsed=urlparse(self.path)
        if parsed.path=='/': self.path='/web/index.html';return super().do_GET()
        if not parsed.path.startswith('/api/'): return super().do_GET()
        query=parse_qs(parsed.query)
        arg=lambda name,default:query.get(name,[default])[0]
        try:
            route=parsed.path.removeprefix('/api/')
            ticker=arg('ticker','NVDA').strip().upper();year=int(arg('year','2025'))
            if year not in range(2018,2027): raise ValueError('Year must be 2018–2026')
            if route in ['chart3','chart4','forecasts']: company(ticker)
            if route=='health': payload={'ok':True,'data':str(DATA)}
            elif route=='chart3': payload=performance(ticker)
            elif route=='chart4':
                view=arg('view','full')
                if view not in ['full','focus']: raise ValueError('Invalid peer view')
                payload=peers(ticker,year,arg('month',''),view)
            elif route=='returns':
                window=arg('window','90')
                if window not in ['90','180','year']: raise ValueError('Invalid correlation window')
                payload=returns_window(year,window)
            elif route=='network':
                window=arg('window','90')
                if window not in ['90','180','year']: raise ValueError('Invalid correlation window')
                payload=network(year,window)
            elif route=='forecasts':
                scope=arg('scope','stock')
                if scope not in ['stock','all']: raise ValueError('Invalid metric scope')
                start,end=arg('start',''),arg('end','')
                for value in [start,end]:
                    if value: pd.Timestamp(value)
                if start and end and start>end: raise ValueError('History start must be on or before end')
                payload=forecast(ticker,year,scope,start,end)
            elif route=='industries':
                level=arg('level','sector')
                if level not in ['sector','industry']: raise ValueError('Invalid classification level')
                payload=industries(year,level)
            else: return self.send_error(404,'Unknown API endpoint')
            self.send_json(payload)
        except (ValueError,KeyError) as exc: self.send_json({'error':str(exc)},400)
        except Exception as exc:
            import traceback
            traceback.print_exc()
            self.send_json({'error':str(exc)},500)

    def send_json(self,payload,status=200):
        body=json.dumps(clean(payload),cls=PlotlyJSONEncoder,allow_nan=False,separators=(',',':')).encode()
        compressed='gzip' in self.headers.get('Accept-Encoding','') and len(body)>1024
        if compressed: body=gzip.compress(body)
        self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Cache-Control','no-cache');self.send_header('Vary','Accept-Encoding')
        if compressed:self.send_header('Content-Encoding','gzip')
        self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8050);args=parser.parse_args()
    print(f'US Stock Risk Explorer: http://127.0.0.1:{args.port}',flush=True)
    print(f'Canonical data: {DATA}',flush=True)
    with ThreadingHTTPServer(('127.0.0.1',args.port),Handler) as server:
        try:server.serve_forever()
        except KeyboardInterrupt:pass


if __name__=='__main__':main()
