// frontend-ems/src/pages/ecowatch/EnergyRankingPage.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, Select, Space, Table, Typography, message } from 'antd';
import ReactECharts from 'echarts-for-react';
import { useOutletContext } from 'react-router-dom';
import axios from 'axios';
import dayjs from 'dayjs';

import { ENERGY_BY_AREA_ENDPOINT, buildUrl, fetchAreaNodes } from './ecowatchApi';
import DashboardControls from '../../components/DashboardControl';
import EnergyFilterCard from '../../components/FilterCard';
import ChartControls from "../../components/ChartControl";
import { exportToExcelUniversal, exportToCsvUniversal } from '../../utils/fileExport';
import DashboardLoader from '../../components/DashboardLoader';

const { Option } = Select;
const { Text } = Typography;

const LEVEL_LABELS = {
  1: 'Level 1',
  2: 'Level 2',
  3: 'Level 3',
  4: 'Level 4',
  5: 'Level 5',
};

const INTERVAL_PICKER = {
  Year: 'year',
  Month: 'month',
  Day: 'date',
  Hour: 'date',
};

function buildPeriods(selectedDate, intervalWaktu, compMode) {
  let selStart, selEnd, compStart, compEnd, selLabel, compLabel, apiInterval;

  if (intervalWaktu === 'Year') {
    selStart = selectedDate.startOf('year').format('YYYY-MM-DD');
    selEnd = selectedDate.endOf('year').format('YYYY-MM-DD');
    selLabel = selectedDate.format('YYYY');
    const prev = selectedDate.subtract(1, 'year');
    compStart = prev.startOf('year').format('YYYY-MM-DD');
    compEnd = prev.endOf('year').format('YYYY-MM-DD');
    compLabel = prev.format('YYYY');
    apiInterval = 'Month';
  } else if (intervalWaktu === 'Month') {
    selStart = selectedDate.startOf('month').format('YYYY-MM-DD');
    selEnd = selectedDate.endOf('month').format('YYYY-MM-DD');
    selLabel = selectedDate.format('MMM YYYY');
    const prev = compMode === 'YoY'
      ? selectedDate.subtract(1, 'year')
      : selectedDate.subtract(1, 'month');
    compStart = prev.startOf('month').format('YYYY-MM-DD');
    compEnd = prev.endOf('month').format('YYYY-MM-DD');
    compLabel = prev.format('MMM YYYY');
    apiInterval = 'Day';
  } else if (intervalWaktu === 'Day') {
    selStart = selectedDate.startOf('day').format('YYYY-MM-DD');
    selEnd = selectedDate.endOf('day').format('YYYY-MM-DD');
    selLabel = selectedDate.format('DD MMM YYYY');
    const prev = compMode === 'YoY'
      ? selectedDate.subtract(1, 'year')
      : selectedDate.subtract(1, 'month');
    compStart = prev.startOf('day').format('YYYY-MM-DD');
    compEnd = prev.endOf('day').format('YYYY-MM-DD');
    compLabel = prev.format('DD MMM YYYY');
    apiInterval = 'Hour';
  } else {
    selStart = selectedDate.startOf('day').format('YYYY-MM-DD');
    selEnd = selectedDate.endOf('day').format('YYYY-MM-DD');
    selLabel = selectedDate.format('DD MMM YYYY');
    const prev = compMode === 'YoY'
      ? selectedDate.subtract(1, 'year')
      : selectedDate.subtract(1, 'day');
    compStart = prev.startOf('day').format('YYYY-MM-DD');
    compEnd = prev.endOf('day').format('YYYY-MM-DD');
    compLabel = prev.format('DD MMM YYYY');
    apiInterval = 'Hour';
  }

  return { selStart, selEnd, compStart, compEnd, selLabel, compLabel, apiInterval };
}

function aggregateByName(raw, targetLevel) {
  const map = {};
  raw
    .filter((d) => targetLevel == null || d.level === targetLevel)
    .forEach((d) => {
      const k = d.area_name || d.tag_name;
      map[k] = (map[k] || 0) + d.value_kwh;
    });
  return map;
}

