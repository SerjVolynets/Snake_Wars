# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start Vite + game server concurrently (dev)
npm run server    # Start game server only (port 3001)
npm run build     # Production build (outputs to dist/)
npm run preview   # Preview production build
npm run lint      # ESLint check
```

**Production deploy**: `npm run build && node server.js` — server serves `dist/` as static files and handles WebSocket on the same port 3001.

## Architecture

Multiplayer battle royale snake for up to 8 players. React 19 + Vite frontend, Node.js WebSocket backend.

**All game logic runs on the server.** Client only sends direction input and renders received state snapshots. No client-side game loop.

### Data flow

```
server.js         — WebSocket server (port 3001), game loop at 120ms, serves dist/ in production
                    phases: lobby → countdown (3s) → playing → roundEnd (5s) → countdown ...

constants.js      — grid size (20×20), cell size (24px), speed (120ms), colors, key→dir map
draw.js           — drawMultiFrame(ctx, state, myId)   — grid + all snakes (dead rendered behind alive)
                  — drawMultiOverlay(ctx, state, myId)  — lobby/countdown/roundEnd overlays + spectator banner
                  — drawFrame / drawOverlay              — kept for single-player reference

useMultiplayer.js — connects to ws://localhost:3001 (dev) or ws://<host> (prod)
                    receives 'state' messages → draws immediately (no rAF, server is the clock)
                    sends { type:'dir', d:{x,y} } on keydown

GameCanvas.jsx    — canvas + useMultiplayer hook
ScoreBar.jsx      — polls stateRef every 100ms, renders all players sorted by score with their colors
```

### Server game state shape (broadcast each tick)
```js
{
  type: 'state',
  players: [{ id, color, snake, score, alive }],
  food: [{x,y}],                    // 5 food items always present
  phase: 'waiting'|'lobby'|'playing'|'roundEnd',
  ready: [id, ...],                 // player IDs who pressed ready
  lobbyCountdown: number,           // seconds until auto-start (in lobby)
  roundCountdown: number,           // seconds until new lobby (in roundEnd)
  winner: id|null
}
```

### Key design decisions

- **Grid**: 32×18 (16:9). `CELL` computed at module load: `floor(min(innerWidth/32, innerHeight/18))` — fills screen without distortion.
- **Wrap-around**: snakes teleport through walls (no wall death). Only self-collision and snake-to-snake collision kill.
- **Ready system**: `lobby` phase starts when first player joins (or after `roundEnd`). Game starts when all connected players send `{type:'ready'}` OR 15 seconds pass. Lobby resets after each round.
- **State in `useRef`, not `useState`** — avoids React re-renders every 130ms tick.
- **HUD drawn on canvas** (`drawHUD`) — no DOM elements for scores. Everything visual is canvas-only.
- **Dead snakes** rendered at 20% brightness/30% opacity — players spectate until next round.
- **Mid-game join**: new players spawn alive immediately (join `playing` phase alive, otherwise wait for next lobby).
- **Head-to-head collision**: both snakes die; checked after all snakes move in the same tick. Head-into-body also kills only the attacker.
