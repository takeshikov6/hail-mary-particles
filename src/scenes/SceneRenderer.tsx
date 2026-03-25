import { useStore } from '../store'
import { scenes } from './registry'

export function SceneRenderer() {
  const activeSceneId = useStore((s) => s.activeSceneId)
  const speed = useStore((s) => s.speed)
  const intensity = useStore((s) => s.intensity)
  const gravity = useStore((s) => s.gravity)
  const particleCount = useStore((s) => s.particleCount)
  const customValues = useStore((s) => s.customValues)

  const scene = scenes.find((s) => s.id === activeSceneId)
  if (!scene) return null

  const Component = scene.component
  return (
    <Component
      particleCount={particleCount}
      speed={speed}
      intensity={intensity}
      gravity={gravity}
      customValues={customValues}
    />
  )
}
