// frontend-ems/src/pages/project/components/project-page/topbar.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import SharedTopBar from '../../../../components/SharedTopBar.jsx';

export default function ProjectTopBar({ isDarkMode, setIsDarkMode, user, role, onSignOut }) {
  const navigate = useNavigate();

  const leftContent = (
    <div className="project-left" style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
      <button
        type="button"
        className="project-brand-btn"
        onClick={() => navigate('/portal')}
        style={{ width: '100%', minWidth: 0, overflow: 'hidden', textAlign: 'left', display: 'block' }}
      >
        <span
          className="project-brand-title"
          style={{ color: isDarkMode ? '#ffffff' : undefined, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          Project Management
        </span>
        <span
          className="project-brand-subtitle"
          style={{ color: isDarkMode ? '#a6a6a6' : undefined, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          Manage devices and jump into tag configuration from a single workspace.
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
      containerClassName="project-topbar"
      containerStyle={{
        backgroundColor: isDarkMode ? '#1f1f1f' : '#ffffff',
        borderBottom: isDarkMode ? '1px solid #303030' : '1px solid #E5E5E5',
      }}
      rightClassName="project-right project-topbar-tools"
      leftContent={leftContent}
    />
  );
}