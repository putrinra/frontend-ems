import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, Button, Space, Table, message, Tooltip as AntTooltip } from 'antd';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';
import { useOutletContext } from 'react-router-dom';
import axios from 'axios';
import dayjs from 'dayjs';
import { Layers, Combine } from 'lucide-react';

import EnergyFilterCard from '../../components/FilterCard';
import DashboardControls from '../../components/DashboardControl';
import { ENERGY_ENDPOINT, AREA_CONFIG_NODES_ENDPOINT, buildUrl } from './ecowatchApi';
import { exportToExcelUniversal, exportToCsvUniversal } from '../../utils/fileExport';
import DashboardLoader from '../../components/DashboardLoader';

function resolveTaggedFilters(checkedAreaNodes, allAreaNodes) {
  const nodeMap = {};
  (allAreaNodes || []).forEach((n) => { nodeMap[n.id] = n; });

  const isKw = (n) => n.unit && n.unit.toLowerCase() === 'kw';

  function taggedDescendants(areaId) {
    const node = nodeMap[areaId];
    if (!node) return [];
    const tagged = [];
    if (node.device_id && node.payload_tag && isKw(node)) {
      tagged.push({ device_id: node.device_id, payload_tag: node.payload_tag, label: node.name });
    }
    (allAreaNodes || [])
      .filter((n) => n.parent_id === areaId)
      .forEach((child) => tagged.push(...taggedDescendants(child.id)));
    return tagged;
  }

  if (!checkedAreaNodes || checkedAreaNodes.length === 0) {
    return (allAreaNodes || [])
      .filter((n) => n.device_id && n.payload_tag && isKw(n))
      .map((n) => ({ device_id: n.device_id, payload_tag: n.payload_tag, label: n.name }));
  }

  const result = [];
  const seen = new Set();

  for (const n of checkedAreaNodes) {
    if (!n.key?.startsWith('area:')) continue;
    const areaId = n.area_id || parseInt(n.key.slice(5), 10);
    const node = nodeMap[areaId];
    if (!node) continue;

    if (node.device_id && node.payload_tag) {
      const sig = `${node.device_id}:${node.payload_tag}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        result.push({ device_id: node.device_id, payload_tag: node.payload_tag, label: node.name });
      }
    } else {
      const descendants = taggedDescendants(areaId);
      if (descendants.length === 0) continue;
      if (descendants.length === 1) {
        const sig = `${descendants[0].device_id}:${descendants[0].payload_tag}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          result.push({ ...descendants[0], label: node.name });
        }
      } else {
        for (const d of descendants) {
          const sig = `${d.device_id}:${d.payload_tag}`;
          if (!seen.has(sig)) {
            seen.add(sig);
            result.push(d);
          }
        }
      }
    }
  }

  return result;
}

const MULTI_COLORS = ['#52c41a', '#1677ff', '#faad14', '#f759ab', '#722ed1', '#13c2c2'];

const tooltipBase = {
  trigger: 'axis',
  confine: true,
  appendToBody: true,
  enterable: false,
  position(point, _params, _dom, _rect, size) {
    const [x, y] = point;
    const { contentSize, viewSize } = size;
    const left = Math.min(x + 15, viewSize[0] - contentSize[0] - 10);
    const top = Math.max(10, Math.min(y - 20, viewSize[1] - contentSize[1] - 10));
    return [Math.max(10, left), top];
  },
};

function AreaCoverageInfo({ labels, isDarkMode }) {
  if (!labels || labels.length === 0) return null;
  return (
    <div style={{
      marginTop: 6, fontSize: 12, color: isDarkMode ? '#8c8c8c' : '#a0a0a0',
      display: 'flex', alignItems: 'flex-start', gap: 6, flexWrap: 'wrap', lineHeight: '18px',
    }}>
      <span style={{ fontWeight: 500, whiteSpace: 'nowrap', color: isDarkMode ? '#595959' : '#bfbfbf' }}>
        Coverage:
      </span>
      {labels.map((label, i) => (
        <span key={i} style={{
          background: isDarkMode ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
          borderRadius: 4, padding: '0 6px', whiteSpace: 'nowrap',
        }}>
          {label}
        </span>
      ))}
    </div>
  );
}