export default function EnergyRanking() {
  const { isDarkMode, checkedAreaNodes } = useOutletContext();

  const [loading, setLoading] = useState(true);
  const [isFirstLoad, setIsFirstLoad] = useState(true);
  const [areaNodes, setAreaNodes] = useState([]);

  const [intervalWaktu, setIntervalWaktu] = useState('Month');
  const [selectedDate, setSelectedDate] = useState(dayjs());

  const [appliedInterval, setAppliedInterval] = useState('Month');
  const [appliedDate, setAppliedDate] = useState(dayjs());

  const [displayLevel, setDisplayLevel] = useState(1);
  const [compMode, setCompMode] = useState('MoM');

  const [categories, setCategories] = useState([]);
  const [currentData, setCurrentData] = useState([]);
  const [compData, setCompData] = useState([]);
  const [growthRates, setGrowthRates] = useState([]);
  const [appliedData, setAppliedData] = useState({
    selLabel: 'Current',
    compLabel: 'Previous',
    compMode: 'MoM',
    level: 1,
    monitoredText: 'All Areas',
  });

  useEffect(() => {
    fetchAreaNodes().then((nodes) => {
      setAreaNodes(nodes);
      if (nodes.length > 0) {
        const levels = [...new Set(nodes.map((n) => n.level))].sort();
        setDisplayLevel(levels[0] || 1);
      } else {
        setLoading(false);
        setIsFirstLoad(false);
      }
    }).catch(() => {
      setLoading(false);
      setIsFirstLoad(false);
    });
  }, []);

  useEffect(() => {
    if (appliedInterval === 'Year') setCompMode('YoY');
  }, [appliedInterval]);

  const availableLevels = useMemo(
    () => [...new Set(areaNodes.map((n) => n.level))].sort(),
    [areaNodes],
  );

  const sidebarContext = useMemo(() => {
    const areaChecked = (checkedAreaNodes || []).filter((n) => n.key?.startsWith('area:'));
    if (areaChecked.length === 0) return { type: 'all' };

    const ids = areaChecked.map((n) => n.area_id || parseInt(n.key.slice(5), 10));
    const flatMatches = areaNodes.filter((n) => ids.includes(n.id));
    if (flatMatches.length === 0) return { type: 'all' };

    const checkedLevel = flatMatches[0].level;

    if (checkedLevel < displayLevel) {
      const parentIds = [...new Set(flatMatches.map((n) => n.id))];
      return { type: 'parent', parentIds, checkedLevel };
    }

    if (checkedLevel === displayLevel) {
      const allowedNames = new Set(flatMatches.map((n) => n.name));
      const parentIds = [...new Set(flatMatches.map((n) => n.parent_id).filter(Boolean))];
      const apiParentId = parentIds.length === 1 ? parentIds[0] : null;
      return { type: 'self', allowedNames, apiParentId };
    }

    return { type: 'all' };
  }, [checkedAreaNodes, areaNodes, displayLevel]);

  const fetchData = useCallback(async () => {
    if (areaNodes.length === 0) return;

    setLoading(true);
    const currentPeriods = buildPeriods(appliedDate, appliedInterval, compMode);
    const { selStart, selEnd, compStart, compEnd, apiInterval, selLabel, compLabel } = currentPeriods;

    try {
      let curMap = {}, compMap = {};

      if (sidebarContext.type === 'parent') {
        const { parentIds } = sidebarContext;
        const [curResults, compResults] = await Promise.all([
          Promise.all(parentIds.map((pid) =>
            axios.get(buildUrl(ENERGY_BY_AREA_ENDPOINT, {
              interval: apiInterval, level: displayLevel,
              parent_id: pid, start: selStart, end: selEnd,
            })).then((r) => Array.isArray(r.data) ? r.data : []).catch(() => [])
          )),
          Promise.all(parentIds.map((pid) =>
            axios.get(buildUrl(ENERGY_BY_AREA_ENDPOINT, {
              interval: apiInterval, level: displayLevel,
              parent_id: pid, start: compStart, end: compEnd,
            })).then((r) => Array.isArray(r.data) ? r.data : []).catch(() => [])
          )),
        ]);
        curMap = aggregateByName(curResults.flat(), displayLevel);
        compMap = aggregateByName(compResults.flat(), displayLevel);

      } else if (sidebarContext.type === 'self') {
        const { allowedNames, apiParentId } = sidebarContext;
        const params = {
          interval: apiInterval, level: displayLevel,
          ...(apiParentId ? { parent_id: apiParentId } : {}),
        };
        const [resCur, resComp] = await Promise.all([
          axios.get(buildUrl(ENERGY_BY_AREA_ENDPOINT, { ...params, start: selStart, end: selEnd })),
          axios.get(buildUrl(ENERGY_BY_AREA_ENDPOINT, { ...params, start: compStart, end: compEnd })),
        ]);
        const curRaw = (Array.isArray(resCur.data) ? resCur.data : []).filter((d) => allowedNames.has(d.area_name || d.tag_name));
        const compRaw = (Array.isArray(resComp.data) ? resComp.data : []).filter((d) => allowedNames.has(d.area_name || d.tag_name));
        curMap = aggregateByName(curRaw, displayLevel);
        compMap = aggregateByName(compRaw, displayLevel);

      } else {
        const [resCur, resComp] = await Promise.all([
          axios.get(buildUrl(ENERGY_BY_AREA_ENDPOINT, { interval: apiInterval, level: displayLevel, start: selStart, end: selEnd })),
          axios.get(buildUrl(ENERGY_BY_AREA_ENDPOINT, { interval: apiInterval, level: displayLevel, start: compStart, end: compEnd })),
        ]);
        curMap = aggregateByName(Array.isArray(resCur.data) ? resCur.data : [], displayLevel);
        compMap = aggregateByName(Array.isArray(resComp.data) ? resComp.data : [], displayLevel);
      }

      const allLabels = [...new Set([...Object.keys(curMap), ...Object.keys(compMap)])];
      allLabels.sort((a, b) => (curMap[b] || 0) - (curMap[a] || 0));

      const cats = [], curVals = [], compVals = [], growths = [];
      for (const label of allLabels) {
        const cur = curMap[label] ?? 0;
        const comp = compMap[label] ?? 0;
        cats.push(label);
        curVals.push(parseFloat(cur.toFixed(4)));
        compVals.push(parseFloat(comp.toFixed(4)));
        if (comp !== 0) {
          growths.push(parseFloat((((cur - comp) / Math.abs(comp)) * 100).toFixed(2)));
        } else if (cur > 0) {
          growths.push(100);
        } else {
          growths.push(0);
        }
      }

      setCategories(cats);
      setCurrentData(curVals);
      setCompData(compVals);
      setGrowthRates(growths);

      const monitoredText = sidebarContext.type === 'all' ? 'All Areas' : cats.join(', ');
      setAppliedData({ selLabel, compLabel, compMode, level: displayLevel, monitoredText });

    } catch (err) {
      console.error('Ranking fetch error:', err);
      message.error('Failed to retrieve ranking data');
    } finally {
      setLoading(false);
      setIsFirstLoad(false);
    }
  }, [appliedDate, appliedInterval, compMode, displayLevel, sidebarContext, areaNodes.length]);

  useEffect(() => {
    if (areaNodes.length > 0) fetchData();
  }, [checkedAreaNodes, areaNodes.length, displayLevel, compMode, appliedDate, appliedInterval, fetchData]);

  const handleSearch = useCallback(() => {
    setAppliedInterval(intervalWaktu);
    setAppliedDate(selectedDate);
  }, [intervalWaktu, selectedDate]);

  const getExportConfigs = () => {
    const exportColumns = [
      { header: 'Name (Area)', key: 'name', width: 30 },
      { header: `${appliedData.selLabel} (kWh)`, key: 'current', width: 25 },
      { header: `${appliedData.compLabel} (kWh)`, key: 'comp', width: 25 },
      { header: `${appliedData.compMode} Growth (%)`, key: 'growth', width: 20 },
    ];

    const formattedData = categories.map((cat, i) => ({
      name: cat,
      current: currentData[i] || 0,
      comp: compData[i] || 0,
      growth: growthRates[i] || 0
    }));

    return { exportColumns, formattedData, prefix: `EnergyRanking_${appliedData.compMode}` };
  };

  const handleExportCsv = () => {
    const { formattedData, exportColumns, prefix } = getExportConfigs();
    exportToCsvUniversal(formattedData, exportColumns, prefix);
  };

  const handleExportExcel = () => {
    const { formattedData, exportColumns, prefix } = getExportConfigs();
    exportToExcelUniversal(formattedData, exportColumns, 'Ranking Data', prefix);
  };

  const rankingOption = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis', confine: true, axisPointer: { type: 'shadow' },
      formatter: (params) => {
        let html = `<b>${params[0].name}</b><br/>`;
        params.forEach((p) => {
          html += `${p.marker} ${p.seriesName}: <b>${Math.abs(p.value).toLocaleString('en-US', { maximumFractionDigits: 2 })} kWh</b><br/>`;
        });
        return html;
      },
    },
    legend: {
      bottom: 0,
      left: 'center',
      data: [appliedData.compLabel, appliedData.selLabel],
      textStyle: { color: isDarkMode ? '#d9d9d9' : '#595959' },
    },
    grid: { top: '2%', left: '2%', right: '10%', bottom: 50, containLabel: true },
    xAxis: {
      type: 'value',
      min: (val) => {
        const maxAbs = Math.max(Math.abs(val.min), Math.abs(val.max));
        return -(maxAbs + (maxAbs * 0.05));
      },
      max: (val) => {
        const maxAbs = Math.max(Math.abs(val.min), Math.abs(val.max));
        return (maxAbs + (maxAbs * 0.05));
      },
      axisLabel: { 
        color: isDarkMode ? '#d9d9d9' : '#595959', 
        formatter: (v) => Math.abs(v).toLocaleString(),
        hideOverlap: true
      },
      splitLine: {
        show: true,
        lineStyle: {
          type: 'dashed',
          color: isDarkMode ? '#303030' : '#e8e8e8'
        }
      },
      boundaryGap: ['0%', '0%'],
    },
    yAxis: {
      type: 'category',
      data: categories,
      position: 'left',
      axisLine: { onZero: false },
      axisLabel: { color: isDarkMode ? '#d9d9d9' : '#595959', margin: 15, fontWeight: 'bold' }
    },
    dataZoom: [
      { type: 'slider', bottom: 30, height: 15, textStyle: { color: isDarkMode ? '#ffffff' : '#595959' } },
      { type: 'inside', zoomOnMouseWheel: false, moveOnMouseWheel: false }
    ],
    series: [
      {
        name: appliedData.compLabel,
        type: 'bar', stack: 'Total',
        data: compData.map((v) => -v),
        itemStyle: { color: '#91caff' },
        label: {
          show: true, position: 'left',
          distance: 10,
          color: isDarkMode ? '#d9d9d9' : '#595959',
          formatter: (p) => Math.abs(p.value).toLocaleString('en-US', { maximumFractionDigits: 1 }),
        },
      },
      {
        name: appliedData.selLabel,
        type: 'bar', stack: 'Total',
        data: currentData,
        itemStyle: { color: '#1677ff' },
        label: {
          show: true, position: 'right',
          color: isDarkMode ? '#d9d9d9' : '#595959',
          formatter: (p) => {
            const g = growthRates[p.dataIndex];
            const arrow = g > 0 ? '↑' : g < 0 ? '↓' : '—';
            return `${p.value.toLocaleString('en-US', { maximumFractionDigits: 1 })} ${arrow}${Math.abs(g)}%`;
          },
        },
      },
    ],
  };

  const compModeOptions =
    appliedInterval === 'Hour' || appliedInterval === 'Minute'
      ? []
      : appliedInterval === 'Year'
        ? ['YoY']
        : ['YoY', 'MoM'];

  const RankingDetailsTable = ({ categories, currentData, compData, growthRates, selLabel, compLabel, compMode }) => (
    <Card title="Details" style={{ marginTop: 10 }}>
      <Table
        dataSource={categories.map((cat, i) => ({
          key: i, name: cat, current: currentData[i] ?? 0, comp: compData[i] ?? 0, growth: growthRates[i] ?? 0,
        })).sort((a, b) => b.current - a.current)}
        scroll={{ x: 'max-content' }}
        columns={[
          { title: 'Name (Area)', dataIndex: 'name' },
          { title: `${selLabel} (kWh)`, dataIndex: 'current', align: 'right', render: (v) => v.toLocaleString('en-US', { maximumFractionDigits: 2 }) },
          { title: `${compLabel} (kWh)`, dataIndex: 'comp', align: 'right', render: (v) => v.toLocaleString('en-US', { maximumFractionDigits: 2 }) },
          {
            title: `${compMode} Growth (%)`, dataIndex: 'growth', align: 'right', render: (v) => {
              const num = parseFloat(v);
              return <Text style={{ color: num > 0 ? '#ff4d4f' : num < 0 ? '#52c41a' : undefined, fontWeight: 500 }}>{num > 0 ? '+' : ''}{num.toFixed(2)}%</Text>;
            }
          },
        ]}
        pagination={{ showSizeChanger: true, defaultPageSize: 10, pageSizeOptions: ['10', '20', '50'], size: 'small' }}
        size="small"
      />
    </Card>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <style>{`
        .ems-controls-flex-container > *:first-child {
          display: contents !important;
        }
      `}</style>

      <EnergyFilterCard
        intervalValue={intervalWaktu}
        onIntervalChange={setIntervalWaktu}
        dateRange={selectedDate}
        onDateChange={(d) => d && setSelectedDate(d)}
        onSearch={handleSearch}
        loading={loading}
        isSingleDate={true}
        singlePickerMode={INTERVAL_PICKER[intervalWaktu]}
      />

      <DashboardLoader isFirstLoad={isFirstLoad} isLoading={loading} >
        <Card
          variant="borderless"
          className="full-width-card"
          style={{ flex: 1 }}
          styles={{ body: { paddingBottom: 8 } }}
        >
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            flexWrap: 'wrap', 
            gap: '16px', 
            marginBottom: '20px', 
            width: '100%' 
          }}>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', paddingTop: 4 }}>
              <span style={{ fontSize: 16, fontWeight: 500 }}>Energy Ranking</span>
              <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 400, color: '#8c8c8c' }}>
                — ({appliedData.selLabel} vs {appliedData.compLabel})
              </span>
            </div>

            <div className="ems-controls-flex-container" style={{ 
              display: 'flex', 
              flexWrap: 'wrap', 
              alignItems: 'center', 
              gap: '12px' 
            }}>
              {(appliedInterval !== 'Hour' && appliedInterval !== 'Minute') && (
                <ChartControls
                  isDarkMode={isDarkMode}
                  comparisonValue={compMode}
                  onComparisonChange={setCompMode}
                  comparisonOptions={compModeOptions}
                  showChartType={false}
                />
              )}
              
              <Space size="small">
                <Text style={{ color: isDarkMode ? '#8c8c8c' : '#595959', fontSize: 12 }}>Level:</Text>
                <Select value={displayLevel} onChange={setDisplayLevel} size="small" style={{ width: 100 }}>
                  {availableLevels.map((lv) => (<Option key={lv} value={lv}>{LEVEL_LABELS[lv] || `Level ${lv}`}</Option>))}
                </Select>
              </Space>

              <DashboardControls
                loading={loading}
                onRefresh={fetchData}
                onExportCSV={handleExportCsv}
                onExportExcel={handleExportExcel}
                isDarkMode={isDarkMode}
              />
            </div>
            
          </div>

          {categories.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <ReactECharts notMerge={true} lazyUpdate option={rankingOption} theme={isDarkMode ? 'dark' : 'light'} style={{ height: `${Math.max(categories.length * 72 + 90, 350)}px`, width: '100%' }} />
              <div style={{
                textAlign: 'center',
                fontSize: 11,
                color: isDarkMode ? '#8c8c8c' : '#bfbfbf',
                padding: '0 16px 8px 16px',
                lineHeight: 1.5,
                wordBreak: 'break-word'
              }}>
                Monitored: {appliedData.monitoredText}
              </div>
            </div>
          ) : (
            <div style={{ height: 380, display: 'flex', justifyContent: 'center', alignItems: 'center', color: isDarkMode ? '#a6a6a6' : '#595959' }}>
              No data available for the selected period
            </div>
          )}
        </Card>

        <RankingDetailsTable
          categories={categories} currentData={currentData} compData={compData} growthRates={growthRates}
          selLabel={appliedData.selLabel} compLabel={appliedData.compLabel} compMode={appliedData.compMode}
        />
      </DashboardLoader>
    </div>
  );
}