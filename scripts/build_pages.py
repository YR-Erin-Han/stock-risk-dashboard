"""Build a self-contained GitHub Pages site from the canonical data snapshot."""
import argparse
import gzip
import json
import shutil
import sys
from pathlib import Path
import numpy as np
import pandas as pd

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import server
from backend import chart3,chart4


def packed(path,payload):
    content=json.dumps(server.clean(payload),allow_nan=False,separators=(',',':'),default=str).encode()
    path.parent.mkdir(parents=True,exist_ok=True)
    with path.open('wb') as out:
        with gzip.GzipFile(filename='',mode='wb',fileobj=out,mtime=0,compresslevel=6) as stream:stream.write(content)


def build(output):
    if output.exists():
        if not (output/'.dashboard-build').exists():raise ValueError('Refusing to replace a directory not created by this builder')
        shutil.rmtree(output)
    output.mkdir(parents=True)
    (output/'.dashboard-build').touch()
    shutil.copytree(ROOT/'web',output/'web')
    source=(ROOT/'web/index.html').read_text()
    source=source.replace('<html lang="en">','<html lang="en" data-mode="static">').replace('"/web/','"./web/')
    (output/'index.html').write_text(source)
    (output/'web/index.html').unlink()
    (output/'.nojekyll').touch()
    data=output/'data';data.mkdir()
    for name in ['companies.csv','stock_risk_return.csv','industry_risk_return.csv','model_c_monthly_clusters.csv']:
        shutil.copy2(server.DATA/name,data/name)
    pre=data/'precomputed'
    comparison=server.table('comparison')
    companies=server.table('companies')
    years=sorted(comparison.date.dt.year.unique().tolist())
    calendar=pd.DatetimeIndex(comparison.date.unique()).sort_values()
    print('Chart 3: exporting per-stock cumulative figures',flush=True)
    # Align only the selected ticker to the full calendar; avoid scanning a million rows per figure.
    for ticker,rows in comparison.groupby('ticker',sort=True):
        dates=calendar[(calendar>=rows.date.min())&(calendar<=rows.date.max())]
        aligned=rows.set_index('date').reindex(dates).rename_axis('date').reset_index()
        aligned['ticker']=ticker
        fig=chart3.build_chart(aligned,ticker)
        metadata=companies.loc[companies.ticker.eq(ticker)].iloc[0]
        sector=metadata.sector
        colors=[server.THEME['sectors'].get(sector,server.THEME['sectors']['Unknown']),server.THEME['metrics']['market'],server.THEME['sectors'].get(sector,'#0d9488'),server.THEME['metrics']['peers']]
        for trace,color,dash in zip(fig.data,colors,['solid','solid','dash','dot']):trace.update(line={'color':color,'dash':dash})
        packed(pre/'performance'/f'{ticker}.json.gz',server.figure_json(fig))
    print('Chart 4: exporting monthly coordinates',flush=True)
    tables=server.table('peers')
    for month in sorted(tables['scatter'].cluster_month.unique()):
        rows,_,_=chart4.prepare_chart_data(tables,'',month)
        packed(pre/'clusters'/f'{month}.json.gz',rows[['ticker','company_name','industry','cluster_id','stock_return_21d','stock_volatility_21d','z_return','z_volatility']].to_dict('records'))
    # Correlations keep the original 60-observation/date-alignment calculation.
    print('Chart 5: exporting correlations and year-level daily returns',flush=True)
    merged=comparison[['date','ticker','stock_return_1d']].merge(companies,on='ticker',how='left',validate='many_to_one')
    merged['ticker']=merged.ticker.astype('string')
    for year in years:
        end=comparison.loc[comparison.date.dt.year.eq(year),'date'].max()
        for window in ['90','180','year']:
            start=pd.Timestamp(year=year,month=1,day=1) if window=='year' else end-pd.Timedelta(days=int(window)-1)
            network=server.build_network(merged,end,start);network.update(year=year,window=window)
            packed(pre/'networks'/f'{year}-{window}.json.gz',network)
        values=comparison.loc[comparison.date.dt.year.eq(year)].pivot(index='date',columns='ticker',values='stock_return_1d')
        packed(pre/'returns'/f'{year}.json.gz',{'dates':values.index.strftime('%Y-%m-%d').tolist(),'returns':{ticker:server.clean(values[ticker].tolist()) for ticker in values.columns}})
        for level in ['sector','industry']:packed(pre/'industries'/f'{year}-{level}.json.gz',server.industries(year,level))
        print('  year',year,flush=True)
    print('Chart 6: exporting stock histories and daily pooled sufficient statistics',flush=True)
    forecasts=server.table('forecasts')
    fields=['date','target_end_date','target_volatility_5d','prediction_A_volatility_5d','prediction_B_volatility_5d','prediction_C_volatility_5d']
    for ticker,rows in forecasts.groupby('ticker',sort=True):
        packed(pre/'forecasts'/f'{ticker}.json.gz',rows.sort_values('date')[fields].to_dict('records'))
    pooled=[]
    for date,rows in forecasts.groupby('date',sort=True):
        actual=rows.target_volatility_5d.to_numpy()
        stats=[date,len(actual),float(actual.sum()),float(np.square(actual).sum())]
        for name in 'ABC':
            error=rows[f'prediction_{name}_volatility_5d'].to_numpy()-actual
            stats.extend([float(np.abs(error).sum()),float(np.square(error).sum())])
        pooled.append(stats)
    packed(pre/'forecast-summaries.json.gz',pooled)
    manifest={'years':years,'companies':companies.ticker.tolist(),'performanceTickers':sorted(comparison.ticker.unique()),'forecastTickers':sorted(forecasts.ticker.unique()),'months':sorted(tables['scatter'].cluster_month.unique()),'clusterNote':chart4.CHART_NOTE+' Cluster IDs are not comparable across months.','snapshotEnd':str(comparison.date.max().date()),'forecastEnd':forecasts.date.max()}
    (pre/'manifest.json').write_text(json.dumps(manifest,indent=2))
    files=[f for f in output.rglob('*') if f.is_file()]
    total=sum(f.stat().st_size for f in files)
    assert total<950*1024**2, 'Build approaches the GitHub Pages site-size limit'
    assert max(f.stat().st_size for f in files)<100*1024**2
    print(f'Built {len(files)} files; {total/1024**2:.1f} MiB -> {output}',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,default=ROOT/'dist');args=parser.parse_args()
    output=args.output.resolve()
    if output==ROOT or output in ROOT.parents:raise ValueError('Output cannot replace the source project or its parents')
    build(output)
