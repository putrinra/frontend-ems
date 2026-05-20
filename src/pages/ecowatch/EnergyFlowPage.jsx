// frontend-ems/src/pages/ecowatch/EnergyFlowPage.jsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Card, message, Tooltip as AntTooltip, Button, Space } from 'antd'; 
import ReactECharts from 'echarts-for-react';
import { useOutletContext } from 'react-router-dom';
import axios from 'axios';
import dayjs from 'dayjs';
import { Download } from 'lucide-react';

import { ENERGY_ENDPOINT, buildUrl, fetchAreaNodes, resolveAreaFilters } from './ecowatchApi';
import EnergyFilterCard from "../../components/FilterCard";
import DashboardControls from "../../components/DashboardControl";
import { exportToExcelUniversal, exportToCsvUniversal } from "../../utils/fileExport";
import DashboardLoader from '../../components/DashboardLoader';

const PALETTE = ['#1677ff', '#52c41a', '#faad14', '#fa8c16', '#13c2c2', '#722ed1'];

function buildMaps(areaNodes) {
  const nodeMap = {};
  const childrenMap = {};
  areaNodes.forEach((n) => {
    nodeMap[n.id] = n;
    if (n.parent_id != null) {
      if (!childrenMap[n.parent_id]) childrenMap[n.parent_id] = [];
      childrenMap[n.parent_id].push(n);
    }
  });
  return { nodeMap, childrenMap };
}

function aggregateBottomUp(areaNodes, childrenMap, tagValueMap) {
  const result = new Map();

  function computeNode(nodeId) {
    if (result.has(nodeId)) return result.get(nodeId);

    const node = areaNodes.find((n) => n.id === nodeId);
    if (!node) return 0;

    const children = childrenMap[nodeId] || [];
    let total = 0;

    if (children.length > 0) {
      for (const child of children) {
        total += computeNode(child.id);
      }
      if (node.device_id && node.payload_tag) {
        const key = `${node.device_id}|${node.payload_tag}`;
        total += tagValueMap.get(key) || 0;
      }
    } else {
      if (node.device_id && node.payload_tag) {
        const key = `${node.device_id}|${node.payload_tag}`;
        total += tagValueMap.get(key) || 0;
      }
    }

    result.set(nodeId, total);
    return total;
  }

  areaNodes.forEach((n) => computeNode(n.id));
  return result;
}

function buildSankey(areaNodes, childrenMap, nodeValues, colorMap) {
  const sankeyNodes = [];
  const sankeyLinks = [];
  const added = new Set();

  const addNode = (nodeId) => {
    if (added.has(nodeId)) return;
    const n = areaNodes.find((x) => x.id === nodeId);
    if (!n) return;
    const val = nodeValues.get(nodeId) || 0;
    sankeyNodes.push({
      name: n.name,
      _id: nodeId,
      value: val === 0 ? 0.0001 : val,
      _real: val,
      itemStyle: { color: colorMap[nodeId] },
    });
    added.add(nodeId);
  };

  areaNodes.forEach((n) => addNode(n.id));

  areaNodes.forEach((n) => {
    if (n.parent_id == null) return;
    const val = nodeValues.get(n.id) || 0;
    sankeyLinks.push({
      source: areaNodes.find((x) => x.id === n.parent_id)?.name,
      target: n.name,
      value: Math.max(val, 0.0001),
      _real: val,
    });
  });

  return { sankeyNodes, sankeyLinks };
}

