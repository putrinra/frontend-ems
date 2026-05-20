// frontend-ems/src/pages/ecowatch/settings-tabs/TargetConfigTab.jsx
import React, { useState, useEffect } from 'react';
import { Card, Button, Table, Typography, message, Modal, Select, DatePicker, Input, InputNumber, Popconfirm, Tag, Space, Form } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';
import { AREA_CONFIG_TARGETS_ENDPOINT, AREA_CONFIG_NODES_ENDPOINT } from '../ecowatchApi';

const { Text } = Typography;
const { Option } = Select;
const TARGETS_URL = AREA_CONFIG_TARGETS_ENDPOINT;
const NODES_URL = AREA_CONFIG_NODES_ENDPOINT;

const PERIOD_COLORS = { daily: 'blue', monthly: 'green', yearly: 'gold' };
const PERIOD_LABELS = { daily: 'Daily', monthly: 'Monthly', yearly: 'Yearly' };

export default function TargetConfigTab({ isDarkMode }) {
    const [targetsLoading, setTargetsLoading] = useState(false);
    const [targets, setTargets] = useState([]);
    const [areaNodes, setAreaNodes] = useState([]);
    const [targetModal, setTargetModal] = useState({ open: false, editing: null });
    const [targetForm] = Form.useForm();

    const fetchTargets = async () => {
        setTargetsLoading(true);
        try {
            const [tRes, nRes] = await Promise.all([
                axios.get(TARGETS_URL),
                axios.get(NODES_URL),
            ]);
            setTargets(tRes.data?.data || []);
            setAreaNodes(nRes.data?.data || []);
        } catch {
            message.error('Failed to load targets');
        } finally {
            setTargetsLoading(false);
        }
    };

    useEffect(() => {
        fetchTargets();
    }, []);

    const openCreateTarget = () => {
        targetForm.resetFields();
        targetForm.setFieldsValue({ effective_from: dayjs() });
        setTargetModal({ open: true, editing: null });
    };

    const openEditTarget = (record) => {
        targetForm.setFieldsValue({
            ...record,
            effective_from: record.effective_from ? dayjs(record.effective_from) : dayjs(),
        });
        setTargetModal({ open: true, editing: record });
    };

    const handleTargetSubmit = async () => {
        try {
            const values = await targetForm.validateFields();
            const payload = {
                ...values,
                effective_from: values.effective_from ? values.effective_from.format('YYYY-MM-DD') : undefined,
                area_node_id: values.area_node_id || null,
            };
            if (targetModal.editing) {
                await axios.put(`${TARGETS_URL}/${targetModal.editing.id}`, payload);
                message.success('Target updated');
            } else {
                await axios.post(TARGETS_URL, payload);
                message.success('Target created');
            }
            setTargetModal({ open: false, editing: null });
            fetchTargets();
        } catch (err) {
            message.error(err.response?.data?.detail || 'Save failed');
        }
    };

    const handleDeleteTarget = async (id) => {
        try {
            await axios.delete(`${TARGETS_URL}/${id}`);
            message.success('Target deleted');
            fetchTargets();
        } catch {
            message.error('Delete failed');
        }
    };

    const targetColumns = [
        {
            title: 'Period', dataIndex: 'period', key: 'period', width: 100,
            render: v => <Tag color={PERIOD_COLORS[v]} style={{ border: isDarkMode ? 'none' : undefined }}>{PERIOD_LABELS[v]}</Tag>,
        },
        {
            title: 'Target (kWh)', dataIndex: 'target_kwh', key: 'target_kwh', align: 'right',
            render: v => <Text style={{ color: isDarkMode ? '#e6e6e6' : '#262626', fontWeight: 500 }}>{v?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>,
        },
        {
            title: 'Area', dataIndex: 'node_name', key: 'node_name',
            render: v => v ? <Text style={{ color: isDarkMode ? '#d9d9d9' : '#595959' }}>{v}</Text> : <Text type="secondary">Site-wide</Text>,
        },
        {
            title: 'Effective From', dataIndex: 'effective_from', key: 'effective_from',
            render: v => <Text style={{ color: isDarkMode ? '#d9d9d9' : '#595959' }}>{v}</Text>
        },
        {
            title: 'Notes', dataIndex: 'notes', key: 'notes',
            render: v => <Text style={{ color: isDarkMode ? '#8c8c8c' : '#8c8c8c', maxWidth: 160 }} ellipsis>{v || '—'}</Text>,
        },
        {
            title: '', key: 'actions', width: 80, align: 'right',
            render: (_, record) => (
                <Space size={4}>
                    <Button type="text" size="small" icon={<EditOutlined />} onClick={() => openEditTarget(record)} style={{ color: isDarkMode ? '#1677ff' : undefined }} />
                    <Popconfirm title="Delete this target?" onConfirm={() => handleDeleteTarget(record.id)}>
                        <Button type="text" danger size="small" icon={<DeleteOutlined />} />
                    </Popconfirm>
                </Space>
            ),
        },
    ];

    return (
        <Card
            title="Usage Targets"
            bordered={false}
            style={{ borderRadius: '0 0 8px 8px' }}
            extra={
                <Button type="primary" icon={<PlusOutlined />} onClick={openCreateTarget}>
                    Add Target
                </Button>
            }
        >
            <Table
                dataSource={targets}
                columns={targetColumns}
                rowKey="id"
                loading={targetsLoading}
                size="middle"
                pagination={false}
                locale={{ emptyText: 'No targets configured yet' }}
            />

            <Modal
                title={targetModal.editing ? 'Edit Target' : 'Add Usage Target'}
                open={targetModal.open}
                onOk={handleTargetSubmit}
                onCancel={() => setTargetModal({ open: false, editing: null })}
                okText="Save"
                destroyOnHidden
                styles={{
                    header: { backgroundColor: isDarkMode ? '#1f1f1f' : '#fff' },
                    content: { backgroundColor: isDarkMode ? '#1f1f1f' : '#fff' }
                }}
            >
                <Form form={targetForm} layout="vertical" style={{ marginTop: 20 }}>
                    <Form.Item name="period" label="Period" rules={[{ required: true }]}>
                        <Select placeholder="Select period">
                            <Option value="daily">Daily</Option>
                            <Option value="monthly">Monthly</Option>
                            <Option value="yearly">Yearly</Option>
                        </Select>
                    </Form.Item>
                    <Form.Item name="target_kwh" label="Target (kWh)" rules={[{ required: true, message: 'Enter target in kWh' }]}>
                        <InputNumber min={0} style={{ width: '100%' }} addonAfter="kWh" />
                    </Form.Item>
                    <Form.Item name="area_node_id" label="Area (optional)" tooltip="Leave empty for a site-wide target">
                        <Select allowClear placeholder="Site-wide (no specific area)">
                            {areaNodes.map(n => (
                                <Option key={n.id} value={n.id}>{n.name} (Lv{n.level})</Option>
                            ))}
                        </Select>
                    </Form.Item>
                    <Form.Item name="effective_from" label="Effective From">
                        <DatePicker style={{ width: '100%' }} />
                    </Form.Item>
                    <Form.Item name="notes" label="Notes">
                        <Input placeholder="Optional description" />
                    </Form.Item>
                </Form>
            </Modal>
        </Card>
    );
}