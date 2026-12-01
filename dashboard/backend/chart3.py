"""Standalone Chart 3 component. Input: comparison_daily_returns.csv only.

No imports from the original chart3.py, no EDA, no widgets and no file writes.
The dashboard supplies the selected ticker and renders the returned Plotly figure.
"""
from pathlib import Path
import numpy as np
import pandas as pd

RETURN_COLUMNS = ['stock_return_1d', 'market_return_1d',
                  'industry_peer_return_1d', 'statistical_peer_return_1d']
COUNT_COLUMNS = ['industry_peer_count', 'statistical_peer_count']
CHART_CONFIG = {'scrollZoom': False, 'displayModeBar': False,
                'doubleClick': False, 'responsive': True}


def load_data(csv_path):
    """Load the full comparison file once; preserve all tickers as the calendar.

    Extra columns are accepted. Blank numeric values remain NaN.
    """
    data = pd.read_csv(Path(csv_path), dtype={'ticker': str})
    required = ['ticker', 'date'] + RETURN_COLUMNS + COUNT_COLUMNS
    missing = set(required) - set(data.columns)
    if missing:
        raise ValueError(f'Missing CSV columns: {sorted(missing)}')
    if data.empty or data[['ticker', 'date']].isna().any().any():
        raise ValueError('Empty input or missing ticker/date')
    data['date'] = pd.to_datetime(data['date'], errors='raise')
    if data.duplicated(['ticker', 'date']).any():
        raise ValueError('Duplicate ticker/date rows')
    for column in RETURN_COLUMNS + COUNT_COLUMNS:
        data[column] = pd.to_numeric(data[column], errors='raise')
        if np.isinf(data[column]).any():
            raise ValueError(f'{column}: infinite values')
    if (data[RETURN_COLUMNS] < -1).any().any():
        raise ValueError('Simple daily returns cannot be below -100%')
    for column in COUNT_COLUMNS:
        counts = data[column].dropna()
        if ((counts < 0) | (counts.mod(1) != 0)).any():
            raise ValueError(f'{column}: counts must be nonnegative integers')
    for prefix in ['industry', 'statistical']:
        returns, counts = data[f'{prefix}_peer_return_1d'], data[f'{prefix}_peer_count']
        if (returns.notna() & ~(counts > 0)).any() or ((counts > 0) & returns.isna()).any():
            raise ValueError(f'{prefix}: inconsistent return/count availability')
    return data.sort_values(['ticker', 'date']).reset_index(drop=True)


def ticker_suggestions(comparison, prefix=''):
    """Return ticker-prefix suggestions for the dashboard's own selector."""
    prefix = prefix.strip().upper()
    return [ticker for ticker in sorted(comparison['ticker'].unique())
            if ticker.upper().startswith(prefix)]


def cumulative_returns(returns, baseline):
    """Decimal cumulative return; exclude baseline return and stop at any gap.

    Input must already include every relevant trading session. The zero at
    baseline represents its closing value, not an imputed daily return.
    """
    if not isinstance(returns.index, pd.DatetimeIndex):
        raise ValueError('Returns require a DatetimeIndex')
    if not returns.index.is_monotonic_increasing or not returns.index.is_unique:
        raise ValueError('Returns must have sorted, unique dates')
    baseline = pd.Timestamp(baseline)
    if baseline not in returns.index:
        raise ValueError('Baseline must be an observed calendar date')
    values = pd.to_numeric(returns, errors='raise')
    if np.isinf(values).any() or (values.dropna() < -1).any():
        raise ValueError('Returns must be finite or missing, and at least -1')
    result = pd.Series(np.nan, index=values.index, dtype=float)
    result.loc[baseline] = 0.0
    after = values.loc[values.index > baseline]
    result.loc[after.index] = (1 + after).cumprod(skipna=False) - 1
    return result



