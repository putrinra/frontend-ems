import React, { useState } from 'react'
import './efortech-portal.css'
import efortechLogo from '../../assets/efortech_logo.png'
import { Activity, CalendarClock, Server, ShieldPlus, Search } from 'lucide-react'

// Grafana served at /grafana/ by outer nginx
const DASHBOARD_URL = '/grafana/?orgId=1&from=now-6h&to=now&timezone=browser'
const ECOWATCH_URL = '/ecowatch/area-usage'
const PROJECT_URL = '/project'
const USER_MANAGEMENT_URL = '/user-management'

function buildPortalGroups({ canAccessProject, canAccessUserManagement }) {
  return [
    {
      title: 'Data Workspace',
      services: [
        canAccessProject && {
          key: 'project',
          label: 'Project Management',
          url: PROJECT_URL,
          icon: Server,
        },
      ].filter(Boolean),
    },
    {
      title: 'Insight & Monitoring',
      services: [
        {
          key: 'grafana-dashboard',
          label: 'Dashboard Grafana',
          url: DASHBOARD_URL,
          icon: CalendarClock,
          cardClassName: 'portal-card-primary',
        },
        {
          key: 'ecowatch',
          label: 'ECOWatch',
          url: ECOWATCH_URL,
          icon: Activity,
        },
      ],
    },
    {
      title: 'Setting',
      services: [
        canAccessUserManagement && {
          key: 'user-management',
          label: 'User Management',
          url: USER_MANAGEMENT_URL,
          icon: ShieldPlus,
          cardClassName: 'portal-card-admin',
        },
      ].filter(Boolean),
    },
  ].filter((group) => group.services.length > 0)
}

function PortalPage({ user, role, onSignOut }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [isHovered, setIsHovered] = useState(false)
  const [isFocused, setIsFocused] = useState(false)

  const normalizedRole = String(role || '').trim().toLowerCase()
  const canAccessProject = normalizedRole === 'admin' || normalizedRole === 'editor'
  const canAccessUserManagement = normalizedRole === 'admin'
  const portalGroups = buildPortalGroups({ canAccessProject, canAccessUserManagement })

  const filteredGroups = portalGroups.map(group => ({
    ...group,
    services: group.services.filter(service =>
      service.label.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })).filter(group => group.services.length > 0)

  const isSearchExpanded = isHovered || isFocused || searchQuery.length > 0;
  let searchContainerClass = "portal-search-container";
  if (isFocused) {
    searchContainerClass += " is-focused";
  } else if (isSearchExpanded) {
    searchContainerClass += " is-expanded";
  }

  return (
    <main className="portal-page">
      <header className="portal-topbar">
        <div className="portal-left">
          <img className="portal-logo" src={efortechLogo} alt="Efortech" />
        </div>
        
        <div className="portal-right" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          
          <div 
            className={searchContainerClass}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <Search size={16} className="portal-search-icon" />
            <input
              type="text"
              className="portal-search-input"
              placeholder="Search services..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
            />
          </div>

          <span className="portal-user">{user} {normalizedRole ? `(${normalizedRole})` : ''}</span>
          <button type="button" className="portal-signout-btn" onClick={onSignOut}>Sign out</button>
        </div>
      </header>

      <section className="portal-content">
        <h1>Welcome, {user}</h1>
        <p>Choose a service to get started.</p>

        {filteredGroups.length === 0 ? (
          <div style={{ marginTop: '40px', color: '#8c8c8c', fontStyle: 'italic', textAlign: 'center' }}>
            No services match "{searchQuery}"
          </div>
        ) : (
          filteredGroups.map((group) => (
            <div key={group.title} className="portal-group">
              <h2>{group.title}</h2>
              <div className="portal-grid">
                {group.services.map((service) => {
                  const Icon = service.icon

                  return (
                    <button
                      key={service.key}
                      type="button"
                      className={`portal-card ${service.cardClassName || ''}`.trim()}
                      onClick={() => {
                        window.location.href = service.url
                      }}
                    >
                      <div className="portal-card-icon">
                        <Icon size={22} strokeWidth={2.5} aria-hidden="true" />
                      </div>
                      <span>{service.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))
        )}
      </section>
    </main>
  )
}

export default PortalPage