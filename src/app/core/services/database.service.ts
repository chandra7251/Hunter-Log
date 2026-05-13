import { Injectable, NgZone } from '@angular/core';
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Platform } from '@ionic/angular';
import { BehaviorSubject } from 'rxjs';
import { SCHEMA_STATEMENTS, INITIAL_EXERCISES } from '../database/schema';

const DB_NAME = 'kinetic_db';

@Injectable({
  providedIn: 'root'
})
export class DatabaseService {
  private sqlite: SQLiteConnection = new SQLiteConnection(CapacitorSQLite);
  private db!: SQLiteDBConnection;
  private isReady = new BehaviorSubject<boolean>(false);
  public isReady$ = this.isReady.asObservable();

  constructor(private platform: Platform, private zone: NgZone) {}

  async initializeDatabase() {
    try {
      await this.platform.ready();
      console.log('[DB] Platform ready, platforms:', this.platform.platforms().join(','));

      // ── v8 required: check consistency before any connection operation ────
      // This prevents "connection already exists" errors on Android when the
      // app is resumed from background.
      try {
        const consistency = await this.sqlite.checkConnectionsConsistency();
        console.log('[DB] Connections consistency:', consistency.result);
      } catch (ce) {
        console.warn('[DB] checkConnectionsConsistency unavailable (web?):', ce);
      }

      // ── Connection management ─────────────────────────────────────────────
      const isConn = (await this.sqlite.isConnection(DB_NAME, false)).result;
      if (isConn) {
        console.log('[DB] Re-using existing connection');
        this.db = await this.sqlite.retrieveConnection(DB_NAME, false);
      } else {
        console.log('[DB] Creating new connection');
        this.db = await this.sqlite.createConnection(
          DB_NAME,
          false,
          'no-encryption',
          1,
          false
        );
      }

      await this.db.open();
      console.log('[DB] Connection opened successfully');

      // ── Schema creation: one statement at a time, no wrapping transaction ─
      for (let i = 0; i < SCHEMA_STATEMENTS.length; i++) {
        try {
          await this.db.execute(SCHEMA_STATEMENTS[i], false);
          console.log(`[DB] Schema ${i + 1}/${SCHEMA_STATEMENTS.length} OK`);
        } catch (schemaErr: any) {
          // IF NOT EXISTS protects us; log and continue
          console.error(`[DB] Schema ${i + 1} error (non-fatal):`, schemaErr?.message ?? schemaErr);
        }
      }

      // ── Migrations: fix set_logs if it still has the old NOT NULL session_id ─
      await this.runMigrations();

      // ── Seed exercises ────────────────────────────────────────────────────
      await this.seedExercisesIfEmpty();

      this.zone.run(() => {
        this.isReady.next(true);
      });
      console.log('[DB] Ready');
    } catch (e: any) {
      console.error('[DB] INIT FAILED:', e?.message ?? JSON.stringify(e));
      console.error('[DB] Stack:', e?.stack);
      this.zone.run(() => {
        this.isReady.next(true);
      });
    }
  }