def prepare_chart_data(comparison, ticker='NVDA'):
    """Return (aligned daily/cumulative data, baseline/coverage metadata).

    Use the full CSV's observed-date union to detect absent selected-stock rows.
    First/last selected-stock rows represent observed closes under the supplied
    CSV contract. A CSV-only component cannot independently validate prices or
    recover performance across unknown returns: EVERY series stops at a gap.
    """
    ticker = ticker.strip().upper()
    selected = comparison.loc[comparison['ticker'].eq(ticker)].sort_values('date')
    if selected.empty:
        raise ValueError(f'Unknown ticker: {ticker}')
    calendar = pd.DatetimeIndex(comparison['date'].unique()).sort_values()
    start, end = selected['date'].min(), selected['date'].max()
    calendar = calendar[(calendar >= start) & (calendar <= end)]
    daily = selected.set_index('date').reindex(calendar).copy()
    daily.index.name = 'date'
    metadata = []
    specs = [
        ('stock_return_1d', ticker, None),
        ('market_return_1d', 'SPY', None),
        ('industry_peer_return_1d', 'Industry peers', 'industry_peer_count'),
        ('statistical_peer_return_1d', 'K-means peers', 'statistical_peer_count'),
    ]
    for column, label, count_column in specs:
        returns = daily[column]
        first, last = returns.first_valid_index(), returns.last_valid_index()
        output_column = column.replace('_return_1d', '_cumulative_return')
        daily[output_column] = np.nan
        baseline, gap = None, None
        if first is not None:
            next_date = calendar[1] if len(calendar) > 1 else start
            baseline = start if count_column is None or first <= next_date else first
            daily[output_column] = cumulative_returns(returns, baseline)
            interior = returns.loc[(returns.index > baseline) & (returns.index <= last)]
            unknown = interior.index[interior.isna()]
            gap = unknown[0] if len(unknown) else None
        elif column == 'stock_return_1d':
            # A one-close history still has a known zero starting close.
            baseline = start
            daily.loc[start, output_column] = 0.0
        metadata.append({'label': label, 'return_column': column,
            'cumulative_column': output_column, 'count_column': count_column,
            'baseline': baseline, 'first_return': first, 'last_return': last,
            'first_internal_gap': gap, 'last_plotted': daily[output_column].last_valid_index(),
            'method': 'strict daily compounding'})
    return daily, pd.DataFrame(metadata)


def chart_notes(metadata):
    """Short, necessary disclosures; baseline dates remain in hover."""
    notes = []
    if metadata.baseline.dropna().nunique() > 1:
        notes.append('Different baselines: cumulative returns are not directly comparable.')
    for _, info in metadata.iterrows():
        if pd.isna(info.baseline):
            notes.append(f'{info.label}: unavailable.')
        elif pd.notna(info.first_internal_gap):
            if info.method == 'strict daily compounding':
                notes.append(f'{info.label}: stops before {info.first_internal_gap:%Y-%m-%d} (missing return).')
        elif info.label == 'K-means peers':
            notes.append(f'K-means coverage: {info.first_return:%Y-%m-%d}–{info.last_return:%Y-%m-%d}.')
    return notes



def build_chart(comparison, ticker='NVDA'):
    """Fixed-date Plotly chart: hover/legend enabled, all zoom/pan disabled."""
    import plotly.graph_objects as go
    data, metadata = prepare_chart_data(comparison, ticker)
    start, end = data.index.min(), data.index.max()
    visible = data.loc[start:end]
    figure = go.Figure()
    colors = ['#2563eb', '#64748b', '#d97706', '#9333ea']
    for (_, info), color in zip(metadata.iterrows(), colors):
        column = info.cumulative_column
        if visible[column].notna().sum() == 0:
            continue
        baseline = pd.Timestamp(info.baseline).strftime('%Y-%m-%d')
        hover = f'{info.label}: %{{y:.2%}}'
        custom = None
        if pd.notna(info.count_column):
            counts = visible[info.count_column].map(lambda n: 'Unavailable' if pd.isna(n) else str(int(n)))
            custom = counts.to_numpy().reshape(-1, 1)
            hover += '<br>Contributing peers: %{customdata[0]}'
        figure.add_trace(go.Scatter(x=visible.index, y=visible[column], name=info.label,
            mode='lines', line={'color':color, 'width':2}, connectgaps=False,
            customdata=custom, hovertemplate=hover + '<extra></extra>'))
    notes = chart_notes(metadata)
    figure.update_layout(
        title={'text':'Selected Stock Performance – Cumulative Return', 'x':0.02},
        template='plotly_white', hovermode='x unified', dragmode=False, height=600,
        margin={'l':80, 'r':30, 't':100, 'b':100},
        legend={'orientation':'h', 'y':1.08, 'x':0},
        xaxis={'title':'Date', 'range':[start, end], 'fixedrange':True,
               'rangeslider':{'visible':False}},
        yaxis={'title':'Cumulative Return (%)', 'tickformat':'.0%', 'fixedrange':True},
        annotations=[{'text':'<br>'.join(notes), 'xref':'paper','yref':'paper',
            'x':0,'y':-0.20,'showarrow':False,'xanchor':'left','yanchor':'top',
            'align':'left','font':{'size':11}}] if notes else [])
    figure.add_hline(y=0, line_dash='dash', line_color='#9ca3af', line_width=1)
    return figure

