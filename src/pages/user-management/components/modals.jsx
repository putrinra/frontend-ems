import { Trash2, X} from 'lucide-react';
import React from 'react';

export function UserModal({ title, form, mode, isSaving, formError, onChange, onClose, onSubmit }) {
  if (!mode) {
    return null;
  }

  return (
    <div className="um-modal-backdrop" role="presentation">
      <div className="um-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="um-modal-head">
          <h3>{title}</h3>
          <button type="button" className="um-modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <form id="user-modal-form" className="um-modal-form" onSubmit={onSubmit}>
          {formError && <div className="um-modal-feedback" role="alert">{formError}</div>}

          <label className="um-modal-field">
            <span>Username</span>
            <input required type="text" value={form.username} onChange={(event) => onChange('username', event.target.value)} placeholder="username" disabled={isSaving} />
          </label>

          <label className="um-modal-field">
            <span>Email</span>
            <input required type="email" value={form.email} onChange={(event) => onChange('email', event.target.value)} placeholder="name@company.com" disabled={isSaving} />
          </label>

          <label className="um-modal-field">
            <span>Password</span>
            <input type="password" value={form.password} onChange={(event) => onChange('password', event.target.value)} placeholder={mode === 'edit' ? 'Leave blank to keep current password' : 'Temporary password'} disabled={isSaving} />
          </label>

          <label className="um-modal-field">
            <span>Confirm Password</span>
            <input type="password" value={form.confirmPassword} onChange={(event) => onChange('confirmPassword', event.target.value)} placeholder="Repeat password" disabled={isSaving} />
          </label>

          <label className="um-modal-field">
            <span>Role</span>
            <select required value={form.role} onChange={(event) => onChange('role', event.target.value)} disabled={isSaving}>
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
            </select>
          </label>
        </form>
        
        <div className="um-modal-actions">
          <button type="button" className="um-modal-secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </button>
          <button type="submit" form="user-modal-form" className="um-modal-primary" disabled={isSaving}>
            {isSaving ? 'Saving...' : mode === 'edit' ? 'Save Changes' : 'Create User'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function DeleteUserModal({ user, confirmValue, isDeleting, onCancel, onChangeConfirm, onConfirm }) {
  if (!user) {
    return null;
  }

  const isMatch = confirmValue.trim() === user.username;

  return (
    <div className="um-modal-backdrop" role="presentation">
      <div className="um-modal um-confirm-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="um-modal-head">
          <h3>Delete User</h3>
        </div>

        <div className="um-modal-form">
          <p className="um-confirm-copy">
            Delete user "{user.username}"?<br /><br />
            This will permanently delete the user from EMS and Grafana. This action cannot be undone.
          </p>
          
          <label className="um-modal-field" style={{ marginTop: '10px' }}>
            <span>Type "{user.username}" to confirm</span>
            <input
              type="text"
              value={confirmValue}
              onChange={(event) => onChangeConfirm(event.target.value)}
              placeholder={user.username}
              disabled={isDeleting}
            />
          </label>
        </div>

        <div className="um-modal-actions">
          <button type="button" className="um-modal-secondary" onClick={onCancel} disabled={isDeleting}>
            Cancel
          </button>
          <button type="button" className="um-modal-primary um-modal-danger" onClick={onConfirm} disabled={isDeleting || !isMatch}>
            {isDeleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  )
}