import { COLS, ROWS } from './constants'

export function randFood(snake) {
  let pos
  do {
    pos = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) }
  } while (snake.some(s => s.x === pos.x && s.y === pos.y))
  return pos
}

export function initState() {
  const snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }]
  return {
    snake,
    dir:     { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food:    randFood(snake),
    score:   0,
    over:    false,
    started: false,
  }
}
