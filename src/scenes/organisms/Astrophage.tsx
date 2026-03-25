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
  varying float vBrightness;
  varying float vPhase;

  void main() {
    vPhase = aPhase;
    // Pulsing brightness per particle (feeding rhythm)
    vBrightness = 0.5 + 0.5 * sin(uTime * uSpeed * 2.0 + aPhase * 6.28) * uIntensity;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (55.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  uniform float uIntensity;
  varying float vBrightness;
  varying float vPhase;

  void main() {
    // Circular soft particle
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.42, 0.5, d);

    // Color mix: deep green to bright yellow-green based on brightness
    vec3 deepGreen = vec3(0.1, 0.35, 0.08);
    vec3 brightGreen = vec3(0.46, 1.0, 0.01);
    vec3 feedPulse = vec3(1.0, 0.93, 0.35);

    vec3 color = mix(deepGreen, brightGreen, vBrightness);
    color = mix(color, feedPulse, vBrightness * vBrightness * 0.5);

    gl_FragColor = vec4(color * uIntensity, alpha * (0.6 + vBrightness * 0.4));
  }
`

export function Astrophage({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const count = Math.min(particleCount, 30000)

  const { positions, velocities, phases, sizes } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)

    for (let i = 0; i < count; i++) {
      // Spherical distribution
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const r = Math.random() * 6 + 1

      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      pos[i * 3 + 2] = r * Math.cos(phi)

      // Random initial velocities for flocking
      vel[i * 3] = (Math.random() - 0.5) * 0.02
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.02
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.02

      ph[i] = Math.random()
      sz[i] = Math.random() * 1.2 + 0.6
    }
    return { positions: pos, velocities: vel, phases: ph, sizes: sz }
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
    const posArray = posAttr.array as Float32Array
    const dt = Math.min(delta, 0.05) * speed

    uniforms.uTime.value += dt
    uniforms.uSpeed.value = speed
    uniforms.uIntensity.value = intensity

    // Simplified boid-like flocking with curl noise approximation
    for (let i = 0; i < count; i++) {
      const ix = i * 3
      const iy = ix + 1
      const iz = ix + 2

      const x = posArray[ix]
      const y = posArray[iy]
      const z = posArray[iz]

      // Curl noise approximation for organic movement
      const t = uniforms.uTime.value * 0.3
      const noiseX = Math.sin(y * 0.5 + t) * Math.cos(z * 0.3 + t * 0.7)
      const noiseY = Math.sin(z * 0.5 + t * 0.8) * Math.cos(x * 0.3 + t * 0.5)
      const noiseZ = Math.sin(x * 0.5 + t * 0.6) * Math.cos(y * 0.3 + t * 0.9)

      // Attraction toward swarm center (loose containment)
      const dist = Math.sqrt(x * x + y * y + z * z)
      const attract = dist > 5 ? (dist - 5) * 0.01 * gravity : 0

      velocities[ix] += (noiseX * 0.008 - x * attract) * dt
      velocities[iy] += (noiseY * 0.008 - y * attract) * dt
      velocities[iz] += (noiseZ * 0.008 - z * attract) * dt

      // Damping
      velocities[ix] *= 0.98
      velocities[iy] *= 0.98
      velocities[iz] *= 0.98

      // Clamp velocity
      const vMag = Math.sqrt(
        velocities[ix] ** 2 + velocities[iy] ** 2 + velocities[iz] ** 2
      )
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
