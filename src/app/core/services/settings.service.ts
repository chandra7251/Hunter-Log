import { Injectable } from '@angular/core';
import { DatabaseService } from './database.service';

// ── Shared types — import these instead of redefining per-component ──────────
export type GoalType = 'bulking' | 'cutting' | 'recomposition';

/**
 * Calculates goal progress percentage (0-100).
 * Shared utility used by Dashboard and Body Progress pages.
 */
export function calcGoalProgress(
  goalType: GoalType,
  currentWeight: number,
  startWeight: number,
  targetWeight: number
): number {
  if (goalType === 'recomposition') return 0;
  let pct = 0;
  if (goalType === 'bulking') {
    pct = ((currentWeight - startWeight) / (targetWeight - startWeight)) * 100;
  } else {
    pct = ((startWeight - currentWeight) / (startWeight - targetWeight)) * 100;
  }
  return Math.min(100, Math.max(0, pct));
}

@Injectable({
  providedIn: 'root'
})
export class SettingsService {

  constructor(private dbService: DatabaseService) {}

  async getSetting(key: string, defaultValue: string = ''): Promise<string> {
    const db = this.dbService.getDb();
    if (!db) return defaultValue;
    try {
      const res = await db.query('SELECT setting_value FROM user_settings WHERE setting_key = ?', [key]);
      if (res.values && res.values.length > 0) {
        return res.values[0].setting_value;
      }
      return defaultValue;
    } catch (e) {
      console.error(`Failed to fetch setting ${key}`, e);
      return defaultValue;
    }
  }

  async setSetting(key: string, value: string): Promise<void> {
    const db = this.dbService.getDb();
    if (!db) return;
    try {
      // Check if it exists
      const res = await db.query('SELECT setting_key FROM user_settings WHERE setting_key = ?', [key]);
      if (res.values && res.values.length > 0) {
        await db.run('UPDATE user_settings SET setting_value = ? WHERE setting_key = ?', [value, key]);
      } else {
        await db.run('INSERT INTO user_settings (setting_key, setting_value) VALUES (?, ?)', [key, value]);
      }
    } catch (e) {
      console.error(`Failed to save setting ${key}`, e);
    }
  }
}
