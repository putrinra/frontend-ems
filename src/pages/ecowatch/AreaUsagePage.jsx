import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Card, Space, message } from "antd";
import ReactECharts from "echarts-for-react";
import * as echarts from "echarts";
import { useOutletContext } from "react-router-dom";
import axios from "axios";
import dayjs from "dayjs";

import { ENERGY_BY_AREA_ENDPOINT, AREA_CONFIG_TARGETS_ENDPOINT, buildUrl } from "./ecowatchApi";
import EnergyFilterCard from "../../components/FilterCard";
import ChartControls from "../../components/ChartControl";
import DashboardControls from "../../components/DashboardControl";
import DashboardLoader from "../../components/DashboardLoader";
import { exportToExcelUniversal, exportToCsvUniversal } from "../../utils/fileExport";

const COLORS = ["#1677ff", "#52c41a", "#faad14", "#fa8c16", "#13c2c2", "#722ed1"];

function resolveTaggedNodes(checkedAreaNodes, allAreaNodes) {
  const allNodes = allAreaNodes || [];

  if (!checkedAreaNodes || checkedAreaNodes.length === 0) {
    return allNodes
      .filter((n) => n.device_id && n.payload_tag)
      .map((n) => ({ node_id: n.id, label: n.name }));
  }

  const nodeMap = {};
  (allAreaNodes || []).forEach((n) => { nodeMap[n.id] = n; });

  function taggedDescendants(areaId) {
    const node = nodeMap[areaId];
    if (!node) return [];
    const tagged = [];
    if (node.device_id && node.payload_tag) {
      tagged.push({ node_id: node.id, label: node.name });
    }
    (allAreaNodes || [])
      .filter((n) => n.parent_id === areaId)
      .forEach((child) => tagged.push(...taggedDescendants(child.id)));
    return tagged;
  }

  const result = [];
  const seen = new Set();

  for (const n of checkedAreaNodes) {
    if (!n.key?.startsWith("area:")) continue;
    const areaId = n.area_id || parseInt(n.key.slice(5), 10);
    const node = nodeMap[areaId];
    if (!node) continue;

    if (node.device_id && node.payload_tag) {
      if (!seen.has(areaId)) {
        seen.add(areaId);
        result.push({ node_id: areaId, label: node.name });
      }
    } else {
      const descendants = taggedDescendants(areaId);
      if (descendants.length === 0) continue;
      if (descendants.length === 1) {
        if (!seen.has(areaId)) {
          seen.add(areaId);
          result.push({ node_id: descendants[0].node_id, label: node.name });
        }
      } else {
        for (const d of descendants) {
          if (!seen.has(d.node_id)) {
            seen.add(d.node_id);
            result.push(d);
          }
        }
      }
    }
  }

  return result;
}

async function fetchAreaDelta(resolvedNodes, interval, start, end) {
  if (resolvedNodes.length === 0) return [];

  const results = await Promise.all(
    resolvedNodes.map(({ node_id, label }) =>
      axios
        .get(buildUrl(ENERGY_BY_AREA_ENDPOINT, { node_id, interval, start, end }))
        .then((r) => {
          const rows = Array.isArray(r.data) ? r.data : [];
          return rows.map((row) => ({ ...row, area_name: label }));
        })
        .catch(() => []),
    ),
  );

  const merged = {};
  for (const row of results.flat()) {
    const key = `${row.area_name}|${row.timestamp}`;
    if (merged[key]) {
      merged[key].value_kwh += row.value_kwh;
    } else {
      merged[key] = { ...row };
    }
  }
  return Object.values(merged);
}

function targetToBucketValue(target, intervalWaktu, rangeStart) {
  const kwh = parseFloat(target.target_kwh);
  switch (intervalWaktu) {
    case "Year": return target.period === "yearly" ? kwh : target.period === "monthly" ? kwh * 12 : kwh * 365;
    case "Month": return target.period === "monthly" ? kwh : target.period === "yearly" ? kwh / 12 : kwh * rangeStart.daysInMonth();
    case "Day": return target.period === "daily" ? kwh : target.period === "monthly" ? kwh / rangeStart.daysInMonth() : kwh / 365;
    case "Hour": return target.period === "daily" ? kwh / 24 : target.period === "monthly" ? kwh / rangeStart.daysInMonth() / 24 : kwh / 365 / 24;
    case "Minute": return target.period === "daily" ? kwh / 1440 : target.period === "monthly" ? kwh / rangeStart.daysInMonth() / 1440 : kwh / 365 / 1440;
    default: return target.period === "daily" ? kwh : target.period === "monthly" ? kwh / 30 : kwh / 365;
  }
}

