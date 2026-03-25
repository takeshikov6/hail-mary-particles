import { useEffect } from 'react'
import { Sidebar } from './components/Sidebar'
import { SceneCanvas } from './components/SceneCanvas'
import { GravityBg } from './components/GravityBg'
import { useStore } from './store'
import { scenes } from './scenes/registry'
import { screenshotBridge } from './screenshotBridge'

export default function App() {
  const sidebarVisible = useStore((s) => s.sidebarVisible)
  const togglePaused = useStore((s) => s.togglePaused)
  const resetControls = useStore((s) => s.resetControls)
  const activeSceneId = useStore((s) => s.activeSceneId)
  const setActiveScene = useStore((s) => s.setActiveScene)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      if (e.code === 'Space') {
        e.preventDefault()
        togglePaused()
      } else if (e.key === 'r' || e.key === 'R') {
        resetControls()
      } else if (e.key === 'f' || e.key === 'F') {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen()
        } else {
          document.exitFullscreen()
        }
      } else if (e.key === 's' || e.key === 'S') {
        screenshotBridge.fn?.()
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault()
        const idx = scenes.findIndex((s) => s.id === activeSceneId)
        const next = scenes[(idx + 1) % scenes.length]
        setActiveScene(next.id, next.defaultParticleCount)
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault()
        const idx = scenes.findIndex((s) => s.id === activeSceneId)
        const prev = scenes[(idx - 1 + scenes.length) % scenes.length]
        setActiveScene(prev.id, prev.defaultParticleCount)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [activeSceneId, togglePaused, resetControls, setActiveScene])

  return (
    <>
      <GravityBg />
      <div style={{ display: 'flex', width: '100vw', height: '100vh', overflow: 'hidden', position: 'relative', zIndex: 1 }}>
        <div
          style={{
            width: sidebarVisible ? 240 : 0,
            minWidth: 0,
            overflow: 'hidden',
            transition: 'width 0.2s ease',
            flexShrink: 0,
          }}
        >
          <Sidebar />
        </div>
        <SceneCanvas />
      </div>
    </>
  )
}
