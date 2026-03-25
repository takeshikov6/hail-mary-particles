import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SceneProps } from '../types'

const vertexShader = `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uIntensity;
  uniform float uHeatPulse;
  attribute float aPhase;
  attribute float aSize;
  attribute float aDistFromCenter;
  varying float vHeat;
  varying float vPhase;
  varying float vDistFromCenter;

  void main() {
    vPhase = aPhase;
    vDistFromCenter = aDistFromCenter;

    // Heat wave travels outward from center
    float wavePos = fract(uTime * uSpeed * 0.25) * 6.0;
    float distToWave = abs(aDistFromCenter - wavePos);
    float heatWave = exp(-distToWave * distToWave * 1.5) * uHeatPulse;

    // Ambient heat plus wave
    vHeat = 0.2 + heatWave * 0.8;
    vHeat = clamp(vHeat, 0.0, 1.0) * uIntensity;

    // Size increases with heat
    float heatSize = aSize * (1.0 + heatWave * 1.2);
    // Subtle vibration during heat pulse
    float vibration = sin(uTime * uSpeed * 15.0 + aPhase * 30.0) * heatWave * 0.3;
    heatSize *= (1.0 + vibration);

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = heatSize * (120.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  uniform float uIntensity;
  varying float vHeat;
  varying float vPhase;
  varying float vDistFromCenter;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.32, 0.48, d);

    // Three-color gradient based on heat:
    // Cold: dark rocky brown (0.25, 0.15, 0.05)
    // Warm: hot amber (1.0, 0.65, 0.1)
    // Hot: white-hot (1.0, 0.9, 0.7)
    vec3 darkRock = vec3(0.25, 0.15, 0.05);
    vec3 hotAmber = vec3(1.0, 0.65, 0.1);
    vec3 whiteHot = vec3(1.0, 0.9, 0.7);

    vec3 color;
    if (vHeat < 0.5) {
      color = mix(darkRock, hotAmber, vHeat * 2.0);
    } else {
      color = mix(hotAmber, whiteHot, (vHeat - 0.5) * 2.0);
    }

    // Inner particles glow slightly brighter
    float coreBrightness = 1.0 + (1.0 - clamp(vDistFromCenter / 3.0, 0.0, 1.0)) * 0.3;
    color *= coreBrightness;

    float finalAlpha = alpha * (0.5 + vHeat * 0.5);
    gl_FragColor = vec4(color * uIntensity, finalAlpha);
  }
`

// Generate positions for a 5-limbed Eridian body with pentagonal symmetry
function generateEridianPositions(count: number): { positions: Float32Array; distFromCenter: Float32Array } {
  const pos = new Float32Array(count * 3)
  const dist = new Float32Array(count)

  // Limb directions: 5 arms at 72-degree intervals in XZ plane, angled slightly upward
  const limbAngles: number[] = []
  for (let k = 0; k < 5; k++) {
    limbAngles.push((k * 72 * Math.PI) / 180)
  }

  for (let i = 0; i < count; i++) {
    const ix = i * 3
    const r = Math.random()
    let x = 0, y = 0, z = 0
    let d = 0

    if (r < 0.35) {
      // Central body - sphere
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const rad = Math.random() * 1.2
      x = rad * Math.sin(phi) * Math.cos(theta)
      y = rad * Math.cos(phi)
      z = rad * Math.sin(phi) * Math.sin(theta)
      d = rad
    } else {
      // One of 5 limbs
      const limbIdx = Math.floor(Math.random() * 5)
      const angle = limbAngles[limbIdx]
      const t = Math.random() // 0 = base, 1 = tip
      const limbLength = 2.5 + Math.random() * 0.5

      // Limb tapers from base to tip
      const taperRadius = 0.4 * (1.0 - t * 0.6)
      const localTheta = Math.random() * Math.PI * 2
      const localR = Math.random() * taperRadius

      // Base of limb starts at body surface, extends outward
      const extend = 1.0 + t * limbLength
      const liftAngle = 0.15 // slight upward tilt

      const baseX = Math.cos(angle) * extend
      const baseY = Math.sin(liftAngle) * extend * 0.3
      const baseZ = Math.sin(angle) * extend

      // Add cross-section variation perpendicular to limb direction
      const perpX = -Math.sin(angle)
      const perpZ = Math.cos(angle)
      const crossX = perpX * localR * Math.cos(localTheta)
      const crossY = localR * Math.sin(localTheta)
      const crossZ = perpZ * localR * Math.cos(localTheta)

      x = baseX + crossX
      y = baseY + crossY
      z = baseZ + crossZ
      d = extend
    }

    pos[ix] = x
    pos[ix + 1] = y
    pos[ix + 2] = z
    dist[i] = d
  }

  return { positions: pos, distFromCenter: dist }
}