  /**
   * Seeds default exercises using db.run() inside an explicit transaction.
   * This is the most reliable seeding approach for Android with
   * @capacitor-community/sqlite v8.
   *
   * Falls back to per-row INSERT OR IGNORE (no transaction) if the
   * transaction API fails.
   */
  private async seedExercisesIfEmpty() {
    // Check current count
    let count = 0;
    try {
      const res = await this.db.query('SELECT COUNT(id) as cnt FROM exercises');
      count = res.values?.[0]?.cnt ?? res.values?.[0]?.count ?? 0;
      console.log(`[DB] exercises count before seed = ${count}`);
    } catch (qe: any) {
      console.error('[DB] Cannot query exercise count:', qe?.message);
      return;
    }

    if (count > 0) {
      console.log('[DB] Exercises already seeded, skipping');
      return;
    }

    console.log(`[DB] Seeding ${INITIAL_EXERCISES.length} exercises...`);

    // Strategy 1: explicit BEGIN/COMMIT with db.run() per row
    let seeded = false;
    try {
      await this.db.beginTransaction();
      console.log('[DB] Transaction started');

      for (const ex of INITIAL_EXERCISES) {
        await this.db.run(
          `INSERT INTO exercises (name, category, equipment, is_custom) VALUES (?, ?, ?, 0)`,
          [ex.name, ex.category, ex.equipment],
          false  // transaction already open — do NOT auto-wrap
        );
      }

      await this.db.commitTransaction();
      console.log('[DB] Transaction committed');
      seeded = true;
      console.log('[DB] Seeded via beginTransaction / run / commitTransaction');
    } catch (txErr: any) {
      console.error('[DB] Transaction seed FAILED:', txErr?.message);
      try {
        await this.db.rollbackTransaction();
        console.log('[DB] Transaction rolled back');
      } catch (_) { /* ignore rollback error */ }
    }

    // Strategy 2: per-row INSERT OR IGNORE without transaction (fallback)
    if (!seeded) {
      console.log('[DB] Falling back to per-row INSERT OR IGNORE...');
      let insertedCount = 0;
      for (const ex of INITIAL_EXERCISES) {
        try {
          await this.db.run(
            `INSERT OR IGNORE INTO exercises (name, category, equipment, is_custom) VALUES (?, ?, ?, 0)`,
            [ex.name, ex.category, ex.equipment]
          );
          insertedCount++;
        } catch (rowErr: any) {
          console.warn(`[DB] Row insert failed for "${ex.name}":`, rowErr?.message);
        }
      }
      console.log(`[DB] Fallback inserted ${insertedCount}/${INITIAL_EXERCISES.length} rows`);
      seeded = insertedCount > 0;
    }

    // Verify final count
    try {
      const verRes = await this.db.query('SELECT COUNT(id) as cnt FROM exercises');
      const finalCount = verRes.values?.[0]?.cnt ?? 0;
      console.log(`[DB] exercises count after seed = ${finalCount}`);
      if (finalCount === 0) {
        console.error('[DB] SEEDING PRODUCED 0 ROWS — exercises will be empty!');
      }
    } catch (ve: any) {
      console.warn('[DB] Could not verify seed count:', ve?.message);
    }
  }

  /**
   * Runs schema migrations for existing databases.
   * Migration 1: session_id NOT NULL → nullable (allows quick-log without session)
   * Migration 2: add logged_at column (needed for streak/stats)
   */
  private async runMigrations() {
    try {
      // Read current table schema
      let tableRes = await this.db.query(
        `SELECT sql FROM sqlite_master WHERE type='table' AND name='set_logs'`
      );
      let tableSql: string = tableRes.values?.[0]?.sql ?? '';

      // ─── Migration 1: recreate table so session_id is nullable ───────────
      if (tableSql.includes('session_id INTEGER NOT NULL')) {
        console.log('[DB] Migration 1: recreating set_logs (nullable session_id + logged_at)');
        await this.db.execute(`
          CREATE TABLE IF NOT EXISTS set_logs_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id INTEGER,
            exercise_id INTEGER NOT NULL,
            set_index INTEGER NOT NULL,
            weight REAL NOT NULL,
            reps INTEGER NOT NULL,
            is_completed INTEGER DEFAULT 0,
            logged_at TEXT,
            FOREIGN KEY(exercise_id) REFERENCES exercises(id)
          )
        `, false);
        // Preserve existing data (logged_at will be NULL for old rows — acceptable)
        await this.db.execute(
          `INSERT OR IGNORE INTO set_logs_new (id, session_id, exercise_id, set_index, weight, reps, is_completed)
           SELECT id, session_id, exercise_id, set_index, weight, reps, is_completed FROM set_logs`,
          false
        );
        await this.db.execute(`DROP TABLE IF EXISTS set_logs`, false);
        await this.db.execute(`ALTER TABLE set_logs_new RENAME TO set_logs`, false);
        console.log('[DB] Migration 1: done');
        // Re-read sql after recreation
        tableRes = await this.db.query(
          `SELECT sql FROM sqlite_master WHERE type='table' AND name='set_logs'`
        );
        tableSql = tableRes.values?.[0]?.sql ?? '';
      }

      // ─── Migration 2: add logged_at column if missing ───────────────────
      if (!tableSql.includes('logged_at')) {
        try {
          await this.db.execute(`ALTER TABLE set_logs ADD COLUMN logged_at TEXT`, false);
          console.log('[DB] Migration 2: logged_at column added');
        } catch (altErr: any) {
          console.warn('[DB] Migration 2 (logged_at) failed:', altErr?.message);
        }
      } else {
        console.log('[DB] Migrations: schema up to date');
      }
    } catch (migErr: any) {
      console.error('[DB] Migration failed (non-fatal):', migErr?.message ?? migErr);
    }
  }

