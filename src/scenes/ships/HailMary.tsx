import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SceneProps } from '../types'

const vertexShader = `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uIntensity;
  attribute float aType;
  attribute float aPhase;
  attribute float aSize;
  varying float vType;
  varying float vBrightness;

  void main() {
    vType = aType;

    // Engine particles pulse brighter
    float pulse = 0.0;
    if (aType > 1.5) {
      pulse = 0.3 * sin(uTime * uSpeed * 4.0 + aPhase * 6.28);
    }
    vBrightness = (0.7 + 0.3 * uIntensity) + pulse;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);

    // Size varies by type: hull small, ring medium, engine bright/large
    float size = aSize;
    if (aType < 0.5) {
      size *= 1.0;
    } else if (aType < 1.5) {
      size *= 1.4;
    } else {
      size *= 1.8;
    }

    gl_PointSize = size * (120.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  uniform float uIntensity;
  varying float vType;
  varying float vBrightness;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.32, 0.48, d);

    vec3 color;

    if (vType < 0.5) {
      // Hull: silver-white
      color = vec3(0.82, 0.84, 0.88);
    } else if (vType < 1.5) {
      // Ring: pale blue
      color = vec3(0.65, 0.78, 0.95);
    } else {
      // Engine: bright blue-white with glow
      color = vec3(0.7, 0.85, 1.0);
      // Extra glow for engine
      alpha *= 1.0 + 0.6 * (1.0 - smoothstep(0.0, 0.35, d));
    }

    color *= vBrightness * uIntensity;

    gl_FragColor = vec4(color, alpha * 0.85);
  }
`

// Particle type constants
const TYPE_HULL = 0
const TYPE_RING = 1
const TYPE_ENGINE = 2

