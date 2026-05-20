// frontend-ems/src/pages/ecowatch/AnnualReportPage.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Card, DatePicker, Button, Space, Table, Typography, Dropdown, Select, message, Tag } from 'antd';
import { DownloadOutlined, FileExcelOutlined, FilePdfOutlined, FileTextOutlined, ApartmentOutlined } from '@ant-design/icons';
import { useOutletContext } from 'react-router-dom';
import axios from 'axios';
import dayjs from 'dayjs';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ENERGY_TOU_ENDPOINT, buildUrl, fetchAreaNodes } from './ecowatchApi';

const { Text } = Typography;
const { Option } = Select;

const getActiveTceFactor = (targetDateStr, factorsData) => {
  if (!factorsData || factorsData.length === 0) return 0.0001229;
  const targetDate = dayjs(targetDateStr);
  const activeRule = factorsData.find(rule => {
    const ruleDate = dayjs(rule.effective_from);
    return ruleDate.isBefore(targetDate) || ruleDate.isSame(targetDate, 'day');
  });
  return activeRule ? parseFloat(activeRule.tce_factor) : parseFloat(factorsData[factorsData.length - 1].tce_factor);
};

function resolveKwhFilters(checkedAreaNodes, allAreaNodes) {
  const nodeMap = {};
  (allAreaNodes || []).forEach((n) => { nodeMap[n.id] = n; });
  const isKwh = (n) => !n.unit || n.unit.toLowerCase() === 'kwh';

  function taggedDescendants(areaId) {
    const node = nodeMap[areaId];
    if (!node) return [];
    const tagged = [];
    if (node.device_id && node.payload_tag && isKwh(node)) {
      tagged.push({ device_id: node.device_id, payload_tag: node.payload_tag });
    }
    (allAreaNodes || [])
      .filter((n) => n.parent_id === areaId)
      .forEach((child) => tagged.push(...taggedDescendants(child.id)));
    return tagged;
  }

  if (!checkedAreaNodes || checkedAreaNodes.length === 0) {
    return (allAreaNodes || [])
      .filter((n) => n.device_id && n.payload_tag && isKwh(n))
      .map((n) => ({ device_id: n.device_id, payload_tag: n.payload_tag }));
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
      if (!seen.has(sig)) { seen.add(sig); result.push({ device_id: node.device_id, payload_tag: node.payload_tag }); }
    } else {
      const descendants = taggedDescendants(areaId);
      for (const d of descendants) {
        const sig = `${d.device_id}:${d.payload_tag}`;
        if (!seen.has(sig)) { seen.add(sig); result.push(d); }
      }
    }
  }
  return result;
}

