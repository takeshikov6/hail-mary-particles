import { useStore } from '../store'
import { scenes } from '../scenes/registry'
import { categoryAccents } from '../scenes/types'

export function SceneInfo() {
  const activeSceneId = useStore((s) => s.activeSceneId)
  const scene = scenes.find((s) => s.id === activeSceneId)
  if (!scene) return null

  return (
    <div key={activeSceneId} className="scene-info-enter" style={styles.info}>
      <div style={{ ...styles.category, color: categoryAccents[scene.category] }}>
        {scene.category}
      </div>
      <div style={styles.name}>{scene.name}</div>
      <div style={styles.description}>{scene.description}</div>
      <div style={styles.swatches}>
        {scene.colors.map((color) => (
          <div
            key={color}
            title={color}
            style={{
              ...styles.swatch,
              background: color,
              boxShadow: `0 0 6px ${color}88`,
            }}
          />
        ))}
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  info: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    maxWidth: 320,
    zIndex: 10,
  },
  category: {
    fontSize: 9,
    fontWeight: 600,
    letterSpacing: 1.5,
    textTransform: 'uppercase' as const,
    marginBottom: 2,
  },
  name: {
    fontSize: 18,
    fontWeight: 600,
    color: '#e0e0f0',
    marginBottom: 4,
  },
  description: {
    fontSize: 12,
    color: '#6a6a8a',
    lineHeight: 1.5,
    marginBottom: 8,
  },
  swatches: {
    display: 'flex',
    gap: 6,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: '50%',
  },
}
