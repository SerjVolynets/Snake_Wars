import { useRef, useEffect } from 'react'
import { DIR, COLORS, COLS, ROWS, CELL } from '../game/constants'
import { drawMultiFrame, drawHUD, drawMultiOverlay } from '../game/draw'

const WS_URL = import.meta.env.DEV
  ? 'ws://localhost:3001'
  : `ws://${location.host}`

const W = COLS * CELL
const H = ROWS * CELL

export function useMultiplayer(canvasRef) {
  const stateRef = useRef(null)
  const myIdRef  = useRef(null)

  useEffect(() => {
    // draw "connecting" immediately so canvas isn't blank
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = COLORS.bg
      ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = '#333'
      ctx.textAlign = 'center'
      ctx.font = `${Math.round(CELL * 0.6)}px system-ui`
      ctx.fillText('Подключение...', W / 2, H / 2)
    }

    let ws
    try { ws = new WebSocket(WS_URL) } catch { return }

    const draw = () => {
      const c = canvasRef.current
      if (!c) return
      const ctx = c.getContext('2d')
      const s = stateRef.current
      if (!s) return
      if (s.full || s.error) { drawError(ctx, s.full ? 'Сервер заполнен (8/8)' : 'Нет связи с сервером'); return }
      drawMultiFrame(ctx, s, myIdRef.current)
      drawHUD(ctx, s, myIdRef.current)
      drawMultiOverlay(ctx, s, myIdRef.current)
    }

    ws.onmessage = e => {
      const msg = JSON.parse(e.data)
      if (msg.type === 'init') {
        myIdRef.current = msg.playerId
      } else if (msg.type === 'state') {
        stateRef.current = msg
        draw()
      } else if (msg.type === 'full') {
        stateRef.current = { full: true }
        draw()
      }
    }

    ws.onerror = () => { stateRef.current = { error: true }; draw() }

    const onKey = e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'ready' }))
      }
      const d = DIR[e.key]
      if (!d) return
      e.preventDefault()
      if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'dir', d }))
    }
    window.addEventListener('keydown', onKey)

    return () => {
      ws.close()
      window.removeEventListener('keydown', onKey)
    }
  }, [canvasRef])

  return stateRef
}

function drawError(ctx, msg) {
  ctx.fillStyle = COLORS.bg
  ctx.fillRect(0, 0, W, H)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ff4d6d'
  ctx.font = `bold ${Math.round(CELL * 0.7)}px system-ui`
  ctx.fillText(msg, W / 2, H / 2 - CELL * 0.5)
  ctx.fillStyle = '#555'
  ctx.font = `${Math.round(CELL * 0.45)}px system-ui`
  ctx.fillText('Перезагрузи страницу', W / 2, H / 2 + CELL * 0.5)
}
