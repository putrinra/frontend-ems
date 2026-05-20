// frontend-ems/src/pages/user-management/components/topbar.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import SharedTopBar from '../../../components/SharedTopBar.jsx';

export default function UserManagementTopBar({ isDarkMode, setIsDarkMode, user, role, onSignOut }) {
  const navigate = useNavigate();

  const leftContent = (
    <div className="um-left" style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
      <button
        type="button"
        className="um-brand-btn"
        onClick={() => navigate('/portal')}
        style={{ width: '100%', minWidth: 0, overflow: 'hidden', textAlign: 'left', display: 'flex', flexDirection: 'column' }}
      >
        <span
          className="um-brand-title"
          style={{ width: '100%', color: isDarkMode ? '#ffffff' : undefined, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          User Management
        </span>
        <span
          className="um-brand-subtitle"
          style={{ width: '100%', color: isDarkMode ? '#a6a6a6' : undefined, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          Manage users and access roles
        </span>
      </button>
    </div>
  );

  return (
    <SharedTopBar
      isDarkMode={isDarkMode}
      setIsDarkMode={setIsDarkMode}
      user={user}
      role={role}
      onSignOut={onSignOut}
      containerClassName="um-topbar"
      containerStyle={{
        backgroundColor: isDarkMode ? '#1f1f1f' : '#ffffff',
        borderBottom: isDarkMode ? '1px solid #303030' : '1px solid #E5E5E5',
      }}
      leftContent={leftContent}
    />
  );
}