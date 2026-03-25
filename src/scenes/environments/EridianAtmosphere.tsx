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
  attribute float aDepth;
  varying float vBrightness;
  varying float vDepth;

  void main() {
    vDepth = aDepth;

    // Turbulence-based brightness variation
    float turbulence = 0.5 + 0.5 * sin(uTime * uSpeed * 1.5 + aPhase * 6.28 + aDepth * 3.0);
    // Lower particles are dimmer (murky), upper are brighter
    float depthBrightness = mix(0.3, 0.9, aDepth);
    vBrightness = turbulence * depthBrightness * uIntensity;

    // Size varies: upper atmosphere has smaller, sparser particles; lower has denser, larger
    float depthSize = mix(1.4, 0.8, aDepth);
    float sizeVal = aSize * depthSize * (0.9 + 0.2 * turbulence);

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = sizeVal * (120.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  uniform float uIntensity;
  varying float vBrightness;
  varying float vDepth;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.32, 0.48, d);

    // Upper atmosphere: pale ammonia blue
    vec3 upperColor = vec3(0.6, 0.65, 0.8);
    // Lower atmosphere: murky brown-yellow
    vec3 lowerColor = vec3(0.5, 0.4, 0.2);
    // Mid-layer ammonia streak
    vec3 ammoniaStreak = vec3(0.45, 0.55, 0.7);

    vec3 color = mix(lowerColor, upperColor, vDepth);
    // Add ammonia streak in mid-layers
    float midFactor = 1.0 - abs(vDepth - 0.5) * 2.0;
    color = mix(color, ammoniaStreak, midFactor * 0.35);

    color *= vBrightness;

    // Variable alpha for cloud density: thicker in lower regions
    float densityAlpha = mix(0.7, 0.35, vDepth);
    float finalAlpha = alpha * densityAlpha * (0.5 + vBrightness * 0.5);

    gl_FragColor = vec4(color * uIntensity, finalAlpha);
  }
`

export function EridianAtmosphere({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const count = Math.min(particleCount || 5000, 14000)

  const { positions, velocities, phases, sizes, depths } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)
    const dp = new Float32Array(count)

    const yMin = -6.0
    const yMax = 6.0
    const yRange = yMax - yMin

    for (let i = 0; i < count; i++) {
      // Distribute in horizontal bands with some noise
      const bandY = yMin + Math.random() * yRange
      const spreadX = 10.0 + (bandY - yMin) / yRange * 4.0 // wider at top
      const spreadZ = 10.0 + (bandY - yMin) / yRange * 4.0

      pos[i * 3] = (Math.random() - 0.5) * spreadX * 2
      pos[i * 3 + 1] = bandY + (Math.random() - 0.5) * 0.5
      pos[i * 3 + 2] = (Math.random() - 0.5) * spreadZ * 2

      // Initial horizontal wind velocity
      vel[i * 3] = (Math.random() - 0.5) * 0.02
      vel[i * 3 + 1] = -Math.random() * 0.005 // slight downward
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.02

      ph[i] = Math.random()
      sz[i] = Math.random() * 3.0 + 1.5

      // Depth: 0 = bottom, 1 = top (normalized y position)
      dp[i] = (bandY - yMin) / yRange
    }

    return { positions: pos, velocities: vel, phases: ph, sizes: sz, depths: dp }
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
    const depthAttr = meshRef.current.geometry.attributes.aDepth as THREE.BufferAttribute
    const posArray = posAttr.array as Float32Array
    const depthArray = depthAttr.array as Float32Array
    const dt = Math.min(delta, 0.05) * speed

    uniforms.uTime.value += dt
    uniforms.uSpeed.value = speed
    uniforms.uIntensity.value = intensity

    const yMin = -6.0
    const yMax = 6.0
    const yRange = yMax - yMin
    const gravityForce = gravity * 0.003
    const windStrength = 0.015 * speed

    for (let i = 0; i < count; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2

      const x = posArray[ix]
      const y = posArray[iy]
      const z = posArray[iz]

      const t = uniforms.uTime.value
      const pf = phases[i] * 6.28

      // Normalized depth for this particle's current position
      const normalizedY = Math.max(0, Math.min(1, (y - yMin) / yRange))

      // Horizontal wind: stronger oscillation, varies by layer
      const windX = Math.sin(t * 0.4 + y * 0.3 + pf) * windStrength * (1.0 + (1.0 - normalizedY) * 0.8)
      const windZ = Math.cos(t * 0.35 + y * 0.25 + pf * 0.7) * windStrength * 0.7 * (1.0 + (1.0 - normalizedY) * 0.6)

      velocities[ix] += windX * dt
      velocities[iz] += windZ * dt

      // Heavier turbulence near the bottom
      const turbulenceStrength = 0.008 * (1.0 + (1.0 - normalizedY) * 2.5) * intensity
      velocities[ix] += Math.sin(z * 0.4 + t * 0.7 + pf) * turbulenceStrength * dt
      velocities[iy] += Math.sin(x * 0.4 + t * 0.5 + pf) * turbulenceStrength * dt * 0.5
      velocities[iz] += Math.cos(x * 0.3 + t * 0.6 + pf) * turbulenceStrength * dt

      // Gravity pulling down
      velocities[iy] -= gravityForce * dt

      // Occasional updraft pockets
      const updraftX = Math.sin(x * 0.15 + t * 0.2)
      const updraftZ = Math.sin(z * 0.15 + t * 0.18)
      const updraftPocket = Math.max(0, updraftX * updraftZ)
      if (updraftPocket > 0.5) {
        velocities[iy] += updraftPocket * 0.012 * dt * intensity
      }

      // Damping
      velocities[ix] *= 0.97
      velocities[iy] *= 0.97
      velocities[iz] *= 0.97

      // Clamp velocity
      const vMag = Math.sqrt(velocities[ix] ** 2 + velocities[iy] ** 2 + velocities[iz] ** 2)
      const maxVel = 0.12
      if (vMag > maxVel) {
        velocities[ix] = (velocities[ix] / vMag) * maxVel
        velocities[iy] = (velocities[iy] / vMag) * maxVel
        velocities[iz] = (velocities[iz] / vMag) * maxVel
      }

      posArray[ix] += velocities[ix]
      posArray[iy] += velocities[iy]
      posArray[iz] += velocities[iz]

      // Respawn at top when sinking below threshold
      if (posArray[iy] < yMin - 1.0) {
        const spreadX = 12.0
        const spreadZ = 12.0
        posArray[ix] = (Math.random() - 0.5) * spreadX * 2
        posArray[iy] = yMax + Math.random() * 1.0
        posArray[iz] = (Math.random() - 0.5) * spreadZ * 2
        velocities[ix] = (Math.random() - 0.5) * 0.01
        velocities[iy] = -Math.random() * 0.003
        velocities[iz] = (Math.random() - 0.5) * 0.01
      }

      // Wrap horizontally
      const maxSpread = 14.0
      if (posArray[ix] > maxSpread) posArray[ix] -= maxSpread * 2
      if (posArray[ix] < -maxSpread) posArray[ix] += maxSpread * 2
      if (posArray[iz] > maxSpread) posArray[iz] -= maxSpread * 2
      if (posArray[iz] < -maxSpread) posArray[iz] += maxSpread * 2

      // Update depth attribute based on current y
      depthArray[i] = Math.max(0, Math.min(1, (posArray[iy] - yMin) / yRange))
    }

    posAttr.needsUpdate = true
    depthAttr.needsUpdate = true
  })

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
        <bufferAttribute attach="attributes-aDepth" args={[depths, 1]} />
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
