import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { StarField } from './StarField'
import { SceneRenderer } from '../scenes/SceneRenderer'
import { ControlsPanel } from './ControlsPanel'
import { SceneInfo } from './SceneInfo'
import { Toolbar } from './Toolbar'
import { useStore } from '../store'
import { screenshotBridge } from '../screenshotBridge'

function ScreenshotBridge() {
  const { gl } = useThree()
  const activeSceneId = useStore((s) => s.activeSceneId)
  useEffect(() => {
    screenshotBridge.fn = () => {
      const url = gl.domElement.toDataURL('image/png')
      const a = document.createElement('a')
      a.href = url
      a.download = `hail-mary-${activeSceneId}-${Date.now()}.png`
      a.click()
    }
    return () => { screenshotBridge.fn = null }
  }, [gl, activeSceneId])
  return null
}

export function SceneCanvas() {
  const activeSceneId = useStore((s) => s.activeSceneId)
  const paused = useStore((s) => s.paused)

  const [overlayKey, setOverlayKey] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const prevId = useRef(activeSceneId)

  useEffect(() => {
    if (prevId.current === activeSceneId) return
    prevId.current = activeSceneId
    setOverlayKey((k) => k + 1)
  }, [activeSceneId])

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen()
    } else {
      document.exitFullscreen()
    }
  }, [])

  return (
    <div style={styles.wrapper}>
      <Canvas
        camera={{ position: [0, 0, 15], fov: 60 }}
        gl={{ antialias: true, alpha: false, preserveDrawingBuffer: true }}
        frameloop={paused ? 'never' : 'always'}
        style={{ background: '#060612' }}
      >
        <color attach="background" args={['#060612']} />
        <ambientLight intensity={0.1} />
        <StarField />
        <SceneRenderer />
        <OrbitControls
          enablePan={false}
          minDistance={3}
          maxDistance={50}
          dampingFactor={0.05}
          enableDamping
        />
        <ScreenshotBridge />
      </Canvas>
      {overlayKey > 0 && (
        <div key={overlayKey} className="scene-overlay-flash" style={styles.overlay} />
      )}
      <Toolbar
        onScreenshot={() => screenshotBridge.fn?.()}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
      <SceneInfo />
      <ControlsPanel />
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: {
    flex: 1,
    position: 'relative',
    height: '100vh',
    overflow: 'hidden',
  },
  overlay: {
    position: 'absolute',
    inset: 0,
    background: '#060612',
    zIndex: 5,
  },
}
