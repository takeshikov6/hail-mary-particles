import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SceneProps } from '../types'

const vertexShader = `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uIntensity;
  attribute float aPhase;
  attribute float aSize;
  attribute float aType;
  varying float vBrightness;
  varying float vType;

  void main() {
    vType = aType;
    float pulse = 0.5 + 0.5 * sin(uTime * uSpeed * 2.0 + aPhase * 6.28);
    vBrightness = pulse * uIntensity;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float baseSize = aSize * (120.0 / -mvPosition.z);
    // Core particles slightly larger, flares bigger
    float sizeMult = aType < 0.5 ? 1.2 : (aType > 1.5 ? 1.8 : 1.0);
    gl_PointSize = baseSize * sizeMult;
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  uniform float uIntensity;
  varying float vBrightness;
  varying float vType;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.32, 0.48, d);

    // Core: bright yellow-white plasma
    vec3 coreColor = vec3(1.0, 0.95, 0.7);
    // Astrophage: green with dim glow
    vec3 astrophageColor = vec3(0.15, 0.5, 0.08);
    // Flare: hot orange-yellow
    vec3 flareColor = vec3(1.0, 0.7, 0.2);

    vec3 color;
    float a;
    if (vType < 0.5) {
      // Core
      color = mix(coreColor, vec3(1.0, 0.85, 0.5), vBrightness * 0.3);
      a = alpha * (0.7 + vBrightness * 0.3);
    } else if (vType < 1.5) {
      // Astrophage shell
      vec3 dimGreen = vec3(0.08, 0.25, 0.04);
      color = mix(dimGreen, astrophageColor, 0.5 + vBrightness * 0.5);
      a = alpha * (0.3 + vBrightness * 0.25);
    } else {
      // Flare
      color = mix(flareColor, vec3(1.0, 1.0, 0.8), vBrightness * 0.5);
      a = alpha * (0.8 + vBrightness * 0.2);
    }

    gl_FragColor = vec4(color * uIntensity, a);
  }
`

