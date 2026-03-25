import { useStore } from '../store'
import { scenes } from '../scenes/registry'
import { categoryAccents } from '../scenes/types'

export function ControlsPanel() {
  const activeSceneId = useStore((s) => s.activeSceneId)
  const speed = useStore((s) => s.speed)
  const intensity = useStore((s) => s.intensity)
  const gravity = useStore((s) => s.gravity)
  const particleCount = useStore((s) => s.particleCount)
  const customValues = useStore((s) => s.customValues)
  const setSpeed = useStore((s) => s.setSpeed)
  const setIntensity = useStore((s) => s.setIntensity)
  const setGravity = useStore((s) => s.setGravity)
  const setParticleCount = useStore((s) => s.setParticleCount)
  const setCustomValue = useStore((s) => s.setCustomValue)

  const scene = scenes.find((s) => s.id === activeSceneId)
  if (!scene) return null

  const accent = categoryAccents[scene.category]

  return (
    <div style={styles.panel}>
      <Slider
        label="Particles"
        value={particleCount}
        min={200}
        max={scene.defaultParticleCount * 2}
        step={100}
        onChange={setParticleCount}
        display={String(particleCount)}
        accent={accent}
      />
      <Slider
        label="Speed"
        value={speed}
        min={0.1}
        max={3}
        step={0.1}
        onChange={setSpeed}
        display={speed.toFixed(1) + 'x'}
        accent={accent}
      />
      <Slider
        label="Intensity"
        value={intensity}
        min={0.2}
        max={2}
        step={0.1}
        onChange={setIntensity}
        display={intensity.toFixed(1)}
        accent={accent}
      />
      <Slider
        label="Force"
        value={gravity}
        min={0}
        max={3}
        step={0.1}
        onChange={setGravity}
        display={gravity.toFixed(1)}
        accent={accent}
      />
      {scene.customControls?.map((ctrl) => (
        <Slider
          key={ctrl.key}
          label={ctrl.label}
          value={customValues[ctrl.key] ?? ctrl.defaultValue}
          min={ctrl.min}
          max={ctrl.max}
          step={ctrl.step}
          onChange={(v) => setCustomValue(ctrl.key, v)}
          display={(customValues[ctrl.key] ?? ctrl.defaultValue).toFixed(1)}
          accent={accent}
        />
      ))}
    </div>
  )
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  display,
  accent,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  display: string
  accent: string
}) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div style={styles.slider}>
      <div style={styles.sliderHeader}>
        <span style={styles.sliderLabel}>{label}</span>
        <span style={{ ...styles.sliderValue, color: accent }}>{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          background: `linear-gradient(90deg, ${accent}cc ${pct}%, #1a1a3a ${pct}%)`,
        }}
      />
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  panel: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    background: 'rgba(12, 12, 32, 0.85)',
    backdropFilter: 'blur(12px)',
    border: '1px solid #1a1a3a',
    borderRadius: 8,
    padding: '14px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    minWidth: 200,
    zIndex: 10,
  },
  slider: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  sliderHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sliderLabel: {
    fontSize: 10,
    color: '#8888aa',
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
    fontWeight: 600,
  },
  sliderValue: {
    fontSize: 11,
    color: '#6a6a8a',
    fontFamily: 'var(--font-mono)',
  },
}
