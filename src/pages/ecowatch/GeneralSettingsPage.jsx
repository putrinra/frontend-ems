// frontend-ems/src/pages/ecowatch/GeneralSettingsPage.jsx
import React from 'react';
import { Tabs } from 'antd';
import { useOutletContext } from 'react-router-dom';
import TouConfigTab from './settings-tabs/ToUConfig';
import TargetConfigTab from './settings-tabs/TargetConfig';
import AlarmConfigTab from './settings-tabs/AlarmConfig';
import ConversionFactorTab from './settings-tabs/ConversionConfig';

export default function GeneralSettingsPage() {
    const { isDarkMode } = useOutletContext();

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Tabs
                defaultActiveKey="tou"
                style={{
                    backgroundColor: isDarkMode ? '#1f1f1f' : '#ffffff',
                    borderRadius: 8,
                    border: isDarkMode ? '1px solid #303030' : '1px solid #f0f0f0',
                    padding: 0,
                }}
                tabBarStyle={{
                    margin: 0,
                    paddingLeft: 24,
                    backgroundColor: isDarkMode ? '#1f1f1f' : '#ffffff',
                    borderBottom: isDarkMode ? '1px solid #303030' : '1px solid #f0f0f0',
                    borderRadius: '8px 8px 0 0',
                }}
                contentStyle={{
                    padding: 0,
                    backgroundColor: 'transparent',
                }}
                items={[
                    {
                        key: 'tou',
                        label: 'ToU Config',
                        children: <TouConfigTab isDarkMode={isDarkMode} />
                    },
                    {
                        key: 'targets',
                        label: 'Usage Targets Config',
                        children: <TargetConfigTab isDarkMode={isDarkMode} />
                    },
                    {
                        key: 'alarms',
                        label: 'Alarm Config',
                        children: <AlarmConfigTab isDarkMode={isDarkMode} />
                    },
                    {
                        key: 'conversion',
                        label: 'Conversion Factor Config',
                        children: <ConversionFactorTab isDarkMode={isDarkMode} />
                    }
                ]}
            />
        </div>
    );
}