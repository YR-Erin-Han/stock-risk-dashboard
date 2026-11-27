# US Stock Risk Explorer — 统一项目

这是可独立运行的最终整合目录。原始四份交接代码不需要放在旁边，也不需要从原文件夹读取数据。

## 启动

在此目录打开终端：

```sh
python3 -m pip install -r requirements.txt
python3 -B server.py --port 8050
```

然后打开 http://127.0.0.1:8050 。已有 pandas、NumPy、Plotly 的环境可跳过安装。
Mac 也可以双击 `start.command`（使用终端 PATH 中的 python3）。按 Ctrl+C 停止。
若 8050 被占用，可以改为 `--port 8051`。

需要 Python 服务端；不能只双击 HTML，也不能只运行 `python -m http.server`。
浏览器端 D3 和 Plotly 已放在本地，正常启动后不依赖 CDN、npm 或外网。

## 文件结构

```text
stock-risk-dashboard/
├── server.py                 # 本地 HTTP/API 入口、数据加载和内存缓存
├── start.command             # Mac 启动入口
├── requirements.txt
├── data/                     # 唯一原始数据目录；11 个 CSV 和原始校验清单
├── backend/
│   ├── chart3.py             # 原组员累计收益计算与 Plotly 图表
│   ├── chart4.py             # 原组员月度聚类与近邻逻辑
│   └── correlations.py       # 原 Chart 5 日期对齐相关系数计算
├── web/
│   ├── index.html            # 统一页面、侧栏、共享筛选和摘要
│   ├── app.js                # Overview / Chart 1–6 路由及全局状态
│   ├── style.css             # 全站布局与响应式样式
│   ├── theme.json            # 唯一 sector / metric / cluster 颜色定义
│   ├── theme.js              # 前端主题及统一 Plotly 外观
│   ├── charts/
│   │   ├── risk-return/      # Chart 1，保留原交接 D3 图表与数据适配器
│   │   ├── industry.js       # Chart 2，sector 总览 / industry 详情
│   │   ├── peers.js          # Chart 4 前端控件与后端图表桥接
│   │   ├── network/          # Chart 5 原 D3 网络 + 双股票每日收益散点比较组件
│   │   ├── forecasts.js      # Chart 6 模型、日期、指标和 CSV 下载
│   │   └── api.js            # 共用 API 请求缓存、Chart 3/4 Plotly 桥接
│   └── vendor/              # 本地第三方运行库与许可证
└── scripts/                 # 数据一致性、JS 语法、真实数据集成检查
```

## 统一规则

- 全部图表只读本目录 `data/`。保留原始文件名、数值、单位和 SHA-256；没有嵌套的数据副本，没有带入 `features_all 2.csv` 或大量重复网络 JSON。
- Chart 5 的相关系数直接从根目录 CSV 按年份/窗口计算，结果只在内存缓存。Chart 6 浏览器按股票和年份取数据，避免下载整个 75 MB 预测 CSV。
- 全局股票和年份在 Overview 与独立图表页面之间保留；Chart 1 点选、Chart 4 点选、Chart 5 选择股票会更新全局选择。每个图表的月份、窗口、模型等控件属于图表内部，切换页面或全局选择时恢复默认值。
- `web/theme.json` 定义唯一配色。相同行业沿用所属 sector 的颜色；Chart 1、Chart 2 分类标签、公司摘要、Chart 3 行业线和 Chart 5 网络共同使用。避免给 112 个 industry 随机分配难以识别的颜色。
- Chart 2 返回蓝色/波动率粉色属于**指标颜色**；Chart 4 的 cluster 颜色属于**聚类编号**，不冒充行业颜色。页面明确标识其含义。
- 图标采用内联 SVG / 文字，不新增重复图标文件；`data/` 保持为数据目录。

## 数据与图表口径

| 图表 | 根目录数据 | 口径 |
|---|---|---|
| 1 | companies、stock_risk_return、industry_risk_return | 所选年年化收益与波动率；缺失值不补零 |
| 2 | stock_risk_return、industry_risk_return | 总览默认 sector：有效股票年度指标的算术均值；industry 切换使用官方行业表，绝不从可见点重新计算行业均值 |
| 3 | comparison_daily_returns | 全历史复利；不受全局年份截断。缺失收益后停止路径，保留不同基准日期说明 |
| 4 | companies、model_c_peer_scatter | 所选年默认最新可用月，过去 21 日坐标；使用给定聚类，不重新训练 |
| 5 | companies、comparison_daily_returns | 所选年末 90/180 日或全年，至少 60 个共同有效交易日 |
| 6 | model_abc_forecasts_2024 | 所选年历史五交易日预测，非年化；支持单股/全市场指标，年份早于 2024 显示无预测 |

Chart 4 的五个近邻按该月标准化的 21 日收益和波动率距离选出，不能当作四维模型空间中的最近邻。
Chart 4 聚类编号不保证跨月份可比。Chart 5 相关性同伴与 K-means 同伴是两种不同关系。
2026 是截至 10 月 30 日的部分年度；预测参考日期截至 10 月 23 日。

原始 `daily_prices`、`model_c_monthly_clusters` 和各份 metrics 文件保留在统一数据快照中，支持元数据、校验及后续扩展；未对原始 CSV 作任何变更。
数据更新后重启 Python 服务并刷新浏览器以清空缓存。现版本按提供的 2018–2026 快照验证，扩展年份时需同步 API 年份范围和覆盖说明。

## 整合中修改了什么

- Chart 3：将计数列缺失判断从 `is not None` 改为 `pd.notna`，修复当前 pandas 环境中的 `KeyError: nan`。
- Chart 1 / 5：接入统一 sector 色表；Chart 5 保留原网络交互、正负相关、窗口、阈值和 sector 过滤。
- Chart 2：为统一总览重新组织前端；sector 汇总取有效股票行，industry 仍读官方均值。
- Chart 6：保留 A/B/C、参考日期、历史曲线、单股/整体误差指标和下载；由全局年份控制评估年份，并支持该年份内自定义历史起止日期。历史指标和 CSV 下载跟随日期范围，参考日期单独控制预测柱状图。
- 原独立 demo、重复文档、测试用浏览器库、Git 文件和旧生成 JSON 没有带入。

## 验证

```sh
python3 -B scripts/verify_data.py
python3 -B scripts/smoke_test.py
node scripts/check-js.js
```

集成检查会使用真实数据，比对 Chart 6 全市场 2024 指标与官方验证指标，并检查累计图生成、聚类、网络和 sector/industry 覆盖。
浏览器另需检查 Overview 六图、侧栏导航、股票/年份联动与不同窗口宽度。

## 后续协作建议

今后只维护这个项目，不再复制四份完整 demo。每位同学修改自己负责的图表模块；公共数据、主题与全局状态由整合者统一维护。需要替换数据时只替换根目录 `data/`，并一起更新原始数据的校验清单。
数据及项目代码的授权沿用小组原始来源；第三方库保留各自版权声明。

Chart 5 详情页保留 Compare Two Stocks 散点图，跟随网络图的年份和 90/180 日/全年窗口，直接读取统一 data 的收益数据；Overview 仅展示网络图。
