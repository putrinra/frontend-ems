// frontend-ems/src/pages/project/TagConfigPage.jsx
import { useNavigate, useParams } from 'react-router-dom'

import './project-tag-config-page.css'
import TagTopBar from './components/tag-page/topbar.jsx'
import TagToolbar from './components/tag-page/toolbar.jsx'
import TagTable from './components/tag-page/tagtable.jsx'
import TagFormModal from './components/tag-page/tagformmodal.jsx'
import { useProjectTagManager } from './hooks/useProjectTagManager.jsx'
import { useAppTheme } from '../../hooks/useAppTheme.js'
import SwipeBackGesture from '../../components/BackButtonArea.jsx'

function TagConfigPage({ user, role, onSignOut }) {
  const navigate = useNavigate()
  const { deviceId } = useParams()
  const { isDarkMode, setIsDarkMode } = useAppTheme()
  const manager = useProjectTagManager(deviceId)

  const {
    activeDevice,
    activeDeviceType,
    tagRows,
    selectedTagIds,
    searchTerm,
    activeTagTab,
    isTagModalOpen,
    tagModalMode,
    tagForm,
    canEdit,
    canDelete,
    isRefreshingRuntime,
    analogCount,
    discreteCount,
    textCount,
    selectedVisibleCount,
    setSelectedTagIds,
    setSearchTerm,
    setActiveTagTab,
    openAddTagModal,
    openEditTagModal,
    closeTagModal,
    toggleTagSelection,
    handleTagFieldChange,
    handleTagSubmit,
    handleDeleteTags,
    refreshTagRuntime,
    isDeleteModalOpen,
    confirmDeleteTags,
    closeDeleteModal,
  } = manager

  if (!activeDevice) {
    return null
  }

  return (
    <>
      <SwipeBackGesture
        onBack={() => navigate(-1)}
        onNext={() => navigate(1)}
      />

      <main className={`project-tag-page ${isDarkMode ? 'is-dark' : ''}`}>
        <TagTopBar
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
          user={user}
          role={role}
          onSignOut={onSignOut}
        />

        <section className="project-tag-content">
          <TagToolbar
            activeDevice={activeDevice}
            tagRows={tagRows}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            activeTagTab={activeTagTab}
            setActiveTagTab={setActiveTagTab}
            canEdit={canEdit}
            canDelete={canDelete}
            analogCount={analogCount}
            discreteCount={discreteCount}
            textCount={textCount}
            openAddTagModal={openAddTagModal}
            openEditTagModal={openEditTagModal}
            handleDeleteTags={handleDeleteTags}
            isRefreshingRuntime={isRefreshingRuntime}
            refreshTagRuntime={refreshTagRuntime}
          />

          <TagTable
            activeDeviceType={activeDeviceType}
            tagRows={tagRows}
            selectedTagIds={selectedTagIds}
            setSelectedTagIds={setSelectedTagIds}
            toggleTagSelection={toggleTagSelection}
            selectedVisibleCount={selectedVisibleCount}
          />
        </section>

        <TagFormModal
          isTagModalOpen={isTagModalOpen}
          tagModalMode={tagModalMode}
          tagForm={tagForm}
          handleTagFieldChange={handleTagFieldChange}
          handleTagSubmit={handleTagSubmit}
          closeTagModal={closeTagModal}
          isDeleteModalOpen={isDeleteModalOpen}
          selectedTagIds={selectedTagIds}
          confirmDeleteTags={confirmDeleteTags}
          closeDeleteModal={closeDeleteModal}
        />
      </main>
    </>
  )
}

export default TagConfigPage