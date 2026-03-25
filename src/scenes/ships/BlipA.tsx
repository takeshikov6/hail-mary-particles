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
  varying float vAlpha;

  void main() {
    vType = aType;

    // Vent particles fade as they drift outward
    vAlpha = 1.0;
    if (aType > 0.5) {
      // Vent particles pulse in and out
      float life = fract(uTime * uSpeed * 0.3 + aPhase);
      vAlpha = 1.0 - life * life; // fade out over lifetime
    }

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);

    float size = aSize;
    if (aType > 0.5) {
      // Vent particles grow as they age
      float life = fract(uTime * uSpeed * 0.3 + aPhase);
      size *= (1.0 + life * 1.5);
    }

    gl_PointSize = size * (120.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  uniform float uIntensity;
  varying float vType;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.32, 0.48, d);

    vec3 color;

    if (vType < 0.5) {
      // Hull: copper/bronze metallic
      color = vec3(0.72, 0.45, 0.2);
      // Slight highlight variation
      color += 0.08 * vec3(0.1, 0.05, -0.05) * sin(gl_PointCoord.x * 6.28);
    } else {
      // Vent: whitish-purple ammonia haze
      color = vec3(0.8, 0.75, 0.9);
      // Softer edges for gas
      alpha *= smoothstep(0.5, 0.2, d) * 0.8;
    }

    color *= uIntensity;
    alpha *= vAlpha;

    gl_FragColor = vec4(color, alpha * 0.85);
  }
