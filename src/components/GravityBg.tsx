import { useEffect, useRef } from 'react'

const COUNT = 120
const GRAVITY = 25

interface Dot {
  x: number
  y: number
  vy: number
  size: number
  alpha: number
}

export function GravityBg() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!

    const dots: Dot[] = []
    for (let i = 0; i < COUNT; i++) {
      dots.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vy: Math.random() * 15,
        size: Math.random() < 0.15 ? 2 : 1,
        alpha: Math.random() * 0.12 + 0.02,
      })
    }

    let last = performance.now()
    let raf: number

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      for (const d of dots) {
        d.vy += GRAVITY * dt
        d.y += d.vy * dt

        if (d.y > canvas.height + 4) {
          d.y = -4
          d.vy = Math.random() * 8
          d.x = Math.random() * canvas.width
        }

        ctx.fillStyle = `rgba(255,255,255,${d.alpha})`
        ctx.fillRect(Math.round(d.x), Math.round(d.y), d.size, d.size)
      }

      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  )
}