export default function DemandPage() {
  const { isDarkMode, checkedAreaNodes } = useOutletContext();

  const [intervalWaktu, setIntervalWaktu] = useState('Day');
  const [dateRange, setDateRange] = useState(() => {
    const s = sessionStorage.getItem("savedAreaUsageStart");
    const e = sessionStorage.getItem("savedAreaUsageEnd");
    if (s && e) return [dayjs(s), dayjs(e)];
    return [dayjs().subtract(1, "month"), dayjs()];
  });

  const [loading, setLoading] = useState(true);
  const [isFirstLoad, setIsFirstLoad] = useState(true);

  const [chartData, setChartData] = useState([]);
  const [tableData, setTableData] = useState([]);
  const [viewMode, setViewMode] = useState('aggregate');
  const [allAreaNodes, setAllAreaNodes] = useState([]);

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
  }, []);

  const resolvedFilters = useMemo(
    () => resolveTaggedFilters(checkedAreaNodes, allAreaNodes),
    [checkedAreaNodes, allAreaNodes],
  );

  const areaLabels = useMemo(() => {
    if (resolvedFilters.length) return resolvedFilters.map((f) => f.label);
    return [...new Set(chartData.map((i) => i._areaLabel || i.tag_name).filter(Boolean))];
  }, [resolvedFilters, chartData]);

  const fetchDemandData = useCallback(async () => {
    if (!dateRange || dateRange.length !== 2) {
      setLoading(false);
      setIsFirstLoad(false);
      return;
    }

    setLoading(true);

    try {
      const start = dateRange[0].format('YYYY-MM-DDTHH:mm:ss');
      const end = dateRange[1].format('YYYY-MM-DDTHH:mm:ss');
      let rawItems = [];

      if (resolvedFilters.length === 0) {
        const res = await axios.get(buildUrl(ENERGY_ENDPOINT, { interval: intervalWaktu, start, end, units: 'kW' }));
        rawItems = Array.isArray(res.data) ? res.data : [];
      } else {
        const results = await Promise.all(
          resolvedFilters.map(({ device_id, payload_tag, label }) =>
            axios
              .get(buildUrl(ENERGY_ENDPOINT, {
                interval: intervalWaktu, start, end, units: 'kW',
                device_id, payload_tag
              }))
              .then((r) => {
                const rows = Array.isArray(r.data) ? r.data : [];
                return rows
                  .filter((row) => row.payload_tag === payload_tag)
                  .map((row) => ({ ...row, _areaLabel: label }));
              })
              .catch(() => []),
          ),
        );
        rawItems = results.flat();
      }

      setChartData(rawItems);

      const agg = {};
      rawItems.forEach((item) => {
        const ts = item.timestamp;
        if (!agg[ts]) agg[ts] = 0;
        agg[ts] += parseFloat(item.value_kwh) || 0;
      });
      const tData = Object.entries(agg)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([ts, val], idx) => {
          const parts = ts.split(' ');
          return { key: idx, date: parts[0] || ts, time: parts[1] || '—', demand: val.toFixed(2) };
        });
      setTableData([...tData].reverse());
    } catch (error) {
      console.error('Failed to fetch demand data:', error);
      message.error('Failed to load data from server!');
    } finally {
      setLoading(false);
      setIsFirstLoad(false);
    }
  }, [dateRange, intervalWaktu, resolvedFilters, allAreaNodes]);

  useEffect(() => {
    if (allAreaNodes.length > 0) fetchDemandData();
  }, [checkedAreaNodes, allAreaNodes, viewMode]);

  const displayTableData = useMemo(() => {
    if (viewMode === 'aggregate') return tableData;
    return [...chartData]
      .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
      .map((item, idx) => {
        const parts = (item.timestamp || '').split(' ');
        return {
          key: idx,
          date: parts[0] || item.timestamp,
          time: parts[1] || '—',
          demand: (parseFloat(item.value_kwh) || 0).toFixed(2),
          area: item._areaLabel || item.tag_name || item.node || item.device_id || '—',
        };
      });
  }, [viewMode, tableData, chartData]);

  const columns = useMemo(() => {
    const base = [
      { title: 'Date', dataIndex: 'date', key: 'date', width: 110 },
      { title: 'Time', dataIndex: 'time', key: 'time', width: 80 },
      { title: 'Demand (kW)', dataIndex: 'demand', key: 'demand', align: 'right', width: 120 },
    ];
    if (viewMode === 'per-area') {
      base.push({
        title: 'Area', dataIndex: 'area', key: 'area', ellipsis: true,
        render: (v) => <span title={v}>{v}</span>,
      });
    }
    return base;
  }, [viewMode]);

  const getExportConfigs = () => {
    const isPerArea = viewMode === 'per-area';
    const exportColumns = [
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Time', key: 'time', width: 15 },
      { header: 'Demand (kW)', key: 'demand', width: 20 },
    ];

    if (isPerArea) {
      exportColumns.push({ header: 'Area', key: 'area', width: 35 });
    }

    const formattedData = displayTableData.map(row => ({
      ...row,
      demand: parseFloat(row.demand) || 0
    }));

    const fileName = `DemandData_${viewMode}`;
    return { exportColumns, formattedData, fileName };
  };

  const handleExportCsv = () => {
    const { formattedData, exportColumns, fileName } = getExportConfigs();
    exportToCsvUniversal(formattedData, exportColumns, fileName);
  };

  const handleExportExcel = () => {
    const { formattedData, exportColumns, fileName } = getExportConfigs();
    exportToExcelUniversal(formattedData, exportColumns, "Demand Data", fileName);
  };

  const demandOption = useMemo(() => {
    const primaryGreen = '#52c41a';

    if (viewMode === 'aggregate') {
      const agg = {};
      chartData.forEach((item) => {
        const ts = item.timestamp;
        if (!agg[ts]) agg[ts] = 0;
        agg[ts] += parseFloat(item.value_kwh) || 0;
      });
      const xData = Object.keys(agg).sort();
      const yData = xData.map((ts) => agg[ts]);

      return {
        tooltip: {
          ...tooltipBase,
          formatter(params) {
            const p = params[0];
            return `<div style="font-weight:600;margin-bottom:2px">${p.name}</div>`
              + `<div>${p.marker} <b>${Number(p.value).toFixed(2)} kW</b></div>`;
          },
        },
        grid: { top: '15%', left: '4%', right: '3%', bottom: '55px', containLabel: true },
        dataZoom: [
          { type: 'inside' },
          {
            type: 'slider',
            bottom: 5,
            height: 18,
            textStyle: { color: isDarkMode ? '#ffffff' : '#595959' }
          }
        ],
        xAxis: {
          type: 'category', boundaryGap: false, data: xData,
          axisLabel: {
            color: isDarkMode ? '#ffffff' : '#595959',
            rotate: xData.length > 30 ? 30 : 0
          },
        },
        yAxis: {
          type: 'value',
          name: 'kW',
          nameTextStyle: { color: isDarkMode ? '#ffffff' : '#595959', padding: [0, 0, 10, 0] },
          axisLabel: { color: isDarkMode ? '#ffffff' : '#595959' },
          splitLine: { lineStyle: { type: 'dashed', color: isDarkMode ? '#434343' : '#e8e8e8' } },

          max: (value) => {
            return Math.ceil(value.max * 1.2);
          }
        },
        series: [{
          name: 'Total Demand (kW)', type: 'line', data: yData, smooth: false,
          symbol: 'emptyCircle', symbolSize: 6,
          itemStyle: { color: primaryGreen }, lineStyle: { width: 2 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(82,196,26,0.3)' },
              { offset: 1, color: 'rgba(82,196,26,0.02)' },
            ]),
          },
          markPoint: {
            data: [{ type: 'max', name: 'Peak' }],
            itemStyle: {
              color: isDarkMode ? primaryGreen : '#73d13d',
              shadowBlur: 8,
              shadowColor: 'rgba(0,0,0,0.2)'
            },
            label: {
              show: true,
              color: isDarkMode ? '#ffffff' : '#111',
              fontSize: 11,
              formatter: (params) => {
                return Number(params.value).toFixed(2);
              },
              position: 'inside',
            },
            symbolSize: (val) => {
              const charCount = String(Number(val).toFixed(2)).length;
              return Math.max(45, charCount * 10);
            },
          },
        }],
      };
    }

    const seriesMap = {};
    chartData.forEach((item) => {
      const key = item._areaLabel || item.tag_name || item.node || item.device_id || 'Unknown';
      if (!seriesMap[key]) seriesMap[key] = {};
      const ts = item.timestamp;
      seriesMap[key][ts] = (seriesMap[key][ts] || 0) + (parseFloat(item.value_kwh) || 0);
    });
    const allTs = [...new Set(chartData.map((d) => d.timestamp))].sort();

    return {
      tooltip: {
        ...tooltipBase,
        formatter(params) {
          let html = `<div style="font-weight:600;margin-bottom:4px">${params[0]?.name}</div>`;
          params.forEach((p) => {
            if (p.value != null) {
              html += `<div>${p.marker} ${p.seriesName}: <b>${Number(p.value).toFixed(2)} kW</b></div>`;
            }
          });
          return html;
        },
      },
      legend: { bottom: 0, type: 'scroll', textStyle: { color: isDarkMode ? '#ffffff' : '#595959' } },
      grid: { top: '15%', left: '4%', right: '3%', bottom: '65px', containLabel: true },
      dataZoom: [
        { type: 'inside' },
        {
          type: 'slider',
          bottom: 35,
          height: 15,
          textStyle: { color: isDarkMode ? '#ffffff' : '#595959' }
        }
      ],
      xAxis: {
        type: 'category', boundaryGap: false, data: allTs,
        axisLabel: {
          color: isDarkMode ? '#ffffff' : '#595959',
          rotate: allTs.length > 30 ? 30 : 0
        },
      },
      yAxis: {
        type: 'value',
        name: 'kW',
        nameTextStyle: { color: isDarkMode ? '#ffffff' : '#595959', padding: [0, 0, 10, 0] },
        axisLabel: { color: isDarkMode ? '#ffffff' : '#595959' },
        splitLine: { lineStyle: { type: 'dashed', color: isDarkMode ? '#434343' : '#e8e8e8' } },

        max: (value) => {
          return Math.ceil(value.max * 1.2);
        }
      },
      series: Object.entries(seriesMap).map(([label, buckets], idx) => {
        const hexColor = MULTI_COLORS[idx % MULTI_COLORS.length];
        return {
          name: label, type: 'line', smooth: false,
          symbol: 'emptyCircle', symbolSize: 6,
          itemStyle: { color: hexColor }, lineStyle: { width: 2 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: hexColor + '4D' },
              { offset: 1, color: hexColor + '05' },
            ]),
          },
          data: allTs.map((ts) => (buckets[ts] != null ? +buckets[ts].toFixed(4) : null)),
          connectNulls: false,
        };
      }),
    };
  }, [chartData, isDarkMode, viewMode]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto' }}>

      <EnergyFilterCard
        intervalValue={intervalWaktu}
        onIntervalChange={setIntervalWaktu}
        intervalOptions={['Year', 'Month', 'Day', 'Hour', 'Minute']}
        dateRange={dateRange}
        onDateChange={setDateRange}
        onSearch={fetchDemandData}
        loading={loading}
        showEnergyItem={false}
        showTime={true}
      />

      <DashboardLoader isFirstLoad={isFirstLoad} isLoading={loading}>
        <Card
          title="Demand (kW)"
          bordered={false}
          extra={
            <Space size="middle" wrap align="center">
              <AntTooltip title={viewMode === 'aggregate' ? 'Switch to per-area view' : 'Switch to aggregate view'}>
                <Button
                  type="default"
                  size="small"
                  icon={viewMode === 'aggregate' ? <Combine size={14} /> : <Layers size={14} />}
                  onClick={() => setViewMode((v) => (v === 'aggregate' ? 'per-area' : 'aggregate'))}
                  style={{ display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  {viewMode === 'aggregate' ? 'Aggregate' : 'Per Area'}
                </Button>
              </AntTooltip>
              <DashboardControls
                loading={loading}
                onRefresh={fetchDemandData}
                onExportCSV={handleExportCsv}
                onExportExcel={handleExportExcel}
                isDarkMode={isDarkMode}
              />
            </Space>
          }
        >
          <ReactECharts
            notMerge={true}
            lazyUpdate
            option={demandOption}
            style={{ height: 360 }}
          />
          {viewMode === 'aggregate' && (
            <AreaCoverageInfo labels={areaLabels} isDarkMode={isDarkMode} />
          )}
        </Card>

        <Card title="Data analysis" bordered={false} style={{ marginTop: 10 }}>
          <Table
            dataSource={displayTableData}
            columns={columns}
            size="small"
            loading={loading}
            scroll={{ y: 400 }}
            pagination={{
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => `Total ${total} records`,
              defaultPageSize: 20,
              pageSizeOptions: ['20', '50', '100', '200'],
              size: 'small',
            }}
          />
        </Card>
      </DashboardLoader>

    </div>
  );
}