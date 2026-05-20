// frontend-ems/src/pages/project/components/project-page/devicemodal.jsx
import { useState } from 'react';
import { Input, Checkbox } from 'antd'; 

export default function DeviceModals({
  isEditModalOpen,
  isAddModalOpen,
  isDeleteModalOpen,
  activeDevice,
  editFormFields,
  editForm,
  handleEditFieldChange,
  handleEditSubmit,
  closeEditModal,
  addFormFields,
  addForm,
  handleAddFieldChange,
  handleAddSubmit,
  closeAddModal,
  handleDeleteDevice,
  closeDeleteModal,
}) {
  const [changePassword, setChangePassword] = useState(false);
  const editFormId = 'project-device-edit-form';
  const addFormId = 'project-device-add-form';

  return (
    <>
      {isEditModalOpen && activeDevice && (
        <div className="project-modal-backdrop" role="presentation">
          <div className="project-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <div className="project-modal-head">
            <h3>Edit Device Configuration</h3>
            <button 
              type="button" 
              className="project-modal-close"
              onClick={() => {
                closeEditModal();
                setChangePassword(false);
              }}
              aria-label="Close modal"
            >
              ✕
            </button>
          </div>

          <form id={editFormId} className="project-modal-form" onSubmit={(e) => {
            e.preventDefault();
            handleEditSubmit(e, changePassword);
          }}>
            {editFormFields.map((property) => {
              
              if (property.label === 'Password') {
                return (
                  <div className="project-modal-field" key={property.label} style={{ display: 'flex', flexDirection: 'column' }}>
                    {changePassword && (
                      <>
                        <span>{property.label}</span>
                        <Input.Password
                          placeholder="Enter new password"
                          value={editForm[property.label] ?? ''}
                          onChange={(event) => handleEditFieldChange(property.label, event.target.value)}
                        />
                      </>
                    )}

                    <Checkbox
                      checked={changePassword}
                      onChange={(e) => setChangePassword(e.target.checked)}
                      style={{ marginTop: '8px' }}
                    >
                      Change Password
                    </Checkbox>
                  </div>
                );
              }

                return (
                  <label className="project-modal-field" key={property.label}>
                    <span>{property.label}</span>
                    {property.label === 'Device Type' ? (
                      <select value={editForm[property.label] ?? property.value} onChange={(event) => handleEditFieldChange(property.label, event.target.value)}>
                        <option value="Modicon">Modicon</option>
                        <option value="MQTT">MQTT</option>
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={editForm[property.label] ?? ''}
                        onChange={(event) => handleEditFieldChange(property.label, event.target.value)}
                      />
                    )}
                  </label>
                );
              })}

            </form>
            <div className="project-modal-actions">
                <button type="button" className="project-modal-secondary" onClick={() => {
                  closeEditModal();
                  setChangePassword(false);
                }}>
                  Cancel
                </button>
                <button type="submit" form={editFormId} className="project-modal-primary">
                  Save
                </button>
              </div>
          </div>
        </div>
      )}

      {isAddModalOpen && (
        <div className="project-modal-backdrop" role="presentation">
          <div className="project-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <div className="project-modal-head">
              <h3>Add Device</h3>
              <button 
                type="button" 
                className="project-modal-close"
                onClick={closeAddModal}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <form id={addFormId} className="project-modal-form" onSubmit={handleAddSubmit}>
              {addFormFields.map((property) => (
                <label className="project-modal-field" key={property.label}>
                  <span>{property.label}</span>
                  {property.label === 'Device Type' ? (
                    <select value={addForm[property.label] ?? property.value} onChange={(event) => handleAddFieldChange(property.label, event.target.value)}>
                      <option value="Modicon">Modicon</option>
                      <option value="MQTT">MQTT</option>
                    </select>
                  ) : property.label === 'Password' ? (
                    <Input.Password
                      value={addForm[property.label] ?? ''}
                      onChange={(event) => handleAddFieldChange(property.label, event.target.value)}
                    />
                  ) : (
                    <input
                      type="text"
                      value={addForm[property.label] ?? ''}
                      onChange={(event) => handleAddFieldChange(property.label, event.target.value)}
                    />
                  )}
                </label>
              ))}

            </form>
            <div className="project-modal-actions">
                <button type="button" className="project-modal-secondary" onClick={closeAddModal}>
                  Cancel
                </button>
                <button type="submit" form={addFormId} className="project-modal-primary">
                  Save
                </button>
              </div>
          </div>
        </div>
      )}

      {isDeleteModalOpen && activeDevice && (
        <div className="project-modal-backdrop" role="presentation">
          <div className="project-modal project-confirm-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <div className="project-modal-head">
              <h3>Delete Device</h3>
            </div>

            <div className="project-modal-form">
              <p className="project-confirm-copy">
                Delete device <strong>{activeDevice.name}</strong>?
              </p>
              <div className="project-modal-actions">
                <button type="button" className="project-modal-secondary" onClick={closeDeleteModal}>
                  Cancel
                </button>
                <button type="button" className="project-modal-primary project-modal-danger" onClick={handleDeleteDevice}>
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
