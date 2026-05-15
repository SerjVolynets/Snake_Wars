import { useRef, useEffect, useCallback } from 'react'
import { DIR, SPEED } from '../game/constants'
import { initState } from '../game/state'
import { step, applyDirection } from '../game/logic'
import { drawFrame, drawOverlay } from '../game/draw'

export function useGameLoop(canvasRef) {
  const stateRef = useRef(initState())

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const s = stateRef.current
    drawFrame(ctx, s)
    if (!s.started || s.over) drawOverlay(ctx, s)
  }, [canvasRef])

  useEffect(() => {
    draw()

    const id = setInterval(() => {
      const s = stateRef.current
      if (!s.started || s.over) return
      stateRef.current = step(s)
      draw()
    }, SPEED)

    const onKey = (e) => {
      const s = stateRef.current

      if ((e.key === 'Enter' || e.key === ' ') && (s.over || !s.started)) {
        stateRef.current = { ...initState(), started: true }
        draw()
        return
      }

      const d = DIR[e.key]
      if (!d) return
      e.preventDefault()

      if (!s.started) {
        stateRef.current = { ...s, started: true, nextDir: d }
        return
      }

      stateRef.current = applyDirection(s, d)
    }

    window.addEventListener('keydown', onKey)
    return () => {
      clearInterval(id)
      window.removeEventListener('keydown', onKey)
    }
  }, [draw])

  return stateRef
}
