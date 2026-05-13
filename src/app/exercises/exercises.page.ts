import { Component, OnInit, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { ExerciseService, Exercise } from '../core/services/exercise.service';
import { DatabaseService } from '../core/services/database.service';
import { AchievementService } from '../core/services/achievement.service';
import { MuscleRankService } from '../core/services/muscle-rank.service';
import { ToastController, NavController } from '@ionic/angular';

@Component({
  selector: 'app-exercises',
  templateUrl: 'exercises.page.html',
  styleUrls: ['exercises.page.scss'],
  standalone: false
})
export class ExercisesPage implements OnInit {
  categories = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core'];
  selectedCategory = 'Chest';
  searchQuery = '';
  exercises: Exercise[] = [];
  private allExercises: Exercise[] = [];

  // State untuk modal input latihan
  showLogModal  = false;
  modalExercise: Exercise | null = null;
  currentWeight = 20;
  currentReps   = 10;
  currentSets   = 3;
  isSaving      = false;

  constructor(
    private exerciseService: ExerciseService,
    private dbService: DatabaseService,
    private achievementService: AchievementService,
    private muscleRankService: MuscleRankService,
    private toastCtrl: ToastController,
    private navCtrl: NavController,
    private router: Router,
    private zone: NgZone
  ) {}

  ngOnInit() {
    this.exerciseService.exercises$.subscribe(all => {
      this.zone.run(() => {
        this.allExercises = all;
        this.applyFilter();
      });
    });
  }

  ionViewWillEnter() {
    this.zone.run(() => this.applyFilter());
  }

  selectCategory(cat: string) {
    this.zone.run(() => {
      this.selectedCategory = cat;
      this.searchQuery = '';
      this.applyFilter();
    });
  }

  onSearchChange(event: any) {
    this.zone.run(() => {
      this.searchQuery = event?.detail?.value ?? '';
      this.applyFilter();
    });
  }

  private applyFilter() {
    this.exercises = this.searchQuery.trim()
      ? this.allExercises.filter(e => e.name.toLowerCase().includes(this.searchQuery.toLowerCase()))
      : this.allExercises.filter(e => e.category === this.selectedCategory);
  }

  // Fungsi Modal
  openLogModal(exercise: Exercise) {
    this.zone.run(() => {
      this.modalExercise = exercise;
      this.currentWeight = exercise.last_weight > 0 ? exercise.last_weight : 20;
      this.currentReps   = exercise.last_reps   > 0 ? exercise.last_reps   : 10;
      this.currentSets   = 3;
      this.showLogModal  = true;
    });
  }

  closeLogModal() {
    this.zone.run(() => {
      this.showLogModal  = false;
      this.modalExercise = null;
    });
  }

  adjustWeight(amount: number) {
    this.currentWeight = Math.max(0, Math.round((this.currentWeight + amount) * 100) / 100);
  }
  adjustReps(delta: number) { this.currentReps = Math.max(1, this.currentReps + delta); }
  adjustSets(delta: number) { this.currentSets = Math.max(1, Math.min(10, this.currentSets + delta)); }

  // Simpan data set ke database
  async saveSet() {
    if (!this.modalExercise || this.isSaving) return;
    this.isSaving = true;

    const ex      = this.modalExercise;
    const weight  = this.currentWeight;
    const reps    = this.currentReps;
    const sets    = this.currentSets;
    const loggedAt = new Date().toISOString();

    try {
      const db = this.dbService.getDb();

      // 1. Update data terakhir dan cek rekor pribadi (PR)
      const isNewPR = await this.exerciseService.updateLastSetAndPR(ex.id, weight, reps);

      // 2. Simpan setiap set
      for (let i = 1; i <= sets; i++) {
        await db.run(
          `INSERT INTO set_logs (session_id, exercise_id, set_index, weight, reps, is_completed, logged_at)
           VALUES (NULL, ?, ?, ?, ?, 1, ?)`,
          [ex.id, i, weight, reps, loggedAt]
        );
      }

      // 3. Reset cache muscle rank
      this.muscleRankService.invalidateCache();

      // 4. Cek pencapaian (achievement)
      try { await this.achievementService.checkAll(weight * reps * sets); } catch (_) {}

      // 5. Tutup modal dan pindah ke halaman rest timer
      this.zone.run(() => {
        this.showLogModal  = false;
        this.modalExercise = null;
        this.isSaving      = false;

        const setInfo = `${sets} set × ${weight}kg × ${reps} reps`;
        this.navCtrl.navigateRoot('/rest-timer', {
          state: { exerciseName: ex.name, setInfo, isNewPR }
        });
      });

    } catch (e) {
      console.error('[ExercisesPage] saveSet failed:', e);
      this.zone.run(() => {
        this.isSaving = false;
        this.showToast('Gagal menyimpan. Coba lagi.', 'danger');
      });
    }
  }

  private async showToast(message: string, color = 'success') {
    const toast = await this.toastCtrl.create({
      message, duration: 1800, color, position: 'top', cssClass: 'kinetic-toast'
    });
    toast.present();
  }
}
