// On-device score library (IndexedDB). Stores the original file; derived data is rebuilt on open.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { ScoreKind } from '../score/engine'
import type { Hand } from '../audio/playbackLogic'

export interface LoopSetting {
  /** 0-based bar indices, inclusive. */
  startBar: number
  endBar: number
  enabled: boolean
}

export interface PracticeSettings {
  tempoPct: number
  loop: LoopSetting | null
  showNames: boolean
  /** Score zoom; 1 = staves fill the score area's height. */
  zoom: number
  /** Click on every beat while playing. */
  metronome: boolean
  /** One bar of clicks before playback starts. */
  countIn: boolean
  /** Accent beat 1 of each bar. */
  accent: boolean
  /** Hand the user practises (the app leaves it silent); 'both' = the app plays everything. */
  hand: Hand
}

export const DEFAULT_SETTINGS: PracticeSettings = {
  tempoPct: 100,
  loop: null,
  showNames: false,
  zoom: 1,
  metronome: false,
  countIn: false,
  accent: false,
  hand: 'both',
}

/** Stored settings completed with defaults, for records saved before a setting existed. */
export function withDefaults(stored: Partial<PracticeSettings> | undefined): PracticeSettings {
  return { ...DEFAULT_SETTINGS, ...stored }
}

export interface ScoreRecord {
  id: string
  title: string
  fileName: string
  kind: ScoreKind
  data: string | ArrayBuffer
  importedAt: number
  lastOpenedAt: number
  settings: PracticeSettings
}

export type ScoreSummary = Omit<ScoreRecord, 'data'>

interface LibrarySchema extends DBSchema {
  scores: { key: string; value: ScoreRecord }
}

export class Library {
  private readonly db: Promise<IDBPDatabase<LibrarySchema>>

  constructor(name = 'sheetmusik') {
    this.db = openDB<LibrarySchema>(name, 1, {
      upgrade(db) {
        db.createObjectStore('scores', { keyPath: 'id' })
      },
    })
  }

  async add(
    score: Omit<ScoreRecord, 'id' | 'importedAt' | 'lastOpenedAt' | 'settings'>,
  ): Promise<ScoreRecord> {
    const now = Date.now()
    const record: ScoreRecord = {
      ...score,
      id: crypto.randomUUID(),
      importedAt: now,
      lastOpenedAt: now,
      settings: { ...DEFAULT_SETTINGS },
    }
    await (await this.db).put('scores', record)
    return record
  }

  /** All scores, most recently opened first (without file data). */
  async list(): Promise<ScoreSummary[]> {
    const all = await (await this.db).getAll('scores')
    return all
      .map(({ data: _data, ...summary }) => summary)
      .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt)
  }

  async get(id: string): Promise<ScoreRecord | undefined> {
    return (await this.db).get('scores', id)
  }

  /** Mark a score as opened now and return it. */
  async open(id: string): Promise<ScoreRecord | undefined> {
    const db = await this.db
    const record = await db.get('scores', id)
    if (!record) return undefined
    record.lastOpenedAt = Date.now()
    await db.put('scores', record)
    return record
  }

  async delete(id: string): Promise<void> {
    await (await this.db).delete('scores', id)
  }

  async updateSettings(id: string, settings: PracticeSettings): Promise<void> {
    const db = await this.db
    const tx = db.transaction('scores', 'readwrite')
    const record = await tx.store.get(id)
    if (record) await tx.store.put({ ...record, settings })
    await tx.done
  }

  /** Returns a function that saves settings at most once per `delayMs`, keeping the latest value. */
  settingsSaver(
    id: string,
    delayMs = 400,
  ): { save: (s: PracticeSettings) => void; flush: () => Promise<void> } {
    let timer: ReturnType<typeof setTimeout> | null = null
    let pendingSettings: PracticeSettings | null = null
    const flush = async () => {
      if (timer) clearTimeout(timer)
      timer = null
      if (!pendingSettings) return
      const s = pendingSettings
      pendingSettings = null
      await this.updateSettings(id, s)
    }
    return {
      save: (s) => {
        pendingSettings = s
        if (timer) clearTimeout(timer)
        timer = setTimeout(() => void flush(), delayMs)
      },
      flush,
    }
  }
}
