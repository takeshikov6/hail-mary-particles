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
  varying float vPhase;

  void main() {
    vType = aType;
    vPhase = aPhase;

    // Pulsing brightness - taumoeba pulses slower, astrophage faster
    float pulseRate = mix(1.5, 3.0, aType);
    vBrightness = 0.5 + 0.5 * sin(uTime * uSpeed * pulseRate + aPhase * 6.2831) * uIntensity;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    // Taumoeba slightly larger than astrophage
    float baseSize = mix(aSize * 1.2, aSize * 0.8, aType);
    gl_PointSize = baseSize * (120.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  uniform float uIntensity;
  varying float vType;
  varying float vBrightness;
  varying float vPhase;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.32, 0.48, d);

    // Taumoeba: deep red-violet to bright magenta
    vec3 tauDark = vec3(0.6, 0.1, 0.3);
    vec3 tauBright = vec3(1.0, 0.2, 0.5);
    vec3 tauColor = mix(tauDark, tauBright, vBrightness);
    // Add slight violet shift based on phase
    tauColor += vec3(-0.1, 0.0, 0.15) * vPhase;

    // Astrophage: green to yellow-green
    vec3 astDark = vec3(0.2, 0.8, 0.1);
    vec3 astBright = vec3(0.7, 1.0, 0.2);
    vec3 astColor = mix(astDark, astBright, vBrightness);

    vec3 color = mix(tauColor, astColor, vType);

    float finalAlpha = alpha * (0.6 + vBrightness * 0.4);
    gl_FragColor = vec4(color * uIntensity, finalAlpha);
  }
