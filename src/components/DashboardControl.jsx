import React from 'react';
import { Space, Button, Dropdown } from 'antd';
import { 
  SyncOutlined, 
  DownloadOutlined, 
  FileExcelOutlined, 
  FileTextOutlined, 
  FilePdfOutlined 
} from '@ant-design/icons';

export default function DashboardControls({ 
  loading, 
  onRefresh, 
  onExportCSV, 
  onExportExcel, 
  onExportPDF,
  isDarkMode 
}) {
  
  const exportMenu = {
    items: [
      { 
        key: 'excel', 
        label: 'Download Excel (.xlsx)', 
        icon: <FileExcelOutlined style={{ color: '#52c41a' }} />, 
        onClick: onExportExcel 
      },
      { 
        key: 'csv', 
        label: 'Download CSV (.csv)', 
        icon: <FileTextOutlined style={{ color: '#1677ff' }} />, 
        onClick: onExportCSV 
      }
    ]
  };

  if (onExportPDF) {
    exportMenu.items.push({
      key: 'pdf',
      label: 'Download PDF (.pdf)',
      icon: <FilePdfOutlined style={{ color: '#ff4d4f' }} />,
      onClick: onExportPDF
    });
  }

  return (
    <Space size="small">
      <Button 
        type="text" 
        icon={<SyncOutlined />} 
        loading={loading} 
        onClick={onRefresh} 
        style={{ color: isDarkMode ? '#a6a6a6' : '#8c8c8c' }} 
        title="Refresh Data" 
      />
      <Dropdown menu={exportMenu} placement="bottomRight" trigger={['click']}>
        <Button 
          type="text" 
          icon={<DownloadOutlined />} 
          style={{ color: isDarkMode ? '#a6a6a6' : '#8c8c8c' }} 
          title="Download Data" 
        />
      </Dropdown>
    </Space>
  );
}