export function Rocky({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const count = Math.min(particleCount || 4000, 12000)

  const { positions, homePositions, velocities, phases, sizes, distFromCenter } = useMemo(() => {
    const { positions: home, distFromCenter: dfc } = generateEridianPositions(count)
    const pos = new Float32Array(home)
    const vel = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)

    for (let i = 0; i < count; i++) {
      vel[i * 3] = (Math.random() - 0.5) * 0.005
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.005
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.005
      ph[i] = Math.random()
      sz[i] = Math.random() * 1.4 + 0.7
    }
    return {
      positions: pos,
      homePositions: home,
      velocities: vel,
      phases: ph,
      sizes: sz,
      distFromCenter: dfc,
    }
  }, [count])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uIntensity: { value: 1.0 },
      uHeatPulse: { value: 1.0 },
    }),
    []
  )

  useFrame((_, delta) => {
    if (!meshRef.current || !materialRef.current) return

    const posAttr = meshRef.current.geometry.attributes.position as THREE.BufferAttribute
    const posArray = posAttr.array as Float32Array
    const dt = Math.min(delta, 0.05) * speed

    uniforms.uTime.value += dt
    uniforms.uSpeed.value = speed
    uniforms.uIntensity.value = intensity
    uniforms.uHeatPulse.value = intensity

    // Heat pulse wave position (travels outward from center)
    const wavePos = (uniforms.uTime.value * speed * 0.25 % 1) * 6.0
    const gravityStrength = gravity * 0.08

    for (let i = 0; i < count; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2

      const x = posArray[ix]
      const y = posArray[iy]
      const z = posArray[iz]

      const hx = homePositions[ix]
      const hy = homePositions[iy]
      const hz = homePositions[iz]

      // Distance from center for heat wave
      const distC = distFromCenter[i]
      const distToWave = Math.abs(distC - wavePos)
      const heatFactor = Math.exp(-distToWave * distToWave * 1.5)

      // Attraction toward home position (rocky, rigid feel)
      const dx = hx - x
      const dy = hy - y
      const dz = hz - z

      velocities[ix] += dx * gravityStrength * dt
      velocities[iy] += dy * gravityStrength * dt
      velocities[iz] += dz * gravityStrength * dt

      // Vibration during heat pulse - particles jitter around home
      const t = uniforms.uTime.value
      const phaseFactor = phases[i] * 6.28
      const vibrationStrength = 0.02 * heatFactor * intensity

      velocities[ix] += Math.sin(t * 12.0 + phaseFactor) * vibrationStrength * dt
      velocities[iy] += Math.cos(t * 14.0 + phaseFactor * 1.3) * vibrationStrength * dt
      velocities[iz] += Math.sin(t * 11.0 + phaseFactor * 0.7) * vibrationStrength * dt

      // Subtle crystalline jitter - gives rocky texture feel
      const jitter = 0.003 * intensity
      velocities[ix] += (Math.sin(y * 4.0 + t * 3.0) * jitter) * dt
      velocities[iy] += (Math.sin(z * 4.0 + t * 2.5) * jitter) * dt
      velocities[iz] += (Math.sin(x * 4.0 + t * 2.8) * jitter) * dt

      // Strong damping for rigid, rocky feel
      const damping = 0.90
      velocities[ix] *= damping
      velocities[iy] *= damping
      velocities[iz] *= damping

      // Clamp velocity (tight, rocky bodies don't move far)
      const vMag = Math.sqrt(
        velocities[ix] ** 2 + velocities[iy] ** 2 + velocities[iz] ** 2
      )
      const maxVel = 0.08
      if (vMag > maxVel) {
        velocities[ix] = (velocities[ix] / vMag) * maxVel
        velocities[iy] = (velocities[iy] / vMag) * maxVel
        velocities[iz] = (velocities[iz] / vMag) * maxVel
      }

      posArray[ix] += velocities[ix]
      posArray[iy] += velocities[iy]
      posArray[iz] += velocities[iz]
    }

    posAttr.needsUpdate = true
  })

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
        <bufferAttribute attach="attributes-aDistFromCenter" args={[distFromCenter, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={materialRef}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
