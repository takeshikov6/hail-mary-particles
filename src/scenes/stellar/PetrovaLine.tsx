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
  attribute float aBrightness;
  varying float vBrightness;
  varying float vPhase;

  void main() {
    vBrightness = aBrightness;
    vPhase = aPhase;
    float pulse = 0.7 + 0.3 * sin(uTime * uSpeed * 1.5 + aPhase * 6.28);

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float sizeMult = 1.0 + aBrightness * 0.8;
    gl_PointSize = aSize * sizeMult * pulse * (120.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  uniform float uIntensity;
  varying float vBrightness;
  varying float vPhase;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.32, 0.48, d);

    // Near stars: bright white-yellow
    vec3 starColor = vec3(1.0, 0.95, 0.7);
    // In transit: green-gold Astrophage
    vec3 transitColor = vec3(0.4, 0.8, 0.1);
    vec3 transitGold = vec3(0.6, 0.75, 0.15);

    vec3 transit = mix(transitColor, transitGold, 0.5 + 0.5 * sin(vPhase * 12.56));
    vec3 color = mix(transit, starColor, vBrightness);

    float a = alpha * (0.4 + vBrightness * 0.6) * uIntensity;

    gl_FragColor = vec4(color * uIntensity, a);
  }
`

export function PetrovaLine({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const count = Math.min(particleCount || 10000, 20000)

  const { positions, velocities, phases, sizes, brightness, progress } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)
    const br = new Float32Array(count)
    // Progress along the stream: 0 = starA, 1 = starB
    const prog = new Float32Array(count)

    const starNodeCount = Math.floor(count * 0.1) // 5% at each star

    for (let i = 0; i < count; i++) {
      ph[i] = Math.random()
      sz[i] = Math.random() * 2.0 + 1.5

      if (i < starNodeCount / 2) {
        // Particles clustered at star A
        const r = Math.random() * 1.5
        const theta = Math.random() * Math.PI * 2
        const phi = Math.acos(2 * Math.random() - 1)
        pos[i * 3] = -8 + r * Math.sin(phi) * Math.cos(theta)
        pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
        pos[i * 3 + 2] = r * Math.cos(phi)
        prog[i] = 0
        br[i] = 0.8 + Math.random() * 0.2
      } else if (i < starNodeCount) {
        // Particles clustered at star B
        const r = Math.random() * 1.5
        const theta = Math.random() * Math.PI * 2
        const phi = Math.acos(2 * Math.random() - 1)
        pos[i * 3] = 8 + r * Math.sin(phi) * Math.cos(theta)
        pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
        pos[i * 3 + 2] = r * Math.cos(phi)
        prog[i] = 1
        br[i] = 0.8 + Math.random() * 0.2
      } else {
        // Stream particles distributed along the path
        const t = Math.random()
        prog[i] = t

        // Curved path between stars with helical component
        const x = -8 + t * 16
        const helixAngle = t * Math.PI * 3 + ph[i] * Math.PI * 2
        const helixR = 0.8 * Math.sin(t * Math.PI) // width varies, widest at middle
        const spreadR = helixR + (Math.random() - 0.5) * 0.6
        const y = spreadR * Math.cos(helixAngle) + (Math.random() - 0.5) * 0.3
        const z = spreadR * Math.sin(helixAngle) + (Math.random() - 0.5) * 0.3

        pos[i * 3] = x
        pos[i * 3 + 1] = y
        pos[i * 3 + 2] = z

        // Distance to nearest star for brightness
        const dA = Math.sqrt((x + 8) ** 2 + y * y + z * z)
        const dB = Math.sqrt((x - 8) ** 2 + y * y + z * z)
        const minDist = Math.min(dA, dB)
        br[i] = Math.max(0, 1.0 - minDist / 3.0)
      }

      vel[i * 3] = (Math.random() - 0.5) * 0.005
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.005
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.005
    }
    return { positions: pos, velocities: vel, phases: ph, sizes: sz, brightness: br, progress: prog }
  }, [count])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uIntensity: { value: 1.0 },
    }),
    []
  )

  const starNodeCount = Math.floor(count * 0.1)

  useFrame((_, delta) => {
    if (!meshRef.current || !materialRef.current) return

    const posAttr = meshRef.current.geometry.attributes.position as THREE.BufferAttribute
    const posArray = posAttr.array as Float32Array
    const brAttr = meshRef.current.geometry.attributes.aBrightness as THREE.BufferAttribute
    const brArray = brAttr.array as Float32Array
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

      if (i < starNodeCount / 2) {
        // Star A node particles: orbit around star A
        const dx = x - (-8)
        const dy = y
        const dz = z
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
        const attract = dist > 1.5 ? (dist - 1.5) * 0.02 * gravity : 0

        velocities[ix] += (-dx / (dist || 1) * attract + -dy * 0.003) * dt
        velocities[iy] += (-dy / (dist || 1) * attract + dx * 0.003) * dt
        velocities[iz] += (-dz / (dist || 1) * attract) * dt

        const t = time * 0.5
        velocities[ix] += Math.sin(y * 0.8 + t) * 0.002 * dt
        velocities[iy] += Math.cos(z * 0.8 + t) * 0.002 * dt

        brArray[i] = Math.max(0, 1.0 - dist / 2.5)

      } else if (i < starNodeCount) {
        // Star B node particles: orbit around star B
        const dx = x - 8
        const dy = y
        const dz = z
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
        const attract = dist > 1.5 ? (dist - 1.5) * 0.02 * gravity : 0

        velocities[ix] += (-dx / (dist || 1) * attract + dy * 0.003) * dt
        velocities[iy] += (-dy / (dist || 1) * attract - dx * 0.003) * dt
        velocities[iz] += (-dz / (dist || 1) * attract) * dt

        const t = time * 0.5
        velocities[ix] += Math.sin(y * 0.8 + t) * 0.002 * dt
        velocities[iy] += Math.cos(z * 0.8 + t) * 0.002 * dt

        brArray[i] = Math.max(0, 1.0 - dist / 2.5)

      } else {
        // Stream particles: flow between stars
        // Advance progress
        const direction = phases[i] > 0.5 ? 1 : -1
        progress[i] += direction * 0.003 * speed * dt

        // Wrap: when reaching a star, reverse direction
        if (progress[i] > 1.0) {
          progress[i] = 1.0
          phases[i] = Math.random() * 0.5 // reverse direction
        } else if (progress[i] < 0.0) {
          progress[i] = 0.0
          phases[i] = 0.5 + Math.random() * 0.5 // reverse direction
        }

        const t = progress[i]

        // Target position along curved stream
        const targetX = -8 + t * 16
        const helixAngle = t * Math.PI * 3 + phases[i] * Math.PI * 2 + time * 0.3
        const streamWidth = 0.8 * Math.sin(t * Math.PI)
        const targetY = streamWidth * Math.cos(helixAngle)
        const targetZ = streamWidth * Math.sin(helixAngle)

        // Steer toward target position
        const steer = 0.02
        velocities[ix] += (targetX - x) * steer * dt
        velocities[iy] += (targetY - y) * steer * dt
        velocities[iz] += (targetZ - z) * steer * dt

        // Noise for organic feel
        const noiseT = time * 0.4
        velocities[ix] += Math.sin(y * 2.0 + noiseT) * 0.002 * dt
        velocities[iy] += Math.sin(z * 2.0 + noiseT * 0.7) * 0.002 * dt
        velocities[iz] += Math.sin(x * 0.5 + noiseT * 0.5) * 0.002 * dt

        // Brightness based on proximity to stars
        const dA = Math.sqrt((x + 8) ** 2 + y * y + z * z)
        const dB = Math.sqrt((x - 8) ** 2 + y * y + z * z)
        const minDist = Math.min(dA, dB)
        brArray[i] = Math.max(0, Math.min(1.0, 1.0 - minDist / 3.5))
      }

      // Damping
      velocities[ix] *= 0.96
      velocities[iy] *= 0.96
      velocities[iz] *= 0.96

      // Clamp velocity
      const vMag = Math.sqrt(velocities[ix] ** 2 + velocities[iy] ** 2 + velocities[iz] ** 2)
      if (vMag > 0.2) {
        velocities[ix] = (velocities[ix] / vMag) * 0.2
        velocities[iy] = (velocities[iy] / vMag) * 0.2
        velocities[iz] = (velocities[iz] / vMag) * 0.2
      }

      posArray[ix] += velocities[ix]
      posArray[iy] += velocities[iy]
      posArray[iz] += velocities[iz]
    }

    posAttr.needsUpdate = true
    brAttr.needsUpdate = true
  })

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
        <bufferAttribute attach="attributes-aBrightness" args={[brightness, 1]} />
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
