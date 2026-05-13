import { Injectable } from '@angular/core';
import { BehaviorSubject, from, Observable } from 'rxjs';
import { DatabaseService } from './database.service';
import { filter, switchMap } from 'rxjs/operators';

export interface Exercise {
  id: number;
  name: string;
  category: string;
  equipment: string;
  is_custom: number;
  pr_weight: number;
  pr_reps: number;       // Sprint 2: reps at the time of PR
  last_weight: number;
  last_reps: number;
}

@Injectable({
  providedIn: 'root'
})
export class ExerciseService {
  private exercises = new BehaviorSubject<Exercise[]>([]);
  public exercises$ = this.exercises.asObservable();

  constructor(private dbService: DatabaseService) {
    // When DB is ready, load exercises
    this.dbService.isReady$.pipe(
      filter(isReady => isReady),
      switchMap(() => from(this.loadExercises()))
    ).subscribe();
  }

  async loadExercises() {
    try {
      const db = this.dbService.getDb();
      const result = await db.query('SELECT * FROM exercises ORDER BY name ASC');
      if (result.values) {
        this.exercises.next(result.values as Exercise[]);
      }
    } catch (e) {
      console.warn('Could not load exercises (DB not available):', e);
      this.exercises.next([]);
    }
  }



  /**
   * Sprint 2 — PR System Upgrade.
   * Updates pr_weight + pr_reps, then logs to pr_history.
   * Called from WorkoutService.logSet() after every set.
   */
  /**
   * Updates last_weight, last_reps, and — if this weight beats the PR — pr_weight,
   * pr_reps, and logs to pr_history in a single call.
   * Returns true if a new PR was set.
   */
  async updateLastSetAndPR(
    exerciseId: number,
    newWeight: number,
    newReps: number
  ): Promise<boolean> {
    const db = this.dbService.getDb();

    const res = await db.query(
      'SELECT pr_weight, name FROM exercises WHERE id = ?',
      [exerciseId]
    );
    if (!res.values || res.values.length === 0) return false;

    const current = res.values[0];
    const isNewPR = newWeight > current.pr_weight;

    // Always update last_weight / last_reps
    if (isNewPR) {
      await db.run(
        'UPDATE exercises SET last_weight = ?, last_reps = ?, pr_weight = ?, pr_reps = ? WHERE id = ?',
        [newWeight, newReps, newWeight, newReps, exerciseId]
      );
      await db.run(
        `INSERT INTO pr_history (exercise_id, exercise_name, weight, reps, achieved_at)
         VALUES (?, ?, ?, ?, ?)`,
        [exerciseId, current.name, newWeight, newReps, new Date().toISOString()]
      );
    } else {
      await db.run(
        'UPDATE exercises SET last_weight = ?, last_reps = ? WHERE id = ?',
        [newWeight, newReps, exerciseId]
      );
    }

    await this.loadExercises(); // refresh BehaviorSubject
    return isNewPR;
  }


}