  // Returns the raw database connection (throws if not yet initialized)
  getDb(): SQLiteDBConnection {
    if (!this.db) {
      throw new Error('Database is not initialized yet');
    }
    return this.db;
  }

  /**
   * Calculates workout streak using set_logs.logged_at (quick-log)
   * UNION workout_sessions.start_time (legacy session data).
   * Returns number of consecutive days with at least one completed set up to today.
   */
  async calculateStreak(): Promise<number> {
    if (!this.db) return 0;
    try {
      // Combine days from both quick-log and session-based data
      const res = await this.db.query(`
        SELECT day FROM (
          SELECT substr(logged_at, 1, 10) as day
          FROM set_logs
          WHERE logged_at IS NOT NULL AND is_completed = 1
          UNION
          SELECT date(start_time) as day
          FROM workout_sessions
          WHERE start_time IS NOT NULL
        )
        GROUP BY day
        ORDER BY day DESC
      `);
      if (!res.values || res.values.length === 0) return 0;

      const days: string[] = res.values.map((r: any) => r.day).filter(Boolean);
      let streak = 0;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let cursor = today;

      for (let i = 0; i < days.length; i++) {
        const dayDate = new Date(days[i] + 'T00:00:00');
        const diffDays = Math.round(
          (cursor.getTime() - dayDate.getTime()) / (1000 * 60 * 60 * 24)
        );
        if (i === 0 && diffDays > 1) break;   // missed yesterday → no streak
        if (diffDays === 0 || diffDays === 1) {
          streak++;
          cursor = dayDate;
        } else {
          break;
        }
      }
      return streak;
    } catch (e) {
      console.error('Failed to calculate streak', e);
      return 0;
    }
  }

  /**
   * Returns the most recently achieved PR from pr_history.
   * Uses pr_history directly — safe for quick-log (no session required).
   */
  async getLatestPR(): Promise<{ name: string, weight: number } | null> {
    if (!this.db) return null;
    try {
      const res = await this.db.query(`
        SELECT exercise_name AS name, weight
        FROM pr_history
        ORDER BY achieved_at DESC
        LIMIT 1
      `);
      if (res.values && res.values.length > 0) {
        return { name: res.values[0].name, weight: res.values[0].weight };
      }
      return null;
    } catch (e) {
      console.error('Failed to fetch latest PR', e);
      return null;
    }
  }

  async getLatestWeight(): Promise<number | null> {
    if (!this.db) return null;
    try {
      const res = await this.db.query('SELECT weight FROM body_stats ORDER BY date DESC LIMIT 1');
      if (res.values && res.values.length > 0) {
        return res.values[0].weight;
      }
      return null;
    } catch (e) {
      console.error('Failed to fetch latest weight', e);
      return null;
    }
  }

  /**
   * Total distinct training days across all quick-logs and sessions.
   */
  async getWorkoutCount(): Promise<number> {
    if (!this.db) return 0;
    try {
      const res = await this.db.query(`
        SELECT COUNT(*) as count FROM (
          SELECT substr(logged_at, 1, 10) as day
          FROM set_logs
          WHERE logged_at IS NOT NULL AND is_completed = 1
          UNION
          SELECT date(start_time) as day
          FROM workout_sessions
          WHERE start_time IS NOT NULL
        )
      `);
      return res.values?.[0]?.count ?? 0;
    } catch (e) {
      return 0;
    }
  }

