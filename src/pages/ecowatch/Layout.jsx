// frontend-ems/src/pages/ecowatch/Layout.jsx
import React, { useState, useEffect } from 'react';
import { Layout, Menu, Input, Tree, Button, Typography, ConfigProvider, theme } from 'antd';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Menu as MenuIcon, ChevronsLeft, ChevronsRight, Activity, TrendingUp, FileText, Sliders, Search } from 'lucide-react';
import { fetchEcowatchAreaTree, DEFAULT_ECOWATCH_TREE } from './ecowatchApi.js';
import { useAppTheme } from '../../hooks/useAppTheme.js';
import SwipeBackGesture from '../../components/BackButtonArea.jsx';
import SharedTopBar from '../../components/SharedTopBar.jsx';

const { Content, Sider } = Layout;
const { Title } = Typography;

const HIDE_SIDEBAR_PATHS = [
  '/ecowatch/item-summary',
  '/ecowatch/config/area',
  '/ecowatch/config/settings',
];

const SINGLE_SELECT_PATHS = [
  '/ecowatch/loss-analysis',
];

const PAGE_UNIT_HINT = {
  '/ecowatch/area-usage': 'kWh',
  '/ecowatch/tou-period': 'kWh',
  '/ecowatch/energy-ranking': 'kWh',
  '/ecowatch/energy-flow': 'kWh',
  '/ecowatch/loss-analysis': 'kWh',
  '/ecowatch/annual-report': 'kWh',
  '/ecowatch/demand': 'kW',
};

