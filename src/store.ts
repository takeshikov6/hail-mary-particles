import { create } from 'zustand'
import { scenes } from './scenes/registry'

interface SimulatorState {
  activeSceneId: string
  speed: number
  intensity: number
  gravity: number
  particleCount: number
  customValues: Record<string, number>
  paused: boolean
  sidebarVisible: boolean
  setActiveScene: (id: string, defaultParticleCount?: number) => void
  setSpeed: (v: number) => void
  setIntensity: (v: number) => void
  setGravity: (v: number) => void
  setParticleCount: (v: number) => void
  setCustomValue: (key: string, value: number) => void
  resetControls: () => void
  togglePaused: () => void
  toggleSidebar: () => void
}

const defaults = {
  speed: 1,
  intensity: 1,
  gravity: 1,
  particleCount: 20000,
  customValues: {} as Record<string, number>,
}

export const useStore = create<SimulatorState>((set) => ({
  activeSceneId: 'astrophage',
  paused: false,
  sidebarVisible: true,
  ...defaults,
  setActiveScene: (id, defaultParticleCount?) =>
    set({ activeSceneId: id, ...defaults, particleCount: defaultParticleCount ?? defaults.particleCount }),
  setSpeed: (speed) => set({ speed }),
  setIntensity: (intensity) => set({ intensity }),
  setGravity: (gravity) => set({ gravity }),
  setParticleCount: (particleCount) => set({ particleCount }),
  setCustomValue: (key, value) =>
    set((s) => ({ customValues: { ...s.customValues, [key]: value } })),
  resetControls: () => set((s) => {
    const scene = scenes.find((sc) => sc.id === s.activeSceneId)
    return { ...defaults, particleCount: scene?.defaultParticleCount ?? defaults.particleCount }
  }),
  togglePaused: () => set((s) => ({ paused: !s.paused })),
  toggleSidebar: () => set((s) => ({ sidebarVisible: !s.sidebarVisible })),
}))
