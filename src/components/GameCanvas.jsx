import { useRef } from 'react'
import { COLS, ROWS, CELL } from '../game/constants'
import { useMultiplayer } from '../hooks/useMultiplayer'

export function GameCanvas() {
  const canvasRef = useRef(null)
  useMultiplayer(canvasRef)

  return (
    <canvas
      ref={canvasRef}
      width={COLS * CELL}
      height={ROWS * CELL}
      className="game-canvas"
    />
  )
}