  /**
   * Total volume (weight × reps) from all quick-log set_logs.
   */
  async getTotalVolume(): Promise<number> {
    if (!this.db) return 0;
    try {
      const res = await this.db.query(`
        SELECT COALESCE(SUM(weight * reps), 0) as total
        FROM set_logs
        WHERE is_completed = 1
      `);
      return Math.round(res.values?.[0]?.total ?? 0);
    } catch (e) {
      return 0;
    }
  }

  async getPRCount(): Promise<number> {
    if (!this.db) return 0;
    try {
      const res = await this.db.query('SELECT COUNT(id) as count FROM exercises WHERE pr_weight > 0');
      return res.values?.[0]?.count ?? res.values?.[0]?.cnt ?? 0;
    } catch (e) {
      return 0;
    }
  }

  /**
   * Total distinct training days (same as getWorkoutCount).
   */
  async getDaysActive(): Promise<number> {
    return this.getWorkoutCount();
  }

  /**
   * Daily volume trend from set_logs for the dashboard chart.
   * Returns [{day: 'YYYY-MM-DD', volume: number}] sorted ascending.
   */
  async getDailyVolumeTrend(
    days: number = 14
  ): Promise<{ day: string; volume: number }[]> {
    if (!this.db) return [];
    try {
      const res = await this.db.query(
        `SELECT substr(logged_at, 1, 10) as day, ROUND(SUM(weight * reps)) as volume
         FROM set_logs
         WHERE logged_at IS NOT NULL
           AND is_completed = 1
           AND logged_at >= datetime('now', ?)
         GROUP BY day
         ORDER BY day ASC`,
        [`-${days} days`]
      );
      return (res.values || []) as { day: string; volume: number }[];
    } catch (e) {
      console.error('getDailyVolumeTrend failed', e);
      return [];
    }
  }

  /**
   * Recent daily activity for the dashboard feed.
   * Returns the last N distinct training days from set_logs.
   */
  async getRecentActivity(limit: number = 7): Promise<{
    day: string;
    exerciseNames: string;
    totalVolume: number;
    setCount: number;
  }[]> {
    if (!this.db) return [];
    try {
      // Step 1: get distinct training days
      const daysRes = await this.db.query(
        `SELECT substr(logged_at, 1, 10) as day
         FROM set_logs
         WHERE logged_at IS NOT NULL AND is_completed = 1
         GROUP BY day ORDER BY day DESC LIMIT ?`,
        [limit]
      );
      if (!daysRes.values || daysRes.values.length === 0) return [];

      const result = [];
      for (const { day } of daysRes.values) {
        // Per-day: volume, set count, distinct exercise names
        const statsRes = await this.db.query(
          `SELECT ROUND(SUM(sl.weight * sl.reps)) as vol, COUNT(sl.id) as sets
           FROM set_logs sl
           WHERE substr(sl.logged_at, 1, 10) = ? AND sl.is_completed = 1`,
          [day]
        );
        const namesRes = await this.db.query(
          `SELECT DISTINCT e.name
           FROM set_logs sl JOIN exercises e ON sl.exercise_id = e.id
           WHERE substr(sl.logged_at, 1, 10) = ? AND sl.is_completed = 1
           LIMIT 4`,
          [day]
        );
        const names = (namesRes.values || []).map((r: any) => r.name).join(', ');
        result.push({
          day,
          exerciseNames: names || 'Latihan',
          totalVolume:   statsRes.values?.[0]?.vol  ?? 0,
          setCount:      statsRes.values?.[0]?.sets ?? 0,
        });
      }
      return result;
    } catch (e) {
      console.error('getRecentActivity failed', e);
      return [];
    }
  }

  async getWeeklyVolumeTrend(
    weeks: number = 8
  ): Promise<{ week_label: string; total_volume: number }[]> {
    if (!this.db) return [];
    try {
      const res = await this.db.query(
        `SELECT
           strftime('%Y-W%W', start_time) AS week_label,
           SUM(total_volume)              AS total_volume
         FROM workout_sessions
         WHERE end_time IS NOT NULL
           AND start_time >= datetime('now', ?)
         GROUP BY week_label
         ORDER BY week_label ASC`,
        [`-${weeks} weeks`]
      );
      return (res.values || []) as { week_label: string; total_volume: number }[];
    } catch (e) {
      console.error('getWeeklyVolumeTrend failed', e);
      return [];
    }
  }