export function HailMary({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const count = Math.min(particleCount || 5000, 15000)

  // Allocate particles across systems
  const hullCount = Math.floor(count * 0.50)
  const ringCount = Math.floor(count * 0.20)
  const engineCount = count - hullCount - ringCount

  const { positions, types, phases, sizes, velocities } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const typ = new Float32Array(count)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)
    const vel = new Float32Array(count * 3)

    let idx = 0

    // Hull particles: elongated cylinder along Z, length ~8, radius ~0.8
    for (let i = 0; i < hullCount; i++) {
      const theta = Math.random() * Math.PI * 2
      const z = (Math.random() - 0.5) * 8 // -4 to +4
      // Taper slightly at the ends
      const taper = 1.0 - 0.3 * Math.pow(Math.abs(z) / 4.0, 2)
      const r = (0.6 + Math.random() * 0.25) * taper
      pos[idx * 3] = Math.cos(theta) * r
      pos[idx * 3 + 1] = Math.sin(theta) * r
      pos[idx * 3 + 2] = z
      typ[idx] = TYPE_HULL
      ph[idx] = Math.random()
      sz[idx] = 1.2 + Math.random() * 1.0
      vel[idx * 3] = 0
      vel[idx * 3 + 1] = 0
      vel[idx * 3 + 2] = 0
      idx++
    }

    // Ring (centrifuge) particles: torus at z ~ 0, radius ~1.6
    for (let i = 0; i < ringCount; i++) {
      const theta = Math.random() * Math.PI * 2
      const tubeR = 0.08 + Math.random() * 0.12
      const ringR = 1.5 + Math.random() * 0.2
      pos[idx * 3] = Math.cos(theta) * (ringR + tubeR * (Math.random() - 0.5))
      pos[idx * 3 + 1] = Math.sin(theta) * (ringR + tubeR * (Math.random() - 0.5))
      pos[idx * 3 + 2] = (Math.random() - 0.5) * 0.3
      typ[idx] = TYPE_RING
      ph[idx] = theta / (Math.PI * 2) // store angle as phase for rotation
      sz[idx] = 1.5 + Math.random() * 1.2
      vel[idx * 3] = 0
      vel[idx * 3 + 1] = 0
      vel[idx * 3 + 2] = 0
      idx++
    }

    // Engine exhaust particles: start at z ~ -4 (rear), stream outward
    for (let i = 0; i < engineCount; i++) {
      const theta = Math.random() * Math.PI * 2
      const r = Math.random() * 0.5
      const zOff = -Math.random() * 4 // trail behind ship
      pos[idx * 3] = Math.cos(theta) * r
      pos[idx * 3 + 1] = Math.sin(theta) * r
      pos[idx * 3 + 2] = -4.0 + zOff
      typ[idx] = TYPE_ENGINE
      ph[idx] = Math.random()
      sz[idx] = 1.8 + Math.random() * 2.0
      // Initial velocity: streaming backward
      vel[idx * 3] = (Math.random() - 0.5) * 0.02
      vel[idx * 3 + 1] = (Math.random() - 0.5) * 0.02
      vel[idx * 3 + 2] = -(0.02 + Math.random() * 0.04)
      idx++
    }

    return { positions: pos, types: typ, phases: ph, sizes: sz, velocities: vel }
  }, [count, hullCount, ringCount, engineCount])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uIntensity: { value: 1.0 },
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

    const time = uniforms.uTime.value

    // --- Animate ring (centrifuge) rotation ---
    const ringStart = hullCount
    const ringEnd = hullCount + ringCount
    const ringR = 1.6
    const rotSpeed = speed * 1.2

    for (let i = ringStart; i < ringEnd; i++) {
      const baseAngle = phases[i] * Math.PI * 2
      const angle = baseAngle + time * rotSpeed
      const tubeWobble = 0.05 * Math.sin(time * 2.0 + phases[i] * 12.0)
      const r = ringR + tubeWobble
      posArray[i * 3] = Math.cos(angle) * r
      posArray[i * 3 + 1] = Math.sin(angle) * r
      // Slight z oscillation
      posArray[i * 3 + 2] = 0.05 * Math.sin(time * 1.5 + phases[i] * 8.0)
    }

    // --- Animate engine exhaust ---
    const engineStart = hullCount + ringCount
    for (let i = engineStart; i < count; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2

      // Accelerate away from the ship (negative Z)
      velocities[iz] -= 0.03 * dt * gravity
      // Slight spread
      velocities[ix] += (Math.sin(time * 3.0 + phases[i] * 10.0)) * 0.002 * dt
      velocities[iy] += (Math.cos(time * 2.5 + phases[i] * 8.0)) * 0.002 * dt

      posArray[ix] += velocities[ix]
      posArray[iy] += velocities[iy]
      posArray[iz] += velocities[iz]

      // Respawn if too far behind
      if (posArray[iz] < -12.0 || Math.abs(posArray[ix]) > 3.0 || Math.abs(posArray[iy]) > 3.0) {
        const theta = Math.random() * Math.PI * 2
        const r = Math.random() * 0.4
        posArray[ix] = Math.cos(theta) * r
        posArray[iy] = Math.sin(theta) * r
        posArray[iz] = -4.0 - Math.random() * 0.3
        velocities[ix] = (Math.random() - 0.5) * 0.02
        velocities[iy] = (Math.random() - 0.5) * 0.02
        velocities[iz] = -(0.02 + Math.random() * 0.04)
      }
    }

    // --- Hull: subtle structural vibration ---
    for (let i = 0; i < hullCount; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2
      // Very subtle breathing/vibration
      const vib = 0.002 * Math.sin(time * 1.5 + phases[i] * 20.0) * intensity
      posArray[ix] += vib * Math.cos(phases[i] * Math.PI * 2)
      posArray[iy] += vib * Math.sin(phases[i] * Math.PI * 2)
      // Slight drift along z kept in check
      posArray[iz] += 0.001 * Math.sin(time * 0.8 + phases[i] * 5.0) * intensity
    }

    posAttr.needsUpdate = true
  })

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aType" args={[types, 1]} />
        <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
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
