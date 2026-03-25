import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SceneProps } from '../types'

const vertexShader = `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uIntensity;
  uniform float uInfectionSpread;
  attribute float aPhase;
  attribute float aSize;
  attribute float aInfected;
  varying float vBrightness;
  varying float vInfected;

  void main() {
    vInfected = aInfected;
    float pulse = 0.5 + 0.5 * sin(uTime * uSpeed * 2.0 + aPhase * 6.28);
    // Infected particles pulse slower and dimmer
    float infectedPulse = 0.3 + 0.2 * sin(uTime * uSpeed * 0.8 + aPhase * 6.28);
    vBrightness = mix(pulse, infectedPulse, aInfected) * uIntensity;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (120.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  uniform float uIntensity;
  varying float vBrightness;
  varying float vInfected;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.32, 0.48, d);

    // Healthy: bright solar yellow-orange
    vec3 healthyColor = vec3(1.0, 0.8, 0.2);
    vec3 healthyBright = vec3(1.0, 0.95, 0.6);
    // Infected: dim green
    vec3 infectedColor = vec3(0.15, 0.3, 0.05);
    vec3 infectedBright = vec3(0.2, 0.45, 0.08);

    vec3 healthy = mix(healthyColor, healthyBright, vBrightness * 0.5);
    vec3 infected = mix(infectedColor, infectedBright, vBrightness * 0.3);
    vec3 color = mix(healthy, infected, vInfected);

    float a = alpha * mix(0.6 + vBrightness * 0.4, 0.3 + vBrightness * 0.2, vInfected);

    gl_FragColor = vec4(color * uIntensity, a);
  }
`

export function Sol({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const count = Math.min(particleCount || 5000, 14000)

  const { positions, velocities, phases, sizes, infected } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)
    const inf = new Float32Array(count)

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const r = Math.random() * 3

      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      pos[i * 3 + 2] = r * Math.cos(phi)

      vel[i * 3] = (Math.random() - 0.5) * 0.01
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.01
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.01

      ph[i] = Math.random()
      sz[i] = Math.random() * 2.5 + 1.5
      inf[i] = 0.0
    }
    return { positions: pos, velocities: vel, phases: ph, sizes: sz, infected: inf }
  }, [count])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uIntensity: { value: 1.0 },
      uInfectionSpread: { value: 0 },
    }),
    []
  )

  useFrame((_, delta) => {
    if (!meshRef.current || !materialRef.current) return

    const posAttr = meshRef.current.geometry.attributes.position as THREE.BufferAttribute
    const posArray = posAttr.array as Float32Array
    const infAttr = meshRef.current.geometry.attributes.aInfected as THREE.BufferAttribute
    const infArray = infAttr.array as Float32Array
    const dt = Math.min(delta, 0.05) * speed

    uniforms.uTime.value += dt
    uniforms.uSpeed.value = speed
    uniforms.uIntensity.value = intensity

    const time = uniforms.uTime.value

    // Infection front: angle-based sweep that grows over time
    // Infection starts from one pole and sweeps across
    // Full infection takes ~60 seconds at speed=1, then cycles
    const infectionCycle = 80.0
    const infectionProgress = (time % infectionCycle) / infectionCycle
    // Infection front angle: 0 to PI (north pole to south pole sweep)
    const infectionAngle = infectionProgress * Math.PI * 1.3
    const frontWidth = 0.4 // transition zone width

    for (let i = 0; i < count; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2

      const x = posArray[ix]
      const y = posArray[iy]
      const z = posArray[iz]
      const dist = Math.sqrt(x * x + y * y + z * z)

      // Calculate current spherical angle for infection
      const currentPhi = Math.acos(Math.max(-1, Math.min(1, z / (dist || 1))))
      // Smooth infection: 1 if well past front, 0 if before front
      const infectionLevel = Math.max(0, Math.min(1,
        (infectionAngle - currentPhi + frontWidth * 0.5) / frontWidth
      ))
      infArray[i] = infectionLevel

      // Solar convection noise
      const t = time * 0.3
      const convStr = 0.01 * (1.0 - infectionLevel * 0.5) // infected areas less turbulent
      const noiseX = Math.sin(y * 0.7 + t) * Math.cos(z * 0.5 + t * 0.7) * convStr
      const noiseY = Math.sin(z * 0.7 + t * 0.8) * Math.cos(x * 0.5 + t * 0.5) * convStr
      const noiseZ = Math.sin(x * 0.7 + t * 0.6) * Math.cos(y * 0.5 + t * 0.9) * convStr

      // Contain to solar sphere radius ~3
      const attract = dist > 3 ? (dist - 3) * 0.03 * gravity : -0.001 * gravity

      velocities[ix] += (noiseX - x / (dist || 1) * attract) * dt
      velocities[iy] += (noiseY - y / (dist || 1) * attract) * dt
      velocities[iz] += (noiseZ - z / (dist || 1) * attract) * dt

      // Convection: slight upwelling and downwelling
      const convCell = Math.sin(x * 1.5 + z * 1.5 + t * 0.2) * 0.003
      const nx = x / (dist || 1)
      const ny = y / (dist || 1)
      const nz = z / (dist || 1)
      velocities[ix] += nx * convCell * dt
      velocities[iy] += ny * convCell * dt
      velocities[iz] += nz * convCell * dt

      // Damping
      velocities[ix] *= 0.97
      velocities[iy] *= 0.97
      velocities[iz] *= 0.97

      // Clamp velocity
      const vMag = Math.sqrt(velocities[ix] ** 2 + velocities[iy] ** 2 + velocities[iz] ** 2)
      if (vMag > 0.1) {
        velocities[ix] = (velocities[ix] / vMag) * 0.1
        velocities[iy] = (velocities[iy] / vMag) * 0.1
        velocities[iz] = (velocities[iz] / vMag) * 0.1
      }

      posArray[ix] += velocities[ix]
      posArray[iy] += velocities[iy]
      posArray[iz] += velocities[iz]
    }

    posAttr.needsUpdate = true
    infAttr.needsUpdate = true
  })

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
        <bufferAttribute attach="attributes-aInfected" args={[infected, 1]} />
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
