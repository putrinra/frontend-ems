// frontend-ems/src/pages/ecowatch/settings-tabs/TouConfigTab.jsx
import React, { useState, useEffect } from 'react';
import { Card, Form, InputNumber, Button, Typography, message, Input, Spin, Divider, Row, Col, Tooltip, Space } from 'antd';
import { SaveOutlined } from '@ant-design/icons';
import axios from 'axios';
import { AREA_CONFIG_TOU_ENDPOINT } from '../ecowatchApi';

const { Title, Text } = Typography;
const TOU_URL = AREA_CONFIG_TOU_ENDPOINT;

export default function TouConfigTab({ isDarkMode }) {
    const [touLoading, setTouLoading] = useState(false);
    const [touSaving, setTouSaving] = useState(false);
    const [touConfig, setTouConfig] = useState(null);
    const [touForm] = Form.useForm();
    const touValues = Form.useWatch([], touForm);

    const fetchTOU = async () => {
        setTouLoading(true);
        try {
            const res = await axios.get(TOU_URL);
            setTouConfig(res.data);
            touForm.setFieldsValue(res.data);
        } catch {
            message.error('Failed to load TOU config');
        } finally {
            setTouLoading(false);
        }
    };

    useEffect(() => {
        fetchTOU();
    }, []);

    const handleTOUSave = async () => {
        try {
            const values = await touForm.validateFields();
            setTouSaving(true);
            await axios.put(TOU_URL, values);
            message.success('TOU configuration saved');
            fetchTOU();
        } catch (err) {
            message.error(err.response?.data?.detail || 'Save failed');
        } finally {
            setTouSaving(false);
        }
    };

    const renderTouTimeline = () => {
        const getVal = (key, fallback) => touValues?.[key] ?? touConfig?.[key] ?? fallback;

        const tz = getVal('timezone_offset', 7);
        const ps = getVal('peak_start_hour', 17);
        const pe = getVal('peak_end_hour', 22);
        const ms = getVal('mid_start_hour', 6);
        const me = getVal('mid_end_hour', 17);

        const zoneFor = (h) => {
            if (h >= ps && h < pe) return 'peak';
            if (h >= ms && h < me) return 'mid';
            return 'offpeak';
        };

        const zoneColors = { peak: '#faad14', mid: '#1677ff', offpeak: '#52c41a' };
        const zoneLabels = { peak: 'On-peak', mid: 'Mid', offpeak: 'Off-peak' };

        const segments = [];
        let cur = zoneFor(0);
        let start = 0;
        for (let h = 1; h <= 24; h++) {
            const z = h < 24 ? zoneFor(h) : null;
            if (z !== cur || h === 24) {
                segments.push({ zone: cur, start, end: h, width: (h - start) / 24 * 100 });
                cur = z;
                start = h;
            }
        }

        return (
            <div style={{ marginTop: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: 500, color: isDarkMode ? '#a6a6a6' : '#595959' }}>
                    Timeline Preview (UTC+{tz}, local time)
                </Text>

                <div style={{
                    display: 'flex', height: 32, borderRadius: 6, overflow: 'hidden', marginTop: 8,
                    border: isDarkMode ? '1px solid #303030' : '1px solid #d9d9d9'
                }}>
                    {segments.map((s, i) => (
                        <Tooltip key={i} title={`${zoneLabels[s.zone]} (${s.start}:00–${s.end}:00)`}>
                            <div
                                style={{
                                    width: `${s.width}%`, background: zoneColors[s.zone],
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: 12, color: '#fff', fontWeight: 600, minWidth: 20, overflow: 'hidden',
                                }}
                            >
                                {s.width > 8 ? `${s.start}:00` : ''}
                            </div>
                        </Tooltip>
                    ))}
                </div>
                <div style={{ display: 'flex', gap: 16, marginTop: 10 }}>
                    {Object.entries(zoneLabels).map(([z, label]) => (
                        <Space key={z} size={6}>
                            <div style={{ width: 12, height: 12, borderRadius: 3, background: zoneColors[z] }} />
                            <Text style={{ fontSize: 12, color: isDarkMode ? '#d9d9d9' : '#595959' }}>{label}</Text>
                        </Space>
                    ))}
                </div>
            </div>
        );
    };

    return (
        <Spin spinning={touLoading}>
            <Card
                title="Time of Use (TOU) Configuration"
                bordered={false}
                style={{ borderRadius: '0 0 8px 8px' }}
                extra={
                    <Button type="primary" icon={<SaveOutlined />} loading={touSaving} onClick={handleTOUSave}>
                        Save TOU Config
                    </Button>
                }
            >
                <Form
                    form={touForm}
                    layout="vertical"
                    onValuesChange={() => setTouConfig({ ...touConfig, ...touForm.getFieldsValue() })}
                >
                    <Row gutter={24}>
                        <Col xs={24} md={8}>
                            <Title level={5} style={{ marginBottom: 12, marginTop: 0, color: isDarkMode ? '#d9d9d9' : '#262626' }}>Peak (On-peak)</Title>
                            <Row gutter={12}>
                                <Col span={12}>
                                    <Form.Item name="peak_start_hour" label={<span style={{ color: isDarkMode ? '#a6a6a6' : '#595959' }}>Start</span>} rules={[{ required: true }]}>
                                        <InputNumber min={0} max={23} style={{ width: '100%' }} />
                                    </Form.Item>
                                </Col>
                                <Col span={12}>
                                    <Form.Item name="peak_end_hour" label={<span style={{ color: isDarkMode ? '#a6a6a6' : '#595959' }}>End</span>} rules={[{ required: true }]}>
                                        <InputNumber min={0} max={23} style={{ width: '100%' }} />
                                    </Form.Item>
                                </Col>
                            </Row>
                            <Form.Item name="tariff_peak" label={<span style={{ color: isDarkMode ? '#a6a6a6' : '#595959' }}>Tariff (IDR/kWh)</span>} rules={[{ required: true }]}>
                                <InputNumber min={0} style={{ width: '100%' }} addonBefore="IDR" />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={8}>
                            <Title level={5} style={{ marginBottom: 12, marginTop: 0, color: isDarkMode ? '#d9d9d9' : '#262626' }}>Mid-peak</Title>
                            <Row gutter={12}>
                                <Col span={12}>
                                    <Form.Item name="mid_start_hour" label={<span style={{ color: isDarkMode ? '#a6a6a6' : '#595959' }}>Start</span>} rules={[{ required: true }]}>
                                        <InputNumber min={0} max={23} style={{ width: '100%' }} />
                                    </Form.Item>
                                </Col>
                                <Col span={12}>
                                    <Form.Item name="mid_end_hour" label={<span style={{ color: isDarkMode ? '#a6a6a6' : '#595959' }}>End</span>} rules={[{ required: true }]}>
                                        <InputNumber min={0} max={23} style={{ width: '100%' }} />
                                    </Form.Item>
                                </Col>
                            </Row>
                            <Form.Item name="tariff_mid" label={<span style={{ color: isDarkMode ? '#a6a6a6' : '#595959' }}>Tariff (IDR/kWh)</span>} rules={[{ required: true }]}>
                                <InputNumber min={0} style={{ width: '100%' }} addonBefore="IDR" />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={8}>
                            <Title level={5} style={{ marginBottom: 12, marginTop: 0, color: isDarkMode ? '#d9d9d9' : '#262626' }}>Off-peak</Title>
                            <Form.Item label={<span style={{ color: isDarkMode ? '#a6a6a6' : '#595959' }}>Hours (auto)</span>}>
                                <Input
                                    value={(() => {
                                        const v = touForm.getFieldsValue();
                                        const ps = v.peak_start_hour ?? 17;
                                        const pe = v.peak_end_hour ?? 22;
                                        const ms = v.mid_start_hour ?? 6;
                                        const me = v.mid_end_hour ?? 17;
                                        const hours = [];
                                        for (let h = 0; h < 24; h++) {
                                            const isPeak = h >= ps && h < pe;
                                            const isMid = h >= ms && h < me;
                                            if (!isPeak && !isMid) hours.push(h);
                                        }
                                        if (!hours.length) return '-';
                                        const ranges = [];
                                        let start = hours[0];
                                        for (let i = 1; i <= hours.length; i++) {
                                            if (hours[i] !== hours[i - 1] + 1) {
                                                ranges.push(`${start}:00–${hours[i - 1] + 1}:00`);
                                                start = hours[i];
                                            }
                                        }
                                        return ranges.join(', ');
                                    })()}
                                    disabled
                                    style={{ color: isDarkMode ? '#8c8c8c' : undefined, backgroundColor: isDarkMode ? '#141414' : undefined, border: isDarkMode ? '1px solid #303030' : undefined }}
                                />
                            </Form.Item>
                            <Form.Item name="tariff_offpeak" label={<span style={{ color: isDarkMode ? '#a6a6a6' : '#595959' }}>Tariff (IDR/kWh)</span>} rules={[{ required: true }]}>
                                <InputNumber min={0} style={{ width: '100%' }} addonBefore="IDR" />
                            </Form.Item>
                        </Col>
                    </Row>

                    <Row gutter={24}>
                        <Col xs={24} md={6}>
                            <Form.Item name="timezone_offset" label={<span style={{ color: isDarkMode ? '#a6a6a6' : '#595959' }}>Timezone (UTC+)</span>} rules={[{ required: true }]}>
                                <InputNumber min={-12} max={14} style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={18}>
                            <Form.Item name="notes" label={<span style={{ color: isDarkMode ? '#a6a6a6' : '#595959' }}>Notes</span>}>
                                <Input placeholder="e.g. PLN Class I-3 TDL 2024" />
                            </Form.Item>
                        </Col>
                    </Row>
                </Form>

                <Divider style={{ margin: '16px 0', borderColor: isDarkMode ? '#303030' : '#f0f0f0' }} />

                {renderTouTimeline()}

                {touConfig?.updated_at && (
                    <Text style={{ fontSize: 12, display: 'block', marginTop: 16, color: isDarkMode ? '#666666' : '#bfbfbf' }}>
                        Last saved: {new Date(touConfig.updated_at).toLocaleString()} by {touConfig.updated_by}
                    </Text>
                )}
            </Card>
        </Spin>
    );
}