// frontend-ems/src/pages/ecowatch/AreaConfigPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import {
    Button, Typography, Tag, Modal, Form, Input, Select,
    message, Tooltip, Popconfirm, Empty, Spin, Divider, Switch, Space, Breadcrumb, Tree
} from 'antd';
import {
    PlusOutlined, EditOutlined, DeleteOutlined, LinkOutlined,
    DisconnectOutlined, InfoCircleOutlined, TagOutlined, ReloadOutlined,
    ApartmentOutlined, ThunderboltOutlined, CheckCircleOutlined, HomeOutlined
} from '@ant-design/icons';
import { useOutletContext } from 'react-router-dom';
import axios from 'axios';
import { AREA_CONFIG_NODES_ENDPOINT } from './ecowatchApi';

const { Text, Title } = Typography;
const { Option } = Select;
const AREA_NODES_URL = AREA_CONFIG_NODES_ENDPOINT;
const ALL_TAGS_URL = '/api/tags';
const LEVEL_COLORS = ['#1677ff', '#52c41a', '#faad14', '#f759ab', '#722ed1', "#13c2c2"];
const LEVEL_LABELS = ['Level 1 (Site)', 'Level 2', 'Level 3', 'Level 4', 'Level 5'];

function buildTree(nodes) {
    function buildChildren(parentId) {
        return nodes
            .filter(n => n.parent_id === parentId)
            .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
            .map(n => {
                const children = buildChildren(n.id);
                
                return {
                    key: `node:${n.id}`,
                    title: n.name,
                    isNode: true,
                    node: n,
                    children: children,
                    isLeaf: children.length === 0, 
                };
            });
    }
    return buildChildren(null);
}

function getChildren(nodes, parentId) {
    return nodes
        .filter(n => n.parent_id === parentId)
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
}

function getAncestors(nodes, nodeId) {
    const map = Object.fromEntries(nodes.map(n => [n.id, n]));
    const path = [];
    let cur = map[nodeId];
    while (cur) {
        path.unshift(cur);
        cur = cur.parent_id ? map[cur.parent_id] : null;
    }
    return path;
}

