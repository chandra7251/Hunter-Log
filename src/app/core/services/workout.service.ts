import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { DatabaseService } from './database.service';
import { ExerciseService } from './exercise.service';
import { AchievementService } from './achievement.service';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

export interface WorkoutSession {
  id: number;
  name: string;
  start_time: string;
  end_time: string | null;
  total_volume: number;
}

export interface SetLog {
  id: number;
  session_id: number;
  exercise_id: number;
  set_index: number;
  weight: number;
  reps: number;
  is_completed: number;
}

@Injectable({
  providedIn: 'root'
})
export class WorkoutService {
  private currentSession = new BehaviorSubject<WorkoutSession | null>(null);
  public currentSession$ = this.currentSession.asObservable();

  private activeSets = new BehaviorSubject<SetLog[]>([]);
  public activeSets$ = this.activeSets.asObservable();

  private currentRestTime = new BehaviorSubject<number>(0);
  public currentRestTime$ = this.currentRestTime.asObservable();
  
  private timerInterval: any;
  private targetEndTime: number = 0;

  constructor(
    private dbService: DatabaseService,
    private exerciseService: ExerciseService,
    private achievementService: AchievementService
  ) {}

  startRestTimer(seconds: number = 90) {
    this.clearTimer();
    this.targetEndTime = Date.now() + (seconds * 1000);
    this.currentRestTime.next(seconds);
    
    this.timerInterval = setInterval(() => {
      const remainingMs = this.targetEndTime - Date.now();
      const remainingSeconds = Math.ceil(remainingMs / 1000);
      
      if (remainingSeconds <= 0) {
        this.clearTimer();
        this.currentRestTime.next(0);
        // Getaran saat waktu istirahat habis
        try {
          Haptics.impact({ style: ImpactStyle.Heavy });
          Haptics.vibrate();
        } catch(e) {
          console.warn('Haptics not supported in this environment');
        }
      } else {
        this.currentRestTime.next(remainingSeconds);
      }
    }, 1000);
  }

  addRestTime(seconds: number) {
    if (this.currentRestTime.value > 0) {
      this.targetEndTime += (seconds * 1000);
      const remainingMs = this.targetEndTime - Date.now();
      this.currentRestTime.next(Math.ceil(remainingMs / 1000));
    }
  }

  clearTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    this.currentRestTime.next(0);
  }

  async startSession(name: string) {
    const db = this.dbService.getDb();
    const startTime = new Date().toISOString();
    const result = await db.run(
      'INSERT INTO workout_sessions (name, start_time, total_volume) VALUES (?, ?, 0)',
      [name, startTime]
    );

    // Ambil ID sesi yang baru saja dibuat
    let sessionId: number = result.changes?.lastId ?? 0;
    if (!sessionId) {
      const rowRes = await db.query('SELECT last_insert_rowid() as id');
      sessionId = rowRes.values?.[0]?.id ?? 0;
    }

    if (sessionId > 0) {
      const session: WorkoutSession = {
        id: sessionId,
        name,
        start_time: startTime,
        end_time: null,
        total_volume: 0
      };
      this.currentSession.next(session);
      this.activeSets.next([]);
      return session;
    }
    throw new Error('Failed to start session — no lastId returned');
  }

  async logSet(exerciseId: number, setIndex: number, weight: number, reps: number) {
    const session = this.currentSession.value;
    if (!session) throw new Error('No active session');

    const db = this.dbService.getDb();
    
    // Begin Transaction conceptually (SQLite capacitor plugin handles run individually, but for atomicity we can use execute/transaction if complex)
    // Here we will use separate runs for simplicity but they represent a logical transaction
    
    const insertResult = await db.run(
      'INSERT INTO set_logs (session_id, exercise_id, set_index, weight, reps, is_completed) VALUES (?, ?, ?, ?, ?, 1)',
      [session.id, exerciseId, setIndex, weight, reps]
    );

    if (insertResult.changes && insertResult.changes.lastId) {
      const newSet: SetLog = {
        id: insertResult.changes.lastId,
        session_id: session.id,
        exercise_id: exerciseId,
        set_index: setIndex,
        weight,
        reps,
        is_completed: 1
      };
      
      // Perbarui state lokal
      const sets = this.activeSets.value;
      this.activeSets.next([...sets, newSet]);

      // Update data berat dan repetisi terakhir pada latihan

      // Cek dan perbarui data latihan serta rekor pribadi (PR)
      await this.exerciseService.updateLastSetAndPR(exerciseId, weight, reps);

      // Update total volume sesi
      const setVolume = weight * reps;
      const newVolume = session.total_volume + setVolume;
      await db.run(
        'UPDATE workout_sessions SET total_volume = ? WHERE id = ?',
        [newVolume, session.id]
      );
      this.currentSession.next({ ...session, total_volume: newVolume });

      // Jalankan timer istirahat
      this.startRestTimer(90);

      return newSet;
    }
    throw new Error('Failed to log set');
  }

  async getSessionSets(sessionId: number): Promise<SetLog[]> {
    const db = this.dbService.getDb();
    const result = await db.query('SELECT * FROM set_logs WHERE session_id = ? ORDER BY id ASC', [sessionId]);
    return (result.values || []) as SetLog[];
  }

  async endSession() {
    const session = this.currentSession.value;
    if (!session) return;

    this.clearTimer();

    const db = this.dbService.getDb();
    const endTime = new Date().toISOString();
    await db.run(
      'UPDATE workout_sessions SET end_time = ? WHERE id = ?',
      [endTime, session.id]
    );

    const sessionVolume = session.total_volume;
    this.currentSession.next(null);
    this.activeSets.next([]);

    // Check achievements after session ends
    try {
      await this.achievementService.checkAll(sessionVolume);
    } catch (e) {
      console.warn('Achievement check failed', e);
    }

    // Refresh data latihan agar UI diperbarui
  }

  async getRecentSessions(limit: number = 10): Promise<WorkoutSession[]> {
    try {
      const db = this.dbService.getDb();
      const result = await db.query('SELECT * FROM workout_sessions ORDER BY start_time DESC LIMIT ?', [limit]);
      return (result.values || []) as WorkoutSession[];
    } catch (e) {
      return [];
    }
  }
}
