import { useEffect, useRef } from 'react'

const C = 150 // centre of the 300×300 drawing
const R = 116 // radius of the bead circle
const TOP = -90 // degrees: the "thumb" position at the top

/**
 * A mala drawn as a ring of beads with a guru (meru) bead and tassel.
 * Each count turns the mala by one bead, like moving a bead with the thumb:
 * the bead just counted sits at the top, counted beads turn golden, and the
 * guru bead travels round and returns to the top when the mala is complete.
 */
export default function MalaBeads({ count, target }) {
  // Show the real number of beads for small malas, otherwise a 108-bead mala
  const n = target && target <= 108 ? Math.max(target, 9) : 108
  const step = 360 / (n + 1) // one slot is the guru bead
  const beadR = Math.min(11, ((Math.PI * R) / (n + 1)) * 0.95)
  const guruR = Math.max(beadR * 1.7, 7.5)

  // Position within the current round of the mala. Each completed round
  // passes over the guru bead, which takes one extra step.
  let round = Math.floor(count / n)
  let inRound = count % n
  if (count > 0 && inRound === 0) {
    round -= 1
    inRound = n
  }
  const rotation = -(round * (n + 1) + inRound) * step

  // Big jumps (reset, switching malas) snap instead of spinning round
  const prev = useRef(count)
  const jump = Math.abs(count - prev.current) > 3
  useEffect(() => {
    prev.current = count
  }, [count])

  const beads = []
  for (let i = 0; i < n; i++) {
    const a = ((TOP + (i + 1) * step) * Math.PI) / 180
    const counted = i < inRound
    const current = i === inRound - 1
    beads.push(
      <circle
        key={i}
        cx={C + R * Math.cos(a)}
        cy={C + R * Math.sin(a)}
        r={current ? beadR * 1.35 : beadR}
        className={`mb-bead ${counted ? 'mb-counted' : ''} ${current ? 'mb-current' : ''}`}
        fill={counted ? 'url(#mb-gold)' : 'url(#mb-wood)'}
      />
    )
  }

  // Guru bead with tassel pointing outwards, at the start of the mala
  const ga = (TOP * Math.PI) / 180
  const gx = C + R * Math.cos(ga)
  const gy = C + R * Math.sin(ga)

  return (
    <svg viewBox="0 0 300 300" aria-hidden="true" className="ring-svg mala-svg">
      <defs>
        <radialGradient id="mb-gold" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#FFE7A8" />
          <stop offset="0.55" stopColor="#F2A93B" />
          <stop offset="1" stopColor="#A5611A" />
        </radialGradient>
        <radialGradient id="mb-wood" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#8A6A55" />
          <stop offset="0.6" stopColor="#4E3628" />
          <stop offset="1" stopColor="#2A1B12" />
        </radialGradient>
        <radialGradient id="mb-guru" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#E0603F" />
          <stop offset="1" stopColor="#7A1A0E" />
        </radialGradient>
        <radialGradient id="mb-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#F2A93B" stopOpacity="0.55" />
          <stop offset="1" stopColor="#F2A93B" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx={C} cy={C} r="142" className="ring-bg" />
      {/* soft light at the thumb position, where the counted bead arrives */}
      <circle cx={C} cy={C - R} r={beadR * 3 + 6} fill="url(#mb-halo)" className="mb-halo" />

      <g
        className={`mb-rot ${jump ? 'mb-snap' : ''}`}
        style={{ transform: `rotate(${rotation}deg)`, transformOrigin: `${C}px ${C}px` }}
      >
        <circle cx={C} cy={C} r={R} className="mb-thread" />
        {beads}
        <g transform={`translate(${gx} ${gy})`}>
          {/* tassel points away from the centre */}
          <path
            d={`M-3 ${-guruR + 1} C-4 ${-guruR - 8} -8 ${-guruR - 14} -8 ${-guruR - 20} Q0 ${-guruR - 24} 8 ${-guruR - 20} C8 ${-guruR - 14} 4 ${-guruR - 8} 3 ${-guruR + 1} Z`}
            fill="#8E2316"
          />
          <circle r={guruR} fill="url(#mb-guru)" />
          <ellipse cx={-guruR * 0.3} cy={-guruR * 0.35} rx={guruR * 0.3} ry={guruR * 0.2} fill="#FFD6C2" opacity="0.7" />
        </g>
      </g>
    </svg>
  )
}
