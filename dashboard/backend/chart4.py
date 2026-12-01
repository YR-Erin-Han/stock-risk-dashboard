"""Chart 4: supplied K-means peers with Plotly and Python notebook selectors."""
from pathlib import Path
import numpy as np
import pandas as pd

CHART_CONFIG = {'scrollZoom': False, 'displayModeBar': False, 'doubleClick': False,
                'responsive': True}
CHART_NOTE = ('Highlighted peers are selected based on similarity in standardized 21-day return and volatility within the same cluster. '
    'K-means clustering uses four features, so these peers are not necessarily the closest stocks in the original clustering space. '
    'The highlighted peers are for visualization only.')
COLORS = ['#2563eb','#d97706','#9333ea','#059669','#dc2626',
          '#0891b2','#db2777','#64748b','#65a30d','#7c3aed']


def load_data(data_dir=None):
    """Read supplied coordinates and join company metadata by ticker."""
    root = Path(data_dir) if data_dir is not None else Path(__file__).resolve().parents[2] / "data" / "dashboard"
    companies = pd.read_csv(root / 'companies.csv', dtype={'ticker': str})
    scatter = pd.read_csv(root / 'model_c_peer_scatter.csv', dtype={'ticker': str})
    if companies.ticker.isna().any() or companies.ticker.duplicated().any():
        raise ValueError('companies: missing or duplicate ticker')
    if scatter[['ticker','cluster_month']].isna().any().any() or scatter.duplicated(['ticker','cluster_month']).any():
        raise ValueError('scatter: missing or duplicate keys')
    for column in ['cluster_id','stock_return_21d','stock_volatility_21d']:
        scatter[column] = pd.to_numeric(scatter[column], errors='coerce').replace([np.inf,-np.inf], np.nan)
    scatter = scatter.merge(companies, on='ticker', how='left', validate='many_to_one')
    for column in ['company_name','industry']:
        scatter[column] = scatter[column].fillna('Unavailable').replace(r'^\s*$', 'Unavailable', regex=True)
    return {'scatter':scatter, 'companies':companies}


def prepare_chart_data(tables, ticker, month):
    """Standardize the full valid monthly snapshot before selecting cluster peers."""
    rows = tables['scatter'].loc[tables['scatter'].cluster_month.eq(month)].copy()
    features = ['stock_return_21d','stock_volatility_21d']
    rows = rows.loc[np.isfinite(rows[features]).all(axis=1)].copy()
    for column, target in zip(features, ['z_return','z_volatility']):
        deviation = rows[column].std(ddof=0)
        rows[target] = 0.0 if deviation == 0 else (rows[column]-rows[column].mean())/deviation
    rows = rows.loc[rows.cluster_id.isin(range(10))].copy()
    selected = rows.loc[rows.ticker.eq(ticker)]
    peers = rows.iloc[:0].copy()
    peers['distance'] = pd.Series(dtype=float)
    peers['rank'] = pd.Series(dtype=int)
    if not selected.empty:
        stock = selected.iloc[0]
        peers = rows.loc[rows.cluster_id.eq(stock.cluster_id) & rows.ticker.ne(ticker)].copy()
        peers['distance'] = np.sqrt((peers.z_return-stock.z_return)**2 +
                                    (peers.z_volatility-stock.z_volatility)**2)
        peers = peers.sort_values(['distance','ticker']).head(5).copy()
        peers['rank'] = range(1, len(peers)+1)
    return rows, selected, peers


def chart_ranges(rows, selected, peers, view='focus'):
    """Axis bounds do not affect distance calculations or remove points."""
    if view not in ['focus','full']:
        raise ValueError('view must be focus or full')
    visible = pd.concat([selected,peers]) if view == 'focus' and not selected.empty else rows
    ranges = []
    for column in ['stock_volatility_21d','stock_return_21d']:
        low, high = (visible[column].min(),visible[column].max()) if len(visible) else (0.0,0.0)
        padding = max(high-low,.001)*.20
        ranges.append([low-padding,high+padding])
    x_range, y_range = ranges
    inside = rows.stock_volatility_21d.between(*x_range) & rows.stock_return_21d.between(*y_range)
    return x_range, y_range, int((~inside).sum())