export function TauCeti({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const count = Math.min(particleCount || 6000, 16000)

  const { positions, velocities, phases, sizes, types } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)
    const tp = new Float32Array(count)

    const coreCount = Math.floor(count * 0.4)
    const astrophageCount = Math.floor(count * 0.5)
    // remainder are flares

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)

      let r: number
      let type: number

      if (i < coreCount) {
        // Core particles - tight sphere
        r = Math.random() * 2
        type = 0
        sz[i] = Math.random() * 2.5 + 2.0
      } else if (i < coreCount + astrophageCount) {
        // Astrophage shell
        r = 3.5 + Math.random() * 2.0
        type = 1
        sz[i] = Math.random() * 2.0 + 1.5
      } else {
        // Flare particles - start near core surface
        r = 1.5 + Math.random() * 1.0
        type = 2
        sz[i] = Math.random() * 3.0 + 2.0
      }

      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      pos[i * 3 + 2] = r * Math.cos(phi)

      vel[i * 3] = (Math.random() - 0.5) * 0.02
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.02
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.02

      ph[i] = Math.random()
      tp[i] = type
    }
    return { positions: pos, velocities: vel, phases: ph, sizes: sz, types: tp }
  }, [count])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uIntensity: { value: 1.0 },
    }),
    []
  )

  const coreCount = Math.floor(count * 0.4)
  const astrophageCount = Math.floor(count * 0.5)

  useFrame((_, delta) => {
    if (!meshRef.current || !materialRef.current) return

    const posAttr = meshRef.current.geometry.attributes.position as THREE.BufferAttribute
    const posArray = posAttr.array as Float32Array
    const dt = Math.min(delta, 0.05) * speed

    uniforms.uTime.value += dt
    uniforms.uSpeed.value = speed
    uniforms.uIntensity.value = intensity

    const time = uniforms.uTime.value

    for (let i = 0; i < count; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2

      const x = posArray[ix]
      const y = posArray[iy]
      const z = posArray[iz]
      const dist = Math.sqrt(x * x + y * y + z * z)

      if (i < coreCount) {
        // Core: turbulent orbit in tight sphere
        const t = time * 0.5
        const noiseX = Math.sin(y * 0.8 + t) * Math.cos(z * 0.6 + t * 0.7) * 0.015
        const noiseY = Math.sin(z * 0.8 + t * 0.8) * Math.cos(x * 0.6 + t * 0.5) * 0.015
        const noiseZ = Math.sin(x * 0.8 + t * 0.6) * Math.cos(y * 0.6 + t * 0.9) * 0.015

        // Contain to radius ~2
        const attract = dist > 2 ? (dist - 2) * 0.03 * gravity : 0

        velocities[ix] += (noiseX - x * attract) * dt
        velocities[iy] += (noiseY - y * attract) * dt
        velocities[iz] += (noiseZ - z * attract) * dt

        // Orbital component
        velocities[ix] += -y * 0.002 * dt
        velocities[iy] += x * 0.002 * dt

      } else if (i < coreCount + astrophageCount) {
        // Astrophage shell: slow rotation in loose shell
        const shellTarget = 4.5
        const attract = (dist - shellTarget) * 0.01 * gravity

        const t = time * 0.2
        const noiseX = Math.sin(y * 0.3 + t) * Math.cos(z * 0.2 + t * 0.4) * 0.005
        const noiseY = Math.sin(z * 0.3 + t * 0.3) * Math.cos(x * 0.2 + t * 0.6) * 0.005
        const noiseZ = Math.sin(x * 0.3 + t * 0.5) * Math.cos(y * 0.2 + t * 0.3) * 0.005

        velocities[ix] += (noiseX - x / (dist || 1) * attract) * dt
        velocities[iy] += (noiseY - y / (dist || 1) * attract) * dt
        velocities[iz] += (noiseZ - z / (dist || 1) * attract) * dt

        // Slow orbital rotation
        velocities[ix] += -z * 0.0008 * dt
        velocities[iz] += x * 0.0008 * dt

      } else {
        // Flare particles: occasional bursts
        const flarePhase = (time * 0.3 + phases[i] * 6.28) % 6.28
        const isBursting = flarePhase < 1.5

        if (isBursting) {
          // Burst outward from core
          const nx = x / (dist || 1)
          const ny = y / (dist || 1)
          const nz = z / (dist || 1)
          velocities[ix] += nx * 0.04 * dt
          velocities[iy] += ny * 0.04 * dt
          velocities[iz] += nz * 0.04 * dt
        } else {
          // Fall back toward core
          const attract = dist > 1.5 ? (dist - 1.5) * 0.02 * gravity : 0
          velocities[ix] -= x / (dist || 1) * attract * dt
          velocities[iy] -= y / (dist || 1) * attract * dt
          velocities[iz] -= z / (dist || 1) * attract * dt
        }

        // Reset if too far
        if (dist > 8) {
          const theta = Math.random() * Math.PI * 2
          const phi = Math.acos(2 * Math.random() - 1)
          const r = 1.5 + Math.random() * 0.5
          posArray[ix] = r * Math.sin(phi) * Math.cos(theta)
          posArray[iy] = r * Math.sin(phi) * Math.sin(theta)
          posArray[iz] = r * Math.cos(phi)
          velocities[ix] = 0
          velocities[iy] = 0
          velocities[iz] = 0
        }
      }

      // Damping
      velocities[ix] *= 0.98
      velocities[iy] *= 0.98
      velocities[iz] *= 0.98

      // Clamp velocity
      const vMag = Math.sqrt(velocities[ix] ** 2 + velocities[iy] ** 2 + velocities[iz] ** 2)
      if (vMag > 0.15) {
        velocities[ix] = (velocities[ix] / vMag) * 0.15
        velocities[iy] = (velocities[iy] / vMag) * 0.15
        velocities[iz] = (velocities[iz] / vMag) * 0.15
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
        <bufferAttribute attach="attributes-aType" args={[types, 1]} />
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
