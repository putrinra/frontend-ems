// frontend-ems/src/components/SharedTopBar.jsx
import React, { useState, useEffect } from 'react';
import { Button, Dropdown, Typography, Badge, ConfigProvider, theme } from 'antd';
import { Bell, Home, LogOut, Moon, Settings, Sun, User, Expand, Shrink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import NotificationPage from './NotificationPage.jsx';
import { fetchAlarmNotifications, markAlarmAsRead, clearAlarmNotification, markAllAlarmsAsRead } from '../api/alarmNotificationApi.js';
import { CloseOutlined } from '@ant-design/icons';

const { Text } = Typography;

export default function SharedTopBar({
    isDarkMode,
    setIsDarkMode,
    user,
    role = '',
    onSignOut,
    leftContent,
    containerClassName = "",
    containerStyle = {},
    rightClassName = "",
    showFullscreen = false,
}) {
    const navigate = useNavigate();
    const normalizedRole = String(role || '').trim().toLowerCase();
    const canAcknowledge = normalizedRole === 'admin' || normalizedRole === 'editor';

    const [time, setTime] = useState('');
    useEffect(() => {
        const update = () => {
            setTime(new Date().toLocaleString('en-GB', {
                weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
                hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
            }).replace(',', ''));
        };
        update();
        const id = setInterval(update, 1000);
        return () => clearInterval(id);
    }, []);

    const [isFullscreen, setIsFullscreen] = useState(false);
    useEffect(() => {
        if (!showFullscreen) return;
        const h = () => setIsFullscreen(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', h);
        return () => document.removeEventListener('fullscreenchange', h);
    }, [showFullscreen]);

    const handleToggleFullscreen = () => {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => { });
        else document.exitFullscreen();
    };

    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isNotifOpen, setIsNotifOpen] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);

    const loadNotifications = async () => {
        try {
            const res = await fetchAlarmNotifications({ limit: 50, offset: 0 });
            setNotifications(res.data || []);
            setUnreadCount(res.unread_count || 0);
        } catch (error) {
            console.error("Failed to fetch notifications", error);
        }
    };

    useEffect(() => {
        let isMounted = true;

        const run = async () => {
            try {
                const res = await fetchAlarmNotifications({ limit: 50, offset: 0 });
                if (!isMounted) return;
                setNotifications(res.data || []);
                setUnreadCount(res.unread_count || 0);
            } catch (error) {
                console.error("Failed to fetch notifications", error);
            }
        };

        run();
        const intervalId = setInterval(run, 15000);

        return () => {
            isMounted = false;
            clearInterval(intervalId);
        };
    }, []);

    const handleMarkRead = async (id) => {
        try {
            await markAlarmAsRead(id);
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (error) {
            console.error("Failed to mark read", error);
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await markAllAlarmsAsRead();
            setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
            setUnreadCount(0);
        } catch (error) {
            console.error("Failed to mark all as read", error);
        }
    };

    const handleClear = async (id) => {
        try {
            await clearAlarmNotification(id);
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_cleared: true, is_read: true } : n));
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (error) {
            console.error("Failed to clear alarm", error);
        }
    };

    const popupNotifications = notifications.filter(n => !n.is_cleared);
    const notificationItems = [];

    if (popupNotifications.length === 0) {
        notificationItems.push({
            key: 'notif-empty',
            label: (
                <div style={{ padding: '16px 24px', textAlign: 'center', minWidth: '260px' }}>
                    <Text type="secondary" style={{ color: isDarkMode ? '#8c8c8c' : '#bfbfbf' }}>No new notifications</Text>
                </div>
            ),
            disabled: true,
            style: { cursor: 'default' }
        });
    } else {
        popupNotifications.forEach(n => {
            const rawStatus = n.new_status || '';
            const summaryStatus = rawStatus.replace('_', ' ');
            notificationItems.push({
                key: `notif-${n.id}`,
                label: (
                    <div style={{ padding: '4px 0', minWidth: '260px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div
                            style={{ flex: 1 }}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (canAcknowledge && !n.is_read) handleMarkRead(n.id);
                            }}
                            title={canAcknowledge && !n.is_read ? "Click to mark as read" : ""}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                                {!n.is_read && <div style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#ff4d4f', flexShrink: 0 }} />}
                                <Text strong style={{ color: isDarkMode ? '#d9d9d9' : '#262626', fontSize: '13px', lineHeight: 1.2 }}>{n.device_id}</Text>
                            </div>
                            <Text style={{ fontSize: '12px', display: 'block', color: isDarkMode ? '#a6a6a6' : '#595959', lineHeight: 1.2 }}>
                                {n.display_name || n.payload_tag} : <Text style={{ fontSize: '10px', color: rawStatus.includes('CRITICAL') || rawStatus === 'ERROR' ? '#ff4d4f' : '#faad14' }}>{summaryStatus}</Text>
                            </Text>
                            <Text type="secondary" style={{ fontSize: '10px', color: isDarkMode ? '#666666' : '#bfbfbf' }}>
                                {n.created_at}
                            </Text>
                        </div>
                        {canAcknowledge && (
                            <Button
                                type="text"
                                size="small"
                                icon={<CloseOutlined style={{ fontSize: '11px' }} />}
                                onClick={(e) => { e.stopPropagation(); handleClear(n.id); }}
                                style={{ width: 24, height: 24, minWidth: 24, color: isDarkMode ? '#8c8c8c' : '#bfbfbf' }}
                            />
                        )}
                    </div>
                )
            });
        });
    }

    const currentUser = user || 'Guest';

    const settingsMenuItems = [
        {
            key: 'user-info',
            label: (
                <div style={{ padding: '4px 0', borderBottom: isDarkMode ? '1px solid #303030' : '1px solid #f0f0f0', marginBottom: '4px' }}>
                    <Text strong style={{ display: 'block' }}>{currentUser}</Text>
                    <Text type="secondary" style={{ fontSize: '12px' }}>{normalizedRole || currentUser.toLowerCase()}</Text>
                </div>
            ),
            icon: <User size={16} />,
            disabled: true,
        },
        { key: 'portal', label: 'App Launcher (Portal)', icon: <Home size={16} />, onClick: () => navigate('/portal') },
        { type: 'divider' },
        { key: 'logout', label: 'Logout', icon: <LogOut size={16} color="#ff4d4f" />, onClick: onSignOut, danger: true },
    ];

    return (
        <ConfigProvider theme={{ algorithm: isDarkMode ? theme.darkAlgorithm : theme.defaultAlgorithm }}>
            <header
                className={containerClassName}
                style={{
                    ...containerStyle,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'nowrap',
                    overflow: 'hidden'
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                    {leftContent}
                </div>

                <div className={rightClassName} style={rightClassName ? undefined : { display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0 }}>
                    <Text style={{ color: isDarkMode ? '#d9d9d9' : '#595959', fontSize: '14px', marginRight: '4px', whiteSpace: 'nowrap' }}>{time}</Text>
                    <Button type="text" shape="circle" icon={isDarkMode ? <Sun size={20} color="#ffffff" /> : <Moon size={20} color="#595959" />} onClick={() => setIsDarkMode((d) => !d)} />

                    <Dropdown
                        menu={{ items: notificationItems }}
                        placement="bottomRight"
                        trigger={['click']}
                        open={isDropdownOpen}
                        onOpenChange={setIsDropdownOpen}
                        dropdownRender={(menu) => (
                            <div style={{
                                backgroundColor: isDarkMode ? '#1f1f1f' : '#ffffff',
                                borderRadius: '8px',
                                boxShadow: isDarkMode ? '0 6px 16px 0 rgba(0, 0, 0, 0.3)' : '0 6px 16px 0 rgba(0, 0, 0, 0.08)',
                                display: 'flex',
                                flexDirection: 'column',
                            }}>
                                <div style={{
                                    padding: '12px 16px',
                                    borderBottom: isDarkMode ? '1px solid #303030' : '1px solid #f0f0f0',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                }}>
                                    <Text strong style={{ fontSize: '14px', color: isDarkMode ? '#ffffff' : '#262626' }}>Notifications</Text>
                                    {canAcknowledge && unreadCount > 0 && (
                                        <Button
                                            type="link"
                                            size="small"
                                            onClick={(e) => { e.stopPropagation(); handleMarkAllRead(); }}
                                            style={{ fontSize: '12px', padding: 0, height: 'auto' }}
                                        >
                                            Mark all as read
                                        </Button>
                                    )}
                                </div>

                                <div style={{ maxHeight: '350px', overflowY: 'auto', overflowX: 'hidden' }}>
                                    {React.cloneElement(menu, { style: { boxShadow: 'none', borderRadius: 0, maxHeight: 'none', overflow: 'visible' } })}
                                </div>

                                <div
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setIsDropdownOpen(false);
                                        setIsNotifOpen(true);
                                    }}
                                    style={{
                                        padding: '12px 0',
                                        borderTop: isDarkMode ? '1px solid #303030' : '1px solid #f0f0f0',
                                        textAlign: 'center',
                                        cursor: 'pointer',
                                        backgroundColor: isDarkMode ? '#141414' : '#fafafa',
                                        borderRadius: '0 0 8px 8px',
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#262626' : '#f0f0f0'}
                                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#141414' : '#fafafa'}
                                >
                                    <Text strong style={{ color: '#1677ff' }}>View All Activities</Text>
                                </div>
                            </div>
                        )}
                    >
                        <Button type="text" shape="circle" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Badge count={unreadCount} size="small" offset={[-2, 4]} styles={{ indicator: { fontSize: '10px', minWidth: '14px', height: '14px', lineHeight: '14px', padding: '0 4px' } }}>
                                <Bell size={20} color={isDarkMode ? '#ffffff' : '#595959'} />
                            </Badge>
                        </Button>
                    </Dropdown>

                    <Dropdown menu={{ items: settingsMenuItems }} placement="bottomRight" trigger={['click']}>
                        <Button type="text" shape="circle" icon={<Settings size={20} color={isDarkMode ? '#ffffff' : '#595959'} />} />
                    </Dropdown>

                    {showFullscreen && (
                        <Button type="text" shape="circle" onClick={handleToggleFullscreen} icon={isFullscreen ? <Shrink size={18} color={isDarkMode ? '#ffffff' : '#595959'} /> : <Expand size={18} color={isDarkMode ? '#ffffff' : '#595959'} />} />
                    )}
                </div>

                <NotificationPage
                    open={isNotifOpen}
                    onClose={() => setIsNotifOpen(false)}
                    isDarkMode={isDarkMode}
                    role={normalizedRole}
                    onRefresh={() => loadNotifications()}
                />
            </header>
        </ConfigProvider>
    );
}