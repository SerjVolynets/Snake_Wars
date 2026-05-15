import { WebSocketServer } from 'ws'
import http from 'http'
import { createReadStream, existsSync, statSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const COLS        = 32
const ROWS        = 18
const SPEED       = 130
const MAX_PLAYERS = 8
const LOBBY_MS    = 15_000   // wait for ready (or auto-start)
const ROUND_END_MS = 5_000

const PLAYER_COLORS = [
  '#4aeaff', '#ff4d6d', '#ffd700', '#00ff88',
  '#ff8c00', '#bf5af2', '#ff69b4', '#7fff00',
]

const FOOD_COUNT = 5

// ── helpers ───────────────────────────────────────────────────────────────────

function rand(n) { return Math.floor(Math.random() * n) }

function randPos(occupied) {
  let pos, tries = 0
  do { pos = { x: rand(COLS), y: rand(ROWS) }; tries++ }
  while (tries < 500 && occupied.some(p => p.x === pos.x && p.y === pos.y))
  return pos
}

function spawnSnake(occupied) {
  let head, tries = 0
  do { head = { x: 4 + rand(COLS - 8), y: 3 + rand(ROWS - 6) }; tries++ }
  while (tries < 500 && occupied.some(p => p.x === head.x && p.y === head.y))
  return [head, { x: head.x - 1, y: head.y }, { x: head.x - 2, y: head.y }]
}

function wrap(v, max) { return ((v % max) + max) % max }

// ── game state ────────────────────────────────────────────────────────────────

const players  = new Map()   // id → player object
let food       = []
let phase      = 'waiting'   // waiting | lobby | playing | roundEnd
let lobbyEnd   = 0
let roundEndAt = 0
let winnerId   = null
const readySet = new Set()

function usedColors() { return new Set([...players.values()].map(p => p.color)) }
function nextColor() {
  const used = usedColors()
  return PLAYER_COLORS.find(c => !used.has(c)) ?? PLAYER_COLORS[rand(PLAYER_COLORS.length)]
}

function liveSegments() {
  const cells = []
  for (const p of players.values()) if (p.alive) cells.push(...p.snake)
  return cells
}

function enterLobby() {
  phase    = 'lobby'
  lobbyEnd = Date.now() + LOBBY_MS
  readySet.clear()
  for (const p of players.values()) p.alive = false
}

function startRound() {
  phase = 'playing'
  food  = []
  readySet.clear()
  const occupied = []
  for (const p of players.values()) {
    p.alive  = true
    p.score  = 0
    p.snake  = spawnSnake(occupied)
    p.dir    = { x: 1, y: 0 }
    p.nextDir = { x: 1, y: 0 }
    occupied.push(...p.snake)
  }
  for (let i = 0; i < FOOD_COUNT; i++) {
    const f = randPos([...occupied, ...food])
    food.push(f)
    occupied.push(f)
  }
}

function endRound(winner) {
  winnerId   = winner ?? null
  phase      = 'roundEnd'
  roundEndAt = Date.now() + ROUND_END_MS
}

function checkRoundEnd() {
  if (phase !== 'playing') return
  const alive = [...players.values()].filter(p => p.alive)
  const total = players.size
  if (total === 0) return
  if (total === 1 && alive.length === 0) endRound(null)
  else if (total > 1 && alive.length <= 1) endRound(alive[0]?.id)
}

// ── tick ──────────────────────────────────────────────────────────────────────

function tick() {
  if (phase === 'lobby') {
    const allReady = players.size > 0 && [...players.keys()].every(id => readySet.has(id))
    if (allReady || Date.now() >= lobbyEnd) startRound()
    return
  }

  if (phase === 'roundEnd') {
    if (Date.now() >= roundEndAt) {
      players.size > 0 ? enterLobby() : (phase = 'waiting')
    }
    return
  }

  if (phase !== 'playing') return

  // move
  for (const p of players.values()) {
    if (!p.alive) continue
    const dir  = p.nextDir
    const head = { x: wrap(p.snake[0].x + dir.x, COLS), y: wrap(p.snake[0].y + dir.y, ROWS) }

    if (p.snake.some(s => s.x === head.x && s.y === head.y)) { p.alive = false; continue }

    p.dir   = dir
    p.snake = [head, ...p.snake]

    const fi = food.findIndex(f => f.x === head.x && f.y === head.y)
    if (fi >= 0) {
      p.score += 10
      food.splice(fi, 1)
      food.push(randPos([...liveSegments(), ...food]))
    } else {
      p.snake.pop()
    }
  }

  // cross-snake: head into another's body
  for (const [id, p] of players) {
    if (!p.alive) continue
    const h = p.snake[0]
    for (const [oid, op] of players) {
      if (oid === id || !op.alive) continue
      if (op.snake.some(s => s.x === h.x && s.y === h.y)) { p.alive = false; break }
    }
  }

  // head-to-head
  const heads = [...players.values()].filter(p => p.alive).map(p => ({ id: p.id, h: p.snake[0] }))
  for (let i = 0; i < heads.length; i++)
    for (let j = i + 1; j < heads.length; j++)
      if (heads[i].h.x === heads[j].h.x && heads[i].h.y === heads[j].h.y) {
        players.get(heads[i].id).alive = false
        players.get(heads[j].id).alive = false
      }

  checkRoundEnd()
}

// ── broadcast ─────────────────────────────────────────────────────────────────

function statePayload() {
  const now = Date.now()
  return JSON.stringify({
    type: 'state',
    players: [...players.values()].map(({ id, color, snake, score, alive }) =>
      ({ id, color, snake, score, alive })
    ),
    food,
    phase,
    ready: [...readySet],
    lobbyCountdown:  phase === 'lobby'    ? Math.max(0, Math.ceil((lobbyEnd - now)   / 1000)) : 0,
    roundCountdown:  phase === 'roundEnd' ? Math.max(0, Math.ceil((roundEndAt - now) / 1000)) : 0,
    winner: winnerId,
  })
}

// ── HTTP (serves built frontend in production) ─────────────────────────────────

const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
}

