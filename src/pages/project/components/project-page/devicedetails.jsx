import { ChevronRight, Cpu, PencilLine } from 'lucide-react'
import { getUnitNumberLabel } from '../../projectStorage.js'

const CONNECTION_STATUS_CLASS = {
  connected: 'is-matched',
  idle: 'is-waiting',
  disconnected: 'is-mismatch',
  unknown: '',
}

function formatPropertyValue(property) {
  const rawValue = property?.value || ''
  if (property?.label === 'Password') {
    return rawValue ? '•'.repeat(Math.max(String(rawValue).length, 8)) : '\u00A0'
  }
  return rawValue || '\u00A0'
}

export default function DeviceDetails({
  activeDevice,
  activeDeviceItems,
  visibleActiveDeviceProperties,
  editDisabled,
  openEditModal,
  handleDeployDevice,
  openTagConfiguration,
}) {
  if (!activeDevice) {
    return (
      <div className="project-empty-state">
        <h2>Select a device</h2>
        <p>Choose one device from the left panel to inspect properties and open its tag manager.</p>
      </div>
    )
  }

  const connStatus = activeDevice.connectionStatus || 'unknown'
  const connLabel = connStatus === 'connected' ? 'ONLINE' : 'OFFLINE'
  const connClass = CONNECTION_STATUS_CLASS[connStatus] || ''

  // Device needs (re)deploy if not deployed or has pending draft tags
  const hasDraftTags = activeDevice.tags.some((t) => t.matchStatus === 'waiting')
  const needsDeploy = !activeDevice.deployed || hasDraftTags

  return (
    <>
      <section className="project-summary-card">
        <div className="project-summary-copy">
          <p className="project-summary-kicker">Selected Device</p>
          <div className="project-summary-title-row">
            <div>
              <h2>{activeDevice.name}</h2>
            </div>
            <div className="project-summary-actions">
              
              {needsDeploy ? (
                <button
                  type="button"
                  className="project-summary-deploy-btn"
                  onClick={handleDeployDevice}
                >
                  Deploy
                </button>
              ) : (
                <span style={{ 
                  fontStyle: 'italic', 
                  color: '#1677ff', // Warna biru khas Ant Design
                  fontSize: '14px',
                  fontWeight: 500,
                  marginRight: '8px'
                }}>
                  Deployed
                </span>
              )}

              <button type="button" className="project-summary-edit-btn" disabled={editDisabled} onClick={openEditModal}>
                <PencilLine size={18} strokeWidth={1.8} />
                Edit
              </button>
            </div>
          </div>
          {needsDeploy && (
            <p className="project-summary-note">Configuration saved as draft. Deploy this device to start polling and publishing data.</p>
          )}
        </div>
        <div className="project-summary-stats">
          <div className="project-stat-card">
            <span>Tags</span>
            <strong>{activeDevice.tags.length}</strong>
          </div>
          <div className="project-stat-card">
            <span>Unit</span>
            <strong>{getUnitNumberLabel(activeDevice)}</strong>
          </div>
          <div className="project-stat-card">
            <span>Status</span>
            <strong>
              <span className={`project-tag-pill project-tag-pill-status ${connClass}`} style={{ fontSize: 13 }}>
                {connLabel}
              </span>
            </strong>
          </div>
        </div>
      </section>

      <div className="project-detail-grid">
        <section className="project-section-card">
          <div className="project-panel-head">
            <div>
              <h2>Tag Access</h2>
              <span>Open tag management directly for the selected device.</span>
            </div>
          </div>
          <div className="project-shortcut-grid">
            {activeDeviceItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className="project-shortcut-card is-tag is-clickable"
                onClick={() => openTagConfiguration(activeDevice, item)}
              >
                <div className="project-shortcut-icon">
                  <Cpu size={18} strokeWidth={1.9} />
                </div>
                <div className="project-shortcut-copy">
                  <strong>{item.label}</strong>
                  <span>Manage device data points</span>
                </div>
                <ChevronRight size={18} strokeWidth={1.9} />
              </button>
            ))}
            {!activeDeviceItems.length && (
              <div className="project-shortcut-empty">No shortcut items available for this device type.</div>
            )}
          </div>
        </section>

        <section className="project-section-card">
          <div className="project-panel-head">
            <div>
              <h2>Device Properties</h2>
              <span>Editable via the selected device action.</span>
            </div>
          </div>
          <div className="project-property-grid">
            {visibleActiveDeviceProperties.map((property) => (
              <div className="project-property-item" key={property.label}>
                <div className="project-property-label">{property.label}</div>
                <div className="project-property-value">{formatPropertyValue(property)}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}