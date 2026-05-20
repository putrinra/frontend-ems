import { useState } from 'react'
import { List, LayoutGrid, ChevronLeft, ChevronRight, X } from 'lucide-react'

import { getTagAddressValue, getTagMatchTone } from '../../projectStorage.js'

function formatLastValue(value) {
  if (value === null || value === undefined || value === '') return '-'
  return String(value)
}

function formatLastUpdate(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleString('en-GB', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  })
}

export default function TagTable({
  activeDeviceType,
  tagRows,
  selectedTagIds,
  setSelectedTagIds,
  toggleTagSelection,
}) {
  const [viewMode, setViewMode] = useState('table') 
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(100)
  
  const [detailTag, setDetailTag] = useState(null)

  const totalItems = tagRows.length
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1
  const validCurrentPage = Math.min(currentPage, totalPages)
  
  const startIndex = (validCurrentPage - 1) * itemsPerPage
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems)
  const paginatedRows = tagRows.slice(startIndex, endIndex)

  const handlePrevPage = () => {
    setCurrentPage((p) => Math.max(1, p - 1))
    setDetailTag(null) 
  }
  const handleNextPage = () => {
    setCurrentPage((p) => Math.min(totalPages, p + 1))
    setDetailTag(null) 
  }

  const paginatedIds = paginatedRows.map(r => r.id)
  const isAllPaginatedSelected = paginatedIds.length > 0 && paginatedIds.every(id => selectedTagIds.includes(id))

  const handleSelectAllPaginated = (e) => {
    const isChecked = e.target.checked
    if (isChecked) {
      const newSelection = new Set([...selectedTagIds, ...paginatedIds])
      setSelectedTagIds(Array.from(newSelection))
    } else {
      const newSelection = selectedTagIds.filter(id => !paginatedIds.includes(id))
      setSelectedTagIds(newSelection)
    }
  }

  return (
    <div className="project-tag-table-card" style={{ display: 'flex', flexDirection: 'column' }}>
      
      <div 
        className="project-tag-table-top" 
        style={{ 
          display: 'flex', flexDirection: 'row', flexWrap: 'wrap', 
          justifyContent: 'space-between', alignItems: 'center', 
          gap: 16, padding: '12px 20px' 
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input 
            type="checkbox" 
            checked={isAllPaginatedSelected}
            onChange={handleSelectAllPaginated}
            style={{ cursor: 'pointer' }}
          />
          <span className="project-tag-table-control-text">
            All ({totalItems})
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button 
              type="button" onClick={handlePrevPage} disabled={validCurrentPage === 1}
              className="project-tag-icon-btn"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="project-tag-table-control-text" style={{ minWidth: 60, textAlign: 'center' }}>
              {totalItems === 0 ? '0' : `${startIndex + 1}-${endIndex} of ${totalItems}`}
            </span>
            <button 
              type="button" onClick={handleNextPage} disabled={validCurrentPage === totalPages || totalItems === 0}
              className="project-tag-icon-btn"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="project-tag-vert-divider" />

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="project-tag-table-control-text">Records per page</span>
            <select 
              value={itemsPerPage} 
              className="project-tag-table-select"
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value))
                setCurrentPage(1)
                setDetailTag(null)
              }}
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>

          <div className="project-tag-vert-divider" />

          <button 
            type="button" 
            className="project-tag-icon-btn"
            title={viewMode === 'table' ? "Switch to Grid View" : "Switch to Table View"}
            onClick={() => {
              setViewMode(viewMode === 'table' ? 'grid' : 'table')
              setDetailTag(null)
            }}
          >
            {viewMode === 'table' ? <LayoutGrid size={18} strokeWidth={2} /> : <List size={20} strokeWidth={2} />}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
        
        <div className="project-tag-table-wrap" style={{ flex: 1, overflow: 'auto' }}>
          {viewMode === 'table' ? (
            <table className="project-tag-table" style={{ width: '100%', minWidth: '1050px' }}>
              <thead>
                <tr>
                  <th className="project-tag-checkbox-col"></th>
                  <th>Tag Name</th>
                  <th>Type</th>
                  <th className="project-tag-col-hide-sm">Description</th>
                  <th>Address</th>
                  <th className="project-tag-col-hide-sm">Unit</th>
                  <th>Status</th>
                  <th>Last Value</th>
                  <th>Last Update</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRows.map((row) => (
                  <tr 
                    key={row.id} 
                    onClick={() => setDetailTag(row)} 
                    style={{ cursor: 'pointer', backgroundColor: detailTag?.id === row.id ? 'var(--ant-color-primary-bg, #e6f4ff)' : 'transparent' }}
                  >
                    <td className="project-tag-checkbox-col" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedTagIds.includes(row.id)}
                        onChange={() => toggleTagSelection(row.id)}
                      />
                    </td>
                    <td className="project-tag-text-clip" title={row.name}>{row.name}</td>
                    <td><span className="project-tag-pill">{row.type}</span></td>
                    <td className="project-tag-col-hide-sm">{row.description || '-'}</td>
                    <td className="project-tag-text-clip" title={getTagAddressValue(activeDeviceType, row)}>{getTagAddressValue(activeDeviceType, row)}</td>
                    <td className="project-tag-col-hide-sm">{row.unit || '-'}</td>
                    <td><span className={`project-tag-pill project-tag-pill-status is-${row.matchStatus || 'waiting'}`}>{getTagMatchTone(row)}</span></td>
                    <td>{formatLastValue(row.latestValue)}</td>
                    <td>{formatLastUpdate(row.lastTimestamp)}</td>
                  </tr>
                ))}
                {!paginatedRows.length && (
                  <tr><td className="project-tag-empty" colSpan={9}>No tag data available.</td></tr>
                )}
              </tbody>
            </table>
          ) : (
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', 
              gap: 12, 
              padding: '16px 20px'
            }}>
              {paginatedRows.map((row) => {
                const isSelected = selectedTagIds.includes(row.id);
                const isViewed = detailTag?.id === row.id;
                
                let itemClass = "project-tag-grid-item";
                if (isSelected) itemClass += " is-selected";
                if (isViewed) itemClass += " is-viewed";

                return (
                  <div 
                    key={row.id}
                    onClick={() => setDetailTag(row)} 
                    className={itemClass}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleTagSelection(row.id)}
                      onClick={(e) => e.stopPropagation()} 
                      style={{ cursor: 'pointer', flexShrink: 0 }}
                    />
                    <span className="project-tag-grid-text" title={row.name}>
                      {row.name}
                    </span>
                  </div>
                )
              })}
              {!paginatedRows.length && (
                <div className="project-tag-empty" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 20 }}>
                  No tag data available.
                </div>
              )}
            </div>
          )}
        </div>

        {detailTag && viewMode === 'grid' && (
          <div className="project-tag-detail-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h3 className="project-tag-detail-title">Tag Property</h3>
              <button 
                onClick={() => setDetailTag(null)} 
                className="project-tag-icon-btn"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div className="project-tag-detail-label">Tag Type</div>
                <div className="project-tag-detail-value">{detailTag.type || '-'}</div>
              </div>
              <div>
                <div className="project-tag-detail-label">Tag Name</div>
                <div className="project-tag-detail-value">{detailTag.name || '-'}</div>
              </div>
              <div>
                <div className="project-tag-detail-label">Description</div>
                <div className="project-tag-detail-value">{detailTag.description || '-'}</div>
              </div>
              <div>
                <div className="project-tag-detail-label">Address</div>
                <div className="project-tag-detail-value">{getTagAddressValue(activeDeviceType, detailTag)}</div>
              </div>
              <div>
                <div className="project-tag-detail-label">Unit</div>
                <div className="project-tag-detail-value">{detailTag.unit || '-'}</div>
              </div>
              <div>
                <div className="project-tag-detail-label">Match Status</div>
                <div className="project-tag-detail-value">{detailTag.matchStatus || 'Waiting'}</div>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}