// frontend-ems/src/pages/ecowatch/TOUPeriodPage.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, Select, Space, Row, Col, message, Spin } from 'antd';
import ReactECharts from 'echarts-for-react';
import { useOutletContext } from 'react-router-dom';
import axios from 'axios';
import dayjs from 'dayjs';

import { ENERGY_TOU_ENDPOINT, AREA_CONFIG_NODES_ENDPOINT, buildUrl } from './ecowatchApi';
import EnergyFilterCard from '../../components/FilterCard';
import DashboardControls from '../../components/DashboardControl';
import TouInfoBanner from '../../components/TouInfoBanner';
import ChartControls from '../../components/ChartControl';
import { exportToExcelUniversal, exportToCsvUniversal } from '../../utils/fileExport';
import DashboardLoader from '../../components/DashboardLoader';

const formatEnergy = (kwh) => {
  if (kwh >= 1000000) return `${(kwh / 1000000).toFixed(2)} GWh`;
  if (kwh >= 1000) return `${(kwh / 1000).toFixed(2)} MWh`;
  return `${kwh.toFixed(2)} kWh`;
};

const formatShortCurrency = (val) => {
  if (val >= 1e9) return `Rp ${(val / 1e9).toFixed(1)}B`;
  if (val >= 1e6) return `Rp ${(val / 1e6).toFixed(1)}M`;
  if (val >= 1e3) return `Rp ${(val / 1e3).toFixed(1)}K`;
  return `Rp ${val.toFixed(0)}`;
};

const formatFullCurrency = (val) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);

function resolveKwhFilters(checkedAreaNodes, allAreaNodes) {
  const nodeMap = {};
  (allAreaNodes || []).forEach((n) => { nodeMap[n.id] = n; });
  const isKwh = (n) => !n.unit || n.unit.toLowerCase() === 'kwh';

  function taggedDescendants(areaId) {
    const node = nodeMap[areaId];
    if (!node) return [];
    const tagged = [];
    if (node.device_id && node.payload_tag && isKwh(node)) {
      tagged.push({ device_id: node.device_id, payload_tag: node.payload_tag, label: node.name });
    }
    (allAreaNodes || [])
      .filter((n) => n.parent_id === areaId)
      .forEach((child) => tagged.push(...taggedDescendants(child.id)));
    return tagged;
  }

  if (!checkedAreaNodes || checkedAreaNodes.length === 0) {
    return (allAreaNodes || [])
      .filter((n) => n.device_id && n.payload_tag && isKwh(n))
      .map((n) => ({ device_id: n.device_id, payload_tag: n.payload_tag, label: n.name }));
  }

  const result = [];
  const seen = new Set();
  for (const n of checkedAreaNodes) {
    if (!n.key?.startsWith('area:')) continue;
    const areaId = n.area_id || parseInt(n.key.slice(5), 10);
    const node = nodeMap[areaId];
    if (!node) continue;

    if (node.device_id && node.payload_tag && isKwh(node)) {
      const sig = `${node.device_id}:${node.payload_tag}`;
      if (!seen.has(sig)) { seen.add(sig); result.push({ device_id: node.device_id, payload_tag: node.payload_tag, label: node.name }); }
    } else {
      const descendants = taggedDescendants(areaId);
      if (descendants.length === 0) continue;
      if (descendants.length === 1) {
        const sig = `${descendants[0].device_id}:${descendants[0].payload_tag}`;
        if (!seen.has(sig)) { seen.add(sig); result.push({ ...descendants[0], label: node.name }); }
      } else {
        for (const d of descendants) {
          const sig = `${d.device_id}:${d.payload_tag}`;
          if (!seen.has(sig)) { seen.add(sig); result.push(d); }
        }
      }
    }
  }
  return result;
}