`

const TYPE_HULL = 0
const TYPE_VENT = 1

// Number of vent ports equally spaced around the hull
const VENT_PORT_COUNT = 3

export function BlipA({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const count = Math.min(particleCount || 3500, 10000)

  const hullCount = Math.floor(count * 0.65)
  const ventCount = count - hullCount

  const { positions, types, phases, sizes, velocities, ventPorts } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const typ = new Float32Array(count)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)
    const vel = new Float32Array(count * 3)
    // Which port each vent particle belongs to (0, 1, or 2)
    const ports = new Float32Array(ventCount)

    let idx = 0

    // Hull particles: teardrop/egg shape - wider at front (+Z), narrower at back (-Z)
    // Parametric: radius varies along z. Front hemisphere bulges, rear tapers.
    for (let i = 0; i < hullCount; i++) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)

      // z from -1 to 1 mapped to ship coords
      const rawZ = Math.cos(phi)
      // Ship length ~6 units, centered at origin
      const z = rawZ * 3.0

      // Teardrop radius profile: wider at front (z > 0), narrower at rear (z < 0)
      const t = (rawZ + 1.0) * 0.5 // 0 at rear, 1 at front
      const profile = 0.4 + 1.4 * Math.sin(t * Math.PI * 0.85) // bulbous front, tapered rear

      const r = profile * (0.85 + Math.random() * 0.15)
      const sinPhi = Math.sin(phi)

      pos[idx * 3] = Math.cos(theta) * sinPhi * r
      pos[idx * 3 + 1] = Math.sin(theta) * sinPhi * r
      pos[idx * 3 + 2] = z

      typ[idx] = TYPE_HULL
      ph[idx] = Math.random()
      sz[idx] = 1.2 + Math.random() * 1.0
      vel[idx * 3] = 0
      vel[idx * 3 + 1] = 0
      vel[idx * 3 + 2] = 0
      idx++
    }

    // Vent particles: start near hull surface at 3 port positions
    for (let i = 0; i < ventCount; i++) {
      const portIdx = i % VENT_PORT_COUNT
      ports[i] = portIdx

      // Port positions: equally spaced around the hull at z ~ -0.5 (rear-mid section)
      const portAngle = (portIdx / VENT_PORT_COUNT) * Math.PI * 2
      const portZ = -0.5
      const portR = 1.3 // on the hull surface at that z

      // Start near port with some randomness
      const spread = 0.2
      pos[idx * 3] = Math.cos(portAngle) * portR + (Math.random() - 0.5) * spread
      pos[idx * 3 + 1] = Math.sin(portAngle) * portR + (Math.random() - 0.5) * spread
      pos[idx * 3 + 2] = portZ + (Math.random() - 0.5) * spread

      // Initial velocity: outward from port
      const ventSpeed = 0.01 + Math.random() * 0.02
      vel[idx * 3] = Math.cos(portAngle) * ventSpeed
      vel[idx * 3 + 1] = Math.sin(portAngle) * ventSpeed
      vel[idx * 3 + 2] = (Math.random() - 0.5) * 0.005

      typ[idx] = TYPE_VENT
      ph[idx] = Math.random() // stagger lifecycle
      sz[idx] = 2.0 + Math.random() * 2.5
      idx++
    }

    return {
      positions: pos,
      types: typ,
      phases: ph,
      sizes: sz,
      velocities: vel,
      ventPorts: ports,
    }
  }, [count, hullCount, ventCount])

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

    // --- Hull: organic breathing/pulsing ---
    for (let i = 0; i < hullCount; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2

      const x = posArray[ix]
      const y = posArray[iy]

      // Subtle radial breathing
      const dist2D = Math.sqrt(x * x + y * y)
      if (dist2D > 0.01) {
        const breathe = 0.003 * Math.sin(time * 1.2 + phases[i] * 8.0) * intensity
        posArray[ix] += (x / dist2D) * breathe
        posArray[iy] += (y / dist2D) * breathe
      }

      // Very slight z wobble
      posArray[iz] += 0.001 * Math.sin(time * 0.7 + phases[i] * 6.0) * intensity
    }

    // --- Vent particles: periodic bursts, drift outward with noise, fade & respawn ---
    const ventStart = hullCount
    for (let i = 0; i < ventCount; i++) {
      const gi = ventStart + i // global index
      const ix = gi * 3
      const iy = ix + 1
      const iz = ix + 2

      // Lifecycle: each particle has a staggered phase
      const life = (time * speed * 0.3 + phases[gi]) % 1.0

      if (life < 0.02) {
        // Respawn at port
        const portIdx = ventPorts[i]
        const portAngle = (portIdx / VENT_PORT_COUNT) * Math.PI * 2
        const portZ = -0.5
        const portR = 1.3
        const spread = 0.15

        posArray[ix] = Math.cos(portAngle) * portR + (Math.random() - 0.5) * spread
        posArray[iy] = Math.sin(portAngle) * portR + (Math.random() - 0.5) * spread
        posArray[iz] = portZ + (Math.random() - 0.5) * spread

        const ventSpd = 0.015 + Math.random() * 0.025
        velocities[ix] = Math.cos(portAngle) * ventSpd
        velocities[iy] = Math.sin(portAngle) * ventSpd
        velocities[iz] = (Math.random() - 0.5) * 0.008
      }

      // Noise drift
      const noiseScale = 0.4
      velocities[ix] += Math.sin(posArray[iy] * noiseScale + time * 1.5) * 0.001 * dt
      velocities[iy] += Math.cos(posArray[ix] * noiseScale + time * 1.3) * 0.001 * dt
      velocities[iz] += Math.sin(posArray[ix] * noiseScale + time * 0.9) * 0.0005 * dt

      // Gravity pulls vent gas slightly downward
      velocities[iy] -= 0.0005 * gravity * dt

      // Damping for gas dissipation
      velocities[ix] *= 0.995
      velocities[iy] *= 0.995
      velocities[iz] *= 0.995

      posArray[ix] += velocities[ix]
      posArray[iy] += velocities[iy]
      posArray[iz] += velocities[iz]

      // Hard respawn if drifted too far
      const distFromCenter = Math.sqrt(
        posArray[ix] * posArray[ix] +
        posArray[iy] * posArray[iy] +
        posArray[iz] * posArray[iz]
      )
      if (distFromCenter > 6.0) {
        const portIdx = ventPorts[i]
        const portAngle = (portIdx / VENT_PORT_COUNT) * Math.PI * 2
        posArray[ix] = Math.cos(portAngle) * 1.3
        posArray[iy] = Math.sin(portAngle) * 1.3
        posArray[iz] = -0.5
        velocities[ix] = Math.cos(portAngle) * 0.02
        velocities[iy] = Math.sin(portAngle) * 0.02
        velocities[iz] = 0
      }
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
