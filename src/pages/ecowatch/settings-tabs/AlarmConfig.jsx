// frontend-ems/src/pages/ecowatch/settings-tabs/AlarmConfig.jsx
import React, { useState, useEffect, useCallback } from 'react';
import {
    Form, Button, Typography, Select, InputNumber, Switch, Input,
    Divider, Row, Col, message, Tooltip, Popconfirm, Empty, Spin, Space, Tag
} from 'antd';
import {
    PlusOutlined, ReloadOutlined, DeleteOutlined, InfoCircleOutlined,
    BellOutlined, SettingOutlined, CheckCircleOutlined, StopOutlined, SearchOutlined
} from '@ant-design/icons';
import axios from 'axios';

const { Text, Title } = Typography;
const { Option } = Select;
const { Search } = Input;

const ALARMS_API_URL = '/api/alarms';
const TAGS_API_URL = '/api/tags';

export default function AlarmConfig({ isDarkMode }) {
    const [alarms, setAlarms] = useState([]);
    const [tags, setTags] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedAlarm, setSelectedAlarm] = useState(null);
    const [isCreating, setIsCreating] = useState(false);
    const [searchText, setSearchText] = useState('');

    const [form] = Form.useForm();

    const fetchAll = useCallback(async () => {
        setLoading(true);
        try {
            const [alarmsRes, tagsRes] = await Promise.all([
                axios.get(ALARMS_API_URL),
                axios.get(TAGS_API_URL)
            ]);

            const fetchedAlarms = alarmsRes.data?.data || [];
            setAlarms(fetchedAlarms);
            setTags(tagsRes.data?.data || []);

            setSelectedAlarm(prevSelected => {
                if (!prevSelected) return null;
                const updatedSelected = fetchedAlarms.find(
                    a => a.device_id === prevSelected.device_id && a.payload_tag === prevSelected.payload_tag
                );
                return updatedSelected || null;
            });
        } catch (err) {
            console.error('Error fetching alarm configurations:', err);
            message.error('Failed to load alarm configurations');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    useEffect(() => {
        if (isCreating) {
            form.resetFields();
            form.setFieldsValue({
                is_enabled: true,
                deadband: 0,
                delay_seconds: 0
            });
        } else if (selectedAlarm) {
            form.resetFields();
            form.setFieldsValue({
                display_name: selectedAlarm.display_name,
                crit_high: selectedAlarm.crit_high,
                warn_high: selectedAlarm.warn_high,
                warn_low: selectedAlarm.warn_low,
                crit_low: selectedAlarm.crit_low,
                deadband: selectedAlarm.deadband,
                delay_seconds: selectedAlarm.delay_seconds,
                is_enabled: selectedAlarm.is_enabled
            });
        }
    }, [isCreating, selectedAlarm, form]);

    const openCreateNew = () => {
        setSelectedAlarm(null);
        setIsCreating(true);
    };

    const openEdit = (alarm) => {
        setSelectedAlarm(alarm);
        setIsCreating(false);
    };

    const handleSave = async (values) => {
        try {
            let targetDevice = '';
            let targetTag = '';

            if (isCreating) {
                const [devId, pTag] = values.tag_selection.split('||');
                targetDevice = devId;
                targetTag = pTag;
            } else {
                targetDevice = selectedAlarm.device_id;
                targetTag = selectedAlarm.payload_tag;
            }

            const payload = {
                display_name: values.display_name,
                crit_high: values.crit_high,
                warn_high: values.warn_high,
                warn_low: values.warn_low,
                crit_low: values.crit_low,
                deadband: values.deadband,
                delay_seconds: values.delay_seconds,
                is_enabled: values.is_enabled
            };

            await axios.put(`${ALARMS_API_URL}/${targetDevice}/${encodeURIComponent(targetTag)}`, payload);
            message.success('Alarm configuration saved successfully');

            setIsCreating(false);
            fetchAll();
        } catch (err) {
            message.error(err.response?.data?.detail || 'Failed to save alarm configuration');
        }
    };

    const handleDelete = async (device_id, payload_tag) => {
        try {
            await axios.delete(`${ALARMS_API_URL}/${device_id}/${encodeURIComponent(payload_tag)}`);
            message.success('Alarm deleted');
            setSelectedAlarm(null);
            setIsCreating(false);
            fetchAll();
        } catch (err) {
            message.error(err.response?.data?.detail || 'Failed to delete alarm');
        }
    };

    const filteredAlarms = alarms.filter(a => {
        const query = searchText.toLowerCase();
        return (
            (a.display_name && a.display_name.toLowerCase().includes(query)) ||
            (a.payload_tag && a.payload_tag.toLowerCase().includes(query)) ||
            (a.device_id && a.device_id.toLowerCase().includes(query))
        );
    });

    const configuredTagKeys = new Set(alarms.map(a => `${a.device_id}||${a.payload_tag}`));
    const availableTags = tags.filter(t => !configuredTagKeys.has(`${t.device_id}||${t.payload_tag}`));

    const panelBg = isDarkMode ? '#141414' : '#fff';
    const borderColor = isDarkMode ? '#303030' : '#f0f0f0';

    return (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
            {/* Header - Normal flow*/}
            <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '12px 16px', flexWrap: 'wrap', gap: 8,
                border: `1px solid ${borderColor}`,
                borderBottom: 'none',
                background: panelBg,
                borderRadius: '8px 8px 0 0',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <BellOutlined style={{ fontSize: 16, color: '#1677ff' }} />
                    <Title level={5} style={{ margin: 0, color: isDarkMode ? '#d9d9d9' : undefined }}>Alarm Configuration</Title>
                    <Tooltip title="Configure thresholds for warnings and critical alerts. Alarms will trigger when values exceed these limits.">
                        <InfoCircleOutlined style={{ color: isDarkMode ? '#595959' : '#bfbfbf', fontSize: 13 }} />
                    </Tooltip>
                </div>
                <Space>
                    <Button icon={<ReloadOutlined />} onClick={fetchAll} loading={loading}>Refresh</Button>
                    <Button type="primary" icon={<PlusOutlined />} onClick={openCreateNew}>
                        Add New Alarm
                    </Button>
                </Space>
            </div>

            <div style={{
                display: 'flex',
                border: `1px solid ${borderColor}`,
                borderRadius: '0 0 8px 8px',
                background: panelBg,
                minHeight: '500px',
            }}>
                <div style={{
                    flex: '0 0 40%',
                    position: 'relative',
                    borderRight: `1px solid ${borderColor}`
                }}>
                    <div style={{
                        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                        display: 'flex', flexDirection: 'column'
                    }}>
                        {/* Search Bar */}
                        <div style={{ padding: '12px', borderBottom: `1px solid ${borderColor}`, background: isDarkMode ? '#1f1f1f' : '#ffffff' }}>
                            <Search
                                placeholder="Search display, device, or tag..."
                                allowClear
                                onChange={(e) => setSearchText(e.target.value)}
                                style={{ width: '100%' }}
                            />
                        </div>
                        <div style={{ flex: 1, overflowY: 'auto' }}>
                            <Spin spinning={loading}>
                                {filteredAlarms.length === 0 && !loading ? (
                                    <div style={{ padding: 40, textAlign: 'center' }}>
                                        <Empty description="No alarms found" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                                    </div>
                                ) : (
                                    <div style={{ padding: '8px' }}>
                                        {filteredAlarms.map(alarm => {
                                            const isSelected = selectedAlarm?.device_id === alarm.device_id && selectedAlarm?.payload_tag === alarm.payload_tag;
                                            return (
                                                <div
                                                    key={`${alarm.device_id}-${alarm.payload_tag}`}
                                                    onClick={() => openEdit(alarm)}
                                                    style={{
                                                        padding: '12px',
                                                        marginBottom: '4px',
                                                        borderRadius: '6px',
                                                        cursor: 'pointer',
                                                        transition: 'all 0.2s',
                                                        border: `1px solid ${isSelected ? (isDarkMode ? '#177ddc' : '#91caff') : 'transparent'}`,
                                                        background: isSelected
                                                            ? (isDarkMode ? '#112a45' : '#e6f4ff')
                                                            : (isDarkMode ? '#141414' : '#ffffff'),
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                        <div>
                                                            <Text strong style={{ color: isDarkMode ? '#d9d9d9' : '#262626', display: 'block', fontSize: 13 }}>
                                                                {alarm.display_name || alarm.payload_tag}
                                                            </Text>
                                                            <Text type="secondary" style={{ fontSize: '11px', color: isDarkMode ? '#8c8c8c' : '#8c8c8c' }}>
                                                                {alarm.device_id} · {alarm.payload_tag}
                                                            </Text>
                                                        </div>
                                                        {alarm.is_enabled ? (
                                                            <Tag color="success" style={{ margin: 0, fontSize: 10, border: 'none' }}>Active</Tag>
                                                        ) : (
                                                            <Tag color="default" style={{ margin: 0, fontSize: 10, border: 'none' }}>Disabled</Tag>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </Spin>
                        </div>
                    </div>
                </div>

                <div style={{ flex: 1, padding: '16px 24px', background: isDarkMode ? '#1f1f1f' : '#ffffff' }}>
                    {(!selectedAlarm && !isCreating) ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12 }}>
                            <SettingOutlined style={{ fontSize: 40, color: isDarkMode ? '#434343' : '#d9d9d9' }} />
                            <Text type="secondary" style={{ color: isDarkMode ? '#8c8c8c' : undefined }}>Select an alarm to view details or create a new one</Text>
                        </div>
                    ) : (
                        <div style={{ maxWidth: 650, margin: '0 auto' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                                <Title level={5} style={{ margin: 0, color: isDarkMode ? '#ffffff' : '#262626' }}>
                                    {isCreating ? 'Create New Alarm' : 'Edit Alarm Config'}
                                </Title>
                                {!isCreating && (
                                    <Popconfirm
                                        title="Delete this alarm?"
                                        onConfirm={() => handleDelete(selectedAlarm.device_id, selectedAlarm.payload_tag)}
                                    >
                                        <Button danger size="small" icon={<DeleteOutlined />}>Delete</Button>
                                    </Popconfirm>
                                )}
                            </div>

                            <Form
                                form={form}
                                layout="vertical"
                                onFinish={handleSave}
                                requiredMark="optional"
                            >
                                <div style={{
                                    padding: '12px 16px',
                                    background: panelBg,
                                    border: `1px solid ${borderColor}`,
                                    borderRadius: '8px',
                                    marginBottom: '16px'
                                }}>
                                    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', marginBottom: isCreating ? 0 : 8 }}>
                                        <div style={{ flex: 1 }}>
                                            {isCreating ? (
                                                <Form.Item
                                                    name="tag_selection"
                                                    label={<span style={{ color: isDarkMode ? '#d9d9d9' : undefined, fontWeight: 500, fontSize: 13 }}>Target Tag</span>}
                                                    rules={[{ required: true, message: 'Select a tag' }]}
                                                    style={{ marginBottom: 12 }}
                                                >
                                                    <Select
                                                        showSearch
                                                        placeholder="Search tag..."
                                                        optionFilterProp="children"
                                                        onChange={(val, opt) => {
                                                            if (opt?.data) form.setFieldValue('display_name', opt.data.display_name || opt.data.payload_tag);
                                                        }}
                                                    >
                                                        {availableTags.map(t => (
                                                            <Option key={`${t.device_id}||${t.payload_tag}`} value={`${t.device_id}||${t.payload_tag}`} data={t}>
                                                                {t.display_name || t.payload_tag} ({t.device_id})
                                                            </Option>
                                                        ))}
                                                    </Select>
                                                </Form.Item>
                                            ) : (
                                                <div style={{ marginBottom: 12 }}>
                                                    <Text type="secondary" style={{ display: 'block', marginBottom: 2, fontSize: 12 }}>Target Tag</Text>
                                                    <Text strong style={{ fontSize: 15, color: isDarkMode ? '#d9d9d9' : '#262626', display: 'block' }}>
                                                        {selectedAlarm?.device_id} <span style={{ fontWeight: 'normal', color: isDarkMode ? '#8c8c8c' : '#8c8c8c' }}>/</span> {selectedAlarm?.payload_tag}
                                                    </Text>
                                                </div>
                                            )}
                                        </div>

                                        <div style={{ paddingTop: isCreating ? 30 : 16 }}>
                                            <Form.Item name="is_enabled" valuePropName="checked" style={{ marginBottom: 0 }}>
                                                <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                                            </Form.Item>
                                        </div>
                                    </div>

                                    <Form.Item
                                        name="display_name"
                                        label={<span style={{ color: isDarkMode ? '#d9d9d9' : undefined, fontWeight: 500, fontSize: 13 }}>Display Name</span>}
                                        rules={[{ required: true, message: 'Provide a display name' }]}
                                        style={{ marginBottom: 4 }}
                                    >
                                        <Input placeholder="e.g. Main Panel Voltage Alarm" />
                                    </Form.Item>
                                </div>

                                <div style={{
                                    padding: '12px 16px',
                                    background: panelBg,
                                    border: `1px solid ${borderColor}`,
                                    borderRadius: '8px'
                                }}>
                                    <Text strong style={{ display: 'block', marginBottom: 12, fontSize: 13, color: isDarkMode ? '#d9d9d9' : '#595959' }}>
                                        Threshold Limits & Logic
                                    </Text>

                                    <Row gutter={16}>
                                        <Col xs={12}>
                                            <Form.Item name="crit_high" label={<span style={{ color: '#ff4d4f', fontSize: 12 }}>Critical High</span>} style={{ marginBottom: 12 }}>
                                                <InputNumber style={{ width: '100%' }} placeholder="No limit" />
                                            </Form.Item>
                                        </Col>
                                        <Col xs={12}>
                                            <Form.Item name="warn_high" label={<span style={{ color: '#faad14', fontSize: 12 }}>Warning High</span>} style={{ marginBottom: 12 }}>
                                                <InputNumber style={{ width: '100%' }} placeholder="No limit" />
                                            </Form.Item>
                                        </Col>
                                    </Row>

                                    <Row gutter={16}>
                                        <Col xs={12}>
                                            <Form.Item name="warn_low" label={<span style={{ color: '#faad14', fontSize: 12 }}>Warning Low</span>} style={{ marginBottom: 12 }}>
                                                <InputNumber style={{ width: '100%' }} placeholder="No limit" />
                                            </Form.Item>
                                        </Col>
                                        <Col xs={12}>
                                            <Form.Item name="crit_low" label={<span style={{ color: '#ff4d4f', fontSize: 12 }}>Critical Low</span>} style={{ marginBottom: 12 }}>
                                                <InputNumber style={{ width: '100%' }} placeholder="No limit" />
                                            </Form.Item>
                                        </Col>
                                    </Row>

                                    <Divider style={{ margin: '8px 0', borderColor: isDarkMode ? '#303030' : '#f0f0f0' }} />

                                    <Row gutter={16}>
                                        <Col xs={12}>
                                            <Form.Item
                                                name="deadband"
                                                label={<span style={{ color: isDarkMode ? '#d9d9d9' : undefined, fontSize: 12 }}>Deadband</span>}
                                                tooltip="Value must return this much below/above the threshold to clear the alarm."
                                                style={{ marginBottom: 0 }}
                                            >
                                                <InputNumber style={{ width: '100%' }} min={0} />
                                            </Form.Item>
                                        </Col>
                                        <Col xs={12}>
                                            <Form.Item
                                                name="delay_seconds"
                                                label={<span style={{ color: isDarkMode ? '#d9d9d9' : undefined, fontSize: 12 }}>Delay (sec)</span>}
                                                tooltip="How long the condition must persist before triggering the alarm."
                                                style={{ marginBottom: 0 }}
                                            >
                                                <InputNumber style={{ width: '100%' }} min={0} />
                                            </Form.Item>
                                        </Col>
                                    </Row>
                                </div>

                                <div style={{ textAlign: 'right', marginTop: 16 }}>
                                    <Button onClick={() => { setIsCreating(false); setSelectedAlarm(null); }} style={{ marginRight: 8 }}>
                                        Cancel
                                    </Button>
                                    <Button type="primary" htmlType="submit">
                                        {isCreating ? 'Create Alarm' : 'Save Changes'}
                                    </Button>
                                </div>
                            </Form>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}