const server = http.createServer((req, res) => {
  const DIST = path.join(__dirname, 'dist')
  let url = req.url.split('?')[0]
  if (url === '/') url = '/index.html'
  const file = path.join(DIST, url)
  if (!file.startsWith(DIST)) { res.writeHead(403); res.end(); return }
  if (existsSync(file) && statSync(file).isFile()) {
    res.setHeader('Content-Type', MIME[path.extname(file)] ?? 'application/octet-stream')
    createReadStream(file).pipe(res)
  } else {
    const idx = path.join(DIST, 'index.html')
    existsSync(idx)
      ? (res.setHeader('Content-Type', 'text/html'), createReadStream(idx).pipe(res))
      : (res.writeHead(404), res.end('Run npm run build first'))
  }
})

// ── WebSocket ─────────────────────────────────────────────────────────────────

const wss = new WebSocketServer({ server })
let interval = null

function ensureLoop() {
  if (interval) return
  interval = setInterval(() => { tick(); broadcast() }, SPEED)
}
function stopLoop() { clearInterval(interval); interval = null }
function broadcast() {
  const payload = statePayload()
  for (const ws of wss.clients) if (ws.readyState === 1) ws.send(payload)
}

wss.on('connection', ws => {
  if (players.size >= MAX_PLAYERS) {
    ws.send(JSON.stringify({ type: 'full' })); ws.close(); return
  }

  const id    = Math.random().toString(36).slice(2, 8)
  const color = nextColor()
  const p = {
    id, color,
    snake:   spawnSnake(liveSegments()),
    dir:     { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    score:   0,
    alive:   phase === 'playing',
  }
  players.set(id, p)
  ws.playerId = id

  ws.send(JSON.stringify({ type: 'init', playerId: id, color }))

  if (phase === 'waiting' || phase === 'roundEnd') enterLobby()
  ensureLoop()

  ws.on('message', raw => {
    try {
      const msg    = JSON.parse(raw)
      const player = players.get(ws.playerId)
      if (!player) return

      if (msg.type === 'ready' && phase === 'lobby') {
        readySet.add(ws.playerId)
      }

      if (msg.type === 'dir' && player.alive) {
        const d = msg.d
        if (d.x !== -player.dir.x || d.y !== -player.dir.y) player.nextDir = d
      }
    } catch {}
  })

  ws.on('close', () => {
    readySet.delete(ws.playerId)
    players.delete(ws.playerId)
    if (players.size === 0) {
      phase = 'waiting'; food = []; winnerId = null; readySet.clear(); stopLoop()
    } else {
      checkRoundEnd()
    }
  })
})

server.listen(3001, () =>
  console.log('🎮  Game server  →  http://localhost:3001  (ws://localhost:3001)')
)
