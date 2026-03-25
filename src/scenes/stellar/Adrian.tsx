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
  varying float vAltitude;

  void main() {
    vType = aType;
    float dist = length(position);
    vAltitude = clamp((dist - 2.0) / 3.0, 0.0, 1.0);
    float pulse = 0.5 + 0.5 * sin(uTime * uSpeed * 1.5 + aPhase * 6.28);
    vBrightness = pulse * uIntensity;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float sizeMult = aType < 0.5 ? 0.8 : (1.0 + vAltitude * 0.5);
    gl_PointSize = aSize * sizeMult * (120.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  uniform float uIntensity;
  varying float vBrightness;
  varying float vType;
  varying float vAltitude;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = 1.0 - smoothstep(0.32, 0.48, d);

    // Surface: dark ochre/brown
    vec3 surfaceColor = vec3(0.4, 0.3, 0.15);
    // Atmosphere: sulfuric yellow-white
    vec3 atmosColor = vec3(0.9, 0.85, 0.5);
    vec3 atmosDeep = vec3(0.6, 0.55, 0.25);

    vec3 color;
    float a;
    if (vType < 0.5) {
      // Surface
      vec3 darkRock = vec3(0.25, 0.18, 0.08);
      color = mix(darkRock, surfaceColor, 0.4 + vBrightness * 0.3);
      a = alpha * 0.8;
    } else {
      // Atmosphere - varies with altitude
      color = mix(atmosDeep, atmosColor, vAltitude);
      color = mix(color, vec3(1.0, 0.95, 0.7), vBrightness * 0.2);
      // Transparency increases with altitude
      a = alpha * (0.25 + (1.0 - vAltitude) * 0.35 + vBrightness * 0.15);
    }

    gl_FragColor = vec4(color * uIntensity, a);
  }
`

export function Adrian({ particleCount, speed, intensity, gravity }: SceneProps) {
  const meshRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const count = Math.min(particleCount || 4000, 12000)

  const { positions, velocities, phases, sizes, types, bandAngles } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    const ph = new Float32Array(count)
    const sz = new Float32Array(count)
    const tp = new Float32Array(count)
    const ba = new Float32Array(count) // band assignment for atmosphere

    const surfaceCount = Math.floor(count * 0.3)

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)

      let r: number
      let type: number

      if (i < surfaceCount) {
        // Surface particles
        r = Math.random() * 2
        type = 0
        sz[i] = Math.random() * 1.5 + 1.0
        ba[i] = 0
      } else {
        // Atmosphere particles in bands
        const band = Math.floor(Math.random() * 4) // 4 altitude bands
        r = 2.5 + band * 0.7 + Math.random() * 0.6
        type = 1
        sz[i] = Math.random() * 2.0 + 1.5
        ba[i] = band
      }

      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      pos[i * 3 + 2] = r * Math.cos(phi)

      vel[i * 3] = (Math.random() - 0.5) * 0.01
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.01
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.01

      ph[i] = Math.random()
      tp[i] = type
    }
    return { positions: pos, velocities: vel, phases: ph, sizes: sz, types: tp, bandAngles: ba }
  }, [count])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uIntensity: { value: 1.0 },
    }),
    []
  )

  const surfaceCount = Math.floor(count * 0.3)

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

      if (i < surfaceCount) {
        // Surface: slow drift within tight sphere
        const t = time * 0.15
        const noiseX = Math.sin(y * 0.5 + t) * Math.cos(z * 0.4 + t * 0.3) * 0.003
        const noiseY = Math.sin(z * 0.5 + t * 0.4) * Math.cos(x * 0.4 + t * 0.5) * 0.003
        const noiseZ = Math.sin(x * 0.5 + t * 0.2) * Math.cos(y * 0.4 + t * 0.7) * 0.003

        const attract = dist > 2 ? (dist - 2) * 0.04 * gravity : 0

        velocities[ix] += (noiseX - x / (dist || 1) * attract) * dt
        velocities[iy] += (noiseY - y / (dist || 1) * attract) * dt
        velocities[iz] += (noiseZ - z / (dist || 1) * attract) * dt
      } else {
        // Atmosphere: wind-like lateral motion with bands
        const band = bandAngles[i]
        const targetR = 2.5 + band * 0.7 + 0.3
        const attract = (dist - targetR) * 0.015 * gravity

        // Wind speed varies per band (alternating directions)
        const windDir = band % 2 === 0 ? 1 : -1
        const windSpeed = (0.003 + band * 0.001) * windDir

        // Lateral wind (tangential to sphere surface)
        // Use cross product of position with up vector for tangent
        const nx = x / (dist || 1)
        const ny = y / (dist || 1)
        const nz = z / (dist || 1)

        // Tangent via cross(normal, up)
        const tx = ny * 1.0 - nz * 0.0
        const ty = nz * 0.0 - nx * 1.0
        const tz = nx * 0.0 - ny * 0.0
        const tLen = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1

        velocities[ix] += (tx / tLen * windSpeed - nx * attract) * dt
        velocities[iy] += (ty / tLen * windSpeed - ny * attract) * dt
        velocities[iz] += (tz / tLen * windSpeed - nz * attract) * dt

        // Turbulence
        const t = time * 0.4
        const turbStr = 0.004
        velocities[ix] += Math.sin(y * 1.2 + t + phases[i] * 6.28) * turbStr * dt
        velocities[iy] += Math.sin(z * 1.2 + t * 0.8) * turbStr * dt
        velocities[iz] += Math.sin(x * 1.2 + t * 0.6) * turbStr * dt

        // Storm vortex effect for some particles
        if (phases[i] > 0.85) {
          const vortexAngle = time * 2.0 + phases[i] * 20.0
          const vortexR = 0.006
          velocities[ix] += Math.cos(vortexAngle) * vortexR * dt
          velocities[iz] += Math.sin(vortexAngle) * vortexR * dt
        }
      }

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