def place_labels(rows, x_range, y_range):
    """Pack the six labels vertically with a 32px gap and leader lines to points."""
    if rows.empty:
        return []
    x_span, y_span = x_range[1]-x_range[0], y_range[1]-y_range[0]
    # Match the fixed chart height (600) minus top/bottom margins (110, 65).
    plot_height = 425
    gap, edge = 32/plot_height, 18/plot_height
    ordered = rows.sort_values(['stock_return_21d','ticker'])
    positions = np.clip((ordered.stock_return_21d.to_numpy()-y_range[0])/y_span,edge,1-edge)
    for i in range(1,len(positions)):
        positions[i] = max(positions[i],positions[i-1]+gap)
    positions[-1] = min(positions[-1],1-edge)
    for i in range(len(positions)-2,-1,-1):
        positions[i] = min(positions[i],positions[i+1]-gap)
    labels = []
    for (_,row), label_y in zip(ordered.iterrows(),positions):
        point_x = (row.stock_volatility_21d-x_range[0])/x_span
        label_x = float(np.clip(point_x + (.10 if point_x <= .5 else -.10),.12,.88))
        labels.append(dict(x=row.stock_volatility_21d,y=row.stock_return_21d,
            xref='x',yref='y',ax=x_range[0]+label_x*x_span,ay=y_range[0]+label_y*y_span,
            axref='x',ayref='y',text=row.ticker,xanchor='center',yanchor='middle',
            showarrow=True,arrowhead=0,arrowwidth=1,arrowcolor='#94a3b8',
            bgcolor='rgba(255,255,255,0.9)',borderpad=3,font={'size':12,'color':'#172033'}))
    return labels


def build_chart(tables, ticker='NVDA', month=None, year=None, view='full'):
    """Return figure and status, with the full monthly view enabled by default."""
    import plotly.graph_objects as go
    scatter = tables['scatter']
    months = sorted(scatter.cluster_month.unique())
    if year is not None:
        months = [value for value in months if value[:4] == str(year)]
    month = month if month in months else (months[-1] if months else None)
    rows, selected, peers = prepare_chart_data(tables,ticker,month)
    stock = None if selected.empty else selected.iloc[0]
    ranks = peers.set_index('ticker')
    figure = go.Figure()
    for cluster,color in enumerate(COLORS):
        group = rows.loc[rows.cluster_id.eq(cluster)].copy()
        group['priority'] = group.ticker.map(lambda t:2 if stock is not None and t == ticker else 1 if t in ranks.index else 0)
        group = group.sort_values(['priority','ticker'])
        custom = [[row.ticker,row.company_name,row.industry,cluster] for _,row in group.iterrows()]
        red,green,blue = (int(color[i:i+2],16) for i in (1,3,5))
        figure.add_trace(go.Scatter(x=group.stock_volatility_21d,y=group.stock_return_21d,
            mode='markers',name=f'Cluster {cluster}',
            marker=dict(color=color,size=[16 if p==2 else 12 if p==1 else 8 for p in group.priority],
                symbol=['star' if p==2 else 'circle' for p in group.priority],
                opacity=1 if stock is not None and cluster == stock.cluster_id else .18,
                line=dict(color=['#000000' if p==2 else '#172033' for p in group.priority],
                    width=[3 if p==2 else 2 if p==1 else 0 for p in group.priority])),
            hoverlabel=dict(bgcolor=f'rgba({red},{green},{blue},0.75)',bordercolor=color,font={'color':'#172033'}),
            customdata=custom,hovertemplate='Ticker: %{customdata[0]}<br>Company: %{customdata[1]}'
                '<br>Industry: %{customdata[2]}<br>Cluster: %{customdata[3]}'
                '<br>21-day return: %{y:.2%}<br>21-day volatility: %{x:.2%}<extra></extra>'))
    x_range,y_range,_ = chart_ranges(rows,selected,peers,view)
    figure.update_layout(title={'text':'Peer Comparison (K-means Clustering)','x':.02},
        template='plotly_white',hovermode='closest',dragmode=False,height=600,
        margin={'l':85,'r':30,'t':110,'b':65},legend={'orientation':'h','y':1.12,'x':0},
        xaxis={'title':'Trailing 21-Day Volatility (%)','tickformat':'.1%','fixedrange':True,'range':x_range},
        yaxis={'title':'Trailing 21-Day Return (%)','tickformat':'.1%','fixedrange':True,'range':y_range},
        annotations=place_labels(pd.concat([selected,peers]),x_range,y_range))
    figure.add_hline(y=0,line_dash='dash',line_color='#9ca3af',line_width=1)
    if month is None:
        status = 'No clustering data available for the selected year.'
    else:
        status = f'Cluster month: {month} | '
        if rows.empty:
            status += 'No valid clustering coordinates available for this month.'
        elif stock is None:
            status += f'{ticker}: no valid cluster membership and coordinates; showing full monthly snapshot.'
        else:
            peer_count = int(rows.cluster_id.eq(stock.cluster_id).sum())-1
            detail = f'{peer_count} peers' if view == 'full' else f'{len(peers)} nearest peers'
            status += f'{ticker} · Cluster {int(stock.cluster_id)} · {detail}'
    return figure,status


