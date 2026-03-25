import { useStore } from '../store'
import { scenes } from '../scenes/registry'
import { SceneCategory, categoryAccents } from '../scenes/types'

const categories: SceneCategory[] = [
  'Characters',
  'Ships',
  'Organisms',
  'Stellar & Planetary',
  'Environments',
]

export function Sidebar() {
  const activeSceneId = useStore((s) => s.activeSceneId)
  const setActiveScene = useStore((s) => s.setActiveScene)

  return (
    <aside style={styles.sidebar}>
      <div style={styles.logo}>
        <span style={styles.logoText}>HAIL MARY</span>
        <span style={styles.logoSub}>Particle Simulator</span>
      </div>
      <nav style={styles.nav}>
        {categories.map((cat) => {
          const catScenes = scenes.filter((s) => s.category === cat)
          if (catScenes.length === 0) return null
          return (
            <div key={cat} style={styles.group}>
              <div style={{ ...styles.categoryLabel, color: categoryAccents[cat] }}>
                {cat}
              </div>
              {catScenes.map((scene) => {
                const isActive = activeSceneId === scene.id
                const accent = categoryAccents[cat]
                return (
                  <button
                    key={scene.id}
                    onClick={() => setActiveScene(scene.id, scene.defaultParticleCount)}
                    style={{
                      ...styles.item,
                      borderLeft: isActive ? `2px solid ${accent}` : '2px solid transparent',
                      paddingLeft: 14,
                      background: isActive
                        ? `linear-gradient(90deg, ${accent}18 0%, transparent 80%)`
                        : 'transparent',
                      color: isActive ? '#e0e0f0' : '#8888aa',
                    }}
                  >
                    <span
                      style={{
                        ...styles.dot,
                        backgroundColor: accent,
                        opacity: isActive ? 1 : 0.35,
                        boxShadow: isActive ? `0 0 6px ${accent}` : 'none',
                      }}
                    />
                    <span style={styles.itemText}>{scene.name}</span>
                  </button>
                )
              })}
            </div>
          )
        })}
      </nav>
    </aside>
  )
}

const styles: Record<string, React.CSSProperties> = {
  sidebar: {
    width: 240,
    minWidth: 240,
    height: '100%',
    background: '#0c0c20',
    borderRight: '1px solid #1a1a3a',
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'auto',
    overflowX: 'hidden',
  },
  logo: {
    padding: '20px 16px 16px',
    borderBottom: '1px solid #1a1a3a',
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  logoText: {
    fontSize: 15,
    fontWeight: 700,
    letterSpacing: 2,
    color: '#6e7fff',
  },
  logoSub: {
    fontSize: 10,
    color: '#5a5a7a',
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
  },
  nav: {
    flex: 1,
    padding: '8px 0',
  },
  group: {
    marginBottom: 4,
  },
  categoryLabel: {
    fontSize: 9,
    fontWeight: 600,
    letterSpacing: 1.5,
    textTransform: 'uppercase' as const,
    padding: '12px 16px 4px',
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    padding: '7px 16px',
    border: 'none',
    borderLeft: '2px solid transparent',
    background: 'transparent',
    cursor: 'pointer',
    color: '#8888aa',
    fontSize: 13,
    textAlign: 'left' as const,
    transition: 'background 0.2s, color 0.2s, border-color 0.2s',
    boxSizing: 'border-box' as const,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
    flexShrink: 0,
  },
  itemText: {
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
}