function filterTopLevelIds(checkedAreaIds, allAreaNodes) {
  if (checkedAreaIds.length <= 1) return checkedAreaIds;
  const idSet = new Set(checkedAreaIds);
  const nodeMap = {};
  (allAreaNodes || []).forEach((n) => { nodeMap[n.id] = n; });

  return checkedAreaIds.filter((id) => {
    let cur = nodeMap[id];
    while (cur?.parent_id != null) {
      if (idSet.has(cur.parent_id)) return false;
      cur = nodeMap[cur.parent_id];
    }
    return true;
  });
}

function resolveTargetValue(allTargets, checkedAreaIds, intervalWaktu, dateRange, allAreaNodes) {
  if (!allTargets || allTargets.length === 0) return null;

  const rangeStart = dateRange[0];
  const isoStart = rangeStart.format("YYYY-MM-DD");

  const effective = allTargets.filter(
    (t) => !t.effective_from || t.effective_from <= isoStart,
  );
  if (effective.length === 0) return null;

  const sorted = [...effective].sort(
    (a, b) => (b.effective_from || "").localeCompare(a.effective_from || ""),
  );

  const siteWide = sorted.find((t) => t.area_node_id === null);

  if (checkedAreaIds.length === 0) {
    return siteWide ? targetToBucketValue(siteWide, intervalWaktu, rangeStart) : null;
  }

  const topIds = filterTopLevelIds(checkedAreaIds, allAreaNodes);

  const specificTargets = topIds
    .map((id) => sorted.find((t) => t.area_node_id === id))
    .filter(Boolean);

  if (specificTargets.length > 0) {
    return specificTargets.reduce(
      (sum, t) => sum + targetToBucketValue(t, intervalWaktu, rangeStart),
      0,
    );
  }

  return siteWide ? targetToBucketValue(siteWide, intervalWaktu, rangeStart) : null;
}

function buildComparisonRange(dateRange, comparisonMode, fmt) {
  const shift = comparisonMode === "YoY" ? "year" : "month";
  return [
    dateRange[0].subtract(1, shift).format(fmt),
    dateRange[1].subtract(1, shift).format(fmt),
  ];
}