function mergeTouResults(responses) {
  const summary = { peak_kwh: 0, mid_kwh: 0, offpeak_kwh: 0, peak_cost: 0, mid_cost: 0, offpeak_cost: 0 };
  const trendMap = {};
  const byTagMap = {};
  let touConfig = null;

  for (const data of responses) {
    if (!data) continue;
    if (data.tou_config) touConfig = data.tou_config;
    const s = data.summary || {};
    summary.peak_kwh += s.peak_kwh || 0; summary.mid_kwh += s.mid_kwh || 0; summary.offpeak_kwh += s.offpeak_kwh || 0;
    summary.peak_cost += s.peak_cost || 0; summary.mid_cost += s.mid_cost || 0; summary.offpeak_cost += s.offpeak_cost || 0;

    for (const t of data.trend || []) {
      if (!trendMap[t.timestamp]) trendMap[t.timestamp] = { peak_kwh: 0, mid_kwh: 0, offpeak_kwh: 0, peak_cost: 0, mid_cost: 0, offpeak_cost: 0 };
      trendMap[t.timestamp].peak_kwh += t.peak_kwh || 0; trendMap[t.timestamp].mid_kwh += t.mid_kwh || 0; trendMap[t.timestamp].offpeak_kwh += t.offpeak_kwh || 0;
      trendMap[t.timestamp].peak_cost += t.peak_cost || 0; trendMap[t.timestamp].mid_cost += t.mid_cost || 0; trendMap[t.timestamp].offpeak_cost += t.offpeak_cost || 0;
    }

    for (const bt of data.by_tag || []) {
      const key = bt.tag_name;
      if (!byTagMap[key]) byTagMap[key] = { peak_kwh: 0, mid_kwh: 0, offpeak_kwh: 0, total_kwh: 0, peak_cost: 0, mid_cost: 0, offpeak_cost: 0, total_cost: 0 };
      byTagMap[key].peak_kwh += bt.peak_kwh || 0; byTagMap[key].mid_kwh += bt.mid_kwh || 0; byTagMap[key].offpeak_kwh += bt.offpeak_kwh || 0; byTagMap[key].total_kwh += bt.total_kwh || 0;
      byTagMap[key].peak_cost += bt.peak_cost || 0; byTagMap[key].mid_cost += bt.mid_cost || 0; byTagMap[key].offpeak_cost += bt.offpeak_cost || 0; byTagMap[key].total_cost += bt.total_cost || 0;
    }
  }

  const trend = Object.entries(trendMap).sort(([a], [b]) => a.localeCompare(b)).map(([timestamp, v]) => ({ timestamp, ...v }));
  const by_tag = Object.entries(byTagMap).map(([tag_name, v]) => ({ tag_name, ...v })).sort((a, b) => b.total_kwh - a.total_kwh);
  return { summary, trend, by_tag, tou_config: touConfig };
}