  async getBodyStatsTrend(
    days: number = 56
  ): Promise<{ date: string; weight: number }[]> {
    if (!this.db) return [];
    try {
      const res = await this.db.query(
        `SELECT date, weight
         FROM body_stats
         WHERE date >= datetime('now', ?)
         ORDER BY date ASC`,
        [`-${days} days`]
      );
      return (res.values || []) as { date: string; weight: number }[];
    } catch (e) {
      console.error('getBodyStatsTrend failed', e);
      return [];
    }
  }

  async getLastSessionSetsForExercise(
    exerciseId: number
  ): Promise<{ set_index: number; weight: number; reps: number }[]> {
    if (!this.db) return [];
    try {
      const sessionRes = await this.db.query(
        `SELECT sl.session_id
         FROM set_logs sl
         JOIN workout_sessions ws ON sl.session_id = ws.id
         WHERE sl.exercise_id = ? AND ws.end_time IS NOT NULL
         ORDER BY ws.end_time DESC
         LIMIT 1`,
        [exerciseId]
      );
      if (!sessionRes.values || sessionRes.values.length === 0) return [];

      const lastSessionId = sessionRes.values[0].session_id;

      const setsRes = await this.db.query(
        `SELECT set_index, weight, reps
         FROM set_logs
         WHERE session_id = ? AND exercise_id = ?
         ORDER BY set_index ASC`,
        [lastSessionId, exerciseId]
      );
      return (setsRes.values || []) as { set_index: number; weight: number; reps: number }[];
    } catch (e) {
      console.error('getLastSessionSetsForExercise failed', e);
      return [];
    }
  }

  // ── Import Data ────────────────────────────────────────────────────────
  async importDatabase(exportData: any): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    // ── Type-safe sanitization helpers ──────────────────────────────────────
    const safeStr = (v: any, maxLen = 1000): string => {
      if (v === null || v === undefined) return '';
      const s = String(v).substring(0, maxLen);
      return s;
    };
    const safeNum = (v: any, min = 0, max = 999999): number => {
      const n = parseFloat(v);
      if (!isFinite(n)) return 0;
      return Math.min(max, Math.max(min, n));
    };
    const safeInt = (v: any, min = 0, max = 999999): number => {
      return Math.round(safeNum(v, min, max));
    };
    const safeDate = (v: any): string | null => {
      if (!v) return null;
      const d = new Date(String(v));
      // Reject obviously invalid dates
      if (isNaN(d.getTime()) || d.getFullYear() < 2000 || d.getFullYear() > 2100) return null;
      return d.toISOString();
    };

    // ── Validate top-level structure ─────────────────────────────────────────
    const { data } = exportData;
    if (!data || typeof data !== 'object') {
      throw new Error('File backup tidak valid: struktur data tidak ditemukan.');
    }

