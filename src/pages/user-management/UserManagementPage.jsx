// frontend-ems/src/pages/user-management/UserManagementPage.jsx
import {
  ArrowDown, ArrowUp, ArrowUpDown,
  ChevronLeft, ChevronRight,
  Download, Eye, Pencil, Plus, RefreshCw, Search, ShieldCheck, Trash2, Users,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import './user-management.css'
import { DeleteUserModal, UserModal } from './components/modals.jsx'
import SummaryCard from './components/summarycard.jsx'
import UserManagementTopBar from './components/topbar.jsx'
import { useUserManagement } from './hooks/useUserManagement.jsx'
import { formatLastActive } from './userManagementUtils.js'
import { useAppTheme } from '../../hooks/useAppTheme.js'
import SwipeBackGesture from '../../components/BackButtonArea.jsx'
import SuccessActionModal from '../../components/SuccessActionModal.jsx'

function SortableHeader({ label, column, sortConfig, onToggle }) {
  const isActive = sortConfig?.column === column
  const Icon = isActive ? (sortConfig.direction === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
  return (
    <button
      type="button"
      className={`um-sort-btn ${isActive ? 'is-active' : ''}`}
      onClick={() => onToggle(column)}
      data-column={column}
    >
      <span>{label}</span>
      <Icon size={14} aria-hidden="true" style={{ opacity: isActive ? 1 : 0.3 }} />
    </button>
  )
}

export default function UserManagementPage({ user, role, onSignOut }) {
  const navigate = useNavigate()
  const { isDarkMode, setIsDarkMode } = useAppTheme()
  const manager = useUserManagement()

  const {
    search, setSearch, roleFilter, setRoleFilter,
    modalMode, form, sortConfig,
    currentPage, setCurrentPage,
    loadingUsers, savingUser, deletingUserId,
    deleteTarget, deleteConfirmValue, setDeleteConfirmValue,
    pageError, formError,
    paginatedUsers, totalFilteredUsers, totalPages, startIndex, endIndex,
    itemsPerPage, setItemsPerPage,
    summary,
    selectedIds, toggleSelectUser, toggleSelectAllPage, clearSelection,
    allPageSelected, somePageSelected,
    handleFormChange, toggleSort,
    openCreateModal, openEditModal, closeModal,
    openDeleteModal, closeDeleteModal,
    handleSubmit, handleDeleteUser,
    isSyncing, handleSyncUsers,
    isExporting, handleExportUsers,
    oneTimeExportData, setOneTimeExportData, handleOneTimeExport
  } = manager

  const selectionCount = selectedIds.size

  return (
    <>
      <SwipeBackGesture onBack={() => navigate(-1)} onNext={() => navigate(1)} />
      <main className={`um-page ${isDarkMode ? 'is-dark' : ''}`}>
        <UserManagementTopBar
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
          user={user}
          role={role}
          onSignOut={onSignOut}
        />

        <section className="um-content">
          <div className="um-summary-row">
            <SummaryCard icon={<Users size={16} />} label="Total Users" value={summary?.totalUsers || 0} />
            <SummaryCard icon={<ShieldCheck size={16} />} label="Admin" value={summary?.adminUsers || 0} />
            <SummaryCard icon={<Pencil size={16} />} label="Editor" value={summary?.editorUsers || 0} />
            <SummaryCard icon={<Eye size={16} />} label="Viewer" value={summary?.viewerUsers || 0} />
          </div>

          <section className="um-section-card">
            <div className="um-panel-head um-panel-head-actions">
              <div>
                <h2>User Directory</h2>
                {pageError && <span className="um-panel-subtitle">{pageError}</span>}
              </div>

              <div className="um-toolbar-actions">
                <label className="um-search">
                  <Search size={16} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Search user..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>

                <select
                  className="um-filter-select"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                >
                  <option value="all">All roles</option>
                  <option value="admin">Admin</option>
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>

                {selectionCount > 0 && (
                  <button
                    type="button"
                    className="um-action-btn"
                    onClick={handleExportUsers}
                    disabled={isExporting || loadingUsers}
                    title={`Export ${selectionCount} selected user(s) to Excel`}
                    style={{
                      backgroundColor: isDarkMode ? '#162312' : '#f6ffed',
                      color: isDarkMode ? '#49aa19' : '#389e0d',
                      border: `1px solid ${isDarkMode ? '#274916' : '#b7eb8f'}`,
                      opacity: isExporting ? 0.6 : 1,
                    }}
                  >
                    <Download size={16} aria-hidden="true" />
                    <span>{isExporting ? 'Exporting...' : `Export (${selectionCount})`}</span>
                  </button>
                )}

                {selectionCount > 0 && (
                <button
                  type="button"
                  className="um-action-btn um-btn-clear"
                  onClick={clearSelection}
                  title="Clear selection"
                >
                  <span>Clear</span>
                </button>
                )}

                <button
                  type="button"
                  className="um-action-btn"
                  onClick={handleSyncUsers}
                  disabled={isSyncing || loadingUsers}
                  style={{
                    backgroundColor: isDarkMode ? '#141414' : '#ffffff',
                    color: isDarkMode ? '#d9d9d9' : '#595959',
                    border: `1px solid ${isDarkMode ? '#434343' : '#d9d9d9'}`,
                    opacity: (isSyncing || loadingUsers) ? 0.6 : 1,
                  }}
                >
                  <RefreshCw
                    size={16}
                    aria-hidden="true"
                    style={{ animation: isSyncing ? 'spin 1s linear infinite' : 'none' }}
                  />
                  <span>{isSyncing ? 'Syncing...' : 'Sync'}</span>
                </button>

                <button
                  type="button"
                  className="um-action-btn um-action-btn-primary"
                  onClick={openCreateModal}
                  disabled={loadingUsers}
                >
                  <Plus size={16} aria-hidden="true" />
                  <span>Create User</span>
                </button>
              </div>
            </div>

            <div className="um-table-wrap" style={{ padding: 16 }}>
              <table className="um-table">
                <colgroup>
                  <col style={{ width: 40 }} />
                  <col className="um-col-user" />
                  <col className="um-col-email" />
                  <col className="um-col-role" />
                  <col className="um-col-last-updated" />
                  <col className="um-col-last-active" />
                  <col className="um-col-action" />
                </colgroup>

                <thead>
                  <tr>
                    <th style={{ textAlign: 'center', paddingLeft: 12 }}>
                      <input
                        type="checkbox"
                        aria-label="Select all on this page"
                        checked={allPageSelected}
                        ref={(el) => { if (el) el.indeterminate = somePageSelected && !allPageSelected }}
                        onChange={toggleSelectAllPage}
                        disabled={loadingUsers || paginatedUsers.length === 0}
                        style={{ cursor: 'pointer' }}
                      />
                    </th>
                    <th className="um-align-left">
                      <SortableHeader label="User" column="username" sortConfig={sortConfig} onToggle={toggleSort} />
                    </th>
                    <th className="um-align-left">
                      <SortableHeader label="Email" column="email" sortConfig={sortConfig} onToggle={toggleSort} />
                    </th>
                    <th className="um-align-center">
                      <SortableHeader label="Role" column="role" sortConfig={sortConfig} onToggle={toggleSort} />
                    </th>
                    <th className="um-align-left">
                      <SortableHeader label="Last Updated" column="lastUpdated" sortConfig={sortConfig} onToggle={toggleSort} />
                    </th>
                    <th className="um-align-left">
                      <SortableHeader label="Last Active" column="lastActive" sortConfig={sortConfig} onToggle={toggleSort} />
                    </th>
                    <th className="um-align-center">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {loadingUsers && (
                    <tr>
                      <td colSpan="7" className="um-empty-state">Loading users...</td>
                    </tr>
                  )}

                  {!loadingUsers && paginatedUsers.map((entry) => {
                    const isSelected = selectedIds.has(entry.id)
                    return (
                      <tr
                        key={entry.id}
                        style={{
                          backgroundColor: isSelected
                            ? (isDarkMode ? 'rgba(22,119,255,0.10)' : 'rgba(22,119,255,0.06)')
                            : undefined,
                        }}
                      >
                        <td style={{ textAlign: 'center', paddingLeft: 12 }}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${entry.username}`}
                            checked={isSelected}
                            onChange={() => toggleSelectUser(entry.id)}
                            style={{ cursor: 'pointer' }}
                          />
                        </td>
                        <td>
                          <div className="um-user-cell">
                            <strong>{entry.username}</strong>
                          </div>
                        </td>
                        <td><span className="um-email">{entry.email}</span></td>
                        <td className="um-align-center">
                          <div className="um-cell-center">
                            <span className={`um-badge um-role-${entry.role}`}>{entry.role}</span>
                          </div>
                        </td>
                        <td><span className="um-last-updated">{formatLastActive(entry.lastUpdated)}</span></td>
                        <td><span className="um-last-active">{formatLastActive(entry.lastActive)}</span></td>
                        <td className="um-align-center">
                          <div className="um-row-actions">
                            <button
                              type="button"
                              className="um-icon-btn"
                              aria-label={`Edit ${entry.username}`}
                              onClick={() => openEditModal(entry)}
                            >
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="um-icon-btn um-delete-btn-hover"
                              aria-label={`Delete ${entry.username}`}
                              onClick={() => openDeleteModal(entry)}
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}

                  {!loadingUsers && paginatedUsers.length === 0 && (
                    <tr>
                      <td colSpan="7" className="um-empty-state">No users match the current filter.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="um-pagination" style={{ justifyContent: 'flex-end' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>

                {selectionCount > 0 && (
                  <span style={{ fontSize: 13, color: isDarkMode ? '#8c8c8c' : '#8c8c8c' }}>
                    {selectionCount} selected
                  </span>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className="um-pagination-range">Records per page</span>
                  <select
                    className="um-filter-select"
                    style={{ minWidth: '60px', height: '28px', padding: '0 8px', borderRadius: '6px' }}
                    value={itemsPerPage}
                    onChange={(e) => setItemsPerPage(Number(e.target.value))}
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>

                <div style={{ width: '1px', height: '16px', backgroundColor: isDarkMode ? '#434343' : '#d9d9d9' }} />

                <span className="um-pagination-range">
                  {totalFilteredUsers === 0
                    ? '0-0 of 0 users'
                    : `${startIndex + 1}-${endIndex} of ${totalFilteredUsers} users`}
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <button
                    type="button"
                    style={{
                      background: 'transparent', border: 'none', display: 'flex', padding: 4,
                      cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                      color: currentPage === 1
                        ? (isDarkMode ? '#434343' : '#d9d9d9')
                        : (isDarkMode ? '#bfbfbf' : '#595959'),
                    }}
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={18} aria-hidden="true" />
                  </button>

                  <div className="um-pagination-pages">
                    {Array.from({ length: totalPages || 0 }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`um-page-number ${n === currentPage ? 'is-active' : ''}`}
                        onClick={() => setCurrentPage(n)}
                      >
                        {n}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    style={{
                      background: 'transparent', border: 'none', display: 'flex', padding: 4,
                      cursor: currentPage === totalPages || totalFilteredUsers === 0 ? 'not-allowed' : 'pointer',
                      color: currentPage === totalPages || totalFilteredUsers === 0
                        ? (isDarkMode ? '#434343' : '#d9d9d9')
                        : (isDarkMode ? '#bfbfbf' : '#595959'),
                    }}
                    disabled={currentPage === totalPages || totalFilteredUsers === 0}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        </section>

        <UserModal
          title={modalMode === 'edit' ? 'Edit User' : 'Create User'}
          form={form}
          mode={modalMode}
          isSaving={savingUser}
          formError={formError}
          onChange={handleFormChange}
          onClose={closeModal}
          onSubmit={handleSubmit}
        />
        <DeleteUserModal
          user={deleteTarget}
          confirmValue={deleteConfirmValue}
          isDeleting={deletingUserId !== null}
          onCancel={closeDeleteModal}
          onChangeConfirm={setDeleteConfirmValue}
          onConfirm={handleDeleteUser}
        />

        <SuccessActionModal
          isOpen={!!oneTimeExportData}
          title="User Credentials Generated"
          message="Make sure to export this user's credentials now. For security reasons, you won't be able to see this generated password again once closed!"
          onClose={() => setOneTimeExportData(null)}
          onAction={handleOneTimeExport}
          actionText="Export Excel"
          cancelText="OK"
        />
      </main>
    </>
  )
}