export default function AnnualReport() {
  const { isDarkMode, checkedAreaNodes } = useOutletContext();

  const [selectedDate, setSelectedDate] = useState(dayjs());
  const [interval, setInterval] = useState('Month');
  const [tableData, setTableData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [areaNodes, setAreaNodes] = useState([]);
  const [activeAreaName, setActiveAreaName] = useState('Site (All Devices)');
  const [conversionFactors, setConversionFactors] = useState([]);

  useEffect(() => {
    fetchAreaNodes().then((nodes) => setAreaNodes(nodes));
    axios.get("/api/ecowatch-config/conversions")
      .then(res => setConversionFactors(res.data.data))
      .catch(() => { });
  }, []);

  const resolvedFilters = useMemo(() => resolveKwhFilters(checkedAreaNodes, areaNodes), [checkedAreaNodes, areaNodes]);

  useEffect(() => {
    if (areaNodes.length > 0) {
      if (!resolvedFilters || resolvedFilters.length === 0) {
        setActiveAreaName('Site (All Devices)');
      } else {
        setActiveAreaName(resolvedFilters.length > 1 ? `${resolvedFilters.length} Tags Selected` : 'Specific Area Selected');
      }
    }
  }, [resolvedFilters, areaNodes]);

  const columns = [
    { title: interval === 'Month' ? 'Month' : 'Date', dataIndex: 'period', key: 'period', align: 'center', width: 100 },
    { title: 'Actual usage (kWh)', dataIndex: 'actualStr', key: 'actualStr', align: 'right', render: v => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span> },
    { title: 'Equivalent (tce)', dataIndex: 'equivalentStr', key: 'equivalentStr', align: 'right', render: v => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span> },
    { title: 'Energy Cost (IDR)', dataIndex: 'costStr', key: 'costStr', align: 'right', render: v => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span> },
  ];

  const processRawData = useCallback((trendMap) => {
    let rows = [];
    if (interval === 'Month') {
      rows = Array.from({ length: 12 }, (_, i) => {
        const monthStr = String(i + 1).padStart(2, '0');
        const key = `${selectedDate.year()}-${monthStr}`;
        const data = trendMap[key] || { kwh: 0, cost: 0 };

        const tceFactor = getActiveTceFactor(`${key}-01`, conversionFactors);
        const equiv = data.kwh * tceFactor;

        return {
          key: String(i + 1), period: monthStr,
          actual: data.kwh, equivalent: equiv, cost: data.cost,
          actualStr: data.kwh.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          equivalentStr: equiv.toLocaleString('en-US', { minimumFractionDigits: 6, maximumFractionDigits: 6 }),
          costStr: new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(data.cost)
        };
      });
    } else {
      const daysInMonth = selectedDate.daysInMonth();
      rows = Array.from({ length: daysInMonth }, (_, i) => {
        const dayStr = String(i + 1).padStart(2, '0');
        const key = `${selectedDate.format('YYYY-MM')}-${dayStr}`;
        const data = trendMap[key] || { kwh: 0, cost: 0 };

        const tceFactor = getActiveTceFactor(key, conversionFactors);
        const equiv = data.kwh * tceFactor;

        return {
          key: String(i + 1), period: key,
          actual: data.kwh, equivalent: equiv, cost: data.cost,
          actualStr: data.kwh.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          equivalentStr: equiv.toLocaleString('en-US', { minimumFractionDigits: 6, maximumFractionDigits: 6 }),
          costStr: new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(data.cost)
        };
      });
    }
    setTableData(rows);
  }, [interval, selectedDate, conversionFactors]);

  const fetchAnnualData = useCallback(async () => {
    setLoading(true);
    try {
      const startStr = interval === 'Month' ? selectedDate.startOf('year').format('YYYY-MM-DD') : selectedDate.startOf('month').format('YYYY-MM-DD');
      const endStr = interval === 'Month' ? selectedDate.endOf('year').format('YYYY-MM-DD') : selectedDate.endOf('month').format('YYYY-MM-DD');

      const params = { interval, start: startStr, end: endStr };

      let responses;
      if (resolvedFilters.length === 0) {
        responses = [(await axios.get(buildUrl(ENERGY_TOU_ENDPOINT, params))).data];
      } else {
        responses = await Promise.all(
          resolvedFilters.map(({ device_id, payload_tag }) =>
            axios.get(buildUrl(ENERGY_TOU_ENDPOINT, { ...params, device_id, node: payload_tag?.split(':')?.[0] }))
              .then((r) => r.data).catch(() => null)
          )
        );
      }

      const trendMap = {};
      responses.filter(Boolean).forEach(data => {
        (data.trend || []).forEach(t => {
          if (!trendMap[t.timestamp]) trendMap[t.timestamp] = { kwh: 0, cost: 0 };
          trendMap[t.timestamp].kwh += (t.peak_kwh || 0) + (t.mid_kwh || 0) + (t.offpeak_kwh || 0);
          trendMap[t.timestamp].cost += (t.peak_cost || 0) + (t.mid_cost || 0) + (t.offpeak_cost || 0);
        });
      });

      processRawData(trendMap);
    } catch (err) {
      console.error('Annual report fetch error:', err);
      message.error('Failed to connect to server');
    } finally {
      setLoading(false);
    }
  }, [interval, selectedDate, resolvedFilters, processRawData]);

  useEffect(() => {
    if (areaNodes.length > 0) fetchAnnualData();
  }, [fetchAnnualData, areaNodes]);

  const totalActual = tableData.reduce((s, r) => s + r.actual, 0);
  const totalEquivalent = tableData.reduce((s, r) => s + r.equivalent, 0);
  const totalCost = tableData.reduce((s, r) => s + r.cost, 0);

  const totalRow = {
    key: 'total', period: 'Total',
    actual: totalActual, equivalent: totalEquivalent, cost: totalCost,
    actualStr: totalActual.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    equivalentStr: totalEquivalent.toLocaleString('en-US', { minimumFractionDigits: 6, maximumFractionDigits: 6 }),
    costStr: new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(totalCost)
  };

  const displayData = tableData.length > 0
    ? [...tableData, {
      ...totalRow,
      period: <Text strong>Total</Text>,
      actualStr: <Text strong style={{ fontVariantNumeric: 'tabular-nums' }}>{totalRow.actualStr}</Text>,
      equivalentStr: <Text strong style={{ fontVariantNumeric: 'tabular-nums' }}>{totalRow.equivalentStr}</Text>,
      costStr: <Text strong style={{ fontVariantNumeric: 'tabular-nums', color: '#cf1322' }}>{totalRow.costStr}</Text>,
    }]
    : [];

  const rawExportData = [...tableData, totalRow];
  const formattedDataForExport = rawExportData.map((row) => ({
    [interval === 'Month' ? 'Month' : 'Date']: String(row.period),
    'Actual usage (kWh)': row.actualStr,
    'Equivalent value (tce)': row.equivalentStr,
    'Energy Cost (IDR)': row.costStr,
  }));

  const handleDownloadExcel = () => {
    const ws = XLSX.utils.json_to_sheet(formattedDataForExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `Energy_Report_${selectedDate.format(interval === 'Month' ? 'YYYY' : 'YYYY_MM')}_${interval}.xlsx`);
  };

  const handleDownloadCSV = () => {
    const ws = XLSX.utils.json_to_sheet(formattedDataForExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `Energy_Report_${selectedDate.format(interval === 'Month' ? 'YYYY' : 'YYYY_MM')}_${interval}.csv`, { bookType: 'csv' });
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF('landscape');
    doc.setFontSize(16);
    doc.text(`Energy Report — ${selectedDate.format(interval === 'Month' ? 'YYYY' : 'MMMM YYYY')} (by ${interval}) - ${activeAreaName}`, 14, 20);
    const head = [[interval === 'Month' ? 'Month' : 'Date', 'Actual (kWh)', 'Equivalent (tce)', 'Energy Cost (IDR)']];
    const body = rawExportData.map((r) => [String(r.period), r.actualStr, r.equivalentStr, r.costStr]);
    autoTable(doc, { head, body, startY: 30, theme: 'striped', headStyles: { fillColor: [22, 119, 255] }, styles: { fontSize: 10 } });
    doc.save(`Energy_Report_${selectedDate.format(interval === 'Month' ? 'YYYY' : 'YYYY_MM')}_${interval}.pdf`);
  };

  const downloadMenu = {
    items: [
      { key: 'excel', label: 'Download Excel (.xlsx)', icon: <FileExcelOutlined style={{ color: '#52c41a' }} />, onClick: handleDownloadExcel },
      { key: 'csv', label: 'Download CSV (.csv)', icon: <FileTextOutlined style={{ color: '#1677ff' }} />, onClick: handleDownloadCSV },
      { key: 'pdf', label: 'Download PDF (.pdf)', icon: <FilePdfOutlined style={{ color: '#ff4d4f' }} />, onClick: handleDownloadPDF },
    ],
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: '100%' }}>
      <Card styles={{ body: { padding: '10px 16px' } }} variant="borderless">
        <Space wrap size="small">
          <span style={{ fontWeight: 500, color: isDarkMode ? '#ffffff' : '#595959' }}>
            {interval === 'Month' ? 'Year:' : 'Month:'}
          </span>
          <DatePicker
            picker={interval === 'Month' ? 'year' : 'month'}
            value={selectedDate}
            onChange={(date) => { if (date) setSelectedDate(date); }}
            allowClear={false}
            style={{ width: 120 }}
          />

          <span style={{ fontWeight: 500, marginLeft: 8, color: isDarkMode ? '#ffffff' : '#595959' }}>Interval:</span>
          <Select value={interval} onChange={setInterval} style={{ width: 120 }}>
            <Option value="Month">Monthly</Option>
            <Option value="Day">Daily</Option>
          </Select>

          <Button
            type="primary"
            onClick={fetchAnnualData}
            loading={loading}
            style={{ marginLeft: 8 }}
          >
            Search
          </Button>
        </Space>
      </Card>

      <Card
        title={
          <Space size={10} align="center">
            <span style={{ color: isDarkMode ? '#d9d9d9' : '#262626' }}>
              Report ({selectedDate.format(interval === 'Month' ? 'YYYY' : 'MMMM YYYY')})
            </span>
            <Tag icon={<ApartmentOutlined />} color={isDarkMode ? 'default' : 'blue'} style={{ border: isDarkMode ? '1px solid #303030' : undefined, background: isDarkMode ? '#1f1f1f' : undefined }}>
              {activeAreaName}
            </Tag>
          </Space>
        }
        variant="borderless"
        extra={
          <Dropdown menu={downloadMenu} placement="bottomRight" trigger={['click']}>
            <Button
              type="text"
              icon={<DownloadOutlined />}
              style={{ color: isDarkMode ? '#a6a6a6' : '#8c8c8c' }}
              title="Download Report"
            />
          </Dropdown>
        }
        styles={{ body: { padding: 0 } }}
        style={{ overflow: 'hidden' }}
      >
        <Table
          columns={columns}
          dataSource={displayData}
          bordered={false}
          size="middle"
          loading={loading}
          scroll={{ x: 'max-content', y: 'calc(100vh - 200px)' }}
          pagination={interval === 'Day' ? { defaultPageSize: 31, showSizeChanger: true, pageSizeOptions: ['31', '60', '100'], showTotal: (t) => `${t} records`, size: 'small' } : false}
        />
      </Card>
    </div>
  );
}