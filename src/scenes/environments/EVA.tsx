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
    float pulse = 0.5 + 0.5 * sin(uTime * uSpeed * 1.2 + aPhase * 6.28);

    if (aType < 0.5) {
      // Astronaut particles: steady bright glow with subtle pulse
      vBrightness = mix(0.7, 1.0, pulse) * uIntensity;
    } else {
      // Debris/ice: random twinkle
      float twinkle = pow(0.5 + 0.5 * sin(uTime * uSpeed * 4.0 + aPhase * 31.4), 3.0);
      vBrightness = mix(0.1, 1.0, twinkle) * uIntensity;
    }

    float sizeVal = aSize * (0.9 + 0.2 * pulse);

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = sizeVal * (120.0 / -mvPosition.z);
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

    vec3 color;
    if (vType < 0.5) {
      // Astronaut: bright white
      color = vec3(0.95, 0.95, 1.0) * vBrightness;
    } else {
      // Debris: faint blue-white sparkle
      color = vec3(0.7, 0.8, 1.0) * vBrightness;
    }

    float finalAlpha = alpha * (0.4 + vBrightness * 0.6);
    gl_FragColor = vec4(color * uIntensity, finalAlpha);
  }
`

function generateHumanoidPositions(count: number): Float32Array {
  const home = new Float32Array(count * 3)

  for (let i = 0; i < count; i++) {
    const ix = i * 3
    const r = Math.random()
    let x = 0, y = 0, z = 0

    if (r < 0.12) {
      // Head
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const rad = Math.random() * 0.45
      x = rad * Math.sin(phi) * Math.cos(theta)
      y = 2.8 + rad * Math.cos(phi)
      z = rad * Math.sin(phi) * Math.sin(theta)
    } else if (r < 0.15) {
      // Helmet visor bulge
      const theta = Math.random() * Math.PI * 0.8 - Math.PI * 0.4
      const phi = Math.random() * Math.PI * 0.6 - Math.PI * 0.3
      const rad = 0.5 + Math.random() * 0.1
      x = rad * Math.sin(phi) * Math.cos(theta)
      y = 2.8 + rad * Math.cos(phi) * 0.3
      z = rad * Math.sin(phi) * Math.sin(theta) + 0.25
    } else if (r < 0.40) {
      // Torso - bulky spacesuit
      const theta = Math.random() * Math.PI * 2
      const rad = Math.random() * 0.85
      x = rad * Math.cos(theta) * 0.9
      y = 0.8 + Math.random() * 1.7
      z = rad * Math.sin(theta) * 0.65
    } else if (r < 0.55) {
      // Left arm - bulky
      const t = Math.random()
      const rad = Math.random() * 0.28
      const theta = Math.random() * Math.PI * 2
      x = -1.0 - t * 1.0 + rad * Math.cos(theta) * 0.3
      y = 2.3 - t * 0.7 + rad * Math.sin(theta) * 0.3
      z = rad * Math.sin(theta) * 0.3
    } else if (r < 0.70) {
      // Right arm
      const t = Math.random()
      const rad = Math.random() * 0.28
      const theta = Math.random() * Math.PI * 2
      x = 1.0 + t * 1.0 + rad * Math.cos(theta) * 0.3
      y = 2.3 - t * 0.7 + rad * Math.sin(theta) * 0.3
      z = rad * Math.sin(theta) * 0.3
    } else if (r < 0.85) {
      // Left leg
      const t = Math.random()
      const rad = Math.random() * 0.3
      const theta = Math.random() * Math.PI * 2
      x = -0.4 - t * 0.15 + rad * Math.cos(theta) * 0.3
      y = 0.8 - t * 2.0 + rad * Math.sin(theta) * 0.3
      z = rad * Math.sin(theta) * 0.3
    } else {
      // Right leg
      const t = Math.random()
      const rad = Math.random() * 0.3
      const theta = Math.random() * Math.PI * 2
      x = 0.4 + t * 0.15 + rad * Math.cos(theta) * 0.3
      y = 0.8 - t * 2.0 + rad * Math.sin(theta) * 0.3
      z = rad * Math.sin(theta) * 0.3
    }

    home[ix] = x
    home[ix + 1] = y
    home[ix + 2] = z
  }

  return home
}

export function EVA({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const count = Math.min(particleCount || 4000, 12000)
  const astronautCount = Math.floor(count * 0.6)

  const { positions, homePositions, velocities, phases, sizes, types } = useMemo(() => {
    const home = generateHumanoidPositions(astronautCount)
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)
    const tp = new Float32Array(count)

    // Copy astronaut home positions
    for (let i = 0; i < astronautCount; i++) {
      pos[i * 3] = home[i * 3]
      pos[i * 3 + 1] = home[i * 3 + 1]
      pos[i * 3 + 2] = home[i * 3 + 2]
      vel[i * 3] = (Math.random() - 0.5) * 0.005
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.005
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.005
      ph[i] = Math.random()
      sz[i] = Math.random() * 1.2 + 0.6
      tp[i] = 0.0 // astronaut
    }

    // Debris/ice particles
    for (let i = astronautCount; i < count; i++) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const r = Math.random() * 7 + 1.5
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) + 1.0
      pos[i * 3 + 2] = r * Math.cos(phi)

      const driftSpeed = 0.003 + Math.random() * 0.008
      vel[i * 3] = (pos[i * 3]) * driftSpeed * 0.1
      vel[i * 3 + 1] = (pos[i * 3 + 1] - 1.0) * driftSpeed * 0.1
      vel[i * 3 + 2] = (pos[i * 3 + 2]) * driftSpeed * 0.1
      ph[i] = Math.random()
      sz[i] = Math.random() * 1.5 + 0.5
      tp[i] = 1.0 // debris
    }

    return {
      positions: pos,
      homePositions: home,
      velocities: vel,
      phases: ph,
      sizes: sz,
      types: tp,
    }
  }, [count, astronautCount])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uIntensity: { value: 1.0 },
    }),
    []
  )

  // Slow tumble rotation for the astronaut figure
  const rotationRef = useRef({ x: 0, y: 0, z: 0 })

  useFrame((_, delta) => {
    if (!meshRef.current || !materialRef.current) return

    const posAttr = meshRef.current.geometry.attributes.position as THREE.BufferAttribute
    const posArray = posAttr.array as Float32Array
    const dt = Math.min(delta, 0.05) * speed

    uniforms.uTime.value += dt
    uniforms.uSpeed.value = speed
    uniforms.uIntensity.value = intensity

    // Update tumble rotation
    rotationRef.current.x += dt * 0.08
    rotationRef.current.y += dt * 0.12
    rotationRef.current.z += dt * 0.03

    const rx = rotationRef.current.x
    const ry = rotationRef.current.y
    const rz = rotationRef.current.z

    // Precompute rotation matrix components
    const cx = Math.cos(rx), sx = Math.sin(rx)
    const cy = Math.cos(ry), sy = Math.sin(ry)
    const cz = Math.cos(rz), sz2 = Math.sin(rz)

    const gravityStrength = gravity * 0.04

    // Astronaut particles: attracted to rotated home positions
    for (let i = 0; i < astronautCount; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2

      // Rotate home position
      const hx0 = homePositions[ix]
      const hy0 = homePositions[iy]
      const hz0 = homePositions[iz]

      // Apply Y rotation then X rotation then Z rotation
      let hx = hx0 * cy + hz0 * sy
      let hy = hy0
      let hz = -hx0 * sy + hz0 * cy

      const hy2 = hy * cx - hz * sx
      const hz2 = hy * sx + hz * cx
      hy = hy2
      hz = hz2

      const hx3 = hx * cz - hy * sz2
      const hy3 = hx * sz2 + hy * cz
      hx = hx3
      hy = hy3

      const x = posArray[ix]
      const y = posArray[iy]
      const z = posArray[iz]

      const dx = hx - x
      const dy = hy - y
      const dz = hz - z

      velocities[ix] += dx * gravityStrength * dt
      velocities[iy] += dy * gravityStrength * dt
      velocities[iz] += dz * gravityStrength * dt

      // Gentle noise drift
      const t = uniforms.uTime.value * 0.3
      const pf = phases[i] * 6.28
      const ns = 0.004 * intensity
      velocities[ix] += Math.sin(y * 0.5 + t + pf) * ns * dt
      velocities[iy] += Math.sin(z * 0.5 + t * 0.8 + pf) * ns * dt
      velocities[iz] += Math.sin(x * 0.5 + t * 0.6 + pf) * ns * dt

      velocities[ix] *= 0.96
      velocities[iy] *= 0.96
      velocities[iz] *= 0.96

      posArray[ix] += velocities[ix]
      posArray[iy] += velocities[iy]
      posArray[iz] += velocities[iz]
    }

    // Debris/ice particles: drift outward slowly, respawn when too far
    for (let i = astronautCount; i < count; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2

      const x = posArray[ix]
      const y = posArray[iy]
      const z = posArray[iz]

      const dist = Math.sqrt(x * x + y * y + z * z)

      // Slow outward drift
      if (dist > 0.1) {
        velocities[ix] += (x / dist) * 0.0008 * speed * dt
        velocities[iy] += (y / dist) * 0.0008 * speed * dt
        velocities[iz] += (z / dist) * 0.0008 * speed * dt
      }

      // Gentle noise wobble
      const t = uniforms.uTime.value * 0.2
      const pf = phases[i] * 6.28
      velocities[ix] += Math.sin(y * 0.3 + t + pf) * 0.001 * dt
      velocities[iy] += Math.cos(z * 0.3 + t * 0.7 + pf) * 0.001 * dt
      velocities[iz] += Math.sin(x * 0.3 + t * 0.5 + pf) * 0.001 * dt

      velocities[ix] *= 0.995
      velocities[iy] *= 0.995
      velocities[iz] *= 0.995

      posArray[ix] += velocities[ix]
      posArray[iy] += velocities[iy]
      posArray[iz] += velocities[iz]

      // Respawn near figure when too far
      if (dist > 8.0) {
        const theta = Math.random() * Math.PI * 2
        const phi = Math.acos(2 * Math.random() - 1)
        const r = Math.random() * 1.5 + 1.0
        posArray[ix] = r * Math.sin(phi) * Math.cos(theta)
        posArray[iy] = r * Math.sin(phi) * Math.sin(theta)
        posArray[iz] = r * Math.cos(phi)

        const driftSpeed = 0.003 + Math.random() * 0.008
        velocities[ix] = posArray[ix] * driftSpeed
        velocities[iy] = posArray[iy] * driftSpeed
        velocities[iz] = posArray[iz] * driftSpeed
      }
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