function DetailPanel({ node, nodes, isDarkMode, onEdit, onRemoveTag, onValueModeChange }) {
    if (!node) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 300, gap: 8 }}>
                <ApartmentOutlined style={{ fontSize: 32, color: isDarkMode ? '#434343' : '#d9d9d9' }} />
                <Text type="secondary" style={{ fontSize: 13, color: isDarkMode ? '#8c8c8c' : undefined }}>Select an area to view details</Text>
            </div>
        );
    }
    
    const hasTag = !!(node.device_id && node.payload_tag);
    const color = LEVEL_COLORS[(node.level - 1) % LEVEL_COLORS.length];
    const ancestors = getAncestors(nodes, node.id);
    const childNodes = getChildren(nodes, node.id);
    
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Breadcrumb
                items={[
                    { title: <HomeOutlined style={{ fontSize: 11, color: isDarkMode ? '#a6a6a6' : undefined }} /> },
                    ...ancestors.map(a => ({
                        title: <Text style={{ fontSize: 12, color: a.id === node.id ? color : (isDarkMode ? '#a6a6a6' : undefined) }}>{a.name}</Text>,
                    })),
                ]}
                separator={<Text type="secondary" style={{ fontSize: 11 }}>/</Text>}
                style={{ fontSize: 12 }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{
                    background: isDarkMode ? `${color}25` : `${color}15`, 
                    color: isDarkMode ? color : color, 
                    border: isDarkMode ? `1px solid ${color}40` : `1px solid ${color}30`,
                    borderRadius: 5, padding: '2px 10px', fontSize: 12, fontWeight: 600,
                }}>
                    {LEVEL_LABELS[(node.level - 1) % LEVEL_LABELS.length]}
                </span>
            </div>
            <Divider style={{ margin: 0, borderColor: isDarkMode ? '#303030' : undefined }} />
            <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: 600, color: isDarkMode ? '#a6a6a6' : '#595959' }}>
                        <TagOutlined style={{ marginRight: 5 }} />Energy Tag
                    </Text>
                    {!hasTag && (
                        <Button size="small" type="dashed" icon={<LinkOutlined />} onClick={() => onEdit(node)} style={{ borderColor: isDarkMode ? '#434343' : undefined, color: isDarkMode ? '#d9d9d9' : undefined }}>
                            Assign Tag
                        </Button>
                    )}
                </div>
                {hasTag ? (
                    <div style={{
                        border: isDarkMode ? '1px solid #303030' : '1px solid #f0f0f0', 
                        borderRadius: 8, padding: '10px 12px',
                        background: isDarkMode ? '#141414' : '#fafafa',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                                    <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 12 }} />
                                    <Text style={{ fontSize: 13, fontWeight: 500, color: isDarkMode ? '#d9d9d9' : undefined }} ellipsis>
                                        {node.tag_display_name || node.payload_tag}
                                    </Text>
                                </div>
                                <Text type="secondary" style={{ fontSize: 11, color: isDarkMode ? '#8c8c8c' : undefined }}>
                                    {node.device_display_name} · {node.payload_tag}{node.unit ? ` · ${node.unit}` : ''}
                                </Text>
                            </div>
                            <Popconfirm title="Remove this tag assignment?" onConfirm={() => onRemoveTag(node.id)}>
                                <Tooltip title="Remove tag">
                                    <Button type="text" size="small" danger icon={<DisconnectOutlined />} />
                                </Tooltip>
                            </Popconfirm>
                        </div>
                        <Divider style={{ margin: '8px 0', borderColor: isDarkMode ? '#303030' : undefined }} />
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div>
                                <Text style={{ fontSize: 11, color: isDarkMode ? '#8c8c8c' : '#8c8c8c' }}>Value mode</Text>
                                <Tooltip title="'delta' subtracts previous reading (cumulative meters). 'raw' uses the value as-is.">
                                    <InfoCircleOutlined style={{ color: isDarkMode ? '#595959' : '#bfbfbf', fontSize: 11, marginLeft: 4 }} />
                                </Tooltip>
                            </div>
                            <Select size="small" value={node.value_mode} style={{ width: 120 }}
                                onChange={val => onValueModeChange(node.id, val)}>
                                <Option value="delta">Δ delta</Option>
                                <Option value="raw">raw</Option>
                            </Select>
                        </div>
                    </div>
                ) : (
                    <div style={{
                        borderRadius: 8, padding: '10px 12px',
                        background: isDarkMode ? '#1a1a1a' : '#f5f5f5',
                        border: isDarkMode ? '1px dashed #434343' : '1px dashed #d9d9d9',
                    }}>
                        <Text type="secondary" style={{ fontSize: 12, color: isDarkMode ? '#8c8c8c' : undefined }}>
                            {childNodes.length > 0 ? '↑ Aggregates from child areas' : 'No tag assigned yet'}
                        </Text>
                    </div>
                )}
            </div>
            {childNodes.length > 0 && (
                <div>
                    <Text style={{ fontSize: 12, fontWeight: 600, color: isDarkMode ? '#a6a6a6' : '#595959', display: 'block', marginBottom: 6 }}>
                        Child Areas ({childNodes.length})
                    </Text>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {childNodes.map(c => <Tag key={c.id} style={{ fontSize: 11, background: isDarkMode ? '#1f1f1f' : undefined, border: isDarkMode ? '1px solid #434343' : undefined, color: isDarkMode ? '#d9d9d9' : undefined }}>{c.name}</Tag>)}
                    </div>
                </div>
            )}
            <Button icon={<EditOutlined />} onClick={() => onEdit(node)} block style={{ borderColor: isDarkMode ? '#434343' : undefined, color: isDarkMode ? '#d9d9d9' : undefined, background: isDarkMode ? '#141414' : undefined }}>Edit Area</Button>
        </div>
    );
}

