// frontend-ems/src/pages/ecowatch/LossAnalysisPage.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, Row, Col, Table, Typography, Spin, message } from 'antd';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';
import { useOutletContext } from 'react-router-dom';
import axios from 'axios';
import dayjs from 'dayjs';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

import { ENERGY_BY_AREA_ENDPOINT, buildUrl, fetchAreaNodes } from './ecowatchApi';
import EnergyFilterCard from '../../components/FilterCard';
import DashboardControls from '../../components/DashboardControl';
import DashboardLoader from '../../components/DashboardLoader';

const { Title, Text } = Typography;

const INDUSTRIAL_COLORS = [
  '#13c2c2', '#08979c', '#13a8a8', '#006d75',
  '#1677ff', '#0958d9', '#2f54eb', '#1d39c4',
];

const generateColorByString = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % INDUSTRIAL_COLORS.length;
  return INDUSTRIAL_COLORS[index];
};

export default function LossAnalysis() {
  const { isDarkMode, checkedAreaNodes } = useOutletContext();

  const [intervalWaktu, setIntervalWaktu] = useState('Day');
  const [dateRange, setDateRange] = useState([dayjs().subtract(7, 'day'), dayjs()]);

  const [appliedInterval, setAppliedInterval] = useState('Day');
  const [appliedDateRange, setAppliedDateRange] = useState([dayjs().subtract(7, 'day'), dayjs()]);

  const [loading, setLoading] = useState(false);
  const [lossTableData, setLossTableData] = useState([]);
  const [summary, setSummary] = useState({ parentTotal: 0, childrenTotal: 0 });
  const [chartOption, setChartOption] = useState({});
  const [areaNodes, setAreaNodes] = useState([]);

  useEffect(() => {
    fetchAreaNodes().then(setAreaNodes);
  }, []);

  const currentRootId = useMemo(() => {
    if (!checkedAreaNodes || checkedAreaNodes.length === 0) {
      return areaNodes.find(n => n.level === 1)?.id || null;
    }
    const firstArea = checkedAreaNodes.find(n => n.key?.startsWith('area:'));
    return firstArea ? (firstArea.area_id || parseInt(firstArea.key.slice(5), 10)) : null;
  }, [checkedAreaNodes, areaNodes]);

  const selectedRoot = useMemo(() => areaNodes.find(n => n.id === currentRootId), [areaNodes, currentRootId]);

  const childrenNodes = useMemo(() => {
    if (!selectedRoot) return [];
    return areaNodes.filter(n => n.parent_id === selectedRoot.id && !n.name.toLowerCase().includes('power'));
  }, [areaNodes, selectedRoot]);

  const buildChart = useCallback((parentRows, childSeriesMap, allTs, childNames) => {
    const parentData = allTs.map((ts) => parentRows.find((r) => r.time === ts)?.selectedBranch ?? 0);

    const childSeries = Object.entries(childSeriesMap).map(([name, buckets]) => ({
      name,
      type: 'bar',
      stack: 'child',
      data: allTs.map((ts) => buckets[ts] ?? 0),
      itemStyle: { color: generateColorByString(name), borderRadius: [2, 2, 0, 0] },
    }));

    const subAreasText = childNames.length > 0 ? `Monitored: ${childNames.join(' · ')}` : 'No sub-areas monitored';

    setChartOption({
      backgroundColor: 'transparent',
      title: {
        text: subAreasText,
        bottom: 0, left: 'center',
        textStyle: { fontSize: 11, fontWeight: 'normal', color: isDarkMode ? '#8c8c8c' : '#bfbfbf' }
      },
      tooltip: { trigger: 'axis', confine: true, axisPointer: { type: 'shadow' } },
      legend: { bottom: 25, type: 'scroll', textStyle: { color: isDarkMode ? '#d9d9d9' : '#595959' } },
      grid: { left: '4%', right: '4%', bottom: 100, top: '10%', containLabel: true },
      dataZoom: [{ type: 'slider', bottom: 65, height: 14, borderColor: 'transparent', textStyle: { color: isDarkMode ? '#ffffff' : '#595959' } }, { type: 'inside', zoomOnMouseWheel: false, moveOnMouseWheel: false }],
      xAxis: [{ type: 'category', data: allTs, axisLabel: { color: isDarkMode ? '#d9d9d9' : '#595959' } }],
      yAxis: [
        {
          type: 'value', name: 'kWh',
          axisLabel: { color: isDarkMode ? '#d9d9d9' : '#595959' },
          splitLine: { lineStyle: { type: 'dashed', color: isDarkMode ? '#303030' : '#e8e8e8' } },
        },
        {
          type: 'value', name: '%', position: 'right', min: 0, max: 100,
          axisLabel: { color: isDarkMode ? '#d9d9d9' : '#595959' },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: selectedRoot?.name || 'Parent',
          type: 'bar', yAxisIndex: 0,
          data: parentData,
          itemStyle: { color: isDarkMode ? '#177ddc' : '#1677ff', opacity: 0.4, borderRadius: [4, 4, 0, 0] },
          barGap: '-100%', z: 1,
        },
        ...childSeries,
        {
          name: 'Balance rate',
          type: 'line', yAxisIndex: 1, smooth: true,
          itemStyle: { color: '#faad14' },
          symbolSize: 6,
          data: allTs.map((ts) => {
            const pr = parentRows.find((r) => r.time === ts)?.selectedBranch ?? 0;
            const ch = Object.values(childSeriesMap).reduce((s, buckets) => s + (buckets[ts] ?? 0), 0);
            return pr > 0 ? Math.min(100, (ch / pr) * 100).toFixed(2) : 0;
          }),
          z: 5,
        },
      ],
    });
  }, [isDarkMode, selectedRoot]);

  const fetchData = useCallback(async (isManual = false) => {
    if (!currentRootId) return;
    setLoading(true);

    const targetInterval = isManual ? intervalWaktu : appliedInterval;
    const targetRange = isManual ? dateRange : appliedDateRange;

    try {
      const isTimeSensitive = ['Hour', 'Minute'].includes(targetInterval);
      const start = isTimeSensitive ? targetRange[0].format('YYYY-MM-DD HH:mm') : targetRange[0].startOf('day').format('YYYY-MM-DD HH:mm');
      const end = isTimeSensitive ? targetRange[1].format('YYYY-MM-DD HH:mm') : targetRange[1].endOf('day').format('YYYY-MM-DD HH:mm');

      const [pRes] = await Promise.all([
        axios.get(buildUrl(ENERGY_BY_AREA_ENDPOINT, { interval: targetInterval, start, end, node_id: currentRootId })),
      ]);

      const parentRaw = Array.isArray(pRes.data) ? pRes.data : [];
      const childRowsMap = {};
      const childNames = childrenNodes.map(c => c.name);

      for (const child of childrenNodes) {
        const res = await axios.get(buildUrl(ENERGY_BY_AREA_ENDPOINT, { interval: targetInterval, start, end, node_id: child.id }));
        const arr = Array.isArray(res.data) ? res.data : [];
        childRowsMap[child.name] = {};
        arr.forEach((item) => { childRowsMap[child.name][item.timestamp] = (childRowsMap[child.name][item.timestamp] || 0) + item.value_kwh; });
      }

      const parentMap = {};
      parentRaw.forEach((d) => { parentMap[d.timestamp] = (parentMap[d.timestamp] || 0) + d.value_kwh; });

      const allTs = [...new Set([...Object.keys(parentMap), ...Object.values(childRowsMap).flatMap(b => Object.keys(b))])].sort();

      let totalParent = 0, totalChild = 0;
      const tableRows = allTs.map((ts, idx) => {
        const pv = parentMap[ts] || 0;
        const cv = Object.values(childRowsMap).reduce((s, b) => s + (b[ts] || 0), 0);
        totalParent += pv; totalChild += cv;
        return { key: idx, time: ts, selectedBranch: pv, subBranch: cv, lossValue: Math.max(0, pv - cv), balanceRate: pv > 0 ? Math.min(100, (cv / pv) * 100) : 0 };
      });

      setLossTableData(tableRows);
      setSummary({ parentTotal: totalParent, childrenTotal: totalChild });
      buildChart(tableRows, childRowsMap, allTs, childNames);

      if (isManual) {
        setAppliedInterval(intervalWaktu);
        setAppliedDateRange(dateRange);
      }
    } catch (err) {
      message.error('Failed to load analysis data');
    } finally {
      setLoading(false);
    }
  }, [currentRootId, intervalWaktu, dateRange, appliedInterval, appliedDateRange, childrenNodes, buildChart]);

  useEffect(() => {
    if (areaNodes.length > 0) fetchData(false);
  }, [checkedAreaNodes, areaNodes.length]);

  const totalLoss = Math.max(0, summary.parentTotal - summary.childrenTotal);
  const totalBalance = summary.parentTotal > 0 ? Math.min(100, (summary.childrenTotal / summary.parentTotal) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <EnergyFilterCard
        intervalValue={intervalWaktu}
        onIntervalChange={setIntervalWaktu}
        dateRange={dateRange}
        onDateChange={setDateRange}
        onSearch={() => fetchData(true)}
        loading={loading}
        showEnergyItem={false} showInterval showTime
      />

      <Spin spinning={loading}>
        <Row gutter={[10, 10]}>
          {[
            { label: `${selectedRoot?.name || 'Parent'} total`, val: summary.parentTotal, unit: 'kWh' },
            { label: 'Children sub-total', val: summary.childrenTotal, unit: 'kWh' },
            { label: 'Loss', val: totalLoss, unit: 'kWh', color: totalLoss > 0 ? '#ff4d4f' : null },
            { label: 'Balance rate', val: totalBalance, unit: '%', color: '#faad14', fmt: v => v.toFixed(2) },
          ].map((item, i) => (
            <Col key={i} xs={24} sm={24} lg={6}>
              <Card bordered={false} style={{ height: '100%' }} styles={{ body: { padding: '16px 18px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' } }}>
                <Text type="secondary" style={{ fontSize: 12 }}>{item.label}</Text>
                <Title level={4} style={{ margin: 0, marginTop: 4, color: item.color, wordBreak: 'break-word' }}>
                  {item.fmt ? item.fmt(item.val) : item.val.toLocaleString()} <Text style={{ fontSize: 12 }}>{item.unit}</Text>
                </Title>
              </Card>
            </Col>
          ))}
        </Row>

        <Card
          title="Loss Analysis Trend"
          bordered={false} style={{ marginTop: 10 }}
          extra={<DashboardControls loading={loading} onRefresh={() => fetchData(false)} isDarkMode={isDarkMode} />}
        >
          <ReactECharts notMerge option={chartOption} theme={isDarkMode ? 'dark' : 'light'} style={{ height: 400 }} />
        </Card>

        <Card title="Loss Detail Records" bordered={false} style={{ marginTop: 10 }} styles={{ body: { padding: 8 } }}>
          <Table
            dataSource={lossTableData}
            size="small"
            pagination={{ pageSize: 30 }}
            scroll={{ x: 'max-content' }}
            columns={[
              { title: 'Time', dataIndex: 'time' },
              { title: 'Parent (kWh)', dataIndex: 'selectedBranch', align: 'right', render: v => v.toLocaleString() },
              { title: 'Children (kWh)', dataIndex: 'subBranch', align: 'right', render: v => v.toLocaleString() },
              { title: 'Loss (kWh)', dataIndex: 'lossValue', align: 'right', render: v => <Text type="danger">{v.toLocaleString()}</Text> },
              { title: 'Balance (%)', dataIndex: 'balanceRate', align: 'right', render: v => `${v.toFixed(2)}%` },
            ]}
          />
        </Card>
      </Spin>
    </div>
  );
}