export default function MainLayout({ user = '', role = '', onSignOut }) {
  const { isDarkMode, setIsDarkMode } = useAppTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [areaCollapsed, setAreaCollapsed] = useState(false);
  const [checkedKeys, setCheckedKeys] = useState([]);
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [checkedAreaNodes, setCheckedAreaNodes] = useState([]);
  const [treeNodes, setTreeNodes] = useState(DEFAULT_ECOWATCH_TREE);
  const [treeSearch, setTreeSearch] = useState('');

  const navigate = useNavigate();
  const location = useLocation();
  const normalizedRole = String(role || '').trim().toLowerCase();
  const currentUser = user || 'Guest';

  const menuItems = [
    {
      key: 'energy-monitor',
      label: 'Energy Monitor',
      icon: <Activity size={18} />,
      children: [
        ...(collapsed ? [
          {
            key: 'header-energy',
            label: <span style={{ fontWeight: 600, color: isDarkMode ? '#ffffff' : '#262626' }}>Energy Monitor</span>,
            disabled: true,
            style: { cursor: 'default', pointerEvents: 'none' }
          },
          { type: 'divider' }
        ] : []),
        { key: '/ecowatch/area-usage', label: 'Area Usage' },
        { key: '/ecowatch/demand', label: 'Demand' },
        { key: '/ecowatch/tou-period', label: 'TOU Period' },
        { key: '/ecowatch/item-summary', label: 'Item Summary' },
      ],
    },
    {
      key: 'effect-analysis',
      label: 'Effect Analysis',
      icon: <TrendingUp size={18} />,
      children: [
        ...(collapsed ? [
          {
            key: 'header-effect',
            label: <span style={{ fontWeight: 600, color: isDarkMode ? '#ffffff' : '#262626' }}>Effect Analysis</span>,
            disabled: true,
            style: { cursor: 'default', pointerEvents: 'none' }
          },
          { type: 'divider' }
        ] : []),
        { key: '/ecowatch/energy-ranking', label: 'Energy Ranking' },
        { key: '/ecowatch/energy-flow', label: 'Energy Flow' },
        { key: '/ecowatch/loss-analysis', label: 'Loss Analysis' },
      ],
    },
    {
      key: 'report-management',
      label: 'Report Management',
      icon: <FileText size={18} />,
      children: [
        ...(collapsed ? [
          {
            key: 'header-report',
            label: <span style={{ fontWeight: 600, color: isDarkMode ? '#ffffff' : '#262626' }}>Report Management</span>,
            disabled: true,
            style: { cursor: 'default', pointerEvents: 'none' }
          },
          { type: 'divider' }
        ] : []),
        { key: '/ecowatch/annual-report', label: 'Annual Report' }
      ],
    },
    ...(normalizedRole === 'admin' ? [{
      key: 'configuration',
      label: 'Configuration',
      icon: <Sliders size={18} />,
      children: [
        ...(collapsed ? [
          {
            key: 'header-config',
            label: <span style={{ fontWeight: 600, color: isDarkMode ? '#ffffff' : '#262626' }}>Configuration</span>,
            disabled: true,
            style: { cursor: 'default', pointerEvents: 'none' }
          },
          { type: 'divider' }
        ] : []),
        { key: '/ecowatch/config/area', label: 'Area Config' },
        { key: '/ecowatch/config/settings', label: 'General Settings' },
      ],
    }] : []),
  ];

  const showAreaSidebar = !HIDE_SIDEBAR_PATHS.includes(location.pathname);
  const isSingleSelect = SINGLE_SELECT_PATHS.includes(location.pathname);
  const unitHint = PAGE_UNIT_HINT[location.pathname] ?? null;
  const sidebarLabel = unitHint === 'kW' ? 'Area (kW)' : unitHint === 'kWh' ? 'Area (kWh)' : 'Area';

  useEffect(() => {
    if (!showAreaSidebar) return;
    let cancelled = false;
    fetchEcowatchAreaTree(unitHint)
      .then((tree) => { if (!cancelled) setTreeNodes(tree); })
      .catch(() => { })
      .finally(() => {
        if (!cancelled) {
          setCheckedKeys([]);
          setSelectedKeys([]);
          setCheckedAreaNodes([]);
          setTreeSearch('');
        }
      });
    return () => { cancelled = true; };
  }, [location.pathname, showAreaSidebar, unitHint, isSingleSelect]);

  const handleLogout = async () => {
    if (onSignOut) { onSignOut(); return; }
    await fetch('/api/sign-out', { method: 'POST', credentials: 'include' }).catch(() => { });
    localStorage.removeItem('loggedInUser');
    localStorage.removeItem('userRole');
    navigate('/login');
  };

  const filterTree = (nodes, search) => {
    if (!search) return nodes;
    const s = search.toLowerCase();
    const filter = (list) =>
      list
        .map((n) => {
          const children = filter(n.children || []);
          if (n.title.toLowerCase().includes(s) || children.length > 0) {
            return { ...n, children };
          }
          return null;
        })
        .filter(Boolean);
    return filter(nodes);
  };

  const filteredTree = filterTree(treeNodes, treeSearch);

  return (
    <>
      <SwipeBackGesture onBack={() => navigate(-1)} onNext={() => navigate(1)} />

      <ConfigProvider
        theme={{
          algorithm: isDarkMode ? theme.darkAlgorithm : theme.defaultAlgorithm,
          components: {
            Menu: {
              itemColor: isDarkMode ? '#a6a6a6' : '#595959',
              itemSelectedColor: isDarkMode ? '#ffffff' : '#1677ff',
              itemSelectedBg: isDarkMode ? '#112a45' : '#e6f4ff',
              itemHoverColor: isDarkMode ? '#ffffff' : '#1677ff',
              itemHoverBg: isDarkMode ? '#1f1f1f' : '#e6f4fa',
              itemBorderRadius: 0,
              itemMarginInline: 0,
            },
          },
        }}
      >
        <style>{`
          .ant-menu-inline .ant-menu-item::after,
          .ant-menu-inline .ant-menu-submenu-title::after { display: none !important; }
          .ant-menu-item-selected { position: relative; }
          .ant-menu-item-selected::before { content:""; position:absolute; left:0; top:0; bottom:0; width:3px; background-color:#1677ff; }
          .area-sidebar-collapsed { width: 0 !important; min-width: 0 !important; padding: 0 !important; overflow: hidden !important; border: none !important; }
          ::-webkit-scrollbar {width: 3px; height: 3px; }
          ::-webkit-scrollbar-track {background: transparent; }
          ::-webkit-scrollbar-thumb {
            background: ${isDarkMode ? 'rgba(255, 255, 255, 0.2)' : 'rgba(239, 245, 254, 0.89)'}; 
            border-radius: 10px;}
          ::-webkit-scrollbar-thumb:hover {
            background: ${isDarkMode ? 'rgba(255, 255, 255, 0.4)' : 'rgba(224, 228, 235, 0.89)'}; 
          }
          ::-webkit-scrollbar-corner {background: transparent;}
          
          .ant-menu-inline .ant-menu-submenu-title,
          .ant-menu-inline > .ant-menu-item {
            padding-left: 12px !important;
          }

          .ant-menu-inline .ant-menu-submenu-title {
            font-weight: 600 !important;
          }
          
          .ant-menu-inline .ant-menu-submenu-title .ant-menu-title-content {
            margin-left: 10px !important;
          }
          
          .ant-menu-sub.ant-menu-inline > .ant-menu-item {
            padding-left: 56px !important;
            font-weight: 400 !important;
          }
        `}</style>

        <Layout style={{ height: '100vh', overflow: 'hidden' }}>
          <SharedTopBar
            isDarkMode={isDarkMode}
            setIsDarkMode={setIsDarkMode}
            user={currentUser}
            role={normalizedRole}
            onSignOut={handleLogout}
            showFullscreen={true}
            containerClassName="ant-layout-header"
            containerStyle={{
              padding: '0 24px',
              height: '64px',
              backgroundColor: isDarkMode ? '#141414' : '#ffffff',
              borderBottom: isDarkMode ? '1px solid #303030' : '1px solid #E5E5E5',
              position: 'sticky', top: 0, zIndex: 1000,
            }}
            leftContent={
              <>
                <Button type="text" icon={<MenuIcon size={24} color={isDarkMode ? '#ffffff' : '#000000'} />}
                  onClick={() => setCollapsed(!collapsed)} style={{ padding: 1 }} />
                <Title level={4} className="header-title-text" style={{
                  margin: 0,
                  color: isDarkMode ? '#ffffff' : '#595959',
                  fontWeight: 500,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  Energy Management System
                </Title>
              </>
            }
          />

          <Layout style={{ height: 'calc(100vh - 64px)' }}>
            <Sider width={220} collapsedWidth={52} theme={isDarkMode ? 'dark' : 'light'}
              style={{
                backgroundColor: isDarkMode ? '#141414' : '#ffffff',
                borderRight: isDarkMode ? '1px solid #303030' : '1px solid #f0f0f0',
                paddingTop: '10px', zIndex: 10, height: '100%', overflowY: 'auto',
              }}
              collapsible trigger={null} collapsed={collapsed}>
              <Menu mode="inline" selectedKeys={[location.pathname]}
                defaultOpenKeys={['energy-monitor', 'effect-analysis', 'report-management', 'configuration']}
                style={{ height: '100%', borderRight: 0, backgroundColor: 'transparent' }}
                items={menuItems}
                onClick={({ key }) => navigate(key)} />
            </Sider>

            {showAreaSidebar && (
              <div style={{ position: 'relative', display: 'flex', height: '100%', zIndex: 9 }}>
                <Sider
                  width={245}
                  collapsedWidth={0}
                  collapsible
                  collapsed={areaCollapsed}
                  trigger={null}
                  theme={isDarkMode ? 'dark' : 'light'}
                  style={{
                    backgroundColor: isDarkMode ? '#141414' : '#ffffff',
                    borderRight: isDarkMode ? '1px solid #303030' : '1px solid #f0f0f0',
                    height: '100%',
                    transition: 'all 0.2s ease',
                    overflow: 'hidden',
                  }}
                >
                  {!areaCollapsed && (
                    <div style={{ padding: '16px 12px', height: '100%', overflowY: 'auto' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                        <Title level={5} style={{ margin: 0, fontSize: 13 }}>{sidebarLabel}</Title>
                        {checkedKeys.length > 0 && (
                          <Button
                            type="link"
                            size="small"
                            style={{ padding: 0, fontSize: 11, height: 'auto' }}
                            onClick={() => {
                              setCheckedKeys([]);
                              setSelectedKeys([]);
                              setCheckedAreaNodes([]);
                            }}
                          >
                            Clear
                          </Button>
                        )}
                      </div>

                      <Input
                        placeholder="Search areas…"
                        prefix={<Search size={14} />}
                        size="small"
                        value={treeSearch}
                        onChange={(e) => setTreeSearch(e.target.value)}
                        style={{ marginBottom: 10 }}
                      />

                      <Tree
                        style={{ fontSize: '12px' }}
                        checkable={!isSingleSelect}
                        showLine
                        defaultExpandAll
                        treeData={filteredTree}
                        checkedKeys={checkedKeys}
                        selectedKeys={selectedKeys}
                        onCheck={(keys, info) => {
                          if (!isSingleSelect) {
                            setCheckedKeys(keys);
                            setCheckedAreaNodes(info.checkedNodes);
                          }
                        }}
                        onSelect={(keys, info) => {
                          const clickedKey = info.node.key;
                          const clickedNode = info.node;

                          if (isSingleSelect) {
                            setSelectedKeys([clickedKey]);
                            setCheckedKeys([clickedKey]);
                            setCheckedAreaNodes([clickedNode]);
                          } else {
                            setSelectedKeys(keys);
                            let nextKeys = [...checkedKeys];
                            let nextNodes = [...checkedAreaNodes];
                            if (nextKeys.includes(clickedKey)) {
                              nextKeys = nextKeys.filter((k) => k !== clickedKey);
                              nextNodes = nextNodes.filter((n) => n.key !== clickedKey);
                            } else {
                              nextKeys = [...nextKeys, clickedKey];
                              nextNodes = [...nextNodes, clickedNode];
                            }
                            setCheckedKeys(nextKeys);
                            setCheckedAreaNodes(nextNodes);
                          }
                        }}
                      />
                    </div>
                  )}
                </Sider>

                <div
                  onClick={() => setAreaCollapsed((v) => !v)}
                  style={{
                    position: 'absolute',
                    top: '50%',
                    right: -18,
                    transform: 'translateY(-50%)',
                    width: 18,
                    height: 56,
                    backgroundColor: isDarkMode ? '#1c1c1c' : '#ffffff',
                    borderTop: isDarkMode ? '1px solid #303030' : '1px solid #e0e0e0',
                    borderBottom: isDarkMode ? '1px solid #303030' : '1px solid #e0e0e0',
                    borderRight: isDarkMode ? '1px solid #303030' : '1px solid #e0e0e0',
                    borderLeft: 'none',
                    borderRadius: '0 10px 10px 0',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 10,
                    boxShadow: isDarkMode ? '0 2px 8px rgba(0,0,0,0.6)' : '0 2px 6px rgba(0,0,0,0.08)',
                    transition: 'all 0.2s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = isDarkMode ? '#262626' : '#f5f5f5';
                    e.currentTarget.style.transform = 'translateY(-50%) scale(1.05)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = isDarkMode ? '#1c1c1c' : '#ffffff';
                    e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
                  }}
                >
                  {areaCollapsed ? (
                    <ChevronsRight size={14} color={isDarkMode ? '#d9d9d9' : '#595959'} />
                  ) : (
                    <ChevronsLeft size={14} color={isDarkMode ? '#d9d9d9' : '#595959'} />
                  )}
                </div>
              </div>
            )}

            <Content style={{ padding: '10px', backgroundColor: isDarkMode ? '#000000' : '#f4f7fe', height: '100%', minWidth: 0, overflowY: 'auto' }}>
              <Outlet context={{ isDarkMode, checkedAreaNodes }} />
            </Content>
          </Layout>
        </Layout>
      </ConfigProvider>
    </>
  );
}