import gsap from "gsap"

// From thecohub's lucky draw (D1051): a slot machine's drum, as DOM faces turned in CSS 3D by GSAP.

const FACES = 24 // enough for the drum to look round; names repeat round it
const STEP = 360 / FACES
const IDLE_FACE_S = 0.4 // at rest a drum turns one name on every so often, slow enough to read

export type Reel = {
  spinTo(name: string, options: { delay: number; duration: number; turns: number }): Promise<void>
  show(name: string): void // puts a name on the centre line at once, as won
  idle(): void // turns slowly through every name, until the next spin
  still(): void // stops turning, for a drum that is being replaced
}

// One drum in `win`: a ring of faces showing `names`, turned with GSAP. `cls` are the stage's CSS module classes.
export function createReel(win: HTMLElement, names: string[], cls: { cyl: string; face: string; hit: string }): Reel {
  const cyl = document.createElement("div")
  cyl.className = cls.cyl
  win.replaceChildren(cyl)
  const list = names.length > 0 ? names : ["—"]
  const r = cyl.offsetHeight / 2 / Math.tan(Math.PI / FACES)
  const faces = Array.from({ length: FACES }, (_, i) => {
    const face = document.createElement("div")
    face.className = cls.face
    face.textContent = list[i % list.length]
    face.style.transform = `rotateX(${i * STEP}deg) translateZ(${r}px)`
    return face
  })
  cyl.replaceChildren(...faces)
  let rot = 0
  const draw = (deg: number) => (cyl.style.transform = `translateZ(${-r}px) rotateX(${deg}deg)`)
  // Face i is on the centre line when i * STEP + rot is a whole turn.
  const front = () => (((Math.round(-rot / STEP) % FACES) + FACES) % FACES)
  draw(0)

  // At rest: one name on every IDLE_FACE_S, each face hidden at the back taking the next name, so every name in the
  // draw comes round in turn.
  let next = FACES % list.length
  let lastStep = Math.floor(-rot / STEP)
  const tick = (_time: number, ms: number) => {
    rot -= (STEP / IDLE_FACE_S) * (ms / 1000)
    const now = Math.floor(-rot / STEP)
    for (; lastStep < now; lastStep++) {
      faces[(front() + FACES / 2) % FACES].textContent = list[next]
      next = (next + 1) % list.length
    }
    draw(rot)
  }
  let idling = false
  function still() {
    if (idling) gsap.ticker.remove(tick)
    idling = false
  }

  function mark(face: HTMLElement) {
    faces.forEach((f) => f.classList.remove(cls.hit))
    face.classList.add(cls.hit)
  }

  return {
    still,
    idle() {
      if (idling) return
      idling = true
      faces.forEach((f) => f.classList.remove(cls.hit))
      lastStep = Math.floor(-rot / STEP)
      gsap.ticker.add(tick)
    },
    show(name) {
      still()
      faces[front()].textContent = name
      mark(faces[front()])
    },
    spinTo(name, { delay, duration, turns }) {
      still()
      faces.forEach((f) => f.classList.remove(cls.hit))
      // The winner is written on the face hidden at the back of the drum, so the swap is never seen.
      const face = (front() + FACES / 2) % FACES
      faces[face].textContent = name
      const target = rot - ((((rot + face * STEP) % 360) + 360) % 360) - 360 * turns
      const turn = { v: rot }
      let last = rot
      return new Promise((done) => {
        gsap
          .timeline({
            delay,
            onUpdate() {
              cyl.style.setProperty("--blur", `${Math.min(4, Math.abs(turn.v - last) * 0.12).toFixed(2)}px`)
              last = turn.v
              draw(turn.v)
            },
            onComplete() {
              rot = target
              cyl.style.setProperty("--blur", "0px")
              mark(faces[face])
              done()
            },
          })
          .to(turn, { v: rot + STEP * 0.5, duration: turns > 1 ? 0.35 : 0, ease: "power2.inOut" }) // wind-up
          .to(turn, { v: target, duration, ease: "back.out(0.6)" }) // spin, a small overshoot to settle
      })
    },
  }
}
