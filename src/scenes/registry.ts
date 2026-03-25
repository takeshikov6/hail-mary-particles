import { SceneConfig } from './types'
import { Astrophage } from './organisms/Astrophage'
import { Taumoeba } from './organisms/Taumoeba'
import { HailMary } from './ships/HailMary'
import { BlipA } from './ships/BlipA'
import { Rocky } from './characters/Rocky'
import { RylandGrace } from './characters/RylandGrace'
import { AstrophageBreeding } from './environments/AstrophageBreeding'
import { EridianAtmosphere } from './environments/EridianAtmosphere'
import { EVA } from './environments/EVA'
import { Adrian } from './stellar/Adrian'
import { PetrovaLine } from './stellar/PetrovaLine'
import { Sol } from './stellar/Sol'
import { TauCeti } from './stellar/TauCeti'

export const scenes: SceneConfig[] = [
  {
    id: 'astrophage',
    name: 'Astrophage',
    category: 'Organisms',
    description: 'Bioluminescent microorganisms that feed on stellar energy, swarming in a rhythmic feeding pulse.',
    colors: ['#1a5914', '#76ff03', '#ffe923'],
    defaultParticleCount: 20000,
    component: Astrophage,
  },
  {
    id: 'taumoeba',
    name: 'Taumoeba',
    category: 'Organisms',
    description: 'Single-celled predators from Tau Ceti — magenta hunters pursuing and consuming astrophage prey.',
    colors: ['#7b1040', '#ff3380', '#c8ff40'],
    defaultParticleCount: 12000,
    component: Taumoeba,
  },
  {
    id: 'hail-mary',
    name: 'Hail Mary',
    category: 'Ships',
    description: 'The research vessel Hail Mary — hull, rotating centrifuge ring, and astrophage-powered engine exhaust.',
    colors: ['#d1d5db', '#a8c4f0', '#b0d4ff'],
    defaultParticleCount: 12000,
    component: HailMary,
  },
  {
    id: 'blip-a',
    name: "Blip-A (Rocky's Ship)",
    category: 'Ships',
    description: "Rocky's Eridian vessel — a copper-bronze teardrop hull with ammonia venting from exhaust ports.",
    colors: ['#b87333', '#8c5a18', '#cfc0d8'],
    defaultParticleCount: 9000,
    component: BlipA,
  },
  {
    id: 'rocky',
    name: 'Rocky',
    category: 'Characters',
    description: "Ryland Grace's Eridian friend — a rock-bodied alien glowing with internal thermal heat and amber bioluminescence.",
    colors: ['#3d2b1f', '#c97820', '#fff5e0'],
    defaultParticleCount: 10000,
    component: Rocky,
  },
  {
    id: 'ryland-grace',
    name: 'Ryland Grace',
    category: 'Characters',
    description: 'The lone astronaut of the Hail Mary — a human silhouette surrounded by scattered stellar light.',
    colors: ['#f5f0e8', '#a8c8f0', '#c8e8ff'],
    defaultParticleCount: 8000,
    component: RylandGrace,
  },
  {
    id: 'astrophage-breeding',
    name: 'Astrophage Breeding',
    category: 'Environments',
    description: 'Dense astrophage colonies clustering and breeding near a stellar surface, pulsing green-gold in feeding waves.',
    colors: ['#0d3b08', '#4ccc00', '#b8e820'],
    defaultParticleCount: 15000,
    component: AstrophageBreeding,
  },
  {
    id: 'eridian-atmosphere',
    name: 'Eridian Atmosphere',
    category: 'Environments',
    description: "40 Eridani's hazy atmosphere — layered ammonia streaks and dust drifting between steel-blue upper winds and warm lower haze.",
    colors: ['#9aa8cc', '#806640', '#c8c0a0'],
    defaultParticleCount: 12000,
    component: EridianAtmosphere,
  },
  {
    id: 'eva',
    name: 'EVA',
    category: 'Environments',
    description: 'An extravehicular activity in open space — a suited figure adrift among stars and drifting debris.',
    colors: ['#f2f2ff', '#b8ccff', '#e8eeff'],
    defaultParticleCount: 10000,
    component: EVA,
  },
  {
    id: 'adrian',
    name: 'Adrian',
    category: 'Stellar & Planetary',
    description: "The rocky planet 40 Eridani A — barren surface swirling with dust and a thin golden atmosphere.",
    colors: ['#6b5030', '#c8a850', '#e8d898'],
    defaultParticleCount: 10000,
    component: Adrian,
  },
  {
    id: 'petrova-line',
    name: 'Petrova Line',
    category: 'Stellar & Planetary',
    description: 'The orbital arc of astrophage migration — a shining trail of green-gold particles crossing the stellar disk.',
    colors: ['#fff5b0', '#66cc1a', '#d4a820'],
    defaultParticleCount: 25000,
    component: PetrovaLine,
  },
  {
    id: 'sol',
    name: 'Sol (Infected)',
    category: 'Stellar & Planetary',
    description: "Earth's sun dimming under astrophage infestation — healthy yellow-white surface darkening into patches of deep infected green.",
    colors: ['#ffcc33', '#1a4d0d', '#ff9900'],
    defaultParticleCount: 12000,
    component: Sol,
  },
  {
    id: 'tau-ceti',
    name: 'Tau Ceti',
    category: 'Stellar & Planetary',
    description: "The distant star Tau Ceti — a yellow-white core ringed by astrophage colonies and occasional solar flares.",
    colors: ['#fff0b0', '#2d8010', '#ffaa33'],
    defaultParticleCount: 15000,
    component: TauCeti,
  },
]
