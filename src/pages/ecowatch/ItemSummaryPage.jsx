import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, Space, Typography, Progress, Row, Col, Spin, message, TreeSelect, Tooltip } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { useOutletContext } from 'react-router-dom';
import axios from 'axios';
import dayjs from 'dayjs';

import { ENERGY_BY_AREA_ENDPOINT, ENERGY_REALTIME_EP, AREA_CONFIG_TARGETS_ENDPOINT, buildUrl, fetchAreaNodes } from './ecowatchApi';
import DashboardControls from '../../components/DashboardControl';
import EnergyFilterCard from '../../components/FilterCard';
import { exportToExcelUniversal, exportToCsvUniversal } from '../../utils/fileExport';
import DashboardLoader from '../../components/DashboardLoader';

const { Text } = Typography;
const COLORS = ['#1677ff', '#52c41a', '#faad14', '#f759ab', '#722ed1', '#13c2c2', '#ff4d4f', '#fa8c16'];
const DEFAULT_INTERVAL = 'Month';

const KPI_INFO = {
  currentUsage: 'Total energy consumed in the selected period (kWh).',
  compUsage: 'Energy consumed in the same period one cycle ago, used as a comparison baseline.',
  yoyDeviation: 'Difference vs. the previous period. Red = higher consumption, green = lower.',
  thisMonth: 'Total energy consumed so far this calendar month.',
  momDeviation: 'Month-over-month difference vs. the previous month. Red = higher, green = lower.',
  realtimeDemand: 'Live power draw across all monitored devices, polled from the real-time endpoint (kW).',
};

// --- Helpers ---
function formatPower(value) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)} GWh`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(2)} MWh`;
  return `${value.toFixed(2)} kWh`;
}

function resolveTarget(targets, selectedAreaId) {
  if (!targets || targets.length === 0) return null;
  const score = (t) => {
    const areaScore = selectedAreaId ? (t.area_node_id === selectedAreaId ? 2 : (t.area_node_id === null ? 1 : 0)) : (t.area_node_id === null ? 2 : 1);
    const periodScore = { yearly: 3, monthly: 2, daily: 1 }[t.period] ?? 0;
    return areaScore * 10 + periodScore;
  };
  const best = [...targets].sort((a, b) => score(b) - score(a))[0];
  if (!best) return null;
  const kwh = parseFloat(best.target_kwh);
  if (best.period === 'yearly') return { yearlyKwh: kwh, monthlyKwh: kwh / 12, dailyKwh: kwh / 365 };
  if (best.period === 'monthly') return { yearlyKwh: kwh * 12, monthlyKwh: kwh, dailyKwh: kwh / 30 };
  if (best.period === 'daily') return { yearlyKwh: kwh * 365, monthlyKwh: kwh * 30, dailyKwh: kwh };
  return null;
}

function isEnergyNode(node) {
  if (!node.unit) return true;
  return node.unit.toLowerCase() === 'kwh';
}

function buildTreeSelectNodes(flatNodes, selectedId) {
  const map = {};
  flatNodes.forEach((n) => { map[n.id] = { ...n, children: [] }; });
  flatNodes.forEach((n) => {
    if (n.parent_id && map[n.parent_id]) map[n.parent_id].children.push(map[n.id]);
  });
  const hasEnergyDescendant = (n) => {
    if (isEnergyNode(n)) return true;
    return n.children.some(hasEnergyDescendant);
  };
  const toTreeNode = (n) => {
    const energyChildren = n.children.filter(hasEnergyDescendant).map(toTreeNode);
    const isSelected = n.id === selectedId;
    const isTopLevel = !n.parent_id;

    let nodeTitle = n.name;
    if (isSelected) {
      nodeTitle = <span style={{ color: '#1f1f1f', fontWeight: 400 }}>{n.name}</span>;
    } else if (isTopLevel) {
      nodeTitle = <span style={{ fontWeight: 'bold' }}>{n.name}</span>;
    }

    return {
      title: nodeTitle,
      name: n.name,
      value: n.id, 
      key: n.id, 
      children: energyChildren.length > 0 ? energyChildren : undefined,
    };
  };
  return flatNodes.filter((n) => !n.parent_id && hasEnergyDescendant(map[n.id])).map((n) => toTreeNode(map[n.id]));
}

