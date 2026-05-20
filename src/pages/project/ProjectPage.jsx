// frontend-ems/src/pages/project/ProjectPage.jsx
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

import './project-page.css'
import ProjectTopBar from './components/project-page/topbar.jsx'
import DeviceSidebar from './components/project-page/sidebar.jsx'
import DeviceDetails from './components/project-page/devicedetails.jsx'
import DeviceModals from './components/project-page/devicemodal.jsx'
import { useProjectManager } from './hooks/useProjectManager.jsx'
import { useAppTheme } from '../../hooks/useAppTheme.js'
import SwipeBackGesture from '../../components/BackButtonArea.jsx'

function ProjectPage({ user, role, onSignOut }) {
  const navigate = useNavigate()
  const { isDarkMode, setIsDarkMode } = useAppTheme()
  useEffect(() => {
    localStorage.setItem('projectTheme', isDarkMode ? 'dark' : 'light')
  }, [isDarkMode])

  const manager = useProjectManager()

  const {
    devices,
    activeDeviceId,
    activeDevice,
    activeDeviceItems,
    visibleActiveDeviceProperties,
    isAddModalOpen,
    isEditModalOpen,
    isDeleteModalOpen,
    addForm,
    editForm,
    addFormFields,
    editFormFields,
    canDeleteDevice,
    addDisabled,
    editDisabled,
    toggleSelectedDevice,
    openAddModal,
    openEditModal,
    openDeleteModal,
    closeAddModal,
    closeEditModal,
    closeDeleteModal,
    handleAddFieldChange,
    handleEditFieldChange,
    handleAddSubmit,
    handleEditSubmit,
    handleDeleteDevice,
    handleDeployDevice,
  } = manager

  function openTagConfiguration(device, item) {
    if (item.kind !== 'tag') {
      return
    }

    navigate(`/project/tag/${device.id}/${item.id}`, {
      state: {
        deviceName: device.name,
        tagLabel: item.label,
        tags: device.tags || [],
      },
    })
  }

  const handleCancelEdit = () => {
    closeEditModal()
    manager.resetEditForm()
  }

  return (
    <>
      <SwipeBackGesture
        onBack={() => navigate(-1)}
        onNext={() => navigate(1)}
      />

      <main className={`project-page ${isDarkMode ? 'is-dark' : ''}`}>
        <ProjectTopBar
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
          user={user}
          role={role}
          onSignOut={onSignOut}
        />

        <section className="project-content">
          <div className="project-layout">
            <DeviceSidebar
              devices={devices}
              activeDeviceId={activeDeviceId}
              toggleSelectedDevice={toggleSelectedDevice}
              openAddModal={openAddModal}
              openDeleteModal={openDeleteModal}
              addDisabled={addDisabled}
              canDeleteDevice={canDeleteDevice}
            />

            <div className="project-main-panel">
              <DeviceDetails
                activeDevice={activeDevice}
                activeDeviceItems={activeDeviceItems}
                visibleActiveDeviceProperties={visibleActiveDeviceProperties}
                editDisabled={editDisabled}
                openEditModal={openEditModal}
                handleDeployDevice={handleDeployDevice}
                openTagConfiguration={openTagConfiguration}
              />
            </div>
          </div>
        </section>

        <DeviceModals
          isEditModalOpen={isEditModalOpen}
          isAddModalOpen={isAddModalOpen}
          isDeleteModalOpen={isDeleteModalOpen}
          activeDevice={activeDevice}
          editFormFields={editFormFields}
          editForm={editForm}
          handleEditFieldChange={handleEditFieldChange}
          handleEditSubmit={handleEditSubmit}
          closeEditModal={handleCancelEdit}
          addFormFields={addFormFields}
          addForm={addForm}
          handleAddFieldChange={handleAddFieldChange}
          handleAddSubmit={handleAddSubmit}
          closeAddModal={closeAddModal}
          handleDeleteDevice={handleDeleteDevice}
          closeDeleteModal={closeDeleteModal}
        />
      </main>
    </>
  )
}

export default ProjectPage
