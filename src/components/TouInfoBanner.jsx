import React from 'react';
import { Card, Tooltip, Typography } from 'antd';
import { Info } from 'lucide-react';

const { Text } = Typography;

export default function TouInfoBanner({ touConfig, isDarkMode, isWide }) {
  const formatFullCurrency = (val) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
  };

  const tz = touConfig?.timezone_offset ?? 7;
  const fmt = (v) => `${formatFullCurrency(v)}/kWh`;

  const buildTimeLabel = (start, end) => {
    if (!touConfig) return '—';
    return `${start}:00–${end}:00 (UTC+${tz})`;
  };

  const TOU_ZONES = [
    {
      key: 'peak', label: 'On-peak', color: '#faad14',
      time: buildTimeLabel(touConfig?.peak_start_hour, touConfig?.peak_end_hour),
      tariff: touConfig?.tariff_peak ?? 1699.53,
    },
    {
      key: 'mid', label: 'Mid-peak', color: '#1677ff',
      time: buildTimeLabel(touConfig?.mid_start_hour, touConfig?.mid_end_hour),
      tariff: touConfig?.tariff_mid ?? 1444.7,
    },
    {
      key: 'offpeak', label: 'Off-peak', color: '#52c41a',
      time: `Other hours (UTC+${tz})`,
      tariff: touConfig?.tariff_offpeak ?? 1039.0,
    },
  ];

  return (
    <Card
      size="small" bordered={false}
      style={{ 
        backgroundColor: isDarkMode ? '#141414' : '#f8fafc', 
        border: isDarkMode ? '1px solid #303030' : '1px solid #e2e8f0', 
        borderRadius: 8 
      }}
      styles={{ body: { padding: '10px 16px' } }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: isDarkMode ? '#d9d9d9' : '#475569' }}>
          <Info size={16} />
          <span style={{ fontSize: 13 }}>Tariff Info:</span>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {TOU_ZONES.map((z) => (
            <Tooltip key={z.key} title={z.time}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '4px 12px', borderRadius: 6,
                background: isDarkMode ? '#1f1f1f' : '#ffffff',
                border: isDarkMode ? '1px solid #303030' : '1px solid #cbd5e1',
                cursor: 'default'
              }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: z.color, flexShrink: 0 }} />
                <Text style={{ fontSize: 13, color: isDarkMode ? '#d9d9d9' : '#595959' }}>
                  <span style={{ fontWeight: 600, color: z.color }}>{z.label}:</span> {fmt(z.tariff)}
                </Text>
              </div>
            </Tooltip>
          ))}
        </div>
      </div>
    </Card>
  );
}