function getIntervalConfig(intervalMode, selectedDate) {
  const ref = selectedDate || dayjs();
  const mode = intervalMode.toLowerCase();

  if (mode === 'year') {
    return {
      apiInterval: 'Month', start: ref.startOf('year').format('YYYY-MM-DD'), end: ref.endOf('year').format('YYYY-MM-DD'),
      xLabels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      bucketCount: 12, parseBucket: (ts) => parseInt(ts.split('-')[1], 10) - 1,
      compStart: ref.subtract(1, 'year').startOf('year').format('YYYY-MM-DD'), compEnd: ref.subtract(1, 'year').endOf('year').format('YYYY-MM-DD'),
      compLabel: `${ref.subtract(1, 'year').year()}`,
    };
  }
  if (mode === 'month') {
    const daysInMonth = ref.daysInMonth();
    return {
      apiInterval: 'Day', start: ref.startOf('month').format('YYYY-MM-DD'), end: ref.endOf('month').format('YYYY-MM-DD'),
      xLabels: Array.from({ length: daysInMonth }, (_, i) => String(i + 1).padStart(2, '0')),
      bucketCount: daysInMonth, parseBucket: (ts) => parseInt(ts.split('-')[2], 10) - 1,
      compStart: ref.subtract(1, 'month').startOf('month').format('YYYY-MM-DD'), compEnd: ref.subtract(1, 'month').endOf('month').format('YYYY-MM-DD'),
      compLabel: ref.subtract(1, 'month').format('MMM YYYY'),
    };
  }
  return {
    apiInterval: 'Hour', start: ref.startOf('day').format('YYYY-MM-DD'), end: ref.endOf('day').format('YYYY-MM-DD'),
    xLabels: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`),
    bucketCount: 24, parseBucket: (ts) => parseInt(ts.split(' ')[1]?.split(':')[0] ?? ts.split('T')[1]?.split(':')[0] ?? 0, 10),
    compStart: ref.subtract(1, 'day').startOf('day').format('YYYY-MM-DD'), compEnd: ref.subtract(1, 'day').endOf('day').format('YYYY-MM-DD'),
    compLabel: ref.subtract(1, 'day').format('DD MMM YYYY'),
  };
}

function getChildAreaIds(flatNodes, parentId) {
  const children = flatNodes.filter((n) => n.parent_id === parentId);
  return children.length > 0 ? children.map((n) => n.id) : [parentId];
}

function KpiCard({ label, value, color, infoKey, isDarkMode }) {
  const [hovered, setHovered] = useState(false);
  return (
    <Card
      variant="borderless"
      styles={{ body: { padding: '14px 16px' } }}
      style={{
        transition: 'transform 0.18s ease, box-shadow 0.18s ease', transform: hovered ? 'translateY(-2px) scale(1.025)' : 'none',
        boxShadow: hovered ? isDarkMode ? '0 6px 20px rgba(0,0,0,0.45)' : '0 6px 18px rgba(0,0,0,0.10)' : 'none',
        cursor: 'default',
      }}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
        <Text type="secondary" style={{ fontSize: 12 }}>{label}</Text>
        {infoKey && KPI_INFO[infoKey] && (
          <Tooltip title={KPI_INFO[infoKey]} placement="top">
            <InfoCircleOutlined style={{ fontSize: 11, color: isDarkMode ? '#595959' : '#bfbfbf', cursor: 'help' }} />
          </Tooltip>
        )}
      </div>
      <div style={{ fontWeight: 600, fontSize: 18, color: color || (isDarkMode ? '#fff' : '#000') }}>{value}</div>
    </Card>
  );
}

export default function ItemSummary() {
  const { isDarkMode } = useOutletContext();

  const [areaNodes, setAreaNodes] = useState([]);
  
  const [selectedAreaId, setSelectedAreaId] = useState(null);
  const [intervalMode, setIntervalMode] = useState(DEFAULT_INTERVAL);
  const [selectedDate, setSelectedDate] = useState(dayjs());

  const [appliedAreaId, setAppliedAreaId] = useState(null);
  const [appliedInterval, setAppliedInterval] = useState(DEFAULT_INTERVAL);
  const [appliedDate, setAppliedDate] = useState(dayjs());

  const [mainBuckets, setMainBuckets] = useState(new Array(12).fill(0));
  const [compBuckets, setCompBuckets] = useState(new Array(12).fill(0));
  const [pieData, setPieData] = useState([]);
  const [drillBuckets, setDrillBuckets] = useState(new Array(12).fill(0));
  const [drillLabel, setDrillLabel] = useState('');
  const [rankingData, setRankingData] = useState([]);
  const [resolvedTarget, setResolvedTarget] = useState(null);

  const [thisYearTotal, setThisYearTotal] = useState(0);
  const [lastYearTotal, setLastYearTotal] = useState(0);
  const [thisMonthTotal, setThisMonthTotal] = useState(0);
  const [momDeviation, setMomDeviation] = useState(0);
  const [realtimeDemand, setRealtimeDemand] = useState(0);

  const [loadingMain, setLoadingMain] = useState(true);
  const [isFirstLoad, setIsFirstLoad] = useState(true);
  const [loadingBar, setLoadingBar] = useState(false);

  const treeSelectData = useMemo(() => buildTreeSelectNodes(areaNodes, selectedAreaId), [areaNodes, selectedAreaId]);
  const intervalCfg = useMemo(() => getIntervalConfig(appliedInterval, appliedDate), [appliedInterval, appliedDate]);

  useEffect(() => { 
    fetchAreaNodes().then((nodes) => {
      setAreaNodes(nodes);
      if (!nodes || nodes.length === 0) {
        setLoadingMain(false);
        setIsFirstLoad(false);
      }
    }).catch(() => {
      setLoadingMain(false);
      setIsFirstLoad(false);
    });
  }, []);

  const fetchTarget = useCallback(async () => {
    try {
      const res = await axios.get(AREA_CONFIG_TARGETS_ENDPOINT);
      setResolvedTarget(resolveTarget(res.data?.data || [], appliedAreaId));
    } catch { setResolvedTarget(null); }
  }, [appliedAreaId]);

  const buildQueryParams = useCallback((cfg) => {
    if (appliedAreaId) {
      const childIds = getChildAreaIds(areaNodes, appliedAreaId);
      return { endpoint: ENERGY_BY_AREA_ENDPOINT, queries: childIds.map((id) => ({ node_id: id, interval: cfg.apiInterval, start: cfg.start, end: cfg.end })) };
    }
    return { endpoint: ENERGY_BY_AREA_ENDPOINT, queries: [{ interval: cfg.apiInterval, start: cfg.start, end: cfg.end, level: 1 }] };
  }, [appliedAreaId, areaNodes]);

  const fetchAllQueries = useCallback(async (endpoint, queries) => {
    const results = await Promise.all(queries.map((q) => axios.get(buildUrl(endpoint, q)).then((r) => Array.isArray(r.data) ? r.data : [])));
    return results.flat();
  }, []);

  const fetchDashboardData = useCallback(async () => {
    setLoadingMain(true); 
    setLoadingBar(true);
    try {
      const cfg = intervalCfg;
      const { endpoint, queries } = buildQueryParams(cfg);
      const monthCfg = getIntervalConfig('month', appliedDate);
      const { queries: monthQueries, endpoint: monthEndpoint } = buildQueryParams(monthCfg);

      const compQueries = queries.map((q) => ({ ...q, start: cfg.compStart, end: cfg.compEnd }));
      const lastMonthQueries = monthQueries.map((q) => ({ ...q, start: monthCfg.compStart, end: monthCfg.compEnd }));

      const [mainRaw, compRaw, realtimeRes, monthRaw, lastMonthRaw] = await Promise.all([
        fetchAllQueries(endpoint, queries), fetchAllQueries(endpoint, compQueries), axios.get(buildUrl(ENERGY_REALTIME_EP, {})),
        fetchAllQueries(monthEndpoint, monthQueries), fetchAllQueries(monthEndpoint, lastMonthQueries),
      ]);

      const mainArr = new Array(cfg.bucketCount).fill(0); const compArr = new Array(cfg.bucketCount).fill(0);
      const areaOrDevTotals = {}; let totalMain = 0;

      mainRaw.forEach((item) => {
        const val = parseFloat(item.value_kwh || 0); const idx = cfg.parseBucket(item.timestamp);
        if (idx >= 0 && idx < cfg.bucketCount) mainArr[idx] += val;
        totalMain += val;
        const key = item.area_name || item.tag_name || item.device_id;
        areaOrDevTotals[key] = (areaOrDevTotals[key] || 0) + val;
      });

      compRaw.forEach((item) => {
        const val = parseFloat(item.value_kwh || 0); const idx = cfg.parseBucket(item.timestamp);
        if (idx >= 0 && idx < cfg.bucketCount) compArr[idx] += val;
      });

      let totalComp = 0; compRaw.forEach((item) => { totalComp += parseFloat(item.value_kwh || 0); });
      let thisMonthTotalVal = 0; monthRaw.forEach((item) => { thisMonthTotalVal += parseFloat(item.value_kwh || 0); });
      let lastMonthTotalVal = 0; lastMonthRaw.forEach((item) => { lastMonthTotalVal += parseFloat(item.value_kwh || 0); });

      setMainBuckets(mainArr); setCompBuckets(compArr); setDrillBuckets(mainArr); setDrillLabel('');
      setThisYearTotal(totalMain); setLastYearTotal(totalComp);
      setThisMonthTotal(thisMonthTotalVal); setMomDeviation(thisMonthTotalVal - lastMonthTotalVal);
      setRealtimeDemand(realtimeRes.data?.total_kw ?? 0);

      const formattedPie = Object.entries(areaOrDevTotals).map(([name, value]) => ({ name, value })).filter((d) => d.value > 0);
      setPieData(formattedPie);

      const sorted = Object.entries(areaOrDevTotals).sort((a, b) => b[1] - a[1]).slice(0, 10);
      const maxVal = sorted.length > 0 ? sorted[0][1] : 1;
      setRankingData(sorted.map(([name, value], i) => ({ name: `${i + 1}. ${name}`, value, percent: (value / maxVal) * 100, color: COLORS[i % COLORS.length] })));
    } catch (err) { 
      message.error('Failed to load data from server'); 
    } finally { 
      setLoadingMain(false); 
      setLoadingBar(false); 
      setIsFirstLoad(false); 
    }
  }, [intervalCfg, buildQueryParams, fetchAllQueries, appliedDate]);

  useEffect(() => {
    if (areaNodes.length > 0) {
      fetchDashboardData();
      fetchTarget();
    }
  }, [appliedAreaId, appliedInterval, appliedDate, areaNodes.length, fetchDashboardData, fetchTarget]);

  const handleSearch = useCallback(() => {
    setAppliedAreaId(selectedAreaId);
    setAppliedInterval(intervalMode);
    setAppliedDate(selectedDate);
  }, [selectedAreaId, intervalMode, selectedDate]);

  const handleReset = useCallback(() => { 
    setSelectedAreaId(null); 
    setIntervalMode(DEFAULT_INTERVAL); 
    setSelectedDate(dayjs());
    
    setAppliedAreaId(null); 
    setAppliedInterval(DEFAULT_INTERVAL); 
    setAppliedDate(dayjs());
  }, []);

  const handlePieClick = useCallback(async (params) => {
    const clickedLabel = params.name; setDrillLabel(clickedLabel); setLoadingBar(true);
    try {
      const cfg = intervalCfg; const { endpoint, queries } = buildQueryParams(cfg);
      const raw = await fetchAllQueries(endpoint, queries);
      const buckets = new Array(cfg.bucketCount).fill(0);
      raw.filter((item) => (item.area_name || item.tag_name || item.device_id) === clickedLabel).forEach((item) => {
        const idx = cfg.parseBucket(item.timestamp);
        if (idx >= 0 && idx < cfg.bucketCount) buckets[idx] += parseFloat(item.value_kwh || 0);
      });
      setDrillBuckets(buckets);
    } catch (err) { console.error('Drill-down error:', err); } finally { setLoadingBar(false); }
  }, [intervalCfg, buildQueryParams, fetchAllQueries]);

  const targetPerBucket = resolvedTarget ? (appliedInterval.toLowerCase() === 'year' ? resolvedTarget.monthlyKwh : appliedInterval.toLowerCase() === 'month' ? resolvedTarget.dailyKwh : resolvedTarget.dailyKwh / 24) : null;
  const selectedAreaName = useMemo(() => { if (!appliedAreaId) return 'All Areas'; return areaNodes.find((n) => n.id === appliedAreaId)?.name || 'Selected Area'; }, [appliedAreaId, areaNodes]);

  const periodLabel = appliedInterval.toLowerCase() === 'year' ? appliedDate.year() : appliedInterval.toLowerCase() === 'month' ? appliedDate.format('MMM YYYY') : appliedDate.format('DD MMM YYYY');
  const yoyDeviation = thisYearTotal - lastYearTotal;
  const isYoYPositive = yoyDeviation > 0;
  const isMoMPositive = momDeviation > 0;
  const currentPeriodLabel = appliedInterval.toLowerCase() === 'year' ? 'This year' : appliedInterval.toLowerCase() === 'month' ? 'This month' : 'Today';

  const getExportConfigs = () => {
    const exportColumns = [
      { header: 'Bucket', key: 'bucket', width: 15 },
      { header: `${periodLabel} Usage (kWh)`, key: 'usage', width: 25 },
    ];
    
    const formattedData = mainBuckets.map((val, i) => ({
      bucket: intervalCfg.xLabels[i] || `Bucket ${i+1}`,
      usage: parseFloat(val) || 0
    }));

    const prefix = `Summary_${dayjs().format('YYYYMMDD')}`;
    return { exportColumns, formattedData, prefix };
  };

  const handleExportCsv = () => {
    const { formattedData, exportColumns, prefix } = getExportConfigs();
    exportToCsvUniversal(formattedData, exportColumns, prefix);
  };

  const handleExportExcel = () => {
    const { formattedData, exportColumns, prefix } = getExportConfigs();
    exportToExcelUniversal(formattedData, exportColumns, 'Summary', prefix);
  };

  const getChartOption = (thisData, lastData, targetVal, seriesName) => {
    const maxVal = Math.max(...thisData, 1);
    const tLine = targetVal ?? Math.round(maxVal * 0.9);
    return {
      backgroundColor: 'transparent', tooltip: { trigger: 'axis', confine: true },
      legend: { bottom: 0, data: [seriesName, intervalCfg.compLabel, 'Target'], textStyle: { color: isDarkMode ? '#d9d9d9' : '#595959' } },
      grid: { left: '3%', right: '4%', bottom: '15%', top: '5%', containLabel: true },
      xAxis: { type: 'category', data: intervalCfg.xLabels, axisLabel: { color: isDarkMode ? '#d9d9d9' : '#595959', rotate: appliedInterval.toLowerCase() === 'day' ? 45 : 0 } },
      yAxis: { type: 'value', axisLabel: { color: isDarkMode ? '#d9d9d9' : '#595959', formatter: (v) => v >= 1000 ? `${v / 1000}K` : v }, splitLine: { lineStyle: { type: 'dashed', color: isDarkMode ? '#303030' : '#e8e8e8' } } },
      series: [
        { name: seriesName, type: 'bar', itemStyle: { color: '#1677ff', borderRadius: [4, 4, 0, 0] }, data: thisData },
        { name: intervalCfg.compLabel, type: 'bar', itemStyle: { color: isDarkMode ? '#172b4d' : '#e6f4ff', borderRadius: [4, 4, 0, 0] }, data: lastData },
        { name: 'Target', type: 'line', smooth: true, lineStyle: { width: 2, type: 'dashed', color: '#ff4d4f' }, symbol: 'none', itemStyle: { color: '#ff4d4f' }, data: new Array(intervalCfg.bucketCount).fill(Math.round(tLine)) },
      ],
    };
  };

  const mainChartOption = getChartOption(mainBuckets, compBuckets.slice(0, intervalCfg.bucketCount), targetPerBucket, String(periodLabel));
  const drillChartOption = getChartOption(drillBuckets, new Array(intervalCfg.bucketCount).fill(0), targetPerBucket, drillLabel || String(periodLabel));

  const regionalUsageOption = {
    backgroundColor: 'transparent', tooltip: { trigger: 'item', formatter: '{b} : {c} kWh ({d}%)', confine: true },
    series: [{
      type: 'pie', cursor: 'pointer', radius: ['40%', '65%'], itemStyle: { borderRadius: 4, borderColor: isDarkMode ? '#141414' : '#fff', borderWidth: 2 },
      label: { show: true, position: 'outside', formatter: '{b}\n{d}%', fontWeight: 'bold', color: isDarkMode ? '#d9d9d9' : '#595959' },
      data: pieData.length > 0 ? pieData.map((d, i) => ({ ...d, itemStyle: { color: COLORS[i % COLORS.length] } })) : [{ name: 'No Data', value: 0, itemStyle: { color: '#8c8c8c' } }],
    }],
  };

  const kpiItems = [
    { label: `${currentPeriodLabel} usage`, value: formatPower(thisYearTotal), color: null, infoKey: 'currentUsage' },
    { label: `${intervalCfg.compLabel} usage`, value: formatPower(lastYearTotal), color: null, infoKey: 'compUsage' },
    { label: 'Period deviation', value: `${isYoYPositive ? '+' : ''}${formatPower(yoyDeviation)}`, color: isYoYPositive ? '#ff4d4f' : '#52c41a', infoKey: 'yoyDeviation' },
    { label: 'This month usage', value: formatPower(thisMonthTotal), color: null, infoKey: 'thisMonth' },
    { label: 'MoM deviation', value: `${isMoMPositive ? '+' : ''}${formatPower(momDeviation)}`, color: isMoMPositive ? '#ff4d4f' : '#52c41a', infoKey: 'momDeviation' },
    { label: 'Real-time demand', value: `${realtimeDemand.toFixed(2)} kW`, color: '#1677ff', infoKey: 'realtimeDemand' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      
      <EnergyFilterCard
        intervalValue={intervalMode}
        onIntervalChange={setIntervalMode}
        dateRange={selectedDate}
        onDateChange={(d) => d && setSelectedDate(d)}
        onSearch={handleSearch}
        onReset={handleReset}
        loading={loadingMain}
        isSingleDate={true}
        singlePickerMode={intervalMode.toLowerCase() === 'year' ? 'year' : intervalMode.toLowerCase() === 'month' ? 'month' : 'date'}
        prependContent={
          <Space size="small">
            <Text style={{ fontWeight: 500, color: isDarkMode ? '#ffffff' : '#595959' }}>Area:</Text>
            <TreeSelect
              value={selectedAreaId} 
              onChange={setSelectedAreaId} 
              treeData={treeSelectData}
              allowClear 
              placeholder="All areas" 
              style={{ width: 260 }} 
              treeDefaultExpandAll 
              showSearch 
              treeNodeFilterProp="name"
              dropdownStyle={{ maxHeight: 400, overflow: 'auto', minWidth: 300 }}
            />
          </Space>
        }
      />

      <DashboardLoader isFirstLoad={isFirstLoad} isLoading={loadingMain} tip="Memuat ringkasan data...">
        <Row gutter={[8, 8]}>
          {kpiItems.map((item, i) => (
            <Col key={i} xs={12} sm={8} md={8} lg={4} xl={4}>
              <KpiCard label={item.label} value={item.value} color={item.color} infoKey={item.infoKey} isDarkMode={isDarkMode} />
            </Col>
          ))}
        </Row>

        <Row gutter={[8, 8]} align="stretch" style={{ marginTop: 8 }}>
          <Col xs={24} lg={16}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, height: '100%' }}>
              <Card title={`Usage — ${selectedAreaName} · ${periodLabel} vs ${intervalCfg.compLabel}`} variant="borderless" extra={<DashboardControls loading={loadingMain} onRefresh={() => { fetchDashboardData(); fetchTarget(); }} onExportCSV={handleExportCsv} onExportExcel={handleExportExcel} isDarkMode={isDarkMode} />}>
                <ReactECharts lazyUpdate option={mainChartOption} theme={isDarkMode ? 'dark' : 'light'} style={{ height: 220 }} />
              </Card>
              <Row gutter={[8, 8]}>
                <Col xs={24} md={12}>
                  <Card title="Distribution" variant="borderless">
                    <ReactECharts lazyUpdate option={regionalUsageOption} theme={isDarkMode ? 'dark' : 'light'} onEvents={{ click: handlePieClick }} style={{ height: 200 }} />
                  </Card>
                </Col>
                <Col xs={24} md={12}>
                  <Spin spinning={loadingBar}>
                    <Card title={drillLabel ? `${drillLabel} — Detail` : `${selectedAreaName} — Detail`} variant="borderless">
                      <ReactECharts lazyUpdate option={drillChartOption} theme={isDarkMode ? 'dark' : 'light'} style={{ height: 200 }} />
                    </Card>
                  </Spin>
                </Col>
              </Row>
            </div>
          </Col>

          <Col xs={24} lg={8}>
            <Card title="Usage Ranking" variant="borderless" style={{ height: '100%' }}>
              {rankingData.length > 0
                ? rankingData.map((item, i) => (
                  <div key={i} style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                      <Text style={{ fontSize: 13, fontWeight: 500 }} ellipsis>{item.name}</Text>
                      <Text style={{ fontSize: 13, flexShrink: 0, paddingLeft: 8, fontWeight: 600 }}>{formatPower(item.value)}</Text>
                    </div>
                    <Progress percent={Math.round(item.percent)} showInfo={false} strokeColor={item.color} size="small" trailColor={isDarkMode ? '#303030' : '#f5f5f5'} />
                  </div>
                ))
                : <Text type="secondary">No data available</Text>
              }
            </Card>
          </Col>
        </Row>
      </DashboardLoader>
    </div>
  );
}