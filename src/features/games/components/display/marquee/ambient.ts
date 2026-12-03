import gsap from "gsap"

// From thecohub's lucky draw (D1051), sized to the LED's 1920×1080 canvas rather than the window.

// The stage's light show, drawn on one canvas behind everything: soft flares drifting across the room, glowing motes
// rising like embers, and on a win, sparks, a shock ring and a lens streak. `energy` (about 0.35 at rest, 1+ while a
// draw plays) speeds and brightens it; `pull` draws the motes in to a point, for a card gathering light.
export type Ambient = {
  energy(to: number, seconds?: number): void
  pull(at: { x: number; y: number } | null): void
  burst(x: number, y: number, power?: number): void
  stop(): void
}

const TINTS = ["255 214 110", "255 244 214", "255 170 80", "255 255 255"]
type Mote = { x: number; y: number; r: number; vx: number; vy: number; tw: number; ph: number; tint: number; drift: number }
type Spark = { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number; tint: number }
type Flash = { x: number; y: number; age: number }

// A soft round glow in one tint, drawn once and stamped for every light.
function sprite(rgb: string) {
  const c = document.createElement("canvas")
  c.width = c.height = 64
  const g = c.getContext("2d")!
  const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  fill.addColorStop(0, `rgb(${rgb} / 1)`)
  fill.addColorStop(0.25, `rgb(${rgb} / 0.6)`)
  fill.addColorStop(1, `rgb(${rgb} / 0)`)
  g.fillStyle = fill
  g.fillRect(0, 0, 64, 64)
  return c
}

