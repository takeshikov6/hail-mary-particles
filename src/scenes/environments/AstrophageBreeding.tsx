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
  attribute float aActivity;
  varying float vBrightness;
  varying float vActivity;

  void main() {
    vActivity = aActivity;

    // Pulsing brightness, amplified during division (high activity)
    float pulse = 0.5 + 0.5 * sin(uTime * uSpeed * 2.0 + aPhase * 6.28);
    float activityBoost = 1.0 + aActivity * 1.5;
    vBrightness = mix(0.4, 1.0, pulse) * uIntensity * activityBoost;

    float sizeVal = aSize * (0.8 + 0.3 * pulse + aActivity * 0.5);

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = sizeVal * (120.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  uniform float uIntensity;
  varying float vBrightness;
  varying float vActivity;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.32, 0.48, d);

    // Green to yellow-green to white based on brightness/activity
    vec3 deepGreen = vec3(0.1, 0.4, 0.05);
    vec3 brightGreen = vec3(0.3, 0.9, 0.1);
    vec3 yellowGreen = vec3(0.7, 1.0, 0.2);
    vec3 hotWhite = vec3(1.0, 1.0, 0.85);

    float b = clamp(vBrightness, 0.0, 2.0) / 2.0;
    vec3 color;
    if (b < 0.33) {
      color = mix(deepGreen, brightGreen, b * 3.0);
    } else if (b < 0.66) {
      color = mix(brightGreen, yellowGreen, (b - 0.33) * 3.0);
    } else {
      color = mix(yellowGreen, hotWhite, (b - 0.66) * 3.0);
    }

    // Extra brightness during division events
    color += vec3(0.15, 0.2, 0.05) * vActivity;

    float finalAlpha = alpha * (0.5 + vBrightness * 0.4);
    gl_FragColor = vec4(color * uIntensity, finalAlpha);
  }
