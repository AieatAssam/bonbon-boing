import { describe, expect, it } from 'vitest'
import { ADVENTURE_LEVELS } from '../src/adventure/levels'
import { canAppend, createAdventureGame, mulberry32, playToIdle, release, type Piece } from '../src/sim'

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const

/** A random legal chain, or null if the random start has nowhere to go. */
function randomChain(pieces: Piece[], rng: () => number): Piece[] | null {
  const live = pieces.filter((p) => !p.dead)
  const start = live[Math.floor(rng() * live.length)]!
  if (!canAppend([], start)) return null
  const path = [start]
  while (path.length < 12) {
    const last = path[path.length - 1]!
    const next = live.filter(
      (p) => DIRS.some(([dc, dr]) => p.c === last.c + dc && p.r === last.r + dr) && canAppend(path, p),
    )
    if (!next.length) break
    path.push(next[Math.floor(rng() * next.length)]!)
  }
  return path.length >= 2 ? path : null
}

describe('adventure goal pieces', () => {
  // Ice and choco goals ask for every piece placed, so losing one uncounted makes the level impossible.
  it('never lose an ice or choco piece without counting it', () => {
    const lost: string[] = []
    for (const level of ADVENTURE_LEVELS) {
      const rng = mulberry32(level.id)
      const state = createAdventureGame(level, level.cols, level.rows)
      const live = (kind: Piece['kind']) => state.pieces.filter((p) => !p.dead && p.kind === kind).length
      const ice = live('ice')
      const choco = live('choco')
      for (let tries = 0; tries < 600 && state.movesLeft > 0; tries++) {
        const path = randomChain(state.pieces, rng)
        if (!path) continue
        state.drag = path.map((p) => p.id)
        release(state)
        playToIdle(state)
        if (state.track.iceBroken + live('ice') !== ice || state.track.chocoCleared + live('choco') !== choco) {
          lost.push(`L${level.id} move ${state.track.movesUsed}`)
          break
        }
      }
    }
    expect(lost).toEqual([])
  }, 120_000)

  it('levels 32 to 60, with more blockers than level 30, get at least as many moves', () => {
    const l30 = ADVENTURE_LEVELS[29]!
    for (const level of ADVENTURE_LEVELS.slice(31)) {
      expect(level.moves, `L${level.id}`).toBeGreaterThanOrEqual(l30.moves)
    }
  })
})
