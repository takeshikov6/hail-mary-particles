import { ComponentType } from 'react'

export type SceneCategory = 'Characters' | 'Ships' | 'Organisms' | 'Stellar & Planetary' | 'Environments'

export interface CustomControl {
  key: string
  label: string
  min: number
  max: number
  step: number
  defaultValue: number
}

export interface SceneConfig {
  id: string
  name: string
  category: SceneCategory
  description: string
  colors: string[]
  defaultParticleCount: number
  customControls?: CustomControl[]
  component: ComponentType<SceneProps>
}

export interface SceneProps {
  particleCount: number
  speed: number
  intensity: number
  gravity: number
  customValues: Record<string, number>
}

export const categoryAccents: Record<SceneCategory, string> = {
  'Characters': '#4fc3f7',
  'Ships': '#b0bec5',
  'Organisms': '#76ff03',
  'Stellar & Planetary': '#fff176',
  'Environments': '#80deea',
}
