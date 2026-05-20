import React from 'react';
import { Card, Statistic } from 'antd';

export default function SummaryCard({ title, value, prefixIcon, suffix, color, isDarkMode }) {
  return (
    <Card bordered={false} style={{ backgroundColor: isDarkMode ? '#141414' : '#ffffff' }}>
      <Statistic 
        title={title} 
        value={value} 
        precision={2} 
        suffix={suffix} 
        valueStyle={{ color: color, fontWeight: 'bold' }}
        prefix={prefixIcon}
      />
    </Card>
  );
}