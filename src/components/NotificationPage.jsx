// frontend-ems/src/components/NotificationPage.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Drawer, Table, Typography, Button, Tooltip, Select, DatePicker, Space, Tag, Checkbox } from 'antd';
import { RefreshCw, Filter } from 'lucide-react';
import { CheckOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import {
    fetchAlarmNotifications,
    fetchNotificationFilterOptions,
    markAlarmAsRead,
    markAllAlarmsAsRead,
} from '../api/alarmNotificationApi.js';

const { Text } = Typography;
const { RangePicker } = DatePicker;

const PAGE_SIZE = 50;

const STATUS_COLOR = {
    CRITICAL_HIGH: '#ff4d4f',
    CRITICAL_LOW: '#ff4d4f',
    ERROR: '#ff4d4f',
    WARNING_HIGH: '#faad14',
    WARNING_LOW: '#faad14',
    NORMAL: null,
};

function StatusLabel({ status, isDarkMode }) {
    const raw = (status || '').toUpperCase();
    const text = raw.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
    const color = STATUS_COLOR[raw] || (isDarkMode ? '#8c8c8c' : '#bfbfbf');
    const bold = raw.includes('CRITICAL') || raw === 'ERROR';
    return <span className="notif-text-sm" style={{ color, fontWeight: bold ? 600 : 'normal' }}>{text}</span>;
}

export default function NotificationPage({ open, onClose, isDarkMode, role = '', onRefresh }) {
    const normalizedRole = String(role || '').trim().toLowerCase();
    const isAdmin = normalizedRole === 'admin';
    const canAcknowledge = isAdmin || normalizedRole === 'editor';

    const [notifications, setNotifications] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);

    const [filterOptions, setFilterOptions] = useState({ devices: [], tags_by_device: {} });
    const [filterDevices, setFilterDevices] = useState([]);
    const [filterTags, setFilterTags] = useState([]);
    const [filterDateRange, setFilterDateRange] = useState(null);
    const [appliedFilters, setAppliedFilters] = useState({});

    const availableTags = useMemo(() => {
        if (!filterDevices.length) return Object.values(filterOptions.tags_by_device).flat();
        return filterDevices.flatMap(d => filterOptions.tags_by_device[d] || []);
    }, [filterDevices, filterOptions]);

    const deviceOptions = useMemo(() => {
        return filterOptions.devices.map(d => ({
            label: (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Checkbox checked={filterDevices.includes(d)} style={{ pointerEvents: 'none' }} />
                    <span className="notif-text-sm">{d}</span>
                </div>
            ),
            value: d,
            searchLabel: d,
        }));
    }, [filterOptions.devices, filterDevices]);

    const tagOptions = useMemo(() => {
        return availableTags.map(t => {
            const labelStr = t.display_name || t.payload_tag;
            return {
                label: (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Checkbox checked={filterTags.includes(t.payload_tag)} style={{ pointerEvents: 'none' }} />
                        <span className="notif-text-sm">{labelStr}</span>
                    </div>
                ),
                value: t.payload_tag,
                searchLabel: labelStr,
            };
        });
    }, [availableTags, filterTags]);

    const loadFilterOptions = useCallback(async () => {
        try {
            const opts = await fetchNotificationFilterOptions();
            setFilterOptions(opts);
        } catch (e) {
            console.error("Failed to load filter options", e);
        }
    }, []);

    const loadData = useCallback(async (currentPage, filters = {}) => {
        setLoading(true);
        try {
            const offset = (currentPage - 1) * PAGE_SIZE;
            const res = await fetchAlarmNotifications({
                limit: PAGE_SIZE,
                offset,
                dateFrom: filters.dateFrom,
                dateTo: filters.dateTo,
                deviceIds: filters.deviceIds?.length ? filters.deviceIds : undefined,
                payloadTags: filters.payloadTags?.length ? filters.payloadTags : undefined,
            });
            setNotifications(res.data || []);
            setTotal(res.total || 0);
        } catch (e) {
            console.error("Failed to load notifications", e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (filterDevices.length === 0) return;

        setFilterTags(prevTags => {
            const filtered = prevTags.filter(t =>
                filterDevices.some(d =>
                    (filterOptions.tags_by_device[d] || []).some(tag => tag.payload_tag === t)
                )
            );
            return filtered.length === prevTags.length ? prevTags : filtered;
        });
    }, [filterDevices, filterOptions]);

    useEffect(() => {
        if (!open) return;
        loadFilterOptions();
        loadData(1, {});
        setPage(1);
        setAppliedFilters({});
        setFilterDevices([]);
        setFilterTags([]);
        setFilterDateRange(null);
    }, [open, loadFilterOptions, loadData]);

    const handleSearch = () => {
        const filters = {
            dateFrom: filterDateRange?.[0]?.toISOString(),
            dateTo: filterDateRange?.[1]?.toISOString(),
            deviceIds: filterDevices,
            payloadTags: filterTags,
        };
        setAppliedFilters(filters);
        setPage(1);
        loadData(1, filters);
    };

    const handleReset = () => {
        setFilterDevices([]);
        setFilterTags([]);
        setFilterDateRange(null);
        setAppliedFilters({});
        setPage(1);
        loadData(1, {});
    };

    const handlePageChange = (newPage) => {
        setPage(newPage);
        loadData(newPage, appliedFilters);
    };

    const handleMarkRead = async (id) => {
        try {
            await markAlarmAsRead(id);
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
        } catch (e) {
            console.error("Failed to mark read", e);
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await markAllAlarmsAsRead();
            setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
            if (onRefresh) onRefresh();
        } catch (e) {
            console.error("Failed to mark all as read", e);
        }
    };

    const hasUnread = notifications.some(n => !n.is_read);
    const activeFilterCount = [appliedFilters.deviceIds?.length > 0, appliedFilters.payloadTags?.length > 0, !!appliedFilters.dateFrom].filter(Boolean).length;

    const borderColor = isDarkMode ? '#303030' : '#f0f0f0';
    const textColor = isDarkMode ? '#d9d9d9' : '#262626';
    const subColor = isDarkMode ? '#8c8c8c' : '#8c8c8c';

    const actionColumn = canAcknowledge ? {
        title: 'Action',
        key: 'action',
        align: 'center',
        width: isAdmin ? 140 : 80,
        render: (_, record) => {
            if (!record.is_read) {
                return (
                    <Tooltip title="Mark as Read">
                        <Button
                            type="text"
                            size="small"
                            icon={<CheckOutlined />}
                            style={{ color: subColor }}
                            onClick={() => handleMarkRead(record.id)}
                        />
                    </Tooltip>
                );
            }
            if (isAdmin) {
                return (
                    <div style={{ textAlign: 'left' }}>
                        <Text className="notif-text-xs" style={{ fontStyle: 'italic', color: subColor, display: 'block' }}>
                            Viewed by <strong style={{ color: textColor }}>{record.read_by || '—'}</strong>
                        </Text>
                        {record.read_at && (
                            <Text className="notif-text-xs" style={{ color: isDarkMode ? '#595959' : '#bfbfbf' }}>
                                {record.read_at}
                            </Text>
                        )}
                    </div>
                );
            }
            return (
                <Text type="secondary" className="notif-text-xs" style={{ fontStyle: 'italic', color: isDarkMode ? '#434343' : '#d9d9d9' }}>
                    Viewed
                </Text>
            );
        }
    } : null;

    const columns = [
        {
            title: '#',
            key: 'no',
            width: 50,
            align: 'center',
            render: (_, __, idx) => (
                <Text className="notif-text-sm" style={{ color: subColor }}>{(page - 1) * PAGE_SIZE + idx + 1}</Text>
            ),
        },
        {
            title: 'Time',
            dataIndex: 'created_at',
            key: 'created_at',
            width: 145,
            render: (text) => <Text className="notif-text-sm" style={{ color: isDarkMode ? '#a6a6a6' : '#595959' }}>{text}</Text>,
        },
        {
            title: 'Device',
            dataIndex: 'device_id',
            key: 'device_id',
            render: (text, record) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {!record.is_read && (
                        <div style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#ff4d4f', flexShrink: 0 }} />
                    )}
                    <Text className="notif-text" strong style={{ color: textColor }}>{text}</Text>
                </div>
            ),
        },
        {
            title: 'Tag',
            key: 'tag',
            render: (_, record) => (
                <Text className="notif-text-sm" style={{ color: isDarkMode ? '#a6a6a6' : '#595959' }}>
                    {record.display_name || record.payload_tag}
                </Text>
            ),
        },
        {
            title: 'Value',
            key: 'value',
            align: 'right',
            width: 100,
            render: (_, record) => (
                <Text className="notif-text" style={{ color: textColor, fontWeight: 500 }}>
                    {record.value} {record.unit || ''}
                </Text>
            ),
        },
        {
            title: 'Status Change',
            key: 'status',
            render: (_, record) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <StatusLabel status={record.previous_status} isDarkMode={isDarkMode} />
                    <span className="notif-text-xs" style={{ color: isDarkMode ? '#434343' : '#d9d9d9' }}>→</span>
                    <StatusLabel status={record.new_status} isDarkMode={isDarkMode} />
                </div>
            ),
        },
        ...(actionColumn ? [actionColumn] : []),
    ];

    return (
        <Drawer
            title={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingRight: 24, flexWrap: 'wrap', gap: 8 }}>
                    <span className="notif-drawer-title" style={{ color: textColor }}>Notification History</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {canAcknowledge && hasUnread && (
                            <Button type="link" size="small" className="notif-text-sm" onClick={handleMarkAllRead} style={{ padding: 0 }}>
                                Mark all as read
                            </Button>
                        )}
                        <Button
                            type="text"
                            size="middle"
                            icon={<RefreshCw size={16} style={{ color: subColor }} />}
                            onClick={() => loadData(page, appliedFilters)}
                            loading={loading}
                            title="Refresh"
                        />
                    </div>
                </div>
            }
            placement="right"
            onClose={onClose}
            open={open}
            width={isAdmin ? 1020 : 900}
            rootClassName="responsive-drawer"
            styles={{
                header: {
                    backgroundColor: isDarkMode ? '#141414' : '#ffffff',
                    borderBottom: `1px solid ${borderColor}`,
                },
                body: {
                    backgroundColor: isDarkMode ? '#141414' : '#ffffff',
                },
                mask: { backgroundColor: isDarkMode ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.45)' },
            }}
            closeIcon={<span style={{ color: isDarkMode ? '#bfbfbf' : '#595959' }}>✕</span>}
        >
            <div style={{ padding: '14px 0 12px', borderBottom: `1px solid ${borderColor}`, marginBottom: 12 }}>
                <div className="notif-filter-container" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Filter size={14} style={{ color: subColor }} />
                    </div>

                    <div className="notif-time-filter" style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 280px', minWidth: 240, maxWidth: '100%' }}>
                        <span className="notif-text-sm" style={{ color: textColor, fontWeight: 500, whiteSpace: 'nowrap' }}>Time </span>
                        <RangePicker
                            value={filterDateRange}
                            onChange={setFilterDateRange}
                            allowClear
                            size="middle"
                            showTime={{ format: 'HH:mm' }}
                            format="YYYY-MM-DD HH:mm"
                            placeholder={['Start Time', 'End Time']}
                            presets={[
                                { label: 'Last 1 Hour', value: [dayjs().subtract(1, 'hour'), dayjs()] },
                                { label: 'Last 24 Hours', value: [dayjs().subtract(24, 'hours'), dayjs()] },
                                { label: 'Today', value: [dayjs().startOf('day'), dayjs().endOf('day')] },
                                { label: 'Last 7 days', value: [dayjs().subtract(7, 'd'), dayjs()] },
                            ]}
                            style={{ width: '100%' }}
                        />
                    </div>

                    <Select
                        mode="multiple"
                        placeholder="Filter by Device"
                        value={filterDevices}
                        onChange={setFilterDevices}
                        size="middle"
                        allowClear
                        maxTagCount={0}
                        maxTagPlaceholder={(omitted) => `${omitted.length} Device${omitted.length > 1 ? 's' : ''} selected`}
                        optionFilterProp="searchLabel"
                        options={deviceOptions}
                        style={{ flex: '1 1 160px', minWidth: 120, maxWidth: '100%' }}
                        dropdownMatchSelectWidth={false}
                    />

                    <Select
                        mode="multiple"
                        placeholder="Filter by Tag"
                        value={filterTags}
                        onChange={setFilterTags}
                        size="middle"
                        allowClear
                        maxTagCount={0}
                        maxTagPlaceholder={(omitted) => `${omitted.length} Tag${omitted.length > 1 ? 's' : ''} selected`}
                        optionFilterProp="searchLabel"
                        options={tagOptions}
                        style={{ flex: '1 1 160px', minWidth: 120, maxWidth: '100%' }}
                        dropdownMatchSelectWidth={false}
                    />

                    <div style={{ display: 'flex', gap: 6, flex: '1 1 120px' }}>
                        <Button type="primary" size="middle" onClick={handleSearch} loading={loading} style={{ flex: 1 }}>Search</Button>
                        <Button size="middle" onClick={handleReset} style={{ flex: 1 }}>Reset</Button>
                    </div>

                    {activeFilterCount > 0 && (
                        <Tag color="blue" className="notif-text-xs" style={{ margin: 0 }}>
                            {activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''} active
                        </Tag>
                    )}
                </div>
            </div>

            <Table
                columns={columns}
                dataSource={notifications}
                rowKey="id"
                size="middle"
                bordered={false}
                loading={loading}
                scroll={{ x: 800 }}
                pagination={{
                    current: page,
                    pageSize: PAGE_SIZE,
                    total,
                    onChange: handlePageChange,
                    showSizeChanger: false,
                    showTotal: (t) => `${t} records`,
                    size: 'small',
                }}
                rowClassName={(record) =>
                    !record.is_read ? (isDarkMode ? 'notif-row-unread-dark' : 'notif-row-unread') : ''
                }
                style={{ marginTop: 4 }}
            />

            <style>{`
                .notif-drawer-title { font-size: 16px; font-weight: 600; }
                .notif-text { font-size: 14px; }
                .notif-text-sm { font-size: 13px; }
                .notif-text-xs { font-size: 11px; }

                .notif-row-unread td { background-color: #f7fcff !important; }
                .notif-row-unread-dark td { background-color: #2d2d30 !important; }
                
                .responsive-drawer .ant-drawer-header { padding: 16px 24px !important; }
                .responsive-drawer .ant-drawer-body { padding: 0 24px 24px 24px !important; }

                @media (max-width: 1024px) {
                    .responsive-drawer .ant-drawer-content-wrapper {
                        width: 100% !important;
                    }
                }

                @media (max-width: 768px) {
                    .notif-drawer-title { font-size: 15px; }
                    .notif-text { font-size: 13px; }
                    .notif-text-sm { font-size: 12px; }
                    .notif-text-xs { font-size: 10px; }

                    .responsive-drawer .ant-drawer-header { padding: 12px 16px !important; }
                    .responsive-drawer .ant-drawer-body { padding: 0 16px 16px 16px !important; }

                    .notif-filter-container { gap: 8px !important; }
                    .notif-time-filter, .notif-filter-container > .ant-select {
                        flex: 1 1 100% !important;
                        max-width: 100% !important;
                    }
                }
            `}</style>
        </Drawer>
    );
}