    // ── Wrap entire import in an ATOMIC transaction ──────────────────────────
    // If ANYTHING fails, old data is fully restored via rollback.
    try {
      await this.db.beginTransaction();

      // 1. Delete existing data (inside transaction)
      await this.db.execute('DELETE FROM set_logs', false);
      await this.db.execute('DELETE FROM workout_sessions', false);
      await this.db.execute('DELETE FROM body_stats', false);
      await this.db.execute('DELETE FROM user_achievements', false);
      await this.db.execute('DELETE FROM user_settings', false);
      await this.db.execute('DELETE FROM exercises', false);

      // 2. Insert exercises (with field-level validation)
      if (Array.isArray(data.exercises)) {
        for (const ex of data.exercises) {
          if (!ex.name || typeof ex.name !== 'string') continue; // skip invalid rows
          await this.db.run(
            `INSERT OR IGNORE INTO exercises
               (id, name, category, equipment, is_custom, pr_weight, pr_reps, last_weight, last_reps)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              safeInt(ex.id, 1),
              safeStr(ex.name, 200),
              safeStr(ex.category || ex.muscle_group || '', 100),
              safeStr(ex.equipment, 100),
              ex.is_custom ? 1 : 0,
              safeNum(ex.pr_weight),
              safeInt(ex.pr_reps),
              safeNum(ex.last_weight),
              safeInt(ex.last_reps),
            ],
            false
          );
        }
      }

      // 3. Insert user_settings (skip photo to avoid DB bloat; re-read from app)
      if (Array.isArray(data.settings)) {
        for (const st of data.settings) {
          if (!st.setting_key && !st.key) continue;
          const key = safeStr(st.setting_key || st.key, 100);
          // Skip profile_photo — it is large base64 and managed separately
          if (key === 'profile_photo') continue;
          const value = safeStr(st.setting_value ?? st.value, 5000);
          await this.db.run(
            `INSERT OR REPLACE INTO user_settings (setting_key, setting_value) VALUES (?, ?)`,
            [key, value],
            false
          );
        }
      }

      // 4. Insert workout_sessions
      if (Array.isArray(data.workoutSessions)) {
        for (const ws of data.workoutSessions) {
          const startTime = safeDate(ws.start_time);
          if (!startTime) continue; // skip rows with invalid date
          await this.db.run(
            `INSERT OR IGNORE INTO workout_sessions (id, name, start_time, end_time, total_volume)
             VALUES (?, ?, ?, ?, ?)`,
            [
              safeInt(ws.id, 1),
              safeStr(ws.name || 'Workout', 200),
              startTime,
              safeDate(ws.end_time),
              safeNum(ws.total_volume),
            ],
            false
          );
        }
      }

      // 5. Insert set_logs
      if (Array.isArray(data.setLogs)) {
        for (const sl of data.setLogs) {
          await this.db.run(
            `INSERT OR IGNORE INTO set_logs
               (id, session_id, exercise_id, set_index, weight, reps, is_completed, logged_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              safeInt(sl.id, 1),
              sl.session_id ? safeInt(sl.session_id, 1) : null,
              safeInt(sl.exercise_id, 1),
              safeInt(sl.set_index, 0, 100),
              safeNum(sl.weight, 0, 9999),
              safeInt(sl.reps, 0, 9999),
              sl.is_completed ? 1 : 0,
              safeDate(sl.logged_at),
            ],
            false
          );
        }
      }

      // 6. Insert body_stats
      if (Array.isArray(data.bodyStats)) {
        for (const bs of data.bodyStats) {
          const date = safeDate(bs.date);
          if (!date) continue;
          const weight = safeNum(bs.weight, 1, 999);
          if (weight === 0) continue; // skip zero-weight rows
          await this.db.run(
            `INSERT OR IGNORE INTO body_stats (id, date, weight, note) VALUES (?, ?, ?, ?)`,
            [safeInt(bs.id, 1), date, weight, safeStr(bs.note, 500)],
            false
          );
        }
      }

      // 7. Insert user_achievements
      if (Array.isArray(data.achievements)) {
        for (const ach of data.achievements) {
          if (!ach.achievement_id) continue;
          const unlockedAt = safeDate(ach.unlocked_at) ?? new Date().toISOString();
          await this.db.run(
            `INSERT OR IGNORE INTO user_achievements (achievement_id, unlocked_at) VALUES (?, ?)`,
            [safeStr(ach.achievement_id, 100), unlockedAt],
            false
          );
        }
      }

      // ── All inserts succeeded — commit ──────────────────────────────────
      await this.db.commitTransaction();
      console.log('[DB] Import completed successfully');

    } catch (e: any) {
      // ── Any error — rollback to preserve old data ───────────────────────
      console.error('[DB] Import failed, rolling back:', e?.message ?? e);
      try { await this.db.rollbackTransaction(); } catch (_) {}
      throw new Error(`Import gagal: ${e?.message ?? 'Unknown error'}. Data kamu tetap aman.`);
    }
  }
}
