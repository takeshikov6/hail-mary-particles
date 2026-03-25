import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SceneProps } from '../types'

const vertexShader = `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uIntensity;
  uniform float uScatter;
  attribute float aPhase;
  attribute float aSize;
  varying float vBrightness;
  varying float vPhase;

  void main() {
    vPhase = aPhase;
    // Pulsing size and brightness tied to scatter/reconverge cycle
    float pulse = 0.5 + 0.5 * sin(uTime * uSpeed * 1.5 + aPhase * 6.28);
    vBrightness = mix(0.4, 1.0, pulse) * uIntensity;

    // Size pulses larger when scattered, smaller when converged
    float scatterSize = mix(1.0, 1.6, uScatter);
    float sizeVal = aSize * scatterSize * (0.8 + 0.4 * pulse);

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = sizeVal * (120.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  uniform float uIntensity;
  uniform float uScatter;
  varying float vBrightness;
  varying float vPhase;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.32, 0.48, d);

    // Warm white to pale blue
    vec3 warmWhite = vec3(0.85, 0.88, 1.0);
    vec3 paleBlue = vec3(0.5, 0.7, 1.0);
    vec3 scatterGlow = vec3(0.7, 0.85, 1.0);

    // Mix based on phase and brightness
    vec3 color = mix(warmWhite, paleBlue, vPhase);
    // When scattered, shift toward a cooler scattered glow
    color = mix(color, scatterGlow, uScatter * 0.4);
    color *= vBrightness;

    float finalAlpha = alpha * (0.5 + vBrightness * 0.5);
    gl_FragColor = vec4(color * uIntensity, finalAlpha);
  }
`

// Generate "home" positions forming a rough humanoid silhouette
function generateHumanoidPositions(count: number): Float32Array {
  const home = new Float32Array(count * 3)

  for (let i = 0; i < count; i++) {
    const ix = i * 3
    const r = Math.random()
    let x = 0, y = 0, z = 0

    if (r < 0.12) {
      // Head - sphere at top
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const rad = Math.random() * 0.55
      x = rad * Math.sin(phi) * Math.cos(theta)
      y = 3.2 + rad * Math.cos(phi)
      z = rad * Math.sin(phi) * Math.sin(theta)
    } else if (r < 0.40) {
      // Torso - elongated ellipsoid
      const theta = Math.random() * Math.PI * 2
      const rad = Math.random() * 0.7
      x = rad * Math.cos(theta) * 0.8
      y = 1.0 + Math.random() * 1.8
      z = rad * Math.sin(theta) * 0.5
    } else if (r < 0.55) {
      // Left arm - cylinder angled out
      const t = Math.random()
      const rad = Math.random() * 0.22
      const theta = Math.random() * Math.PI * 2
      x = -0.9 - t * 1.1 + rad * Math.cos(theta) * 0.3
      y = 2.6 - t * 0.9 + rad * Math.sin(theta) * 0.3
      z = rad * Math.sin(theta) * 0.3
    } else if (r < 0.70) {
      // Right arm - cylinder angled out
      const t = Math.random()
      const rad = Math.random() * 0.22
      const theta = Math.random() * Math.PI * 2
      x = 0.9 + t * 1.1 + rad * Math.cos(theta) * 0.3
      y = 2.6 - t * 0.9 + rad * Math.sin(theta) * 0.3
      z = rad * Math.sin(theta) * 0.3
    } else if (r < 0.85) {
      // Left leg - cylinder going down
      const t = Math.random()
      const rad = Math.random() * 0.28
      const theta = Math.random() * Math.PI * 2
      x = -0.35 - t * 0.2 + rad * Math.cos(theta) * 0.3
      y = 1.0 - t * 2.2 + rad * Math.sin(theta) * 0.3
      z = rad * Math.sin(theta) * 0.3
    } else {
      // Right leg - cylinder going down
      const t = Math.random()
      const rad = Math.random() * 0.28
      const theta = Math.random() * Math.PI * 2
      x = 0.35 + t * 0.2 + rad * Math.cos(theta) * 0.3
      y = 1.0 - t * 2.2 + rad * Math.sin(theta) * 0.3
      z = rad * Math.sin(theta) * 0.3
    }

    home[ix] = x
    home[ix + 1] = y
    home[ix + 2] = z
  }

  return home
}

export function RylandGrace({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const count = Math.min(particleCount || 3000, 10000)

  const { positions, homePositions, velocities, phases, sizes } = useMemo(() => {
    const home = generateHumanoidPositions(count)
    const pos = new Float32Array(home)
    const vel = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)

    for (let i = 0; i < count; i++) {
      vel[i * 3] = (Math.random() - 0.5) * 0.01
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.01
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.01
      ph[i] = Math.random()
      sz[i] = Math.random() * 1.4 + 0.6
    }
    return { positions: pos, homePositions: home, velocities: vel, phases: ph, sizes: sz }
  }, [count])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uIntensity: { value: 1.0 },
      uScatter: { value: 0.0 },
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

    // Scatter/reconverge cycle: ~4 seconds per full cycle
    // Use a smooth wave: 0 = converged, 1 = scattered
    const cycleTime = 4.0 / Math.max(speed, 0.1)
    const cyclePhase = (uniforms.uTime.value % cycleTime) / cycleTime
    // Smooth scatter factor: rises quickly, holds, then falls
    const scatter = Math.pow(Math.sin(cyclePhase * Math.PI), 2.0)
    uniforms.uScatter.value = scatter

    const gravityStrength = gravity * 0.06
    const noiseStrength = 0.012 * intensity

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

      // Distance from home
      const dx = hx - x
      const dy = hy - y
      const dz = hz - z

      // Attraction toward home position (stronger when reconverging)
      const pullStrength = (1.0 - scatter * 0.85) * gravityStrength
      velocities[ix] += dx * pullStrength * dt
      velocities[iy] += dy * pullStrength * dt
      velocities[iz] += dz * pullStrength * dt

      // Noise-based drift (stronger when scattering)
      const t = uniforms.uTime.value * 0.5
      const phaseFactor = phases[i] * 6.28
      const noiseScale = noiseStrength * (1.0 + scatter * 3.0)

      velocities[ix] += Math.sin(y * 0.7 + t + phaseFactor) * Math.cos(z * 0.5 + t * 0.7) * noiseScale * dt
      velocities[iy] += Math.sin(z * 0.7 + t * 0.8 + phaseFactor) * Math.cos(x * 0.5 + t * 0.5) * noiseScale * dt
      velocities[iz] += Math.sin(x * 0.7 + t * 0.6 + phaseFactor) * Math.cos(y * 0.5 + t * 0.9) * noiseScale * dt

      // Scatter impulse - push particles outward during scatter phase
      if (scatter > 0.5) {
        const scatterForce = (scatter - 0.5) * 0.004 * intensity
        const dist = Math.sqrt(x * x + y * y + z * z) + 0.01
        velocities[ix] += (x / dist) * scatterForce * dt * phases[i]
        velocities[iy] += (y / dist) * scatterForce * dt * phases[i]
        velocities[iz] += (z / dist) * scatterForce * dt * phases[i]
      }

      // Damping (more when converging, less when scattering)
      const damping = 0.95 - scatter * 0.03
      velocities[ix] *= damping
      velocities[iy] *= damping
      velocities[iz] *= damping

      // Clamp velocity
      const vMag = Math.sqrt(
        velocities[ix] ** 2 + velocities[iy] ** 2 + velocities[iz] ** 2
      )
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
  })

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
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