def show_dashboard(tables=None, year_selector=None, stock_selector=None):
    """Reuse shared year/stock widgets; month and view are local to Chart 4."""
    import html
    import ipywidgets as widgets
    from IPython.display import display,clear_output
    tables = load_data() if tables is None else tables
    months = sorted(tables['scatter'].cluster_month.unique())
    if year_selector is None:
        year_selector = widgets.Dropdown(options=sorted({m[:4] for m in months}),
            value=months[-1][:4] if months else None,description='Year:')
    if stock_selector is None:
        symbols = sorted(tables['companies'].ticker)
        stock_selector = widgets.Combobox(options=symbols,value='NVDA' if 'NVDA' in symbols else symbols[0],
            description='Stock:',ensure_option=True,continuous_update=False)
    month_selector = widgets.Dropdown(description='Month:')
    view_selector = widgets.ToggleButtons(options=[('Full View','full'),('Focus Selected Stock','focus')],
                                          value='full',description='View:')
    status,output = widgets.HTML(),widgets.Output()
    updating = False
    def render(change=None):
        if updating:
            return
        figure,message = build_chart(tables,stock_selector.value,month_selector.value,
                                     year_selector.value,view_selector.value)
        status.value = html.escape(message)
        with output:
            clear_output(wait=True)
            figure.show(renderer='plotly_mimetype',config=CHART_CONFIG)
    def reset_months(change=None):
        nonlocal updating
        updating = True
        available = [m for m in months if m[:4] == str(year_selector.value)]
        month_selector.options = available
        month_selector.value = available[-1] if available else None
        month_selector.disabled = not available
        updating = False
        render()
    year_selector.observe(reset_months,names='value')
    stock_selector.observe(render,names='value')
    month_selector.observe(render,names='value')
    view_selector.observe(render,names='value')
    note = widgets.HTML('<small>'+CHART_NOTE+'<br>Cluster IDs are not necessarily comparable across months.</small>')
    display(widgets.VBox([widgets.HBox([year_selector,stock_selector,month_selector]),view_selector,status,output,note]))
    reset_months()
    return year_selector,stock_selector,month_selector


if __name__ == '__main__':
    print('Open chart4.ipynb in Jupyter, or import show_dashboard() from a notebook.')
