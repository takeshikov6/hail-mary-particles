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
        <span style={styles.logoSub}>PARTICLE SIMULATOR</span>
      </div>
      <nav style={styles.nav}>
        {categories.map((cat) => {
          const catScenes = scenes.filter((s) => s.category === cat)
          if (catScenes.length === 0) return null
          const accent = categoryAccents[cat]
          return (
            <div key={cat} style={styles.group}>
              <div style={{ ...styles.categoryLabel, color: accent }}>
                {cat}
              </div>
              {catScenes.map((scene) => {
                const isActive = activeSceneId === scene.id
                return (
                  <button
                    key={scene.id}
                    onClick={() => setActiveScene(scene.id, scene.defaultParticleCount)}
                    style={{
                      ...styles.item,
                      borderLeft: isActive
                        ? `3px solid ${accent}`
                        : '3px solid transparent',
                      background: isActive ? '#111' : 'transparent',
                      color: isActive ? '#fff' : '#555',
                    }}
                  >
                    <span
                      style={{
                        ...styles.dot,
                        background: accent,
                        opacity: isActive ? 1 : 0.3,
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
    background: '#000',
    borderRight: '2px solid #333',
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'auto',
    overflowX: 'hidden',
  },
  logo: {
    padding: '20px 16px 16px',
    borderBottom: '2px solid #333',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  logoText: {
    fontSize: 16,
    fontWeight: 800,
    letterSpacing: 4,
    color: '#fff',
  },
  logoSub: {
    fontSize: 9,
    fontWeight: 400,
    color: '#555',
    letterSpacing: 3,
  },
  nav: {
    flex: 1,
    padding: '4px 0',
  },
  group: {
    marginBottom: 0,
    borderBottom: '1px solid #1a1a1a',
  },
  categoryLabel: {
    fontSize: 9,
    fontWeight: 700,
    letterSpacing: 2,
    textTransform: 'uppercase' as const,
    padding: '14px 16px 4px',
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    padding: '8px 16px',
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    color: '#555',
    fontSize: 12,
    fontFamily: 'var(--font)',
    textAlign: 'left' as const,
    transition: 'background 0.1s, color 0.1s',
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 0,
    flexShrink: 0,
  },
  itemText: {
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
}
