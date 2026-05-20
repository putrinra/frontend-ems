// frontend-ems/src/pages/ecowatch/settings-tabs/ConversionConfig.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { Card, Form, Button, DatePicker, InputNumber, Row, Col, message, Table, Input, Select } from 'antd';
import { SaveOutlined } from '@ant-design/icons';
import axios from 'axios';
import { AREA_CONFIG_CONVERSIONS_ENDPOINT } from '../ecowatchApi';

const { Option } = Select;

export default function ConversionFactorTab() {
    const [conversionForm] = Form.useForm();
    const [historyData, setHistoryData] = useState([]);
    const [loading, setLoading] = useState(false);

    const fetchHistory = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(AREA_CONFIG_CONVERSIONS_ENDPOINT);
            setHistoryData(res.data.data || []);
        } catch (err) {
            console.error("Error fetching history:", err);
            message.error('Failed to load conversion history');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchHistory();
    }, [fetchHistory]);

    const handleSave = async () => {
        try {
            const values = await conversionForm.validateFields();
            const payload = {
                energy_type: values.energy_type,
                tce_factor: values.tce_factor,
                effective_from: values.effective_from.format('YYYY-MM-DD'),
                notes: values.notes
            };

            await axios.post(AREA_CONFIG_CONVERSIONS_ENDPOINT, payload);
            message.success('Conversion Factor saved successfully');

            conversionForm.resetFields(['effective_from', 'tce_factor', 'notes']);
            fetchHistory();
        } catch (err) {
            console.error("Error saving conversion:", err);
            message.error('Failed to save configuration');
        }
    };

    const columns = [
        { title: 'Energy Type', dataIndex: 'energy_type', key: 'energy_type', width: 120, render: (text) => <span style={{ textTransform: 'capitalize' }}>{text}</span> },
        { title: 'Effective Date', dataIndex: 'effective_from', key: 'effective_from', width: 130 },
        { title: 'TCE Factor (tce/unit)', dataIndex: 'tce_factor', key: 'tce_factor', width: 160 },
        { title: 'Notes', dataIndex: 'notes', key: 'notes' },
        { title: 'Updated By', dataIndex: 'updated_by', key: 'updated_by', width: 120 },
    ];

    return (
        <Card title="Conversion Factor Configuration" bordered={false} style={{ borderRadius: '0 0 8px 8px' }}>
            <Form
                form={conversionForm}
                layout="vertical"
                style={{ marginBottom: 24 }}
                initialValues={{ energy_type: 'electricity' }}
            >
                <Row gutter={16} align="bottom">
                    <Col xs={24} md={4}>
                        <Form.Item name="energy_type" label="Energy Type" rules={[{ required: true }]}>
                            <Select>
                                <Option value="electricity">Electricity (kWh)</Option>
                            </Select>
                        </Form.Item>
                    </Col>
                    <Col xs={24} md={4}>
                        <Form.Item name="effective_from" label="Effective Start Date" rules={[{ required: true }]}>
                            <DatePicker style={{ width: '100%' }} />
                        </Form.Item>
                    </Col>
                    <Col xs={24} md={4}>
                        <Form.Item name="tce_factor" label="New TCE Factor" rules={[{ required: true }]}>
                            <InputNumber style={{ width: '100%' }} step={0.0000001} precision={7} />
                        </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                        <Form.Item name="notes" label="Reason/Notes">
                            <Input placeholder="e.g., Annual policy update" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} md={4}>
                        <Form.Item>
                            <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} block>
                                Apply Factor
                            </Button>
                        </Form.Item>
                    </Col>
                </Row>
            </Form>
            <Table
                columns={columns}
                dataSource={historyData}
                rowKey="id"
                loading={loading}
                pagination={{ pageSize: 5 }}
                size="small"
            />
        </Card>
    );
}