// `clear` (over the draw's own picture, D1053) leaves out the drifting flares and resting motes, which haze the picture;
// a card's pull and the sparks and streaks of a win still play.
export function createAmbient(canvas: HTMLCanvasElement, light: boolean, clear = false): Ambient {
  const ctx = canvas.getContext("2d")!
  const dpr = Math.min(2, devicePixelRatio || 1)
  const sprites = TINTS.map(sprite)
  const state = { e: 0.35 }
  let [W, H, t] = [0, 0, 0]
  let motes: Mote[] = []
  let pullAt: { x: number; y: number } | null = null
  const sparks: Spark[] = []
  const flashes: Flash[] = []

  const mote = (y: number): Mote => ({
    x: Math.random() * W,
    y,
    r: 1 + Math.random() ** 2 * 3.5,
    vx: 0,
    vy: 0,
    tw: 0.5 + Math.random() * 2,
    ph: Math.random() * 6.28,
    tint: Math.floor(Math.random() * TINTS.length),
    drift: 0.3 + Math.random() * 0.7,
  })
  // Somewhere just off one edge, for a mote drawn in to the pull point.
  const offEdge = () => {
    const side = Math.floor(Math.random() * 4)
    const along = Math.random()
    return side === 0 ? { x: along * W, y: -10 } : side === 1 ? { x: W + 10, y: along * H } : side === 2 ? { x: along * W, y: H + 10 } : { x: -10, y: along * H }
  }
  function size() {
    ;[W, H] = [1920, 1080]
    canvas.width = W * dpr
    canvas.height = H * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    motes = Array.from({ length: Math.min(160, Math.round((W * H) / 12000)) }, () => mote(Math.random() * H))
  }
  const stamp = (tint: number, x: number, y: number, w: number, h = w) => ctx.drawImage(sprites[tint], x - w / 2, y - h / 2, w, h)

  function tick(_time: number, deltaMs: number) {
    const k = Math.min(deltaMs, 50) / 16.67 // frames at 60fps, so a slow frame moves as far
    t += deltaMs / 1000
    const { e } = state
    const vmin = Math.min(W, H)
    ctx.clearRect(0, 0, W, H)
    ctx.globalCompositeOperation = light ? "source-over" : "lighter"

    // Three big flares wandering slowly round the room.
    for (let i = 0; i < (clear ? 0 : 3); i++) {
      const x = W * (0.5 + 0.4 * Math.sin(t * 0.07 + i * 2.1))
      const y = H * (0.5 + 0.34 * Math.cos(t * 0.05 + i * 2.7))
      ctx.globalAlpha = (light ? 0.14 : 0.11) * (0.6 + e * 0.5)
      stamp(i === 1 ? 2 : 0, x, y, vmin * (1 + 0.3 * Math.sin(t * 0.11 + i)))
    }

    // Over a picture the motes only come out to be drawn in to a card gathering light.
    for (const m of clear && !pullAt ? [] : motes) {
      // Each mote eases towards its drift (up, swaying); a pull adds a steady tug towards the point.
      let ax = (Math.sin(t * m.tw + m.ph) * 0.15 - m.vx) * 0.05
      let ay = (-m.drift * (0.3 + e * 1.4) - m.vy) * 0.05
      if (pullAt) {
        const [dx, dy] = [pullAt.x - m.x, pullAt.y - m.y]
        const d = Math.hypot(dx, dy) || 1
        if (d < 24) Object.assign(m, offEdge(), { vx: 0, vy: 0 })
        ax += (dx / d) * 0.3 * e
        ay += (dy / d) * 0.3 * e
      }
      m.vx += ax * k
      m.vy += ay * k
      m.x += m.vx * k
      m.y += m.vy * k
      if (m.y < -20 || m.y > H + 20 || m.x < -20 || m.x > W + 20) Object.assign(m, pullAt ? { ...offEdge(), vx: 0, vy: 0 } : mote(H + 10))
      ctx.globalAlpha = (0.35 + 0.65 * Math.abs(Math.sin(t * m.tw * 1.5 + m.ph))) * Math.min(1, 0.45 + e * 0.4)
      stamp(m.tint, m.x, m.y, m.r * (6 + e * 2))
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]
      s.age += deltaMs / 1000
      if (s.age > s.life) {
        sparks.splice(i, 1)
        continue
      }
      s.vx *= 0.95 ** k
      s.vy = s.vy * 0.95 ** k + 0.05 * k // a little gravity, so they fall away
      s.x += s.vx * k
      s.y += s.vy * k
      const left = 1 - s.age / s.life
      ctx.globalAlpha = left
      stamp(s.tint, s.x, s.y, 2 + s.r * 8 * left)
    }

    // A win's shock ring and anamorphic streak, with a bloom at the middle.
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i]
      f.age += deltaMs / 1000
      const p = f.age / 1.2
      if (p >= 1) {
        flashes.splice(i, 1)
        continue
      }
      const out = 1 - (1 - p) ** 3
      ctx.globalAlpha = (1 - p) * 0.9
      ctx.strokeStyle = "rgb(255 232 170)"
      ctx.lineWidth = 2 + 10 * (1 - p)
      ctx.beginPath()
      ctx.arc(f.x, f.y, vmin * 0.65 * out, 0, Math.PI * 2)
      ctx.stroke()
      stamp(3, f.x, f.y, W * (0.6 + out), vmin * 0.035 * (1 - p) + 2)
      ctx.globalAlpha = (1 - p) ** 2
      stamp(1, f.x, f.y, vmin * 0.6 * (1 - p * 0.5))
    }
    ctx.globalAlpha = 1
  }

  size()
  gsap.ticker.add(tick)
  return {
    energy: (to, seconds = 1.2) => void gsap.to(state, { e: to, duration: seconds, ease: "sine.inOut", overwrite: true }),
    pull: (at) => void (pullAt = at),
    burst(x, y, power = 1) {
      for (let i = 0; i < 140 * power; i++) {
        const angle = Math.random() * Math.PI * 2
        const speed = (3 + Math.random() * 13) * power
        sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 0.6 + Math.random() * 2, age: 0, life: 0.8 + Math.random() * 1.4, tint: Math.floor(Math.random() * TINTS.length) })
      }
      flashes.push({ x, y, age: 0 })
    },
    stop() {
      gsap.ticker.remove(tick)
    },
  }
}