export default function TOUPeriod() {
  const { isDarkMode, checkedAreaNodes } = useOutletContext();

  const [intervalWaktu, setIntervalWaktu] = useState('Day');
  const [dateRange, setDateRange] = useState([dayjs().subtract(7, 'day'), dayjs()]);

  const [loading, setLoading] = useState(true);
  const [isFirstLoad, setIsFirstLoad] = useState(true);

  const [summary, setSummary] = useState({ peak_kwh: 0, mid_kwh: 0, offpeak_kwh: 0, peak_cost: 0, mid_cost: 0, offpeak_cost: 0 });
  const [trend, setTrend] = useState([]);
  const [byTag, setByTag] = useState([]);
  const [touConfig, setTouConfig] = useState(null);
  const [allAreaNodes, setAllAreaNodes] = useState([]);

  const [appliedDateRange, setAppliedDateRange] = useState(dateRange);

  const [trendMetric, setTrendMetric] = useState('usage');
  const [topUsageFilter, setTopUsageFilter] = useState('all');
  const [topChartType, setTopChartType] = useState('bar');
  const [isWide, setIsWide] = useState(window.innerWidth >= 768);

  useEffect(() => {
    axios.get(AREA_CONFIG_NODES_ENDPOINT)
      .then((r) => {
        const nodes = r.data?.data || [];
        setAllAreaNodes(nodes);
        if (nodes.length === 0) {
          setLoading(false);
          setIsFirstLoad(false);
        }
      })
      .catch(() => {
        setLoading(false);
        setIsFirstLoad(false);
      });

    const handleResize = () => setIsWide(window.innerWidth >= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const resolvedFilters = useMemo(() => resolveKwhFilters(checkedAreaNodes, allAreaNodes), [checkedAreaNodes, allAreaNodes]);
  const hasTimeComponent = useMemo(() => intervalWaktu === 'Minute' || intervalWaktu === 'Hour', [intervalWaktu]);

  const buildBounds = useCallback((range) => {
    if (!range || range.length !== 2) return null;
    if (hasTimeComponent) return { start: range[0].startOf('day').format('YYYY-MM-DD HH:mm'), end: range[1].endOf('day').format('YYYY-MM-DD HH:mm') };
    return { start: range[0].format('YYYY-MM-DD'), end: range[1].format('YYYY-MM-DD') };
  }, [hasTimeComponent]);

  const fetchTOUData = useCallback(async () => {
    const bounds = buildBounds(dateRange);

    if (!bounds) { message.warning('Choose a date range!'); setLoading(false); setIsFirstLoad(false); return; }
    if (allAreaNodes.length === 0) { setLoading(false); setIsFirstLoad(false); return; }

    setLoading(true);
    try {
      const { start, end } = bounds;
      let responses;
      if (resolvedFilters.length === 0) {
        responses = [(await axios.get(buildUrl(ENERGY_TOU_ENDPOINT, { interval: intervalWaktu, start, end }))).data];
      } else {
        responses = await Promise.all(
          resolvedFilters.map(({ device_id, payload_tag }) =>
            axios.get(buildUrl(ENERGY_TOU_ENDPOINT, { interval: intervalWaktu, start, end, device_id, node: payload_tag?.split(':')?.[0] }))
              .then((r) => r.data).catch(() => null)
          )
        );
      }
      const merged = mergeTouResults(responses.filter(Boolean));
      setSummary(merged.summary); setTrend(merged.trend); setByTag(merged.by_tag);
      if (merged.tou_config) setTouConfig(merged.tou_config);

      setAppliedDateRange(dateRange);

      // eslint-disable-next-line no-unused-vars
    } catch (err) {
      message.error('Failed to load data');
    } finally {
      setLoading(false);
      setIsFirstLoad(false);
    }
  }, [dateRange, intervalWaktu, buildBounds, resolvedFilters, allAreaNodes]);

  useEffect(() => {
    if (allAreaNodes.length > 0) fetchTOUData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allAreaNodes.length, checkedAreaNodes]);

  const exportColumns = [
    { header: 'Date/Time', key: 'timestamp', width: 25 },
    { header: 'On-peak (kWh)', key: 'peak_kwh', width: 20 },
    { header: 'Mid-peak (kWh)', key: 'mid_kwh', width: 20 },
    { header: 'Off-peak (kWh)', key: 'offpeak_kwh', width: 20 },
    { header: 'On-peak Cost', key: 'peak_cost', width: 20 },
    { header: 'Mid-peak Cost', key: 'mid_cost', width: 20 },
    { header: 'Off-peak Cost', key: 'offpeak_cost', width: 20 },
  ];

  const handleExportCsv = () => exportToCsvUniversal(trend, exportColumns, 'TOU_Trend');
  const handleExportExcel = () => exportToExcelUniversal(trend, exportColumns, 'TOU Trend', 'TOU_Trend');

  const dynamicAreaLabel = useMemo(() => {
    if (!allAreaNodes || allAreaNodes.length === 0 || !checkedAreaNodes || checkedAreaNodes.length === 0) return 'All Areas';
    const isKwh = (n) => !n.unit || n.unit.toLowerCase() === 'kwh';
    const nodeMap = {}; allAreaNodes.forEach(n => { nodeMap[n.id] = n; });
    const leavesMap = {};
    function computeLeaves(nodeId) {
      if (leavesMap[nodeId]) return leavesMap[nodeId];
      const node = nodeMap[nodeId], leaves = new Set();
      if (node && node.device_id && node.payload_tag && isKwh(node)) leaves.add(`${node.device_id}:${node.payload_tag}`);
      allAreaNodes.filter(n => n.parent_id === nodeId).forEach(child => computeLeaves(child.id).forEach(l => leaves.add(l)));
      return (leavesMap[nodeId] = leaves);
    }
    const totalLeaves = new Set();
    allAreaNodes.forEach(n => { if (!n.parent_id) computeLeaves(n.id).forEach(l => totalLeaves.add(l)); });
    const selectedLeavesSet = new Set(resolvedFilters.map(f => `${f.device_id}:${f.payload_tag}`));
    if (selectedLeavesSet.size === 0 || selectedLeavesSet.size === totalLeaves.size) return 'All Areas';
    const fullySelected = new Set();
    allAreaNodes.forEach(n => {
      const leaves = computeLeaves(n.id);
      if (leaves.size > 0 && Array.from(leaves).every(l => selectedLeavesSet.has(l))) fullySelected.add(n.id);
    });
    const highestFullySelected = [];
    allAreaNodes.forEach(n => {
      if (fullySelected.has(n.id)) {
        let p = n.parent_id, parentFullySelected = false;
        while (p != null) { if (fullySelected.has(p)) { parentFullySelected = true; break; } p = nodeMap[p]?.parent_id; }
        if (!parentFullySelected) highestFullySelected.push(n);
      }
    });
    let names = Array.from(new Set(highestFullySelected.map(n => n.name)));
    if (names.length === 0) names = Array.from(new Set(resolvedFilters.map(f => f.label)));
    if (names.length === 1) return names[0];
    if (names.length <= 3) return names.join(', ');
    return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
  }, [checkedAreaNodes, allAreaNodes, resolvedFilters]);

  const totalKwh = (summary.peak_kwh || 0) + (summary.mid_kwh || 0) + (summary.offpeak_kwh || 0);
  const totalCost = (summary.peak_cost || 0) + (summary.mid_cost || 0) + (summary.offpeak_cost || 0);

  const dateRangeLabel = appliedDateRange?.length === 2 ? `${appliedDateRange[0].format('DD MMM YYYY')} – ${appliedDateRange[1].format('DD MMM YYYY')}` : '';

  const createPieOption = (totalVal, titleSub, formatFunc, seriesData) => ({
    title: [
      { text: `{val|${formatFunc(totalVal)}}\n{sub|${titleSub}}`, left: '50%', top: '48%', textAlign: 'center', textBaseline: 'middle', textStyle: { rich: { val: { fontSize: 16, fontWeight: 'bold', color: isDarkMode ? '#fff' : '#333' }, sub: { fontSize: 12, color: isDarkMode ? '#a6a6a6' : '#8c8c8c', padding: [4, 0, 0, 0] } } } },
      { text: dateRangeLabel, subtext: `Area: ${dynamicAreaLabel}`, left: 'center', top: 0, textStyle: { fontSize: 12, color: isDarkMode ? '#d9d9d9' : '#595959', fontWeight: 'normal' }, subtextStyle: { fontSize: 11, color: isDarkMode ? '#a6a6a6' : '#8c8c8c' } }
    ],
    tooltip: { trigger: 'item', formatter: (params) => `${params.name}: <b>${formatFunc(params.value)}</b> (${params.percent}%)`, confine: true },
    legend: { orient: 'horizontal', bottom: 0, left: 'center', textStyle: { color: isDarkMode ? '#d9d9d9' : '#595959' } },
    series: [{ type: 'pie', radius: ['45%', '65%'], center: ['50%', '48%'], avoidLabelOverlap: false, label: { show: false }, labelLine: { show: false }, data: seriesData }],
  });

  const touElectricityOption = createPieOption(totalKwh, 'Total usage', formatEnergy, [
    { value: summary.peak_kwh || 0, name: `On-peak`, itemStyle: { color: '#faad14' } },
    { value: summary.mid_kwh || 0, name: `Mid-peak`, itemStyle: { color: '#1677ff' } },
    { value: summary.offpeak_kwh || 0, name: `Off-peak`, itemStyle: { color: '#52c41a' } },
  ]);

  const touCostOption = createPieOption(totalCost, 'Total cost', formatFullCurrency, [
    { value: summary.peak_cost || 0, name: `On-peak`, itemStyle: { color: '#faad14' } },
    { value: summary.mid_cost || 0, name: `Mid-peak`, itemStyle: { color: '#1677ff' } },
    { value: summary.offpeak_cost || 0, name: `Off-peak`, itemStyle: { color: '#52c41a' } },
  ]);

  const trendSeriesData = useMemo(() => {
    if (trendMetric === 'usage') return { unit: 'kWh', formatFunc: formatEnergy, yAxisFormat: (v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v, stacked: false, peak: trend.map(t => t.peak_kwh), mid: trend.map(t => t.mid_kwh), offpeak: trend.map(t => t.offpeak_kwh) };
    if (trendMetric === 'cost') return { unit: 'IDR', formatFunc: formatFullCurrency, yAxisFormat: formatShortCurrency, stacked: false, peak: trend.map(t => t.peak_cost), mid: trend.map(t => t.mid_cost), offpeak: trend.map(t => t.offpeak_cost) };
    return { unit: '%', formatFunc: (v) => `${v.toFixed(1)}%`, yAxisFormat: (v) => `${v}%`, stacked: true, peak: trend.map(t => { const total = t.peak_kwh + t.mid_kwh + t.offpeak_kwh; return total > 0 ? (t.peak_kwh / total) * 100 : 0; }), mid: trend.map(t => { const total = t.peak_kwh + t.mid_kwh + t.offpeak_kwh; return total > 0 ? (t.mid_kwh / total) * 100 : 0; }), offpeak: trend.map(t => { const total = t.peak_kwh + t.mid_kwh + t.offpeak_kwh; return total > 0 ? (t.offpeak_kwh / total) * 100 : 0; }) };
  }, [trend, trendMetric]);

  const touLineOption = {
    tooltip: { trigger: 'axis', confine: true, formatter: function (params) { let res = `<div style="font-weight: 600; margin-bottom: 4px;">${params[0].axisValue}</div>`; let total = 0; params.forEach(p => { res += `${p.marker} ${p.seriesName}: <b>${trendSeriesData.formatFunc(p.value)}</b><br/>`; total += Number(p.value); }); if (trendMetric !== 'ratio') { res += `<hr style="margin: 4px 0; border: 0; border-top: 1px solid ${isDarkMode ? '#444' : '#ccc'};" /><div style="display:flex; justify-content:space-between;"><span>Total:</span> <b>${trendSeriesData.formatFunc(total)}</b></div>`; } return res; } },
    legend: { bottom: 0, data: ['On-peak', 'Mid-peak', 'Off-peak'], textStyle: { color: isDarkMode ? '#d9d9d9' : '#595959' } },
    grid: { top: '12%', left: '4%', right: '3%', bottom: isWide ? 55 : 95, containLabel: true },
    dataZoom: [
      { type: 'inside' },
      { type: 'slider', bottom: isWide ? 28 : 50, height: 14 }
    ],
    xAxis: { type: 'category', boundaryGap: trendMetric === 'ratio', data: trend.map((t) => t.timestamp), axisLabel: { color: isDarkMode ? '#d9d9d9' : '#595959', rotate: trend.length > 24 ? 30 : trend.length > 12 ? 15 : 0 } },
    yAxis: { type: 'value', name: trendSeriesData.unit, max: trendMetric === 'ratio' ? 100 : null, nameTextStyle: { color: isDarkMode ? '#d9d9d9' : '#595959' }, axisLabel: { color: isDarkMode ? '#d9d9d9' : '#595959', formatter: trendSeriesData.yAxisFormat }, splitLine: { lineStyle: { type: 'dashed', color: isDarkMode ? '#303030' : '#e8e8e8' } } },
    series: [
      { name: 'On-peak', type: trendMetric === 'ratio' ? 'bar' : 'line', stack: trendSeriesData.stacked ? 'total' : null, itemStyle: { color: '#faad14' }, areaStyle: { opacity: 0.1 }, data: trendSeriesData.peak },
      { name: 'Mid-peak', type: trendMetric === 'ratio' ? 'bar' : 'line', stack: trendSeriesData.stacked ? 'total' : null, itemStyle: { color: '#1677ff' }, areaStyle: { opacity: 0.1 }, data: trendSeriesData.mid },
      { name: 'Off-peak', type: trendMetric === 'ratio' ? 'bar' : 'line', stack: trendSeriesData.stacked ? 'total' : null, itemStyle: { color: '#52c41a' }, areaStyle: { opacity: 0.1 }, data: trendSeriesData.offpeak },
    ],
  };

  const filteredByTagData = useMemo(() => {
    let sorted = [...byTag];
    if (topUsageFilter === 'peak') sorted.sort((a, b) => b.peak_kwh - a.peak_kwh); else if (topUsageFilter === 'mid') sorted.sort((a, b) => b.mid_kwh - a.mid_kwh); else if (topUsageFilter === 'offpeak') sorted.sort((a, b) => b.offpeak_kwh - a.offpeak_kwh); else sorted.sort((a, b) => b.total_kwh - a.total_kwh);
    return sorted.map(t => ({ name: t.tag_name, peak: t.peak_kwh, mid: t.mid_kwh, offpeak: t.offpeak_kwh, total: t.total_kwh, value: topUsageFilter === 'peak' ? t.peak_kwh : topUsageFilter === 'mid' ? t.mid_kwh : topUsageFilter === 'offpeak' ? t.offpeak_kwh : t.total_kwh }));
  }, [byTag, topUsageFilter]);

  const topUsageSeries = useMemo(() => {
    if (topUsageFilter === 'all') {
      return [
        { name: 'On-peak', type: topChartType, stack: 'total', barMaxWidth: 40, smooth: true, itemStyle: { color: '#faad14' }, areaStyle: topChartType === 'line' ? { color: '#faad14', opacity: 0.1 } : null, data: filteredByTagData.map(t => t.peak) },
        { name: 'Mid-peak', type: topChartType, stack: 'total', barMaxWidth: 40, smooth: true, itemStyle: { color: '#1677ff' }, areaStyle: topChartType === 'line' ? { color: '#1677ff', opacity: 0.1 } : null, data: filteredByTagData.map(t => t.mid) },
        { name: 'Off-peak', type: topChartType, stack: 'total', barMaxWidth: 40, smooth: true, itemStyle: { color: '#52c41a', borderRadius: topChartType === 'bar' ? [4, 4, 0, 0] : 0 }, areaStyle: topChartType === 'line' ? { color: '#52c41a', opacity: 0.1 } : null, data: filteredByTagData.map(t => t.offpeak) },
      ];
    }
    return [{ name: topUsageFilter === 'peak' ? 'On-peak' : topUsageFilter === 'mid' ? 'Mid-peak' : 'Off-peak', type: topChartType, barMaxWidth: 40, smooth: true, itemStyle: { color: topUsageFilter === 'peak' ? '#faad14' : topUsageFilter === 'offpeak' ? '#52c41a' : '#1677ff', borderRadius: topChartType === 'bar' ? [4, 4, 0, 0] : 0 }, areaStyle: topChartType === 'line' ? { color: topUsageFilter === 'peak' ? '#faad14' : topUsageFilter === 'offpeak' ? '#52c41a' : '#1677ff', opacity: 0.1 } : null, data: filteredByTagData.map((t) => t.value), }];
  }, [topUsageFilter, topChartType, filteredByTagData]);

  const topUsageOption = {
    tooltip: { trigger: 'axis', confine: true, axisPointer: { type: 'shadow' }, formatter: function (params) { let res = `<div style="font-weight: 600; margin-bottom: 4px; ">${params[0].name}</div>`; let total = 0; params.forEach(p => { res += `${p.marker} ${p.seriesName}: <b>${formatEnergy(p.value)}</b><br/>`; total += Number(p.value); }); if (topUsageFilter === 'all') { res += `<hr style="margin: 4px 0; border: 0; border-top: 1px solid ${isDarkMode ? '#444' : '#ccc'};" /><div style="display:flex; justify-content:space-between;"><span>Total:</span> <b>${formatEnergy(total)}</b></div>`; } return res; } },
    legend: topUsageFilter === 'all' ? { bottom: 0, textStyle: { color: isDarkMode ? '#d9d9d9' : '#595959' } } : undefined,
    grid: { top: '12%', left: '4%', right: '3%', bottom: isWide ? 55 : 95, containLabel: true },
    dataZoom: [
      { type: 'inside' },
      { type: 'slider', bottom: isWide ? 28 : 50, height: 14 }
    ],
    xAxis: { type: 'category', data: filteredByTagData.map((t) => t.name), axisLabel: { interval: 0, rotate: 30, color: isDarkMode ? '#d9d9d9' : '#595959' } },
    yAxis: { type: 'value', name: 'kWh', nameTextStyle: { color: isDarkMode ? '#d9d9d9' : '#595959' }, axisLabel: { color: isDarkMode ? '#d9d9d9' : '#595959', formatter: (v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v }, splitLine: { lineStyle: { type: 'dashed', color: isDarkMode ? '#303030' : '#e8e8e8' } } },
    series: topUsageSeries,
  };

  const trendChartControls = (
    <Space wrap>
      <Select value={trendMetric} onChange={setTrendMetric} size="small" style={{ width: 140 }}>
        <Select.Option value="usage">Energy Usage</Select.Option>
        <Select.Option value="ratio">Usage Ratio (%)</Select.Option>
        <Select.Option value="cost">Cost</Select.Option>
      </Select>
      <DashboardControls
        loading={loading} onRefresh={fetchTOUData}
        onExportCSV={handleExportCsv} onExportExcel={handleExportExcel}
        isDarkMode={isDarkMode}
      />
    </Space>
  );

  const topUsageControls = (
    <Space wrap>
      <Select value={topUsageFilter} onChange={setTopUsageFilter} size="small" style={{ width: 120 }}>
        <Select.Option value="all">All Time</Select.Option>
        <Select.Option value="peak">On-peak</Select.Option>
        <Select.Option value="mid">Mid-peak</Select.Option>
        <Select.Option value="offpeak">Off-peak</Select.Option>
      </Select>
      <ChartControls
        isDarkMode={isDarkMode}
        chartType={topChartType}
        onChartTypeChange={setTopChartType}
        showChartType={true}
        comparisonOptions={[]}
        intervalValue={intervalWaktu}
      />
    </Space>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <EnergyFilterCard
        intervalValue={intervalWaktu} onIntervalChange={setIntervalWaktu} intervalOptions={['Minute', 'Hour', 'Day', 'Month']}
        dateRange={dateRange} onDateChange={setDateRange} onSearch={fetchTOUData} loading={loading} showEnergyItem={false} showTime={true}
      />
      <TouInfoBanner touConfig={touConfig} isDarkMode={isDarkMode} isWide={isWide} />

      <DashboardLoader isFirstLoad={isFirstLoad} isLoading={loading}>
        <Row gutter={[12, 12]}>
          <Col xs={24} md={12}>
            <Card title="TOU Electricity" bordered={false}>
              <ReactECharts option={touElectricityOption} style={{ height: '320px', width: '100%' }} />
            </Card>
          </Col>
          <Col xs={24} md={12}>
            <Card title="TOU Cost" bordered={false}>
              <ReactECharts option={touCostOption} style={{ height: '320px', width: '100%' }} />
            </Card>
          </Col>
        </Row>

        <Card
          title={
            <Space wrap>
              <span>TOU Period (Trend)</span>
              <span style={{ fontSize: 12, fontWeight: 400, color: '#8c8c8c' }}>{dynamicAreaLabel}</span>
            </Space>
          }
          bordered={false}
          style={{ marginTop: 10 }}
          extra={isWide ? trendChartControls : null}
        >
          {!isWide && (
            <div style={{ marginBottom: 12 }}>
              {trendChartControls}
            </div>
          )}
          <ReactECharts option={touLineOption} style={{ height: '280px' }} />
        </Card>

        <Card
          title="Top Usage (By Tag)"
          bordered={false}
          style={{ marginTop: 10 }}
          extra={isWide ? topUsageControls : null}
        >
          {!isWide && (
            <div style={{ marginBottom: 12 }}>
              {topUsageControls}
            </div>
          )}
          <ReactECharts option={topUsageOption} style={{ height: '240px' }} />
        </Card>
      </DashboardLoader>
    </div>
  );
}