export const COLS = 32
export const ROWS = 18
export const CELL = Math.floor(Math.min(window.innerWidth / COLS, window.innerHeight / ROWS))
export const SPEED = 130

export const DIR = {
  ArrowUp:    { x: 0, y: -1 },
  ArrowDown:  { x: 0, y:  1 },
  ArrowLeft:  { x: -1, y: 0 },
  ArrowRight: { x:  1, y: 0 },
  w: { x: 0, y: -1 },
  s: { x: 0, y:  1 },
  a: { x: -1, y: 0 },
  d: { x:  1, y: 0 },
}

export const COLORS = {
  bg:        '#0b0d14',
  grid:      '#13162000',
  food:      '#ff4d6d',
  overlay:   'rgba(11,13,20,0.82)',
  accent:    '#4aeaff',
  snakeHead: [80, 255, 255],
  snakeTail: [34, 211, 238],
}

export const PLAYER_COLORS = [
  '#4aeaff', '#ff4d6d', '#ffd700', '#00ff88',
  '#ff8c00', '#bf5af2', '#ff69b4', '#7fff00',
]