export default function EnergyFlowPage() {
  const { isDarkMode, checkedAreaNodes } = useOutletContext();

  const [loading, setLoading] = useState(true);
  const [isFirstLoad, setIsFirstLoad] = useState(true);
  
  const [sankeyData, setSankeyData] = useState({ nodes: [], links: [] });
  const [dateRange, setDateRange] = useState([dayjs().startOf('year'), dayjs().endOf('year')]);
  const [areaNodes, setAreaNodes] = useState([]);
  const [isAreaReady, setIsAreaReady] = useState(false);

  const chartRef = useRef(null);

  useEffect(() => {
    fetchAreaNodes('kWh')
      .then((nodes) => setAreaNodes(nodes))
      .catch(() => setAreaNodes([]))
      .finally(() => setIsAreaReady(true));
  }, []);

  const fetchSankeyData = useCallback(async () => {
    if (!isAreaReady) return;
    if (!dateRange || dateRange.length !== 2) {
      message.warning('Choose date range first!');
      setLoading(false);
      setIsFirstLoad(false);
      return;
    }

    setLoading(true);
    try {
      const start = dateRange[0].format('YYYY-MM-DD');
      const end = dateRange[1].format('YYYY-MM-DD');
      const filters = resolveAreaFilters(checkedAreaNodes);
      let raw = [];

      if (areaNodes.length > 0) {
        const res = await axios.get(buildUrl(ENERGY_ENDPOINT, { start, end, units: 'kWh' }));
        raw = Array.isArray(res.data) ? res.data : [];
      } else {
        const params = { start, end, units: 'kWh' };
        if (filters[0]?.device_id) params.device_id = filters[0].device_id;
        const res = await axios.get(buildUrl(ENERGY_ENDPOINT, params));
        raw = Array.isArray(res.data) ? res.data : [];
      }

      if (areaNodes.length > 0) {
        const tagValueMap = new Map();
        raw.forEach((item) => {
          const key = `${item.device_id}|${item.payload_tag}`;
          tagValueMap.set(key, (tagValueMap.get(key) || 0) + item.value_kwh);
        });

        const { childrenMap } = buildMaps(areaNodes);

        let relevantIds = null;
        if (filters.length > 0) {
          const filterAreaIds = filters.filter((f) => f.area_id).map((f) => f.area_id);
          if (filterAreaIds.length > 0) {
            relevantIds = new Set();
            const addSubtree = (id) => {
              relevantIds.add(id);
              (childrenMap[id] || []).forEach((child) => addSubtree(child.id));
            };
            filterAreaIds.forEach((id) => addSubtree(id));
          }
        }

        const filteredNodes = relevantIds ? areaNodes.filter((n) => relevantIds.has(n.id)) : areaNodes;
        const { childrenMap: filteredChildrenMap } = buildMaps(filteredNodes);
        const nodeValues = aggregateBottomUp(filteredNodes, filteredChildrenMap, tagValueMap);

        const colorMap = {};
        filteredNodes.forEach((n, i) => { colorMap[n.id] = PALETTE[i % PALETTE.length]; });

        const { sankeyNodes, sankeyLinks } = buildSankey(filteredNodes, filteredChildrenMap, nodeValues, colorMap);
        setSankeyData({ nodes: sankeyNodes, links: sankeyLinks });

      } else {
        const tagTotals = {};
        const nodeParents = {};

        raw.forEach((item) => {
          const label = item.tag_name || item.payload_tag;
          tagTotals[label] = (tagTotals[label] || 0) + item.value_kwh;
          nodeParents[label] = item.node || item.device_id;
        });

        const devTotals = {};
        Object.entries(tagTotals).forEach(([label, val]) => {
          const parent = nodeParents[label];
          devTotals[parent] = (devTotals[parent] || 0) + val;
        });

        const SITE = 'Site';
        const allNodes = [];
        const allLinks = [];
        const addedSet = new Set();
        let ci = 0;

        const addN = (name, val) => {
          if (addedSet.has(name)) return;
          allNodes.push({ name, value: val, itemStyle: { color: PALETTE[ci++ % PALETTE.length] } });
          addedSet.add(name);
        };

        const siteTotal = Object.values(devTotals).reduce((s, v) => s + v, 0);
        addN(SITE, siteTotal);

        Object.entries(devTotals).forEach(([dev, devVal]) => {
          addN(dev, devVal);
          allLinks.push({ source: SITE, target: dev, value: Math.max(devVal, 0.0001), _real: devVal });

          Object.entries(tagTotals).forEach(([label, tagVal]) => {
            if (nodeParents[label] !== dev) return;
            addN(label, tagVal);
            allLinks.push({ source: dev, target: label, value: Math.max(tagVal, 0.0001), _real: tagVal });
          });
        });

        if (allNodes.length === 0) allNodes.push({ name: 'No Data', value: 0 });
        setSankeyData({ nodes: allNodes, links: allLinks });
      }

    } catch (err) {
      console.error('Sankey fetch error:', err);
      message.error('Failed to fetch Sankey data.');
    } finally {
      setLoading(false);
      setIsFirstLoad(false);
    }
  }, [dateRange, areaNodes, checkedAreaNodes, isAreaReady]);

  useEffect(() => {
    fetchSankeyData();
  }, [fetchSankeyData]);

  const fmtTooltipVal = (v) => {
    if (!v || v === 0) return '0 kWh';
    if (v >= 1_000_000) return `${(v / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} GWh`;
    if (v >= 1_000) return `${(v / 1_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} MWh`;
    if (v < 1) return `${(+v).toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 8 })} kWh`;
    return `${(+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kWh`;
  };

  const sankeyOption = {
    tooltip: {
      trigger: 'item',
      triggerOn: 'mousemove',
      confine: true,
      backgroundColor: isDarkMode ? '#1f1f1f' : '#fff',
      borderColor: isDarkMode ? '#434343' : '#e8e8e8',
      textStyle: { color: isDarkMode ? '#d9d9d9' : '#595959' },
      formatter: (params) => {
        if (params.dataType === 'node') {
          const val = params.data?._real ?? params.data?.value ?? 0;
          return `<b>${params.name}</b><br/>${fmtTooltipVal(val)}`;
        }
        const real = params.data?._real ?? params.value;
        return `<b>${params.data.source}</b> → <b>${params.data.target}</b><br/>${fmtTooltipVal(real)}`;
      },
    },
    series: [{
      type: 'sankey',
      nodeAlign: 'left',
      layoutIterations: 64,
      emphasis: { focus: 'adjacency' },
      nodeWidth: 26,
      nodeGap: 24,
      top: '5%', bottom: '5%', left: '2%', right: '25%',
      label: {
        show: true,
        position: 'right',
        fontSize: 12,
        fontWeight: 600,
        color: isDarkMode ? '#e6e6e6' : '#333',
        formatter: (params) => {
          const v = params.data?._real ?? params.data?.value;
          return `${params.name}\n${fmtTooltipVal(v)}`;
        },
      },
      lineStyle: { color: 'source', curveness: 0.5, opacity: isDarkMode ? 0.35 : 0.45 },
      itemStyle: { borderWidth: 1, borderColor: isDarkMode ? '#1f1f1f' : '#fff' },
      data: sankeyData.nodes,
      links: sankeyData.links,
    }],
  };

  const handleExportImg = () => {
    if (!chartRef.current) return;
    const instance = chartRef.current.getEchartsInstance();
    const url = instance.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: isDarkMode ? '#141414' : '#ffffff' });
    const link = document.createElement('a');
    link.download = `EnergyFlow_${new Date().toISOString().slice(0, 10)}.png`;
    link.href = url;
    link.click();
  };

  const getExportConfigs = () => {
    const exportColumns = [
      { header: 'Source Area', key: 'source', width: 30 },
      { header: 'Target Area', key: 'target', width: 30 },
      { header: 'Flow Value (kWh)', key: 'value', width: 25 },
    ];

    const formattedData = sankeyData.links.map(link => ({
      source: link.source || 'Unknown',
      target: link.target || 'Unknown',
      value: parseFloat(link._real ?? link.value ?? 0)
    }));

    return { exportColumns, formattedData };
  };

  const handleExportCsv = () => {
    const { exportColumns, formattedData } = getExportConfigs();
    exportToCsvUniversal(formattedData, exportColumns, 'EnergyFlow');
  };

  const handleExportExcel = () => {
    const { exportColumns, formattedData } = getExportConfigs();
    exportToExcelUniversal(formattedData, exportColumns, 'Flow Details', 'EnergyFlow');
  };

  const screenHeight = typeof window !== 'undefined' ? window.innerHeight - 250 : 600;
  const chartHeight = Math.max(screenHeight, sankeyData.nodes.length * 40);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <EnergyFilterCard
        dateRange={dateRange}
        onDateChange={setDateRange}
        onSearch={fetchSankeyData}
        loading={loading || !isAreaReady}
        showEnergyItem={false}
        showInterval={false}
        showTime={true}
      />

      <DashboardLoader isFirstLoad={isFirstLoad} isLoading={loading || !isAreaReady}>
        <Card
          title="Energy Flow Analysis"
          bordered={false}
          extra={
            <Space size={8} align="center">
              <AntTooltip title="Export as PNG">
                <Button
                  type="text" size="small"
                  icon={<Download size={16} />}
                  onClick={handleExportImg}
                  style={{ color: isDarkMode ? '#a6a6a6' : '#8c8c8c' }}
                  disabled={!isAreaReady}
                />
              </AntTooltip>

              <DashboardControls
                loading={loading || !isAreaReady}
                onRefresh={fetchSankeyData}
                onExportCSV={handleExportCsv}
                onExportExcel={handleExportExcel}
                isDarkMode={isDarkMode}
              />
            </Space>
          }
        >
          <div style={{ width: '100%' }}>
            {sankeyData.nodes.length > 0 ? (
              <ReactECharts
                ref={chartRef}
                notMerge
                option={sankeyOption}
                style={{ height: chartHeight }}
              />
            ) : (
              <div style={{ height: screenHeight, display: 'flex', justifyContent: 'center', alignItems: 'center', color: isDarkMode ? '#a6a6a6' : '#8c8c8c' }}>
                No energy flow data available for this period.
              </div>
            )}
          </div>
        </Card>
      </DashboardLoader>
    </div>
  );
}