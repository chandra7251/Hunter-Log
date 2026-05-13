import { Injectable } from '@angular/core';
import { DatabaseService } from './database.service';

export type MuscleRank = 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export const MUSCLE_RANK_ORDER: Record<MuscleRank, number> = {
  F: 0, E: 1, D: 2, C: 3, B: 4, A: 5, S: 6, SS: 7, SSS: 8
};

export const MUSCLE_RANK_META: Record<MuscleRank, { color: string; glow: string }> = {
  F:   { color: '#666666', glow: 'rgba(102,102,102,0.3)' },
  E:   { color: '#9e9e9e', glow: 'rgba(158,158,158,0.4)' },
  D:   { color: '#4caf50', glow: 'rgba(76,175,80,0.5)'   },
  C:   { color: '#2196f3', glow: 'rgba(33,150,243,0.5)'  },
  B:   { color: '#9c27b0', glow: 'rgba(156,39,176,0.5)'  },
  A:   { color: '#ff9800', glow: 'rgba(255,152,0,0.5)'   },
  S:   { color: '#f44336', glow: 'rgba(244,67,54,0.6)'   },
  SS:  { color: '#e91e63', glow: 'rgba(233,30,99,0.7)'   },
  SSS: { color: '#ffd700', glow: 'rgba(255,215,0,0.8)'   },
};

export interface MuscleRankInfo {
  category: string;
  rank: MuscleRank;
  estimated1RM: number;
  nextRank: MuscleRank | null;
  nextThreshold: number;
}

// Min estimated 1RM (kg) to REACH each rank per category
// Thresholds calibrated for realistic gym weights
const THRESHOLDS: Record<string, number[]> = {
  //                   F   E   D   C    B    A    S    SS   SSS
  'Chest':     [0,  20,  40,  60,  80, 100, 120, 140, 160],
  'Back':      [0,  20,  40,  60,  80, 100, 120, 140, 160],
  'Legs':      [0,  30,  50,  75, 100, 130, 160, 190, 220],
  'Shoulders': [0,  10,  25,  40,  55,  70,  85, 100, 120],
  'Arms':      [0,  10,  20,  30,  40,  50,  60,  70,  80],
  'Core':      [0,   5,  10,  20,  30,  40,  50,  60,  70],
};

const ALL_RANKS: MuscleRank[] = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

@Injectable({ providedIn: 'root' })
export class MuscleRankService {
  private _cache: Record<string, MuscleRank> | null = null;
  private _cacheTime = 0;
  private readonly CACHE_TTL_MS = 30_000; // 30 seconds

  constructor(private dbService: DatabaseService) {}

  /** Epley estimated 1RM. Minimum 1 rep. */
  estimate1RM(weight: number, reps: number): number {
    if (reps <= 0 || weight <= 0) return 0;
    if (reps === 1) return weight;
    return Math.round(weight * (1 + reps / 30));
  }

  getRankFrom1RM(category: string, e1rm: number): MuscleRank {
    const t = THRESHOLDS[category] ?? THRESHOLDS['Chest'];
    let rank: MuscleRank = 'F';
    for (let i = 0; i < ALL_RANKS.length; i++) {
      if (e1rm >= t[i]) rank = ALL_RANKS[i];
      else break;
    }
    return rank;
  }

  getNextThreshold(category: string, rank: MuscleRank): { nextRank: MuscleRank | null; threshold: number } {
    const t = THRESHOLDS[category] ?? THRESHOLDS['Chest'];
    const idx = ALL_RANKS.indexOf(rank);
    if (idx >= ALL_RANKS.length - 1) return { nextRank: null, threshold: 0 };
    return { nextRank: ALL_RANKS[idx + 1], threshold: t[idx + 1] };
  }

  async getAllMuscleRanks(): Promise<MuscleRankInfo[]> {
    const CATEGORIES = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core'] as const;

    try {
      const db = this.dbService.getDb();

      // Single query fetches all categories at once — previously 6 separate queries.
      const res = await db.query(
        `SELECT e.category, sl.weight, sl.reps
         FROM set_logs sl
         JOIN exercises e ON sl.exercise_id = e.id
         WHERE e.category IN ('Chest','Back','Legs','Shoulders','Arms','Core')
           AND sl.is_completed = 1
           AND sl.weight > 0
           AND sl.reps > 0`
      );

      // Group rows by category and compute best estimated 1RM per category in JS
      const best1RMMap: Record<string, number> = {};
      for (const row of (res.values ?? [])) {
        const e1rm = this.estimate1RM(row.weight, row.reps);
        if (e1rm > (best1RMMap[row.category] ?? 0)) {
          best1RMMap[row.category] = e1rm;
        }
      }

      return CATEGORIES.map(category => {
        const best1RM = best1RMMap[category] ?? 0;
        const rank = this.getRankFrom1RM(category, best1RM);
        const { nextRank, threshold } = this.getNextThreshold(category, rank);
        return { category, rank, estimated1RM: best1RM, nextRank, nextThreshold: threshold };
      });

    } catch (e) {
      console.error('[MuscleRank] getAllMuscleRanks failed:', e);
      return (['Chest','Back','Legs','Shoulders','Arms','Core'] as const).map(c => ({
        category: c, rank: 'F' as MuscleRank, estimated1RM: 0, nextRank: 'E' as MuscleRank, nextThreshold: 10
      }));
    }
  }

  /** Returns map of category → rank. Uses 30-second cache to avoid redundant queries on every set save. */
  async getMuscleRankMap(): Promise<Record<string, MuscleRank>> {
    const now = Date.now();
    if (this._cache && (now - this._cacheTime) < this.CACHE_TTL_MS) {
      return this._cache;
    }
    const ranks = await this.getAllMuscleRanks();
    this._cache = {};
    for (const r of ranks) this._cache[r.category] = r.rank;
    this._cacheTime = now;
    return this._cache;
  }

  /** Invalidate cache — call after saving a set so next checkAll() reads fresh data */
  invalidateCache() {
    this._cache = null;
  }
}
