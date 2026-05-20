// frontend-ems/src/pages/user-management/hooks/useUserManagement.jsx
import { useEffect, useMemo, useState } from 'react'
import {
  createUserManagementUser,
  deleteUserManagementUser,
  exportUserManagementUsers,
  fetchUserManagementUsers,
  syncUserManagementUsers,
  updateUserManagementUser,
} from '../../../api/userManagementApi.js'
import { EMPTY_USER_FORM, parseLastActive, exportToExcelUniversal } from '../userManagementUtils.js'
import { message } from 'antd'
import dayjs from 'dayjs'

function getRequestErrorMessage(error, fallback) {
  const detail = error?.response?.data?.detail
  if (Array.isArray(detail)) return detail.map((e) => e.msg).join(', ')
  if (typeof detail === 'string') return detail
  return error?.response?.data?.message || error?.message || fallback
}

export function useUserManagement() {
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [modalMode, setModalMode] = useState('')
  const [editingUserId, setEditingUserId] = useState(null)
  const [form, setForm] = useState(EMPTY_USER_FORM)
  const [sortConfig, setSortConfig] = useState({ column: '', direction: '' })
  const [currentPage, setCurrentPage] = useState(1)
  const [loadingUsers, setLoadingUsers] = useState(true)
  const [savingUser, setSavingUser] = useState(false)
  const [deletingUserId, setDeletingUserId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteConfirmValue, setDeleteConfirmValue] = useState('')
  const [pageError, setPageError] = useState('')
  const [formError, setFormError] = useState('')
  const [itemsPerPage, setItemsPerPage] = useState(10)
  const [isSyncing, setIsSyncing] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [selectedIds, setSelectedIds] = useState(new Set())

  const [oneTimeExportData, setOneTimeExportData] = useState(null)

  async function loadUsers() {
    setLoadingUsers(true)
    try {
      const payload = await fetchUserManagementUsers()
      setUsers(Array.isArray(payload?.users) ? payload.users : [])
      setPageError('')
    } catch (error) {
      setPageError(getRequestErrorMessage(error, 'Failed to load users.'))
    } finally {
      setLoadingUsers(false)
    }
  }

  async function handleSyncUsers() {
    setIsSyncing(true)
    setPageError('')
    try {
      const response = await syncUserManagementUsers()
      await loadUsers()
      const { created, updated, failed } = response.results
      const content = (
        <span style={{ marginLeft: 4 }}>
          <strong style={{ fontWeight: 600 }}>Sync Complete!</strong>
          <span style={{ color: '#8c8c8c', marginLeft: 10, fontSize: '13px' }}>
            Created: {created}&nbsp;·&nbsp;Updated: {updated}
            {failed > 0 && (
              <span style={{ color: '#ff4d4f', fontWeight: 500 }}>&nbsp;·&nbsp;Failed: {failed}</span>
            )}
          </span>
        </span>
      )
      failed > 0 ? message.warning({ content, duration: 5 }) : message.success({ content, duration: 4 })
    } catch (error) {
      const msg = getRequestErrorMessage(error, 'Failed to sync users to Grafana.')
      setPageError(msg)
      message.error({ content: msg, duration: 4 })
    } finally {
      setIsSyncing(false)
    }
  }

  async function handleExportUsers() {
    if (selectedIds.size === 0) {
      message.warning('Select at least one user to export.')
      return
    }
    setIsExporting(true)
    try {
      const response = await exportUserManagementUsers(Array.from(selectedIds))
      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `users_export_${dayjs().format('YYYYMMDD_HHmm')}.xlsx`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      message.success(`${selectedIds.size} user(s) exported successfully.`)
    } catch (error) {
      message.error(getRequestErrorMessage(error, 'Failed to export users.'))
    } finally {
      setIsExporting(false)
    }
  }

  useEffect(() => { loadUsers() }, [])

  const filteredUsers = useMemo(() => (
    users.filter((entry) => {
      const keyword = search.trim().toLowerCase()
      const matchesKeyword = !keyword
        || entry.username.toLowerCase().includes(keyword)
        || entry.email.toLowerCase().includes(keyword)
      const matchesRole = roleFilter === 'all' || entry.role === roleFilter
      return matchesKeyword && matchesRole
    })
  ), [roleFilter, search, users])

  const sortedUsers = useMemo(() => {
    if (!sortConfig.column || !sortConfig.direction) return filteredUsers
    const next = [...filteredUsers]
    const direction = sortConfig.direction === 'asc' ? 1 : -1
    const roleRank = { admin: 0, editor: 1, viewer: 2 }
    next.sort((l, r) => {
      if (sortConfig.column === 'role') {
        const diff = ((roleRank[l.role] ?? 99) - (roleRank[r.role] ?? 99)) * direction
        return diff !== 0 ? diff : l.username.localeCompare(r.username) * direction
      }
      if (sortConfig.column === 'lastActive' || sortConfig.column === 'lastUpdated') {
        const diff = (parseLastActive(l[sortConfig.column]) - parseLastActive(r[sortConfig.column])) * direction
        return diff !== 0 ? diff : l.username.localeCompare(r.username)
      }
      if (sortConfig.column === 'username') return l.username.localeCompare(r.username) * direction
      if (sortConfig.column === 'email') return l.email.localeCompare(r.email) * direction
      return 0
    })
    return next
  }, [filteredUsers, sortConfig])

  const totalFilteredUsers = sortedUsers.length
  const totalPages = Math.max(1, Math.ceil(totalFilteredUsers / itemsPerPage))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const startIndex = (safeCurrentPage - 1) * itemsPerPage
  const endIndex = Math.min(startIndex + itemsPerPage, totalFilteredUsers)
  const paginatedUsers = sortedUsers.slice(startIndex, endIndex)
  const pageIds = paginatedUsers.map((u) => u.id)
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id))
  const somePageSelected = pageIds.some((id) => selectedIds.has(id))

  function toggleSelectUser(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleSelectAllPage() {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (allPageSelected) {
        pageIds.forEach((id) => next.delete(id))
      } else {
        pageIds.forEach((id) => next.add(id))
      }
      return next
    })
  }

  function clearSelection() {
    setSelectedIds(new Set())
  }

  const summary = useMemo(() => ({
    totalUsers: users.length,
    adminUsers: users.filter((e) => e.role === 'admin').length,
    editorUsers: users.filter((e) => e.role === 'editor').length,
    viewerUsers: users.filter((e) => e.role === 'viewer').length,
  }), [users])

  useEffect(() => { setCurrentPage(1) }, [search, roleFilter])
  useEffect(() => { if (currentPage !== safeCurrentPage) setCurrentPage(safeCurrentPage) }, [currentPage, safeCurrentPage])

  function handleFormChange(field, value) {
    setFormError('')
    setForm((current) => ({ ...current, [field]: value }))
  }

  function toggleSort(column) {
    setSortConfig((current) => {
      const isTime = column === 'lastActive' || column === 'lastUpdated'
      if (current.column !== column) return { column, direction: isTime ? 'desc' : 'asc' }
      if (isTime) {
        if (current.direction === 'desc') return { column, direction: 'asc' }
        return { column: '', direction: '' }
      }
      if (current.direction === 'asc') return { column, direction: 'desc' }
      return { column: '', direction: '' }
    })
  }

  function openCreateModal() { setEditingUserId(null); setForm(EMPTY_USER_FORM); setFormError(''); setModalMode('create') }
  function openEditModal(entry) { setEditingUserId(entry.id); setForm({ username: entry.username, email: entry.email, password: '', confirmPassword: '', role: entry.role }); setFormError(''); setModalMode('edit') }
  function closeModal() { setModalMode(''); setEditingUserId(null); setForm(EMPTY_USER_FORM); setFormError('') }
  function openDeleteModal(entry) { setDeleteTarget(entry); setDeleteConfirmValue('') }
  function closeDeleteModal() { if (deletingUserId !== null) return; setDeleteTarget(null); setDeleteConfirmValue('') }

  // FUNGSI BARU EKSPOR ONE-TIME (DI CLIENT)
  function handleOneTimeExport() {
    if (!oneTimeExportData) return;
    const columns = [
      { header: 'Username', key: 'username', width: 25 },
      { header: 'Email', key: 'email', width: 35 },
      { header: 'Password', key: 'password', width: 35 },
      { header: 'Role', key: 'role', width: 15 },
      { header: 'Status', key: 'status', width: 15 },
    ];
    exportToExcelUniversal(
      [oneTimeExportData],
      columns,
      'Credentials',
      `UserCredential_${oneTimeExportData.username}`
    );
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const username = form.username.trim()
    const email = form.email.trim()
    if (!username || !email) { setFormError('Username and email are required.'); return }
    if (modalMode === 'create' && !form.password) { setFormError('Password is required.'); return }
    if (form.password && form.password.trim().length < 5) { setFormError('Password must be at least 5 characters.'); return }
    if (form.password !== form.confirmPassword) { setFormError('Password confirmation does not match.'); return }

    setSavingUser(true)
    setFormError('')
    try {
      const body = { username, email, role: form.role }
      if (form.password.trim()) body.password = form.password

      if (modalMode === 'create') await createUserManagementUser(body)
      if (modalMode === 'edit' && editingUserId !== null) await updateUserManagementUser(editingUserId, body)

      await loadUsers()
      closeModal()

      if (body.password) {
        setOneTimeExportData({
          username: body.username,
          email: body.email,
          password: body.password,
          role: body.role,
          status: 'Active'
        });
      } else {
        message.success(`User ${body.username} updated successfully.`);
      }

    } catch (error) {
      setFormError(getRequestErrorMessage(error, 'Failed to save user.'))
    } finally {
      setSavingUser(false)
    }
  }

  async function handleDeleteUser() {
    if (!deleteTarget) return
    setDeletingUserId(deleteTarget.id)
    try {
      await deleteUserManagementUser(deleteTarget.id)
      setSelectedIds((prev) => { const next = new Set(prev); next.delete(deleteTarget.id); return next })
      await loadUsers()
      setDeleteTarget(null)
      setDeleteConfirmValue('')
    } catch (error) {
      setPageError(getRequestErrorMessage(error, 'Failed to delete user.'))
    } finally {
      setDeletingUserId(null)
    }
  }

  return {
    users,
    search, setSearch,
    roleFilter, setRoleFilter,
    modalMode, form,
    sortConfig,
    currentPage: safeCurrentPage, setCurrentPage,
    loadingUsers, savingUser,
    deletingUserId, deleteTarget, deleteConfirmValue, setDeleteConfirmValue,
    pageError, formError,
    paginatedUsers,
    totalFilteredUsers, totalPages, startIndex, endIndex,
    itemsPerPage, setItemsPerPage,
    summary,
    // selection
    selectedIds, toggleSelectUser, toggleSelectAllPage, clearSelection,
    allPageSelected, somePageSelected,
    // actions
    handleFormChange, toggleSort,
    openCreateModal, openEditModal, closeModal,
    openDeleteModal, closeDeleteModal,
    handleSubmit, handleDeleteUser,
    isSyncing, handleSyncUsers,
    isExporting, handleExportUsers,
    oneTimeExportData, setOneTimeExportData, handleOneTimeExport
  }
}