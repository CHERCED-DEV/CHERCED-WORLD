import { ladderBasisUsd, type DespachoLadder } from '@/lib/ai/professions/despacho/ladder-schema'

export type SessionEntry = { direct: number; ladder: number; simulated: boolean }

export type LadderSession = ReadonlyMap<string, SessionEntry>

export type SessionTotals = { count: number; direct: number; ladder: number; saved: number; pct: number; simulated: number }

export const EMPTY_SESSION: LadderSession = new Map()

export function savedPct(saved: number, direct: number): number {
  return direct > 0 ? Math.round((saved / direct) * 100) : 0
}

export function sessionEntry(ladder: DespachoLadder): SessionEntry {
  return { direct: ladder.direct.usd, ladder: ladderBasisUsd(ladder), simulated: ladder.simulated }
}

export function addToSession(session: LadderSession, key: string, ladder: DespachoLadder | null | undefined): LadderSession {
  if (!ladder || session.has(key)) return session
  return new Map(session).set(key, sessionEntry(ladder))
}

export function sessionTotals(session: LadderSession): SessionTotals {
  let direct = 0
  let ladder = 0
  let simulated = 0
  for (const entry of session.values()) {
    direct += entry.direct
    ladder += entry.ladder
    if (entry.simulated) simulated += 1
  }
  const saved = direct - ladder
  return { count: session.size, direct, ladder, saved, pct: savedPct(saved, direct), simulated }
}
