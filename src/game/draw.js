import { COLS, ROWS, CELL, COLORS } from './constants'

const W = COLS * CELL
const H = ROWS * CELL

// ── helpers ───────────────────────────────────────────────────────────────────

function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

function bg(ctx) {
  ctx.fillStyle = COLORS.bg
  ctx.fillRect(0, 0, W, H)
  // subtle grid
  ctx.fillStyle = 'rgba(255,255,255,0.03)'
  for (let x = 0; x < COLS; x++)
    for (let y = 0; y < ROWS; y++)
      ctx.fillRect(x * CELL + CELL / 2 - 1, y * CELL + CELL / 2 - 1, 2, 2)
}

// ── multiplayer draw ──────────────────────────────────────────────────────────

export function drawMultiFrame(ctx, { players, food }, myId) {
  bg(ctx)

  // food
  ctx.shadowColor = COLORS.food
  ctx.shadowBlur  = 12
  ctx.fillStyle   = COLORS.food
  for (const f of food) {
    ctx.beginPath()
    ctx.arc(f.x * CELL + CELL / 2, f.y * CELL + CELL / 2, CELL / 2 - 2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.shadowBlur = 0

  // dead behind alive
  const sorted = [...players].sort((a, b) => Number(b.alive) - Number(a.alive))
  for (const p of sorted) {
    if (!p.snake?.length) continue
    const [r, g, b] = hexToRgb(p.color)
    const isMe = p.id === myId

    p.snake.forEach((seg, i) => {
      const t   = 1 - i / p.snake.length
      const br  = p.alive ? 0.3 + 0.7 * t : 0.2
      const al  = p.alive ? 1 : 0.3
      ctx.fillStyle = `rgba(${Math.round(r*br)},${Math.round(g*br)},${Math.round(b*br)},${al})`
      if (i === 0 && p.alive) {
        ctx.shadowColor = p.color
        ctx.shadowBlur  = isMe ? 20 : 10
      }
      ctx.beginPath()
      ctx.roundRect(seg.x * CELL + 2, seg.y * CELL + 2, CELL - 4, CELL - 4, i === 0 ? 6 : 4)
      ctx.fill()
      ctx.shadowBlur = 0
    })
  }
}

export function drawHUD(ctx, { players, phase }, myId) {
  if (!players.length) return
  const barH = Math.max(28, CELL * 0.6)
  ctx.fillStyle = 'rgba(0,0,0,0.55)'
  ctx.fillRect(0, 0, W, barH)

  const sorted = [...players].sort((a, b) => b.score - a.score)
  const pad    = 16
  const slot   = (W - pad * 2) / sorted.length

  ctx.textAlign    = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `bold ${Math.round(barH * 0.5)}px system-ui`

  sorted.forEach((p, i) => {
    const x      = pad + slot * i + slot / 2
    const isMe   = p.id === myId
    const [r,g,b]= hexToRgb(p.color)
    const alpha  = p.alive ? 1 : 0.35
    ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`
    if (isMe) {
      ctx.shadowColor = p.color; ctx.shadowBlur = 8
    }
    ctx.fillText(`● ${p.score}`, x, barH / 2)
    ctx.shadowBlur = 0
  })
  ctx.textBaseline = 'alphabetic'
}

export function drawMultiOverlay(ctx, state, myId) {
  const { phase, players, ready, lobbyCountdown, roundCountdown, winner } = state

  if (phase === 'lobby') {
    ctx.fillStyle = COLORS.overlay
    ctx.fillRect(0, 0, W, H)
    ctx.textAlign = 'center'

    ctx.fillStyle = COLORS.accent
    ctx.shadowColor = COLORS.accent; ctx.shadowBlur = 16
    ctx.font = `bold ${Math.round(CELL * 1.1)}px system-ui`
    ctx.fillText('БИТВА ЗМЕЙ', W / 2, H / 2 - CELL * 2.8)
    ctx.shadowBlur = 0

    // player dots with ready status
    const dotR = Math.round(CELL * 0.4)
    const spacing = dotR * 3.5
    const total = players.length
    const startX = W / 2 - (total - 1) * spacing / 2
    players.forEach((p, i) => {
      const x = startX + i * spacing
      const isReady = ready.includes(p.id)
      ctx.beginPath()
      ctx.arc(x, H / 2 - CELL * 0.6, dotR, 0, Math.PI * 2)
      ctx.fillStyle = isReady ? p.color : 'rgba(255,255,255,0.15)'
      if (isReady) { ctx.shadowColor = p.color; ctx.shadowBlur = 10 }
      ctx.fill()
      ctx.shadowBlur = 0
      if (!isReady) {
        ctx.strokeStyle = p.color; ctx.lineWidth = 2
        ctx.stroke()
      }
    })

    const readyCount = ready.length
    ctx.fillStyle = '#fff'
    ctx.font = `${Math.round(CELL * 0.55)}px system-ui`
    ctx.fillText(`Готовы: ${readyCount} / ${total}`, W / 2, H / 2 + CELL * 0.8)

    ctx.fillStyle = COLORS.accent
    ctx.font = `bold ${Math.round(CELL * 0.55)}px system-ui`
    ctx.fillText('Нажми  Enter / Space  —  готов', W / 2, H / 2 + CELL * 1.7)

    ctx.fillStyle = '#666'
    ctx.font = `${Math.round(CELL * 0.45)}px system-ui`
    ctx.fillText(`Авто-старт через ${lobbyCountdown} сек`, W / 2, H / 2 + CELL * 2.5)
    return
  }

  if (phase === 'roundEnd') {
    ctx.fillStyle = COLORS.overlay
    ctx.fillRect(0, 0, W, H)
    ctx.textAlign = 'center'

    const winnerPlayer = players.find(p => p.id === winner)
    if (winnerPlayer) {
      ctx.shadowColor = winnerPlayer.color; ctx.shadowBlur = 24
      ctx.fillStyle = winnerPlayer.color
      ctx.font = `bold ${Math.round(CELL * 1.0)}px system-ui`
      ctx.fillText('ПОБЕДИТЕЛЬ!', W / 2, H / 2 - CELL * 0.8)
      ctx.shadowBlur = 0
      ctx.fillStyle = '#fff'
      ctx.font = `${Math.round(CELL * 0.6)}px system-ui`
      ctx.fillText(`Счёт: ${winnerPlayer.score}`, W / 2, H / 2 + CELL * 0.4)
    } else {
      ctx.fillStyle = '#fff'
      ctx.font = `bold ${Math.round(CELL * 1.0)}px system-ui`
      ctx.fillText('НИЧЬЯ', W / 2, H / 2 - CELL * 0.4)
    }

    ctx.fillStyle = '#555'
    ctx.font = `${Math.round(CELL * 0.45)}px system-ui`
    ctx.fillText(`Новый раунд через ${roundCountdown}...`, W / 2, H / 2 + CELL * 1.6)
    return
  }

  if (phase === 'playing') {
    const me = players.find(p => p.id === myId)
    if (me && !me.alive) {
      const bh = Math.round(CELL * 0.75)
      ctx.fillStyle = 'rgba(0,0,0,0.65)'
      ctx.fillRect(0, H - bh, W, bh)
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillStyle = '#666'
      ctx.font = `${Math.round(CELL * 0.4)}px system-ui`
      ctx.fillText('Вы погибли — наблюдаете', W / 2, H - bh / 2)
      ctx.textBaseline = 'alphabetic'
    }
  }
}

// ── single-player (kept for reference) ───────────────────────────────────────

export function drawFrame(ctx, { snake, food: f }) {
  bg(ctx)
  ctx.fillStyle = COLORS.food; ctx.shadowColor = COLORS.food; ctx.shadowBlur = 10
  ctx.beginPath()
  ctx.arc(f.x * CELL + CELL / 2, f.y * CELL + CELL / 2, CELL / 2 - 2, 0, Math.PI * 2)
  ctx.fill(); ctx.shadowBlur = 0
  const [rH, gH, bH] = COLORS.snakeHead
  const [rT, gT, bT] = COLORS.snakeTail
  snake.forEach((seg, i) => {
    const t = 1 - i / snake.length
    ctx.fillStyle = `rgb(${Math.round(rT+t*(rH-rT))},${Math.round(gT+t*(gH-gT))},${Math.round(bT+t*(bH-bT))})`
    if (i === 0) { ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12 }
    ctx.beginPath()
    ctx.roundRect(seg.x * CELL + 2, seg.y * CELL + 2, CELL - 4, CELL - 4, i === 0 ? 6 : 4)
    ctx.fill(); ctx.shadowBlur = 0
  })
}

export function drawOverlay(ctx, { over, score }) {
  ctx.fillStyle = COLORS.overlay; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center'
  if (over) {
    ctx.fillStyle = '#fff'; ctx.font = `bold ${CELL + 4}px system-ui`
    ctx.fillText('Игра окончена', W / 2, H / 2 - 28)
    ctx.fillStyle = '#aaa'; ctx.font = `18px system-ui`
    ctx.fillText(`Счёт: ${score}`, W / 2, H / 2 + 4)
  } else {
    ctx.fillStyle = '#fff'; ctx.font = `bold ${CELL + 2}px system-ui`
    ctx.fillText('Змейка', W / 2, H / 2 - 20)
    ctx.fillStyle = COLORS.accent; ctx.font = '15px system-ui'
    ctx.fillText('← ↑ → ↓  или  WASD для старта', W / 2, H / 2 + 16)
  }
}
