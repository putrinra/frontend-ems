// frontend-ems/src/components/ChartControl.jsx
import React from 'react';
import { Space, Segmented, ConfigProvider } from 'antd';
import { BarChart2, LineChart } from 'lucide-react';

export default function ChartControls({
  isDarkMode,
  comparisonValue,
  onComparisonChange,
  comparisonOptions = ['Target energy', 'YoY', 'MoM'],
  chartType,
  onChartTypeChange,
  showChartType = true,
  intervalValue
}) {

  const controlTheme = {
    components: {
      Segmented: {
        itemSelectedBg: isDarkMode ? '#112a45' : '#e6f4ff',
        itemSelectedColor: isDarkMode ? '#69c0ff' : '#1677ff',
        itemColor: isDarkMode ? '#a6a6a6' : '#8c8c8c',
        trackBg: isDarkMode ? '#141414' : '#ffffff',
        trackPadding: 2,
      },
    },
  };

  const activeOptions = ['Hour', 'Minute'].includes(intervalValue)
    ? comparisonOptions.filter(opt => opt !== 'YoY' && opt !== 'MoM')
    : comparisonOptions;

  return (
    <ConfigProvider theme={controlTheme}>
      <Space size="middle" align="center">

        {activeOptions && activeOptions.length > 0 && (
          <Segmented
            options={activeOptions}
            value={comparisonValue}
            onChange={onComparisonChange}
            style={{ border: isDarkMode ? '1px solid #303030' : '1px solid #d9d9d9' }}
          />
        )}

        {showChartType && (
          <Segmented
            options={[
              { 
                value: 'line', 
                icon: (
                  <span title="Line Chart">
                    <LineChart size={18} style={{ verticalAlign: 'middle', marginTop: 4 }} />
                  </span>
                ) 
              },
              { 
                value: 'bar', 
                icon: (
                  <span title="Bar Chart">
                    <BarChart2 size={18} style={{ verticalAlign: 'middle', marginTop: 4 }} />
                  </span>
                ) 
              }
            ]}
            value={chartType}
            onChange={onChartTypeChange}
            style={{ backgroundColor: 'transparent' }}
          />
        )}

      </Space>
    </ConfigProvider>
  );
}