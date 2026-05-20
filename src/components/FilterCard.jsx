import React from 'react';
import { Card, Space, Select, DatePicker, Button } from 'antd';
import dayjs from 'dayjs';

const { Option } = Select;
const { RangePicker } = DatePicker;

export default function EnergyFilterCard({ 
  intervalValue, onIntervalChange, 
  intervalOptions = ['Year', 'Month', 'Day', 'Hour', 'Minute'],
  dateRange, onDateChange, 
  onSearch, onReset, loading,
  showEnergyItem = true,
  showInterval = true, 
  showTime = false,
  isAnnual = false,
  isSingleDate = false, 
  singlePickerMode = 'date',
  prependContent,
  appendContent
}) {
  const rangePresets = [
    { label: 'Today', value: [dayjs(), dayjs()] },
    { label: '7 Days Ago', value: [dayjs().subtract(7, 'd'), dayjs()] },
    { label: '30 Days Ago', value: [dayjs().subtract(30, 'd'), dayjs()] },
    { label: 'This Month', value: [dayjs().startOf('month'), dayjs().endOf('month')] },
  ];

  return (
    <Card styles={{ body: { padding: "10px 24px", overflowX: "auto" } }}>
      <Space size="middle" wrap> 
        
        {prependContent}

        {showEnergyItem && (
          <Space size="small">
            <span style={{ fontWeight: 500 }}>Energy item:</span>
            <Select defaultValue="Electricity" style={{ width: 120 }}>
              <Option value="Electricity">Electricity</Option>
            </Select>
          </Space>
        )}

        {showInterval && (
          <Space size="small">
            <span style={{ fontWeight: 500 }}>Interval:</span>
            <Select value={intervalValue} onChange={onIntervalChange} style={{ width: 100 }}>
              {intervalOptions.map(opt => (
                <Option key={opt} value={opt}>{opt}</Option>
              ))}
            </Select>
          </Space>
        )}

        <Space size="small">
          <span style={{ fontWeight: 500 }}>Time:</span>
          {isSingleDate ? (
            <DatePicker picker={singlePickerMode} value={dateRange} onChange={onDateChange} allowClear={false} style={{ width: 160 }} showTime={showTime} format={showTime ? "YYYY-MM-DD HH:mm" : "YYYY-MM-DD"}/>
          ) : isAnnual ? (
            <DatePicker picker="year" value={dateRange} onChange={onDateChange} allowClear={false} />
          ) : (
            <RangePicker value={dateRange} presets={rangePresets} onChange={onDateChange} allowClear={false} showTime={showTime} format={showTime ? "YYYY-MM-DD HH:mm" : "YYYY-MM-DD"} />
          )}
        </Space>

        <Space size="small">
          <Button type="primary" onClick={onSearch} loading={loading}>Search</Button>
          {onReset && <Button onClick={onReset}>Reset</Button>}
        </Space>

        {appendContent}

      </Space>
    </Card>
  );
}