`

export function Taumoeba({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  // Default ~5000, max 14000
  const count = Math.min(Math.max(particleCount, 100), 14000)
  const tauCount = Math.floor(count * 0.7)
  const astCount = count - tauCount

  const { positions, velocities, types, phases, sizes, alive } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    const typ = new Float32Array(count)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)
    // alive tracks astrophage fade: 1.0 = alive, fading toward 0 when consumed
    const alv = new Float32Array(count)

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const r = Math.random() * 5 + 0.5

      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      pos[i * 3 + 2] = r * Math.cos(phi)

      vel[i * 3] = (Math.random() - 0.5) * 0.02
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.02
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.02

      // 0 = taumoeba, 1 = astrophage
      typ[i] = i < tauCount ? 0 : 1
      ph[i] = Math.random()
      sz[i] = Math.random() * 2.5 + 1.5
      alv[i] = 1.0
    }
    return { positions: pos, velocities: vel, types: typ, phases: ph, sizes: sz, alive: alv }
  }, [count, tauCount])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uIntensity: { value: 1.0 },
    }),
    []
  )

  // Cluster center for astrophage (prey) - updated each frame, used for pursuit approximation
  const preyCenter = useRef(new THREE.Vector3())

  useFrame((_, delta) => {
    if (!meshRef.current || !materialRef.current) return

    const posAttr = meshRef.current.geometry.attributes.position as THREE.BufferAttribute
    const sizeAttr = meshRef.current.geometry.attributes.aSize as THREE.BufferAttribute
    const posArray = posAttr.array as Float32Array
    const sizeArray = sizeAttr.array as Float32Array
    const dt = Math.min(delta, 0.05) * speed

    uniforms.uTime.value += dt
    uniforms.uSpeed.value = speed
    uniforms.uIntensity.value = intensity

    const time = uniforms.uTime.value

    // --- Compute astrophage cluster center (prey centroid) ---
    let cx = 0, cy = 0, cz = 0, aliveCount = 0
    for (let i = tauCount; i < count; i++) {
      if (alive[i] > 0.5) {
        const ix = i * 3
        cx += posArray[ix]
        cy += posArray[ix + 1]
        cz += posArray[ix + 2]
        aliveCount++
      }
    }
    if (aliveCount > 0) {
      preyCenter.current.set(cx / aliveCount, cy / aliveCount, cz / aliveCount)
    }

    const pcx = preyCenter.current.x
    const pcy = preyCenter.current.y
    const pcz = preyCenter.current.z

    // --- Update Taumoeba (predators) ---
    for (let i = 0; i < tauCount; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2

      const x = posArray[ix]
      const y = posArray[iy]
      const z = posArray[iz]

      // Noise-based wandering
      const t = time * 0.4
      const p = phases[i] * 10.0
      const noiseX = Math.sin(y * 0.5 + t + p) * Math.cos(z * 0.4 + t * 0.7)
      const noiseY = Math.sin(z * 0.5 + t * 0.8 + p) * Math.cos(x * 0.4 + t * 0.5)
      const noiseZ = Math.sin(x * 0.5 + t * 0.6 + p) * Math.cos(y * 0.4 + t * 0.9)

      // Pursuit toward prey cluster center
      const toPcx = pcx - x
      const toPcy = pcy - y
      const toPcz = pcz - z
      const toPcDist = Math.sqrt(toPcx * toPcx + toPcy * toPcy + toPcz * toPcz) + 0.001
      const pursuitStrength = 0.004 * intensity

      // Containment within radius ~6
      const dist = Math.sqrt(x * x + y * y + z * z)
      const contain = dist > 6 ? (dist - 6) * 0.02 * gravity : 0

      velocities[ix] += (noiseX * 0.01 + (toPcx / toPcDist) * pursuitStrength - x * contain) * dt
      velocities[iy] += (noiseY * 0.01 + (toPcy / toPcDist) * pursuitStrength - y * contain) * dt
      velocities[iz] += (noiseZ * 0.01 + (toPcz / toPcDist) * pursuitStrength - z * contain) * dt

      // Damping
      velocities[ix] *= 0.97
      velocities[iy] *= 0.97
      velocities[iz] *= 0.97

      // Clamp velocity
      const vMag = Math.sqrt(velocities[ix] ** 2 + velocities[iy] ** 2 + velocities[iz] ** 2)
      const maxV = 0.12 * speed
      if (vMag > maxV) {
        const scale = maxV / vMag
        velocities[ix] *= scale
        velocities[iy] *= scale
        velocities[iz] *= scale
      }

      posArray[ix] += velocities[ix]
      posArray[iy] += velocities[iy]
      posArray[iz] += velocities[iz]
    }

    // --- Update Astrophage (prey) ---
    for (let i = tauCount; i < count; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2

      const x = posArray[ix]
      const y = posArray[iy]
      const z = posArray[iz]

      // If consumed (fading), continue fade and respawn when fully dead
      if (alive[i] < 1.0) {
        alive[i] -= dt * 3.0
        // Shrink particle as it fades
        sizeArray[i] = Math.max(0, alive[i]) * (sizes[i])
        if (alive[i] <= 0) {
          // Respawn at random position away from predators
          const theta = Math.random() * Math.PI * 2
          const phi = Math.acos(2 * Math.random() - 1)
          const r = Math.random() * 3 + 3
          posArray[ix] = r * Math.sin(phi) * Math.cos(theta)
          posArray[iy] = r * Math.sin(phi) * Math.sin(theta)
          posArray[iz] = r * Math.cos(phi)
          velocities[ix] = (Math.random() - 0.5) * 0.01
          velocities[iy] = (Math.random() - 0.5) * 0.01
          velocities[iz] = (Math.random() - 0.5) * 0.01
          alive[i] = 1.0
          sizeArray[i] = sizes[i]
        }
        sizeAttr.needsUpdate = true
        continue
      }

      // Curl noise drift
      const t = time * 0.3
      const p = phases[i] * 8.0
      const noiseX = Math.sin(y * 0.6 + t * 1.1 + p) * Math.cos(z * 0.5 + t * 0.6)
      const noiseY = Math.sin(z * 0.6 + t * 0.9 + p) * Math.cos(x * 0.5 + t * 0.7)
      const noiseZ = Math.sin(x * 0.6 + t * 0.7 + p) * Math.cos(y * 0.5 + t * 1.0)

      // Flee from nearest taumoeba cluster center (approximate with overall taumoeba centroid)
      // Compute a local predator proximity using a sampled subset for performance
      let fleeX = 0, fleeY = 0, fleeZ = 0
      // Sample a few nearby predators for flee direction
      const sampleStep = Math.max(1, Math.floor(tauCount / 20))
      for (let j = 0; j < tauCount; j += sampleStep) {
        const jx = j * 3
        const dx = x - posArray[jx]
        const dy = y - posArray[jx + 1]
        const dz = z - posArray[jx + 2]
        const dSq = dx * dx + dy * dy + dz * dz
        if (dSq < 4.0 && dSq > 0.001) {
          const inv = 1.0 / dSq
          fleeX += dx * inv
          fleeY += dy * inv
          fleeZ += dz * inv
        }
      }

      const fleeStrength = 0.003 * intensity

      // Containment
      const dist = Math.sqrt(x * x + y * y + z * z)
      const contain = dist > 6 ? (dist - 6) * 0.02 * gravity : 0

      velocities[ix] += (noiseX * 0.006 + fleeX * fleeStrength - x * contain) * dt
      velocities[iy] += (noiseY * 0.006 + fleeY * fleeStrength - y * contain) * dt
      velocities[iz] += (noiseZ * 0.006 + fleeZ * fleeStrength - z * contain) * dt

      velocities[ix] *= 0.97
      velocities[iy] *= 0.97
      velocities[iz] *= 0.97

      const vMag = Math.sqrt(velocities[ix] ** 2 + velocities[iy] ** 2 + velocities[iz] ** 2)
      const maxV = 0.08 * speed
      if (vMag > maxV) {
        const scale = maxV / vMag
        velocities[ix] *= scale
        velocities[iy] *= scale
        velocities[iz] *= scale
      }

      posArray[ix] += velocities[ix]
      posArray[iy] += velocities[iy]
      posArray[iz] += velocities[iz]

      // --- Consumption check: is any predator within 0.3? ---
      // Use sampled subset for performance
      for (let j = 0; j < tauCount; j += sampleStep) {
        const jx = j * 3
        const dx = posArray[ix] - posArray[jx]
        const dy = posArray[iy] - posArray[jx + 1]
        const dz = posArray[iz] - posArray[jx + 2]
        const dSq = dx * dx + dy * dy + dz * dz
        if (dSq < 0.09) { // 0.3^2
          alive[i] = 0.99 // begin fade
          break
        }
      }
    }

    posAttr.needsUpdate = true
    sizeAttr.needsUpdate = true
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