export default function AreaUsagePage() {
  const { isDarkMode, checkedAreaNodes } = useOutletContext();

  const [intervalWaktu, setIntervalWaktu] = useState("Day");
  const [dateRange, setDateRange] = useState(() => {
    const s = sessionStorage.getItem("savedAreaUsageStart");
    const e = sessionStorage.getItem("savedAreaUsageEnd");
    if (s && e) return [dayjs(s), dayjs(e)];
    return [dayjs().subtract(1, "month"), dayjs()];
  });

  const [loading, setLoading] = useState(true);
  const [isFirstLoad, setIsFirstLoad] = useState(true);

  const [chartData, setChartData] = useState([]);
  const [compChartData, setCompChartData] = useState([]);
  const [allTargets, setAllTargets] = useState([]);
  const [allAreaNodes, setAllAreaNodes] = useState([]);
  const [chartType, setChartType] = useState("bar");
  const [comparisonMode, setComparisonMode] = useState("Target energy");

  const resolvedNodes = useMemo(
    () => resolveTaggedNodes(checkedAreaNodes, allAreaNodes),
    [checkedAreaNodes, allAreaNodes],
  );

  const checkedAreaIds = useMemo(() => {
    if (!checkedAreaNodes) return [];
    return checkedAreaNodes
      .filter((n) => n.key?.startsWith("area:"))
      .map((n) => n.area_id || parseInt(n.key.slice(5), 10));
  }, [checkedAreaNodes]);

  useEffect(() => {
    if (["Hour", "Minute"].includes(intervalWaktu) && comparisonMode !== "Target energy") {
      setComparisonMode("Target energy");
    }
  }, [intervalWaktu, comparisonMode]);

  useEffect(() => {
    axios
      .get(AREA_CONFIG_TARGETS_ENDPOINT)
      .then((r) => setAllTargets(r.data?.data || []))
      .catch(() => setAllTargets([]));

    import("./ecowatchApi").then(({ fetchAreaNodes }) => {
      fetchAreaNodes().then((nodes) => {
        setAllAreaNodes(nodes);
        if (!nodes || nodes.length === 0) {
          setLoading(false);
          setIsFirstLoad(false);
        }
      }).catch(() => {
        setLoading(false);
        setIsFirstLoad(false);
      });
    });
  }, []);

  const fetchData = useCallback(async () => {
    if (!dateRange || dateRange.length !== 2) {
      setLoading(false);
      setIsFirstLoad(false);
      return;
    }
    setLoading(true);
    try {
      const getDateFmt = () => {
        if (intervalWaktu === "Minute" || intervalWaktu === "Hour") return "YYYY-MM-DD HH:mm";
        return "YYYY-MM-DD";
      };
      const fmt = getDateFmt();
      const startDate = dateRange[0].format(fmt);
      const endDate = dateRange[1].format(fmt);

      sessionStorage.setItem("savedAreaUsageStart", startDate);
      sessionStorage.setItem("savedAreaUsageEnd", endDate);
      sessionStorage.setItem("savedInterval", intervalWaktu);

      const dataArray = await fetchAreaDelta(resolvedNodes, intervalWaktu, startDate, endDate);
      setChartData(dataArray);

      if (comparisonMode !== "Target energy" && !["Hour", "Minute"].includes(intervalWaktu)) {
        const [compStart, compEnd] = buildComparisonRange(dateRange, comparisonMode, fmt);
        const compArray = await fetchAreaDelta(resolvedNodes, intervalWaktu, compStart, compEnd);
        setCompChartData(compArray);
      } else {
        setCompChartData([]);
      }
    } catch (err) {
      console.error("Area usage fetch error:", err);
      message.error("Failed to fetch data from server");
    } finally {
      setLoading(false);
      setIsFirstLoad(false);
    }
  }, [dateRange, intervalWaktu, comparisonMode, resolvedNodes]);

  useEffect(() => {
    if (allAreaNodes.length > 0) {
      fetchData();
    }
  }, [allAreaNodes, checkedAreaNodes, comparisonMode]);

  const exportColumns = [
    { header: "Timestamp", key: "timestamp", width: 25 },
    { header: "Area", key: "area", width: 30 },
    { header: "Usage (kWh)", key: "value", width: 20 },
  ];

  const getFormattedData = () => {
    return chartData.map((d) => ({
      timestamp: d.timestamp,
      area: d.area_name || d.tag_name || d.device_id,
      value: parseFloat(d.value_kwh) || 0,
    }));
  };

  const handleExportCsv = () => {
    exportToCsvUniversal(getFormattedData(), exportColumns, "AreaUsage");
  };

  const handleExportExcel = () => {
    exportToExcelUniversal(getFormattedData(), exportColumns, "Energy Usage", "AreaUsage");
  };

  const areaUsageOption = useMemo(() => {
    if (!chartData.length) {
      return {
        backgroundColor: "transparent",
        tooltip: { trigger: "axis" },
        title: {
          text: "No data available for selected area / date range",
          left: "center", top: "center",
          textStyle: { color: isDarkMode ? "#d9d9d9" : "#888", fontWeight: "normal", fontSize: 14 },
        },
        series: [],
      };
    }

    const labelKey = (item) => item.area_name || item.tag_name || item.node || item.device_id;
    const xAxisData = [...new Set(chartData.map((d) => d.timestamp))].sort();

    const dataMap = {};
    chartData.forEach((d) => {
      const label = labelKey(d);
      if (!dataMap[label]) dataMap[label] = {};
      dataMap[label][d.timestamp] = (dataMap[label][d.timestamp] || 0) + d.value_kwh;
    });

    const compDataByLabel = {};
    const isComparisonMode = comparisonMode === "YoY" || comparisonMode === "MoM";

    if (isComparisonMode && !["Hour", "Minute"].includes(intervalWaktu)) {
      Object.keys(dataMap).forEach(label => {
        compDataByLabel[label] = {};
      });

      const getFormat = (iv) => {
        if (iv === "Year") return "YYYY";
        if (iv === "Month") return "YYYY-MM";
        if (iv === "Hour") return "YYYY-MM-DD HH:00";
        if (iv === "Minute") return "YYYY-MM-DD HH:mm";
        return "YYYY-MM-DD";
      };
      const shift = comparisonMode === "YoY" ? "year" : "month";
      const tsFormat = getFormat(intervalWaktu);

      compChartData.forEach((d) => {
        const label = labelKey(d);
        if (!compDataByLabel[label]) compDataByLabel[label] = {};

        const alignedTs = dayjs(d.timestamp).add(1, shift).format(tsFormat);
        compDataByLabel[label][alignedTs] = (compDataByLabel[label][alignedTs] || 0) + d.value_kwh;
      });

      Object.keys(compDataByLabel).forEach((label) => {
        const buckets = compDataByLabel[label];
        compDataByLabel[label] = xAxisData.map((ts) => buckets[ts] ?? 0);
      });
    }

    const targetKwhPerBucket =
      comparisonMode === "Target energy"
        ? resolveTargetValue(allTargets, checkedAreaIds, intervalWaktu, dateRange, allAreaNodes)
        : null;

    const series = [];
    Object.entries(dataMap).forEach(([label, buckets], idx) => {
      const hexColor = COLORS[idx % COLORS.length];

      series.push({
        name: label,
        type: chartType,
        stack: chartType === "bar" ? "Total" : undefined,
        emphasis: { focus: "series" },
        smooth: false,
        itemStyle: { color: hexColor },
        lineStyle: { width: 2 },
        areaStyle: chartType === "line"
          ? {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: hexColor + "4D" },
              { offset: 1, color: hexColor + "05" },
            ]),
          }
          : undefined,
        symbol: chartType === "line" ? "emptyCircle" : undefined,
        symbolSize: chartType === "line" ? 6 : undefined,
        data: xAxisData.map((ts) => buckets[ts] ?? 0),
      });

      if (isComparisonMode && compDataByLabel[label]) {
        series.push({
          name: `${label} (${comparisonMode})`,
          type: chartType,
          stack: chartType === "bar" ? "CompTotal" : undefined,
          smooth: true,
          lineStyle: { type: "dashed", width: 2 },
          itemStyle: { color: hexColor, opacity: 0.5 },
          data: compDataByLabel[label],
         });
      }
    });

    if (targetKwhPerBucket != null) {
      series.push({
        name: "Target",
        type: "line",
        smooth: false,
        symbol: "none",
        lineStyle: { type: "dashed", width: 2, color: "#ff4d4f" },
        itemStyle: { color: "#ff4d4f" },
        data: xAxisData.map(() => parseFloat(targetKwhPerBucket.toFixed(4))),
        z: 10,
      });
    }

    return {
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: isDarkMode ? "#1f1f1f" : "#ffffff",
        borderColor: isDarkMode ? "#434343" : "#e8e8e8",
        textStyle: { color: isDarkMode ? "#d9d9d9" : "#595959" },
        formatter: function (params) {
          let html = `<div style="font-weight:600;font-size:14px;margin-bottom:10px;">${params[0].axisValue}</div>`;

          let totalCurrent = 0;
          let totalComp = 0;
          let hasComp = false;

          let currentRows = "";
          let compRows = "";
          let targetRow = "";

          params.forEach(p => {
            const val = p.value || 0;
            const marker = p.marker;
            const formattedVal = val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            const rowHtml = `<div style="display:flex;justify-content:space-between;gap:24px;font-size:13px;margin-bottom:4px;">
                               <span>${marker} ${p.seriesName}</span>
                               <span style="font-weight:500;">${formattedVal} kWh</span>
                             </div>`;

            if (p.seriesName === "Target") {
              targetRow = rowHtml;
            } else if (p.seriesName.includes("(YoY)") || p.seriesName.includes("(MoM)")) {
              compRows += rowHtml;
              totalComp += val;
              hasComp = true;
            } else {
              currentRows += rowHtml;
              totalCurrent += val;
            }
          });

          if (currentRows) {
            html += currentRows;
          }
          if (compRows) {
            html += `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed ${isDarkMode ? '#434343' : '#ccc'};">${compRows}</div>`;
          }
          if (targetRow) {
            html += `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed ${isDarkMode ? '#434343' : '#ccc'};">${targetRow}</div>`;
          }

          html += `<div style="margin-top:10px;padding-top:10px;border-top:1px solid ${isDarkMode ? '#434343' : '#aaa'};">`;
          html += `<div style="display:flex;justify-content:space-between;gap:24px;font-size:13px;font-weight:bold;">
                     <span>Total Current Usage</span>
                     <span>${totalCurrent.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kWh</span>
                   </div>`;

          if (hasComp) {
            html += `<div style="display:flex;justify-content:space-between;gap:24px;font-size:13px;font-weight:bold;color:${isDarkMode ? '#a6a6a6' : '#888'};margin-top:4px;">
                       <span>Total ${comparisonMode} Usage</span>
                       <span>${totalComp.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kWh</span>
                     </div>`;
          }
          html += `</div>`;

          return html;
        }
      },
      legend: { bottom: 0, type: "scroll", textStyle: { color: isDarkMode ? "#d9d9d9" : "#595959" } },
      grid: { top: "10%", left: "3%", right: "4%", bottom: "70px", containLabel: true },
      dataZoom: [{ type: "slider", bottom: 30, height: 15, textStyle: { color: isDarkMode ? '#ffffff' : '#595959' } }, { type: "inside" }],
      xAxis: {
        type: "category",
        data: xAxisData,
        axisLabel: {
          color: isDarkMode ? "#d9d9d9" : "#595959",
          rotate: xAxisData.length > 20 ? 30 : 0,
        },
      },
      yAxis: {
        type: "value",
        name: "kWh",
        nameTextStyle: { color: isDarkMode ? "#d9d9d9" : "#595959" },
        axisLabel: { color: isDarkMode ? "#d9d9d9" : "#595959" },
        splitLine: { lineStyle: { color: isDarkMode ? "#303030" : "#e8e8e8", type: "dashed" } },
      },
      series,
    };
  }, [
    chartData, compChartData, isDarkMode, chartType, comparisonMode,
    allTargets, checkedAreaIds, intervalWaktu, dateRange, allAreaNodes,
  ]);

  return (
    <div className="area-usage-container">
      <style>{`
        .ems-controls-flex-container > *:first-child {
          display: contents !important;
        }
      `}</style>

      <EnergyFilterCard
        intervalValue={intervalWaktu}
        onIntervalChange={setIntervalWaktu}
        dateRange={dateRange}
        onDateChange={setDateRange}
        onSearch={fetchData}
        loading={loading}
        showEnergyItem={false}
        showTime={true}
      />

      <Card
        variant="borderless"
        className="full-width-card"
        style={{ marginTop: 10, flex: 1 }}
      >
        <div style={{ 
          display: "flex", 
          justifyContent: "space-between", 
          alignItems: "center", 
          flexWrap: "wrap", 
          gap: "16px", 
          marginBottom: "20px", 
          width: "100%" 
        }}>
          
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", paddingTop: 4 }}>
            <span style={{ fontSize: 16, fontWeight: 500 }}>Area Usage</span>
            <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 400, color: "#8c8c8c" }}>
              — Calculated energy per period
            </span>
          </div>

          <div className="ems-controls-flex-container" style={{ 
            display: "flex", 
            flexWrap: "wrap", 
            alignItems: "center", 
            gap: "12px" 
          }}>
            <ChartControls
              isDarkMode={isDarkMode}
              comparisonValue={comparisonMode}
              onComparisonChange={setComparisonMode}
              chartType={chartType}
              onChartTypeChange={setChartType}
              intervalValue={intervalWaktu}
            />
            <DashboardControls
              loading={loading}
              onRefresh={fetchData}
              onExportCSV={handleExportCsv}
              onExportExcel={handleExportExcel}
              isDarkMode={isDarkMode}
            />
          </div>

        </div>

        <DashboardLoader isFirstLoad={isFirstLoad} isLoading={loading}>
          <ReactECharts
            notMerge={true}
            option={areaUsageOption}
            lazyUpdate
            style={{ height: "calc(100vh - 260px)", minHeight: 400, width: "100%" }}
          />
        </DashboardLoader>
      </Card>
    </div>
  );
}