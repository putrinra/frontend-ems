import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useAppTheme } from '../hooks/useAppTheme'

export default function SwipeBackGesture({ onBack, onNext }) {
  const { isDarkMode } = useAppTheme()
  const [leftActive, setLeftActive] = useState(false)
  const [rightActive, setRightActive] = useState(false)

  const edgeWidth = 12 

  return (
    <>
      <div
        onMouseEnter={() => setLeftActive(true)}
        style={{ position: 'fixed', left: 0, top: 0, width: edgeWidth, height: '100%', zIndex: 50,
        }}
      />

      {leftActive && (
        <div
          onMouseLeave={() => setLeftActive(false)}
          onClick={onBack}
          style={{
            position: 'fixed',
            left: 0,
            top: '50%',
            transform: 'translateY(-50%)',
            width: '36px',
            height: '48px',
            backgroundColor: isDarkMode
              ? 'rgba(22, 119, 255, 0.25)'
              : 'rgba(22, 119, 255, 0.15)',
            borderRadius: '0 8px 8px 0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 51,
            border: isDarkMode
              ? '1px solid rgba(22, 119, 255, 0.4)'
              : '1px solid rgba(22, 119, 255, 0.3)',
            backdropFilter: 'blur(4px)',
            cursor: 'pointer',
            animation: 'slideInFromLeft 0.2s ease',
            pointerEvents: 'auto',
          }}
        >
          <ChevronLeft
            size={24}
            color="#1677ff"
            strokeWidth={2}
          />
        </div>
      )}

      {onNext && (
        <div
          onMouseEnter={() => setRightActive(true)}
          style={{
            position: 'fixed',
            right: 0,
            top: 0,
            width: edgeWidth,
            height: '100%',
            zIndex: 50,
          }}
        />
      )}

      {rightActive && onNext && (
        <div
          onMouseLeave={() => setRightActive(false)}
          onClick={onNext}
          style={{
            position: 'fixed',
            right: 0,
            top: '50%',
            transform: 'translateY(-50%)',
            width: '36px',
            height: '48px',
            backgroundColor: isDarkMode
              ? 'rgba(22, 119, 255, 0.25)'
              : 'rgba(22, 119, 255, 0.15)',
            borderRadius: '8px 0 0 8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 51,
            border: isDarkMode
              ? '1px solid rgba(22, 119, 255, 0.4)'
              : '1px solid rgba(22, 119, 255, 0.3)',
            backdropFilter: 'blur(4px)',
            cursor: 'pointer',
            animation: 'slideInFromRight 0.2s ease',
            pointerEvents: 'auto',
          }}
        >
          <ChevronRight
            size={24}
            color="#1677ff"
            strokeWidth={2}
          />
        </div>
      )}

      <style>{`
        @keyframes slideInFromLeft {
          from {
            opacity: 0;
            transform: translateY(-50%) translateX(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(-50%) translateX(0);
          }
        }
        @keyframes slideInFromRight {
          from {
            opacity: 0;
            transform: translateY(-50%) translateX(10px);
          }
          to {
            opacity: 1;
            transform: translateY(-50%) translateX(0);
          }
        }
      `}</style>
    </>
  )
}