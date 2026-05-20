import { useEffect, useState } from 'react'

const APP_THEME_KEY = 'appTheme'

function readStoredTheme() {
  if (typeof window === 'undefined') {
    return false
  }

  return localStorage.getItem(APP_THEME_KEY) === 'dark'
}

function applyThemeToDocument(isDarkMode) {
  if (typeof document === 'undefined') {
    return
  }

  const root = document.documentElement
  root.setAttribute('data-theme', isDarkMode ? 'dark' : 'light')
  root.classList.toggle('app-dark-mode', isDarkMode)
  root.classList.toggle('project-dark-mode', isDarkMode)
  root.classList.toggle('tag-dark-mode', isDarkMode)
}

export function useAppTheme() {
  const [isDarkMode, setIsDarkMode] = useState(readStoredTheme)

  useEffect(() => {
    localStorage.setItem(APP_THEME_KEY, isDarkMode ? 'dark' : 'light')
    applyThemeToDocument(isDarkMode)
  }, [isDarkMode])

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key && event.key !== APP_THEME_KEY) {
        return
      }
      setIsDarkMode(readStoredTheme())
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  return {
    isDarkMode,
    setIsDarkMode,
    toggleTheme: () => setIsDarkMode((value) => !value),
  }
}

export { APP_THEME_KEY, applyThemeToDocument }
