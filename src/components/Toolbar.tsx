import { useStore } from '../store'

interface ToolbarProps {
  onScreenshot: () => void
  isFullscreen: boolean
  onToggleFullscreen: () => void
}

export function Toolbar({ onScreenshot, isFullscreen, onToggleFullscreen }: ToolbarProps) {
  const paused = useStore((s) => s.paused)
  const togglePaused = useStore((s) => s.togglePaused)
  const resetControls = useStore((s) => s.resetControls)
  const toggleSidebar = useStore((s) => s.toggleSidebar)
  const sidebarVisible = useStore((s) => s.sidebarVisible)

  return (
    <div style={styles.toolbar}>
      <IconButton
        onClick={toggleSidebar}
        title={sidebarVisible ? 'Hide sidebar' : 'Show sidebar'}
      >
        <MenuIcon />
      </IconButton>

      <div style={styles.divider} />

      <IconButton onClick={togglePaused} title={paused ? 'Resume (Space)' : 'Pause (Space)'} active={paused}>
        {paused ? <PlayIcon /> : <PauseIcon />}
      </IconButton>

      <IconButton onClick={resetControls} title="Reset controls (R)">
        <ResetIcon />
      </IconButton>

      <div style={styles.divider} />

      <IconButton onClick={onScreenshot} title="Screenshot (S)">
        <CameraIcon />
      </IconButton>

      <IconButton onClick={onToggleFullscreen} title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}>
        {isFullscreen ? <CompressIcon /> : <ExpandIcon />}
      </IconButton>
    </div>
  )
}

function IconButton({
  children,
  onClick,
  title,
  active,
}: {
  children: React.ReactNode
  onClick: () => void
  title?: string
  active?: boolean
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="toolbar-btn"
      style={{ ...styles.btn, ...(active ? styles.btnActive : {}) }}
    >
      {children}
    </button>
  )
}

const PlayIcon = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="currentColor">
    <polygon points="3,1.5 11.5,6.5 3,11.5" />
  </svg>
)

const PauseIcon = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="currentColor">
    <rect x="2.5" y="2" width="3" height="9" rx="0.8" />
    <rect x="7.5" y="2" width="3" height="9" rx="0.8" />
  </svg>
)

const ResetIcon = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.5 6.5A4 4 0 1 0 3.8 3.2" />
    <polyline points="2,1.5 2,4 4.5,4" fill="none" />
  </svg>
)

const CameraIcon = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 4.5h11v6.5H1z" />
    <path d="M4.5 2l1-1.5h2L8.5 2" />
    <circle cx="6.5" cy="7.5" r="2" />
  </svg>
)

const ExpandIcon = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="8,1.5 11.5,1.5 11.5,5" />
    <polyline points="5,11.5 1.5,11.5 1.5,8" />
    <line x1="11.5" y1="1.5" x2="7.5" y2="5.5" />
    <line x1="1.5" y1="11.5" x2="5.5" y2="7.5" />
  </svg>
)

const CompressIcon = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="7.5,1.5 7.5,5.5 11.5,5.5" />
    <polyline points="5.5,11.5 5.5,7.5 1.5,7.5" />
    <line x1="7.5" y1="5.5" x2="11.5" y2="1.5" />
    <line x1="5.5" y1="7.5" x2="1.5" y2="11.5" />
  </svg>
)

const MenuIcon = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <line x1="1.5" y1="3" x2="11.5" y2="3" />
    <line x1="1.5" y1="6.5" x2="11.5" y2="6.5" />
    <line x1="1.5" y1="10" x2="11.5" y2="10" />
  </svg>
)

const styles: Record<string, React.CSSProperties> = {
  toolbar: {
    position: 'absolute',
    top: 14,
    right: 14,
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    background: 'rgba(12, 12, 32, 0.85)',
    backdropFilter: 'blur(12px)',
    border: '1px solid #1a1a3a',
    borderRadius: 8,
    padding: '4px 6px',
    zIndex: 10,
  },
  btn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 30,
    height: 30,
    border: 'none',
    borderRadius: 5,
    background: 'transparent',
    color: '#8888aa',
    cursor: 'pointer',
    transition: 'background 0.15s, color 0.15s',
  },
  btnActive: {
    background: '#1a1a3a',
    color: '#e0e0f0',
  },
  divider: {
    width: 1,
    height: 18,
    background: '#1a1a3a',
    margin: '0 2px',
  },
}
