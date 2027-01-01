import type { PawnDeskState } from '../domain/types'
import { SCHEMA_VERSION } from '../domain/types'
import { validateBackupPayload } from '../domain/validators'
import { createSeedState } from './seedData'

const STORAGE_KEY = 'leo-pawndesk-state-v1'

/**
 * Repository interface designed so an authorized production backend adapter
 * can replace LocalStorage later without redesigning UI pages or domain logic.
 */
export interface PawnDeskRepository {
  load(): PawnDeskState
  save(state: PawnDeskState): void
  reset(): PawnDeskState
  exportJson(state: PawnDeskState): string
  parseAndValidateImport(rawJson: string): { ok: true; state: PawnDeskState } | { ok: false; error: string }
}

export const localPawnDeskRepository: PawnDeskRepository = {
  load(): PawnDeskState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) {
        const seeded = createSeedState()
        this.save(seeded)
        return seeded
      }
      const parsed = JSON.parse(raw) as PawnDeskState
      if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
        // Initialize cleanly only if corrupted or mismatched schema
        const seeded = createSeedState()
        this.save(seeded)
        return seeded
      }
      return parsed
    } catch {
      const seeded = createSeedState()
      this.save(seeded)
      return seeded
    }
  },

  save(state: PawnDeskState): void {
    try {
      const payload: PawnDeskState = {
        ...state,
        lastSavedAt: new Date().toISOString(),
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch (err) {
      console.error('Failed to persist LEO PawnDesk state to localStorage:', err)
    }
  },

  reset(): PawnDeskState {
    const seeded = createSeedState()
    this.save(seeded)
    return seeded
  },

  exportJson(state: PawnDeskState): string {
    return JSON.stringify(
      {
        ...state,
        exportedAt: new Date().toISOString(),
        application: 'LEO PawnDesk — Legendary One (Frontend Demo)',
      },
      null,
      2,
    )
  },

  parseAndValidateImport(
    rawJson: string,
  ): { ok: true; state: PawnDeskState } | { ok: false; error: string } {
    try {
      const parsed: unknown = JSON.parse(rawJson)
      const check = validateBackupPayload(parsed)
      if (!check.ok) return check
      const candidate = parsed as PawnDeskState
      return {
        ok: true,
        state: {
          ...candidate,
          schemaVersion: SCHEMA_VERSION,
          lastSavedAt: new Date().toISOString(),
        },
      }
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? `Invalid JSON: ${e.message}` : 'Unable to parse backup JSON.',
      }
    }
  },
}
