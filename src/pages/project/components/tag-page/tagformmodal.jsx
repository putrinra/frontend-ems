const REQ = <span style={{ color: '#ff4d4f', marginLeft: 2 }}>*</span>

export default function TagFormModal({
  isTagModalOpen,
  tagModalMode,
  tagForm,
  handleTagFieldChange,
  handleTagSubmit,
  closeTagModal,
  isDeleteModalOpen,
  selectedTagIds,
  confirmDeleteTags,
  closeDeleteModal,
}) {
  return (
    <>
      {isTagModalOpen && (
        <div className="project-modal-backdrop" role="presentation">
          <div className="project-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <div className="project-modal-head">
              <h3>{tagModalMode === 'add' ? 'Add Tag' : 'Edit Tag'}</h3>
              <button 
                type="button" 
                className="project-modal-close" 
                onClick={closeTagModal}
              >
                ✕
              </button>
            </div>

            <form id="tag-modal-form" className="project-modal-form" onSubmit={handleTagSubmit}>
              <label className="project-modal-field">
                <span>Tag Name{REQ}</span>
                <input required type="text" value={tagForm.name} onChange={(event) => handleTagFieldChange('name', event.target.value)} />
              </label>

              <label className="project-modal-field">
                <span>Tag Type{REQ}</span>
                <select required value={tagForm.type} onChange={(event) => handleTagFieldChange('type', event.target.value)}>
                  <option value="analog">analog</option>
                  <option value="discrete">discrete</option>
                  <option value="text">text</option>
                </select>
              </label>

              <label className="project-modal-field">
                <span>Description</span>
                <input type="text" value={tagForm.description} onChange={(event) => handleTagFieldChange('description', event.target.value)} />
              </label>

              <label className="project-modal-field">
                <span>Address{REQ}</span>
                <input required type="text" value={tagForm.address} onChange={(event) => handleTagFieldChange('address', event.target.value)} />
              </label>

              <label className="project-modal-field">
                <span>Unit</span>
                <input type="text" placeholder="e.g. V, A, kWh" value={tagForm.unit} onChange={(event) => handleTagFieldChange('unit', event.target.value)} />
              </label>

              <fieldset className="project-modal-fieldset">
                <legend>Log Data</legend>
                <label className="project-radio-option">
                  <input
                    type="radio"
                    name="logData"
                    checked={tagForm.logData === 'yes'}
                    onChange={() => handleTagFieldChange('logData', 'yes')}
                  />
                  <span>Yes</span>
                </label>
                <label className="project-radio-option">
                  <input
                    type="radio"
                    name="logData"
                    checked={tagForm.logData === 'no'}
                    onChange={() => handleTagFieldChange('logData', 'no')}
                  />
                  <span>No</span>
                </label>
              </fieldset>
            </form>
            
            <div className="project-modal-actions">
              <button type="button" className="project-modal-secondary" onClick={closeTagModal}>
                Cancel
              </button>
              <button type="submit" form="tag-modal-form" className="project-modal-primary">
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {isDeleteModalOpen && (
        <div className="project-modal-backdrop" role="presentation">
          <div className="project-modal project-confirm-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <div className="project-modal-head">
              <h3>Delete Tag{selectedTagIds.length > 1 ? 's' : ''}</h3>
            </div>

            <div className="project-modal-form">
              <p className="project-confirm-copy">
                Delete {selectedTagIds.length} selected tag{selectedTagIds.length > 1 ? 's' : ''}?
              </p>
            </div>
            
            <div className="project-modal-actions">
              <button type="button" className="project-modal-secondary" onClick={closeDeleteModal}>
                Cancel
              </button>
              <button type="button" className="project-modal-primary project-modal-danger" onClick={confirmDeleteTags}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}