export default function AreaConfigPage() {
    const { isDarkMode } = useOutletContext();
    const [nodes, setNodes] = useState([]);
    const [allTags, setAllTags] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedNode, setSelectedNode] = useState(null);
    const [expandedKeys, setExpandedKeys] = useState([]);
    const [nodeModal, setNodeModal] = useState({ open: false, editing: null, parentNode: null });
    const [nodeForm] = Form.useForm();
    const [showTagFields, setShowTagFields] = useState(false);

    const fetchAll = useCallback(async () => {
        setLoading(true);
        try {
            const [nodesRes, allTagsRes] = await Promise.all([
                axios.get(AREA_NODES_URL),
                axios.get(ALL_TAGS_URL),
            ]);
            const nodesData = nodesRes.data?.data || [];
            setNodes(nodesData);
            setAllTags(allTagsRes.data?.data || []);
            setSelectedNode(prev => prev ? nodesData.find(n => n.id === prev.id) || null : null);
        } catch {
            message.error('Failed to load configuration');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchAll(); }, [fetchAll]);

    useEffect(() => {
        if (nodes.length > 0 && expandedKeys.length === 0) {
            setExpandedKeys(nodes.map(n => `node:${n.id}`));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [nodes]);

    const getAssignedTagPairs = useCallback((excludeNodeId = null) => {
        return new Set(
            nodes
                .filter(n => n.device_id && n.payload_tag && n.id !== excludeNodeId)
                .map(n => `${n.device_id}|${n.payload_tag}`)
        );
    }, [nodes]);

    const getAvailableTags = useCallback((excludeNodeId = null) => {
        const assigned = getAssignedTagPairs(excludeNodeId);
        return allTags.filter(
            t => !assigned.has(`${t.device_id}|${t.payload_tag}`) && t.active && t.config_status === 'ACTIVE'
        );
    }, [allTags, getAssignedTagPairs]);

    const openCreateNode = (parentNode = null) => {
        nodeForm.resetFields();
        setShowTagFields(false);
        const level = parentNode ? parentNode.level + 1 : 1;
        nodeForm.setFieldsValue({ level, sort_order: 0, value_mode: 'delta' });
        setNodeModal({ open: true, editing: null, parentNode });
    };

    const openEditNode = (node) => {
        const hasTag = !!(node.device_id && node.payload_tag);
        setShowTagFields(hasTag);
        nodeForm.setFieldsValue({
            name: node.name,
            level: node.level,
            sort_order: node.sort_order,
            payload_tag: node.payload_tag || undefined,
            device_id: node.device_id || undefined,
            value_mode: node.value_mode || 'delta',
        });
        setNodeModal({ open: true, editing: node, parentNode: null });
    };

    const handleNodeSubmit = async () => {
        try {
            const values = await nodeForm.validateFields();
            if (!showTagFields || !values.payload_tag) {
                delete values.device_id;
                delete values.payload_tag;
                delete values.value_mode;
            }
            if (nodeModal.editing) {
                const payload = { ...values };
                if (!showTagFields && nodeModal.editing.payload_tag) {
                    payload.clear_tag = true;
                    delete payload.device_id;
                    delete payload.payload_tag;
                    delete payload.value_mode;
                }
                await axios.put(`${AREA_NODES_URL}/${nodeModal.editing.id}`, payload);
                message.success('Area updated');
            } else {
                if (nodeModal.parentNode) values.parent_id = nodeModal.parentNode.id;
                else values.parent_id = null;
                await axios.post(AREA_NODES_URL, values);
                message.success('Area created');
            }
            setNodeModal({ open: false, editing: null, parentNode: null });
            fetchAll();
        } catch (err) {
            const detail = err.response?.data?.detail;
            message.error(typeof detail === 'string' ? detail : 'Save failed');
        }
    };

    const handleDeleteNode = async (nodeId) => {
        try {
            await axios.delete(`${AREA_NODES_URL}/${nodeId}`);
            message.success('Area deleted');
            if (selectedNode?.id === nodeId) setSelectedNode(null);
            fetchAll();
        } catch (err) {
            message.error(err.response?.data?.detail || 'Delete failed');
        }
    };

    const handleValueModeChange = async (nodeId, mode) => {
        try {
            await axios.patch(`${AREA_NODES_URL}/${nodeId}/tag`, { value_mode: mode });
            message.success('Mode updated');
            fetchAll();
        } catch {
            message.error('Failed to update mode');
        }
    };

    const handleRemoveTag = async (nodeId) => {
        try {
            await axios.delete(`${AREA_NODES_URL}/${nodeId}/tag`);
            message.success('Tag removed');
            fetchAll();
        } catch {
            message.error('Failed to remove tag');
        }
    };

    const renderTreeTitle = (item) => {
        if (!item.isNode) return item.title;
        const n = item.node;
        const color = LEVEL_COLORS[(n.level - 1) % LEVEL_COLORS.length];
        const hasTag = !!(n.device_id && n.payload_tag);
        const children = getChildren(nodes, n.id);
        const isSelected = selectedNode?.id === n.id;
        return (
            <div
                style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '2px 4px',
                    borderRadius: 6, cursor: 'pointer', minWidth: 0,
                    transition: 'all 0.15s',
                    marginLeft: -4,
                    background: isSelected ? (isDarkMode ? '#1f1f1f' : '#e6f4ff') : 'transparent',
                }}
                onClick={() => setSelectedNode(n)}
            >
                <span style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: color, flexShrink: 0,
                }} />
                <Text style={{ fontSize: 13, fontWeight: isSelected ? 600 : 400, minWidth: 0, color: isDarkMode ? '#d9d9d9' : undefined }} ellipsis>
                    {n.name}
                </Text>
                <Tag
                    color={isDarkMode ? undefined : color}
                    style={{ 
                        fontSize: 10, padding: '0 4px', lineHeight: '16px', marginRight: 0,
                        background: isDarkMode ? `${color}20` : undefined,
                        color: isDarkMode ? color : undefined,
                        borderColor: isDarkMode ? `${color}40` : undefined
                    }}
                >
                    Lv{n.level}
                </Tag>
                <div style={{ flex: 1 }} />
                {hasTag && (
                    <Tooltip title={`${n.tag_display_name || n.payload_tag} · ${n.value_mode === 'delta' ? 'Δ delta' : 'raw'}`}>
                        <Tag
                            icon={<TagOutlined />}
                            color="default"
                            style={{ 
                                fontSize: 10, padding: '0 4px', lineHeight: '16px', maxWidth: 130, flexShrink: 0, marginRight: 0,
                                background: isDarkMode ? '#1f1f1f' : undefined,
                                borderColor: isDarkMode ? '#434343' : undefined,
                                color: isDarkMode ? '#a6a6a6' : undefined
                            }}
                        >
                            <Text ellipsis style={{ fontSize: 10, maxWidth: 110, color: isDarkMode ? '#a6a6a6' : undefined }}>
                                {n.tag_display_name || n.payload_tag}
                            </Text>
                        </Tag>
                    </Tooltip>
                )}
                <Space size={2} style={{ marginLeft: 4, flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                    {n.level < 5 && (
                        <Tooltip title="Add child area">
                            <Button type="text" size="small" icon={<PlusOutlined />}
                                style={{ color: isDarkMode ? '#8c8c8c' : '#8c8c8c' }}
                                onClick={() => openCreateNode(n)} />
                        </Tooltip>
                    )}
                    <Tooltip title="Edit">
                        <Button type="text" size="small" icon={<EditOutlined />}
                            style={{ color: isDarkMode ? '#8c8c8c' : '#8c8c8c' }}
                            onClick={() => openEditNode(n)} />
                    </Tooltip>
                    <Popconfirm
                        title="Delete this area?"
                        description={children.length > 0 ? 'Remove all child areas first.' : 'Tag assignment will also be removed.'}
                        onConfirm={() => handleDeleteNode(n.id)}
                        disabled={children.length > 0}
                    >
                        <Tooltip title={children.length > 0 ? 'Remove children first' : 'Delete'}>
                            <Button type="text" size="small" danger icon={<DeleteOutlined />}
                                disabled={children.length > 0} />
                        </Tooltip>
                    </Popconfirm>
                </Space>
            </div>
        );
    };

    const modalAvailableTags = getAvailableTags(nodeModal.editing?.id);
    const editingNode = nodeModal.editing;
    const tagsForModal = editingNode?.device_id && editingNode?.payload_tag
        ? [
            ...modalAvailableTags,
            ...allTags.filter(t => t.device_id === editingNode.device_id && t.payload_tag === editingNode.payload_tag),
        ].filter((t, i, arr) => arr.findIndex(x => x.device_id === t.device_id && x.payload_tag === t.payload_tag) === i)
        : modalAvailableTags;

    const treeData = buildTree(nodes);
    
    const panelBg = isDarkMode ? '#141414' : '#fff';
    const borderColor = isDarkMode ? '#303030' : '#f0f0f0';

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '12px 16px', flexWrap: 'wrap', gap: 8,
                border: `1px solid ${borderColor}`,
                borderBottom: `1px solid ${borderColor}`,
                background: panelBg,
                borderRadius: '8px 8px 0 0',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <ApartmentOutlined style={{ fontSize: 16, color: '#1677ff' }} />
                    <Title level={5} style={{ margin: 0, color: isDarkMode ? '#d9d9d9' : undefined }}>Area Configuration</Title>
                    <Tooltip title={
                        <div style={{ fontSize: 12, lineHeight: '1.6' }}>
                            <p style={{ margin: '0 0 4px' }}>Build up to 5 levels of area hierarchy.</p>
                            <p style={{ margin: '0 0 4px' }}>Each area can have one energy tag assigned.</p>
                            <p style={{ margin: '0 0 4px' }}><b>Δ delta</b> — for cumulative kWh meters (current − previous).</p>
                            <p style={{ margin: 0 }}><b>raw</b> — for values that already represent per-period usage.</p>
                        </div>
                    }>
                        <InfoCircleOutlined style={{ color: isDarkMode ? '#595959' : '#bfbfbf', fontSize: 13 }} />
                    </Tooltip>
                </div>
                <Space>
                    <Button icon={<ReloadOutlined />} onClick={fetchAll} loading={loading}>Refresh</Button>
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => openCreateNode(null)}>
                        Add Root Area
                    </Button>
                </Space>
            </div>

            <div style={{
                display: 'flex',
                border: `1px solid ${borderColor}`, borderTop: 'none',
                borderRadius: '0 0 8px 8px',
                background: panelBg,
                minHeight: 500, overflow: 'hidden',
            }}>
                <div style={{ flex: '0 0 55%', borderRight: `1px solid ${borderColor}`, overflow: 'auto' }}>
                    <Spin spinning={loading}>
                        {treeData.length === 0 && !loading ? (
                            <div style={{ padding: 40 }}>
                                <Empty description="No areas configured yet" image={Empty.PRESENTED_IMAGE_SIMPLE}>
                                    <Button type="primary" icon={<PlusOutlined />} onClick={() => openCreateNode(null)}>
                                        Add First Area
                                    </Button>
                                </Empty>
                            </div>
                        ) : (
                            <div style={{ padding: '8px 0' }}>
                                <div style={{
                                    display: 'flex', gap: 12, padding: '4px 16px 8px',
                                    borderBottom: `1px solid ${borderColor}`, flexWrap: 'wrap',
                                }}>
                                    {LEVEL_LABELS.map((label, i) => (
                                        <Space key={i} size={4}>
                                            <span style={{
                                                width: 8, height: 8, borderRadius: '50%',
                                                background: LEVEL_COLORS[i], display: 'inline-block',
                                            }} />
                                            <Text style={{ fontSize: 11, color: isDarkMode ? '#8c8c8c' : '#8c8c8c' }}>{label}</Text>
                                        </Space>
                                    ))}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                        <Divider type="vertical" style={{ margin: 'auto 0', borderColor: isDarkMode ? '#303030' : undefined }} />
                                        <Space size={4}>
                                            <Tag style={{ fontSize: 10, margin: 0, background: isDarkMode ? '#1f1f1f' : undefined, borderColor: isDarkMode ? '#434343' : undefined, color: isDarkMode ? '#a6a6a6' : undefined }}>Δ delta</Tag>
                                            <Text style={{ fontSize: 11, color: isDarkMode ? '#8c8c8c' : '#8c8c8c' }}>Cumulative meter</Text>
                                        </Space>
                                        <Space size={4}>
                                            <Tag style={{ fontSize: 10, margin: 0, background: isDarkMode ? '#1f1f1f' : undefined, borderColor: isDarkMode ? '#434343' : undefined, color: isDarkMode ? '#a6a6a6' : undefined }}>raw</Tag>
                                            <Text style={{ fontSize: 11, color: isDarkMode ? '#8c8c8c' : '#8c8c8c' }}>Direct value</Text>
                                        </Space>
                                    </div>
                                </div>
                                <div style={{ padding: '6px 12px' }}>
                                    <Tree
                                        showLine={{ showLeafIcon: false }}
                                        treeData={treeData}
                                        titleRender={renderTreeTitle}
                                        expandedKeys={expandedKeys}
                                        onExpand={setExpandedKeys}
                                        selectedKeys={selectedNode ? [`node:${selectedNode.id}`] : []}
                                        style={{ fontSize: 13, background: 'transparent', color: isDarkMode ? '#d9d9d9' : undefined }}
                                        blockNode
                                    />
                                </div>
                            </div>
                        )}
                    </Spin>
                </div>

                <div style={{ flex: 1, padding: '16px 20px', overflow: 'auto' }}>
                    {selectedNode && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                            <Text style={{ fontSize: 15, fontWeight: 600, color: isDarkMode ? '#d9d9d9' : undefined }}>{selectedNode.name}</Text>
                            {selectedNode.level < 5 && (
                                <Button size="small" icon={<PlusOutlined />} onClick={() => openCreateNode(selectedNode)} style={{ borderColor: isDarkMode ? '#434343' : undefined, color: isDarkMode ? '#d9d9d9' : undefined }}>
                                    Add Sub-area
                                </Button>
                            )}
                        </div>
                    )}
                    <DetailPanel
                        node={selectedNode}
                        nodes={nodes}
                        isDarkMode={isDarkMode}
                        onEdit={openEditNode}
                        onRemoveTag={handleRemoveTag}
                        onValueModeChange={handleValueModeChange}
                    />
                </div>
            </div>

            <Modal
                title={
                    nodeModal.editing
                        ? `Edit: ${nodeModal.editing.name}`
                        : nodeModal.parentNode
                            ? `New sub-area under "${nodeModal.parentNode.name}"`
                            : 'New Root Area'
                }
                open={nodeModal.open}
                onOk={handleNodeSubmit}
                onCancel={() => { setNodeModal({ open: false, editing: null, parentNode: null }); setShowTagFields(false); }}
                okText="Save"
                destroyOnHidden
                width={460}
                styles={{
                    header: { backgroundColor: isDarkMode ? '#1f1f1f' : '#fff' },
                    content: { backgroundColor: isDarkMode ? '#1f1f1f' : '#fff' }
                }}
            >
                <Form form={nodeForm} layout="vertical" style={{ marginTop: 16 }}>
                    {(nodeModal.parentNode || nodeModal.editing) && (
                        <div style={{
                            padding: '6px 10px', borderRadius: 6, marginBottom: 12,
                            background: isDarkMode ? '#141414' : '#f5f5f5', 
                            border: isDarkMode ? '1px solid #303030' : undefined,
                            fontSize: 12, color: isDarkMode ? '#8c8c8c' : '#8c8c8c',
                        }}>
                            {nodeModal.editing
                                ? `Level ${nodeModal.editing.level} · ${LEVEL_LABELS[(nodeModal.editing.level - 1) % LEVEL_LABELS.length]}`
                                : `Level ${nodeModal.parentNode.level + 1} · ${LEVEL_LABELS[nodeModal.parentNode.level % LEVEL_LABELS.length]} under ${nodeModal.parentNode.name}`
                            }
                        </div>
                    )}
                    <Form.Item name="level" hidden><Input /></Form.Item>
                    <Form.Item name="name" label={<span style={{ color: isDarkMode ? '#d9d9d9' : undefined }}>Area Name</span>} rules={[{ required: true, message: 'Name is required' }]}>
                        <Input placeholder="e.g. Finance Room, Building A" autoFocus />
                    </Form.Item>
                    <Form.Item name="sort_order" label={<span style={{ color: isDarkMode ? '#d9d9d9' : undefined }}>Sort Order</span>}
                        tooltip="Lower numbers appear first among siblings">
                        <Input type="number" min={0} style={{ width: 100 }} />
                    </Form.Item>
                    <Divider style={{ margin: '8px 0 12px', borderColor: isDarkMode ? '#303030' : undefined }}>
                        <Text style={{ fontSize: 12, color: isDarkMode ? '#595959' : '#8c8c8c' }}>Energy Tag (optional)</Text>
                    </Divider>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: showTagFields ? 12 : 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Text style={{ fontSize: 13, color: isDarkMode ? '#d9d9d9' : undefined }}>Assign a tag to this area</Text>
                            <Tooltip title="Tags let this area directly measure energy. Leave off if it should aggregate from child areas.">
                                <InfoCircleOutlined style={{ color: isDarkMode ? '#595959' : '#bfbfbf', fontSize: 12 }} />
                            </Tooltip>
                        </div>
                        <Switch
                            size="small"
                            checked={showTagFields}
                            onChange={checked => {
                                setShowTagFields(checked);
                                if (!checked) nodeForm.setFieldsValue({ payload_tag: undefined, device_id: undefined });
                            }}
                        />
                    </div>
                    {showTagFields && (
                        <div style={{
                            padding: 12, borderRadius: 8, marginTop: 8,
                            background: isDarkMode ? '#141414' : '#fafafa', 
                            border: isDarkMode ? '1px solid #303030' : '1px solid #f0f0f0',
                        }}>
                            <Form.Item name="payload_tag" label={<span style={{ color: isDarkMode ? '#a6a6a6' : undefined }}>Tag</span>}
                                rules={[{ required: true, message: 'Select a tag' }]}
                                style={{ marginBottom: 12 }}>
                                <Select
                                    showSearch
                                    placeholder="Search by name or device…"
                                    filterOption={(input, option) =>
                                        (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                                    }
                                    options={tagsForModal.map(t => ({
                                        label: `${t.display_name || t.payload_tag} (${t.device_id})${t.unit ? ' · ' + t.unit : ''}`,
                                        value: t.payload_tag,
                                        tag: t,
                                    }))}
                                    onChange={(val, opt) => {
                                        if (opt?.tag) nodeForm.setFieldValue('device_id', opt.tag.device_id);
                                    }}
                                />
                            </Form.Item>
                            <Form.Item name="device_id" hidden><Input /></Form.Item>
                            <Form.Item name="value_mode" label={<span style={{ color: isDarkMode ? '#a6a6a6' : undefined }}>Value Mode</span>} style={{ marginBottom: 0 }}
                                tooltip="Use 'delta' for cumulative kWh meters (current − previous reading). Use 'raw' for values that already represent per-period usage.">
                                <Select>
                                    <Option value="delta">Δ delta — difference between consecutive readings</Option>
                                    <Option value="raw">raw — use value as-is</Option>
                                </Select>
                            </Form.Item>
                        </div>
                    )}
                </Form>
            </Modal>
        </div>
    );
}