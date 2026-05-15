import { useRef, useEffect } from 'react'

export function ScoreBar({ stateRef }) {
  const ref = useRef(null)

  useEffect(() => {
    const id = setInterval(() => {
      const el = ref.current
      const s = stateRef.current
      if (!el || !s?.players?.length) return

      const sorted = [...s.players].sort((a, b) => b.score - a.score)
      el.innerHTML = sorted
        .map(p => `<span style="color:${p.color};opacity:${p.alive ? 1 : 0.4}">● ${p.score}</span>`)
        .join('<span style="color:#333"> │ </span>')
    }, 100)
    return () => clearInterval(id)
  }, [stateRef])

  return <div className="score-bar" ref={ref}>&nbsp;</div>
}
