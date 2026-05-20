import React from 'react';
import { Card, Spin } from 'antd';

export default function DashboardLoader({ 
    isFirstLoad = false, 
    isLoading = false,
    children 
}) {
    if (isFirstLoad) {
        return (
            <Card bordered={false} style={{ minHeight: 400, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                <Spin size="medium"/>
            </Card>
            );
        }
        return (
            <Spin spinning={isLoading}>
            {children}
            </Spin>
        );
}