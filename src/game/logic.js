import { COLS, ROWS } from './constants'
import { randFood } from './state'

export function step(state) {
  const dir  = state.nextDir
  const head = { x: state.snake[0].x + dir.x, y: state.snake[0].y + dir.y }

  const hitWall = head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS
  const hitSelf = state.snake.some(s => s.x === head.x && s.y === head.y)
  if (hitWall || hitSelf) return { ...state, over: true }

  const ate   = head.x === state.food.x && head.y === state.food.y
  const snake = [head, ...state.snake]
  if (!ate) snake.pop()

  return {
    ...state,
    dir,
    snake,
    score: ate ? state.score + 10 : state.score,
    food:  ate ? randFood(snake) : state.food,
  }
}

export function applyDirection(state, d) {
  if (d.x === -state.dir.x && d.y === -state.dir.y) return state
  return { ...state, nextDir: d }
}
