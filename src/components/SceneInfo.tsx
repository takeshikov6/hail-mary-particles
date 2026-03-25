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
    bottom: 12,
    left: 12,
    maxWidth: 320,
    zIndex: 10,
    borderLeft: '2px solid #333',
    paddingLeft: 10,
  },
  category: {
    fontSize: 9,
    fontWeight: 700,
    letterSpacing: 3,
    textTransform: 'uppercase' as const,
    marginBottom: 3,
  },
  name: {
    fontSize: 16,
    fontWeight: 800,
    color: '#fff',
    letterSpacing: 1,
    marginBottom: 4,
    textTransform: 'uppercase' as const,
  },
  description: {
    fontSize: 11,
    color: '#555',
    lineHeight: 1.5,
    marginBottom: 8,
  },
  swatches: {
    display: 'flex',
    gap: 4,
  },
  swatch: {
    width: 8,
    height: 8,
    borderRadius: 0,
  },
}