`

interface ClusterState {
  cx: number
  cy: number
  cz: number
  age: number        // 0..1 lifecycle progress
  splitting: boolean
  splitAxis: number[] // normalized split direction
}

function initCluster(spread: number): ClusterState {
  const theta = Math.random() * Math.PI * 2
  const phi = Math.acos(2 * Math.random() - 1)
  const r = Math.random() * spread
  return {
    cx: r * Math.sin(phi) * Math.cos(theta),
    cy: r * Math.sin(phi) * Math.sin(theta),
    cz: r * Math.cos(phi),
    age: Math.random() * 0.5, // start at random age for variety
    splitting: false,
    splitAxis: [
      Math.random() - 0.5,
      Math.random() - 0.5,
      Math.random() - 0.5,
    ],
  }
}

export function AstrophageBreeding({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const count = Math.min(particleCount || 6000, 16000)
  const targetClusterCount = 8

  const clustersRef = useRef<ClusterState[]>([])
  const assignmentsRef = useRef<Int32Array>(new Int32Array(0))

  const { positions, velocities, phases, sizes, activities } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)
    const act = new Float32Array(count)

    // Initialize clusters
    const clusters: ClusterState[] = []
    for (let c = 0; c < targetClusterCount; c++) {
      clusters.push(initCluster(5.0))
    }
    clustersRef.current = clusters

    // Distribute particles among clusters
    const assignments = new Int32Array(count)
    const perCluster = Math.floor(count / targetClusterCount)

    for (let i = 0; i < count; i++) {
      const clusterIdx = Math.min(Math.floor(i / perCluster), targetClusterCount - 1)
      assignments[i] = clusterIdx
      const cluster = clusters[clusterIdx]

      // Sphere around cluster center
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const r = Math.random() * 1.2

      pos[i * 3] = cluster.cx + r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = cluster.cy + r * Math.sin(phi) * Math.sin(theta)
      pos[i * 3 + 2] = cluster.cz + r * Math.cos(phi)

      vel[i * 3] = (Math.random() - 0.5) * 0.005
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.005
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.005

      ph[i] = Math.random()
      sz[i] = Math.random() * 2.5 + 1.5
      act[i] = 0.0
    }

    assignmentsRef.current = assignments

    return { positions: pos, velocities: vel, phases: ph, sizes: sz, activities: act }
  }, [count])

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
    const actAttr = meshRef.current.geometry.attributes.aActivity as THREE.BufferAttribute
    const posArray = posAttr.array as Float32Array
    const actArray = actAttr.array as Float32Array
    const dt = Math.min(delta, 0.05) * speed

    uniforms.uTime.value += dt
    uniforms.uSpeed.value = speed
    uniforms.uIntensity.value = intensity

    const clusters = clustersRef.current
    const assignments = assignmentsRef.current
    const cycleLength = 6.0 // seconds per division cycle
    const splitThreshold = 0.75 // start splitting at 75% of cycle
    const gravityStrength = gravity * 0.05

    // Update cluster lifecycles
    for (let c = 0; c < clusters.length; c++) {
      const cluster = clusters[c]
      cluster.age += dt / cycleLength

      if (cluster.age >= splitThreshold && !cluster.splitting) {
        cluster.splitting = true
        // Normalize split axis
        const mag = Math.sqrt(
          cluster.splitAxis[0] ** 2 +
          cluster.splitAxis[1] ** 2 +
          cluster.splitAxis[2] ** 2
        ) || 1
        cluster.splitAxis[0] /= mag
        cluster.splitAxis[1] /= mag
        cluster.splitAxis[2] /= mag
      }

      // Division complete
      if (cluster.age >= 1.0) {
        const splitDist = 1.2
        const ax = cluster.splitAxis[0] * splitDist
        const ay = cluster.splitAxis[1] * splitDist
        const az = cluster.splitAxis[2] * splitDist

        // Daughter 1 replaces this cluster
        cluster.cx += ax
        cluster.cy += ay
        cluster.cz += az
        cluster.age = 0
        cluster.splitting = false
        cluster.splitAxis = [
          Math.random() - 0.5,
          Math.random() - 0.5,
          Math.random() - 0.5,
        ]

        // Daughter 2 is a new cluster
        if (clusters.length < targetClusterCount + 4) {
          clusters.push({
            cx: cluster.cx - ax * 2,
            cy: cluster.cy - ay * 2,
            cz: cluster.cz - az * 2,
            age: 0,
            splitting: false,
            splitAxis: [
              Math.random() - 0.5,
              Math.random() - 0.5,
              Math.random() - 0.5,
            ],
          })
        }

        // Prune: if too many clusters, merge the two oldest
        while (clusters.length > targetClusterCount + 2) {
          // Find oldest
          let oldestIdx = 0
          let oldestAge = -1
          for (let j = 0; j < clusters.length; j++) {
            if (j !== c && clusters[j].age > oldestAge) {
              oldestAge = clusters[j].age
              oldestIdx = j
            }
          }
          // Remove it; reassign its particles to nearest remaining cluster
          const removed = clusters.splice(oldestIdx, 1)[0]
          // Fix assignments that pointed to removed cluster
          for (let i = 0; i < count; i++) {
            if (assignments[i] === oldestIdx) {
              // Find nearest cluster
              let bestDist = Infinity
              let bestIdx = 0
              for (let j = 0; j < clusters.length; j++) {
                const dx = posArray[i * 3] - clusters[j].cx
                const dy = posArray[i * 3 + 1] - clusters[j].cy
                const dz = posArray[i * 3 + 2] - clusters[j].cz
                const d = dx * dx + dy * dy + dz * dz
                if (d < bestDist) {
                  bestDist = d
                  bestIdx = j
                }
              }
              assignments[i] = bestIdx
            } else if (assignments[i] > oldestIdx) {
              assignments[i]-- // shift indices down
            }
          }
        }
      }
    }

    // Periodically reassign particles to nearest cluster for smooth behavior
    const reassignInterval = 60 // reassign every N frames worth of particles
    const frameIndex = Math.floor(uniforms.uTime.value * 60) % reassignInterval
    const startIdx = Math.floor((frameIndex / reassignInterval) * count)
    const endIdx = Math.min(startIdx + Math.ceil(count / reassignInterval), count)

    for (let i = startIdx; i < endIdx; i++) {
      let bestDist = Infinity
      let bestIdx = 0
      for (let c = 0; c < clusters.length; c++) {
        const dx = posArray[i * 3] - clusters[c].cx
        const dy = posArray[i * 3 + 1] - clusters[c].cy
        const dz = posArray[i * 3 + 2] - clusters[c].cz
        const d = dx * dx + dy * dy + dz * dz
        if (d < bestDist) {
          bestDist = d
          bestIdx = c
        }
      }
      assignments[i] = bestIdx
    }

    // Update particles
    for (let i = 0; i < count; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2

      const clusterIdx = Math.min(assignments[i], clusters.length - 1)
      if (clusterIdx < 0) continue
      const cluster = clusters[clusterIdx]

      const x = posArray[ix]
      const y = posArray[iy]
      const z = posArray[iz]

      let targetX = cluster.cx
      let targetY = cluster.cy
      let targetZ = cluster.cz

      // During splitting: elongate toward split axis
      let activityLevel = 0.0
      if (cluster.splitting) {
        const splitProgress = (cluster.age - splitThreshold) / (1.0 - splitThreshold)
        activityLevel = splitProgress

        // Determine which side of the split this particle is on
        const dx = x - cluster.cx
        const dy = y - cluster.cy
        const dz = z - cluster.cz
        const dotProduct = dx * cluster.splitAxis[0] + dy * cluster.splitAxis[1] + dz * cluster.splitAxis[2]
        const side = dotProduct >= 0 ? 1 : -1

        // Push toward the split side
        const elongation = splitProgress * 1.5
        targetX += cluster.splitAxis[0] * elongation * side
        targetY += cluster.splitAxis[1] * elongation * side
        targetZ += cluster.splitAxis[2] * elongation * side

        // Pinch effect: pull particles inward perpendicular to split axis at center
        const perpX = dx - dotProduct * cluster.splitAxis[0]
        const perpY = dy - dotProduct * cluster.splitAxis[1]
        const perpZ = dz - dotProduct * cluster.splitAxis[2]
        const pinchStrength = splitProgress * 0.03 * Math.max(0, 1.0 - Math.abs(dotProduct) * 0.8)
        velocities[ix] -= perpX * pinchStrength * dt
        velocities[iy] -= perpY * pinchStrength * dt
        velocities[iz] -= perpZ * pinchStrength * dt
      } else {
        // Gentle pulsation when not splitting
        activityLevel = 0.15 * (0.5 + 0.5 * Math.sin(uniforms.uTime.value * 2.0 + clusterIdx * 1.5))
      }

      actArray[i] = activityLevel

      // Attraction toward cluster target
      const dx = targetX - x
      const dy = targetY - y
      const dz = targetZ - z
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.001

      // Stronger pull when far, softer when close (sphere shaping)
      const clusterRadius = 1.0 + activityLevel * 0.3
      const pullStrength = dist > clusterRadius
        ? gravityStrength * 2.0
        : gravityStrength * 0.3 * (dist / clusterRadius)

      velocities[ix] += (dx / dist) * pullStrength * dt
      velocities[iy] += (dy / dist) * pullStrength * dt
      velocities[iz] += (dz / dist) * pullStrength * dt

      // Slight outward pressure when too close to center (prevent collapse)
      if (dist < 0.3) {
        const pushForce = (0.3 - dist) * 0.02
        velocities[ix] -= (dx / dist) * pushForce * dt
        velocities[iy] -= (dy / dist) * pushForce * dt
        velocities[iz] -= (dz / dist) * pushForce * dt
      }

      // Organic noise movement
      const t = uniforms.uTime.value * 0.5
      const pf = phases[i] * 6.28
      const noiseStr = 0.006 * intensity
      velocities[ix] += Math.sin(y * 0.7 + t + pf) * noiseStr * dt
      velocities[iy] += Math.sin(z * 0.7 + t * 0.8 + pf) * noiseStr * dt
      velocities[iz] += Math.sin(x * 0.7 + t * 0.6 + pf) * noiseStr * dt

      // Damping
      velocities[ix] *= 0.95
      velocities[iy] *= 0.95
      velocities[iz] *= 0.95

      // Clamp velocity
      const vMag = Math.sqrt(velocities[ix] ** 2 + velocities[iy] ** 2 + velocities[iz] ** 2)
      const maxVel = 0.15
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
    actAttr.needsUpdate = true
  })

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
        <bufferAttribute attach="attributes-aActivity" args={[activities, 1]} />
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
