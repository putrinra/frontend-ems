// frontend-ems/src/pages/project/components/tag-page/topbar.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import SharedTopBar from '../../../../components/SharedTopBar.jsx';

export default function TagTopBar({ isDarkMode, setIsDarkMode, user, role, onSignOut }) {
  const navigate = useNavigate();

  const leftContent = (
    <div className="project-left" style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
      <button
        type="button"
        className="project-tag-brand-btn"
        onClick={() => navigate('/portal')}
        style={{ width: '100%', minWidth: 0, overflow: 'hidden', textAlign: 'left', display: 'block' }}
      >
        <span
          className="project-tag-brand-title"
          style={{ color: isDarkMode ? '#ffffff' : undefined, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          Tag Configuration
        </span>
        <span
          className="project-tag-brand-subtitle"
          style={{ color: isDarkMode ? '#a6a6a6' : undefined, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          Manage tags for the selected device.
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
      containerClassName="project-tag-topbar"
      containerStyle={{
        backgroundColor: isDarkMode ? '#1f1f1f' : '#ffffff',
        borderBottom: isDarkMode ? '1px solid #303030' : '1px solid #E5E5E5',
      }}
      rightClassName="project-tag-right project-tag-topbar-tools"
      leftContent={leftContent}
    />
  );
}