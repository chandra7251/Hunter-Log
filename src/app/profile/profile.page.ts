import { Component, OnInit, ViewChild, ElementRef, NgZone } from '@angular/core';
import { SettingsService } from '../core/services/settings.service';
import { DatabaseService } from '../core/services/database.service';
import { AchievementService } from '../core/services/achievement.service';
import { AlertController, ToastController, LoadingController, NavController } from '@ionic/angular';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: false
})
export class ProfilePage implements OnInit {

  isReady = false;

  // ── User identity ───────────────────────────────────────────────
  // ── User identity ───────────────────────────────────────────────
  userName = 'Player';
  profilePhoto: string | null = null;  // base64 or null
  hunterRank = 'F';

  // ── Biometrics ──────────────────────────────────────────────────
  height: number | null = null;   // cm
  weight: number | null = null;   // kg
  bmi: number | null = null;
  bmiCategory = '';

  // ── Goal ────────────────────────────────────────────────────────
  goalType = 'bulking';
  startWeight: number | null = null;
  targetWeight: number | null = null;

  // ── Stats ───────────────────────────────────────────────────────
  streak = 0;
  totalWorkouts = 0;
  totalVolume = 0;
  prCount = 0;
  daysActive = 0;

  // ── Settings ────────────────────────────────────────────────────
  unit = 'kg';

  // ── UI state ─────────────────────────────────────────────────────
  isExporting = false;

  // ── Computed ─────────────────────────────────────────────────────
  get initials(): string {
    const parts = this.userName.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return this.userName.slice(0, 2).toUpperCase();
  }

  get goalLabel(): string {
    const map: Record<string, string> = {
      bulking: 'Bulking',
      cutting: 'Cutting',
      recomposition: 'Rekomposisi',
    };
    return map[this.goalType] ?? 'Belum diset';
  }

  get goalEmoji(): string {
    const map: Record<string, string> = { bulking: 'trending-up-outline', cutting: 'flame-outline', recomposition: 'flash-outline' };
    return map[this.goalType] ?? 'shield-half-outline';
  }

  get goalDescription(): string {
    const map: Record<string, string> = {
      bulking: 'Naikin massa otot & kekuatan',
      cutting: 'Kurangin lemak, jaga otot',
      recomposition: 'Bangun otot sekaligus bakar lemak',
    };
    return map[this.goalType] ?? '';
  }

  get bmiLabel(): string { return this.bmiCategory || '—'; }

  get totalVolumeDisplay(): string {
    if (this.totalVolume >= 1000) return (this.totalVolume / 1000).toFixed(1) + 't';
    return this.totalVolume + 'kg';
  }

  get bmiColor(): string {
    if (!this.bmiCategory) return '#007aff';
    if (this.bmiCategory === 'Normal') return '#34c759';
    if (this.bmiCategory === 'Kurang') return '#ff9500';
    return '#ff3b30';
  }

  constructor(
    private settingsService: SettingsService,
    private dbService: DatabaseService,
    private achievementService: AchievementService,
    private navCtrl: NavController,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController,
    private loadingCtrl: LoadingController,
    private zone: NgZone
  ) { }

  ngOnInit() {
    this.dbService.isReady$.subscribe(ready => {
      if (ready) {
        this.zone.run(async () => {
          try {
            await this.loadProfile();
          } catch (e) {
            console.error('Failed to load profile', e);
          } finally {
            this.isReady = true;
          }
        });
      }
    });
  }

  async ionViewWillEnter() {
    // Reload goal & stats every time user navigates back to this page
    if (!this.isReady) return; // still initialising, ngOnInit will handle it
    this.zone.run(async () => {
      try {
        await this.loadProfile();
      } catch (e) {
        console.error('Failed to reload profile', e);
      }
    });
  }

  async loadProfile() {
    // Name
    this.userName = await this.settingsService.getSetting('user_name', 'Player');

    // Photo
    this.profilePhoto = await this.settingsService.getSetting('profile_photo', '') || null;

    // Biometrics
    const heightStr = await this.settingsService.getSetting('height', '');
    this.height = heightStr ? parseFloat(heightStr) : null;

    const latestW = await this.dbService.getLatestWeight();
    if (latestW !== null) {
      this.weight = latestW;
    } else {
      const weightStr = await this.settingsService.getSetting('weight', '');
      this.weight = weightStr ? parseFloat(weightStr) : null;
    }

    this.calculateBMI();

    // Goal
    this.goalType = await this.settingsService.getSetting('goal_type', 'bulking');
    const sw = await this.settingsService.getSetting('start_weight', '');
    const tw = await this.settingsService.getSetting('target_weight', '');
    this.startWeight = sw ? parseFloat(sw) : null;
    this.targetWeight = tw ? parseFloat(tw) : null;

    // Settings
    this.unit = await this.settingsService.getSetting('unit', 'kg');

    // Stats
    this.streak = await this.dbService.calculateStreak();
    this.totalWorkouts = await this.dbService.getWorkoutCount();
    this.totalVolume = await this.dbService.getTotalVolume();
    this.prCount = await this.dbService.getPRCount();
    this.daysActive = await this.dbService.getDaysActive();
    this.hunterRank = this.achievementService.getHunterRank();
  }

  calculateBMI() {
    if (this.height && this.weight && this.height > 0) {
      const hm = this.height / 100;
      const raw = this.weight / (hm * hm);
      this.bmi = Math.round(raw * 10) / 10;
      if (raw < 18.5) this.bmiCategory = 'Kurang';
      else if (raw < 25) this.bmiCategory = 'Normal';
      else if (raw < 30) this.bmiCategory = 'Berlebih';
      else this.bmiCategory = 'Obesitas';
    } else {
      this.bmi = null;
      this.bmiCategory = '';
    }
  }

  // ── Edit Profile ────────────────────────────────────────────────
  async editProfile() {
    const alert = await this.alertCtrl.create({
      header: 'Edit Profil',
      message: 'Ubah nama & data tubuhmu di sini 👇',
      inputs: [
        {
          name: 'name',
          type: 'text',
          placeholder: 'Nama kamu',
          value: this.userName,
        },
        {
          name: 'height',
          type: 'number',
          placeholder: 'Tinggi badan (cm)',
          value: this.height ?? '',
          min: 100,
          max: 250,
        },
        {
          name: 'weight',
          type: 'number',
          placeholder: 'Berat badan (kg)',
          value: this.weight ?? '',
          min: 20,
          max: 300,
        },
      ],
      buttons: [
        { text: 'Batal', role: 'cancel' },
        {
          text: 'Simpan',
          handler: async (data) => {
            // Name
            if (data.name && data.name.trim()) {
              this.userName = data.name.trim();
              await this.settingsService.setSetting('user_name', this.userName);
            }
            // Height
            if (data.height) {
              this.height = parseFloat(data.height);
              await this.settingsService.setSetting('height', String(this.height));
            }
            // Weight
            if (data.weight) {
              this.weight = parseFloat(data.weight);
              await this.settingsService.setSetting('weight', String(this.weight));
              // Also save to body_stats for tracking
              await this.saveWeightToStats(this.weight);
            }
            this.calculateBMI();
            await this.showToast('Profil berhasil diperbarui! 🎉');
          }
        }
      ],
      cssClass: 'kinetic-alert edit-profile-alert'
    });
    await alert.present();
  }

  private async saveWeightToStats(weight: number) {
    try {
      const db = this.dbService.getDb();
      const today = new Date().toISOString().split('T')[0];
      // Check if there's already an entry for today
      const existing = await db.query(
        'SELECT id FROM body_stats WHERE date = ?', [today]
      );
      if (existing.values && existing.values.length > 0) {
        await db.run('UPDATE body_stats SET weight = ? WHERE date = ?', [weight, today]);
      } else {
        await db.run('INSERT INTO body_stats (date, weight) VALUES (?, ?)', [today, weight]);
      }
    } catch (e) {
      console.error('Failed to save weight to stats', e);
    }
  }

  // ── Profile Photo ────────────────────────────────────────────────
  async changeProfilePhoto() {
    // Use file input fallback (no Camera plugin needed)
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/gif,image/webp';
    input.onchange = async (e: any) => {
      const file: File = e.target.files[0];
      if (!file) return;

      // ── Guard 1: file size (max 2MB) ──────────────────────────────
      if (file.size > 2 * 1024 * 1024) {
        await this.showToast('Foto terlalu gede, maksimal 2MB ya 😅', 'warning');
        return;
      }

      // ── Guard 2: real MIME via magic bytes (bypasses file extension tricks) ──
      const isValidImage = await this.validateImageMagicBytes(file);
      if (!isValidImage) {
        await this.showToast('Format file tidak valid. Gunakan JPG, PNG, GIF, atau WebP.', 'warning');
        return;
      }

      const loading = await this.loadingCtrl.create({ message: 'Nyimpen foto...', spinner: 'dots' });
      await loading.present();

      try {
        const base64 = await this.fileToBase64(file);
        this.profilePhoto = base64;
        await this.settingsService.setSetting('profile_photo', base64);
        await this.showToast('Foto profil diperbarui! 📸');
      } catch (err) {
        await this.showToast('Gagal upload foto 😢', 'danger');
      } finally {
        await loading.dismiss();
      }
    };
    input.click();
  }

  /**
   * Validates file type via magic bytes (first 4-12 bytes).
   * This cannot be bypassed by renaming a file extension.
   */
  private validateImageMagicBytes(file: File): Promise<boolean> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      // Read only the first 12 bytes — enough for all common image signatures
      reader.readAsArrayBuffer(file.slice(0, 12));
      reader.onload = () => {
        const arr = new Uint8Array(reader.result as ArrayBuffer);
        const isJpeg = arr[0] === 0xFF && arr[1] === 0xD8 && arr[2] === 0xFF;
        const isPng  = arr[0] === 0x89 && arr[1] === 0x50 && arr[2] === 0x4E && arr[3] === 0x47;
        const isGif  = arr[0] === 0x47 && arr[1] === 0x49 && arr[2] === 0x46;
        // WebP: starts with 'RIFF' then 4 bytes then 'WEBP'
        const isWebp = arr[0] === 0x52 && arr[1] === 0x49 && arr[2] === 0x46 && arr[3] === 0x46
                    && arr[8] === 0x57 && arr[9] === 0x45 && arr[10] === 0x42 && arr[11] === 0x50;
        resolve(isJpeg || isPng || isGif || isWebp);
      };
      reader.onerror = () => resolve(false);
    });
  }

  private fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
    });
  }

  // ── Goal ─────────────────────────────────────────────────────────
  changeGoal() {
    // Use NavController inside NgZone so Android/Capacitor bridge fires correctly
    this.zone.run(() => {
      this.navCtrl.navigateForward(['/body-progress'], {
        queryParams: { showGoalSetup: true }
      });
    });
  }

  // ── Tutorial ──────────────────────────────────────────────────────
  openTutorial() {
    this.zone.run(() => {
      this.navCtrl.navigateForward(['/tutorial']);
    });
  }

  // ── Unit toggle ───────────────────────────────────────────────────
  async toggleUnit() {
    const newUnit = this.unit === 'kg' ? 'lbs' : 'kg';
    this.unit = newUnit;
    await this.settingsService.setSetting('unit', newUnit);
    await this.showToast(`Satuan diganti ke ${newUnit} 👍`);
  }

  // ── Export Data ───────────────────────────────────────────────────
  async exportDatabase() {
    const alert = await this.alertCtrl.create({
      header: '📤 Export Data',
      message: `
        <strong>Data yang akan diekspor:</strong><br><br>
        📊 <b>${this.totalWorkouts} sesi latihan</b><br>
        🏋️ Semua log set & reps<br>
        🏆 ${this.prCount} personal record<br>
        ⚖️ Data berat badan<br>
        ⚡ Pencapaian (achievements)<br><br>
        Data diekspor dalam format <b>JSON</b> yang bisa kamu simpan sebagai backup atau impor ke app lain.
      `,
      buttons: [
        { text: 'Batal', role: 'cancel' },
        {
          text: 'Export JSON',
          handler: () => this.doExport()
        }
      ],
      cssClass: 'kinetic-alert export-alert'
    });
    await alert.present();
  }

  private async doExport() {
    const loading = await this.loadingCtrl.create({ message: 'Lagi ngumpulin data...', spinner: 'dots' });
    await loading.present();

    try {
      const db = this.dbService.getDb();

      // Fetch all data
      const [workouts, setLogs, exercises, bodyStats, achievements, settings] = await Promise.all([
        db.query('SELECT * FROM workout_sessions ORDER BY start_time DESC'),
        db.query('SELECT * FROM set_logs ORDER BY session_id, set_index'),
        db.query('SELECT * FROM exercises ORDER BY name'),
        db.query('SELECT * FROM body_stats ORDER BY date DESC'),
        db.query('SELECT * FROM user_achievements ORDER BY unlocked_at DESC'),
        db.query('SELECT * FROM user_settings'),
      ]);

      const exportData = {
        app: 'Kinetic Gym Tracker',
        exportedAt: new Date().toISOString(),
        version: '1.0',
        user: {
          name: this.userName,
          height: this.height,
          weight: this.weight,
          bmi: this.bmi,
        },
        stats: {
          totalWorkouts: this.totalWorkouts,
          totalVolume: this.totalVolume,
          prCount: this.prCount,
          daysActive: this.daysActive,
          streak: this.streak,
        },
        data: {
          workoutSessions: workouts.values ?? [],
          setLogs: setLogs.values ?? [],
          exercises: exercises.values ?? [],
          bodyStats: bodyStats.values ?? [],
          achievements: achievements.values ?? [],
          settings: settings.values ?? [],
        }
      };

      const jsonStr = JSON.stringify(exportData, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      // Trigger download
      const filename = `kinetic-backup-${new Date().toISOString().split('T')[0]}.json`;
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);

      await loading.dismiss();
      await this.showToast(`Data berhasil diekspor! 🎉 File: ${filename}`);
    } catch (err: any) {
      await loading.dismiss();
      console.error('Export failed:', err);
      await this.showToast('Export gagal 😢 Coba lagi ya', 'danger');
    }
  }

  // ── Import Data ───────────────────────────────────────────────────
  triggerImport() {
    document.getElementById('importFile')?.click();
  }

  async handleImportFile(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    const alert = await this.alertCtrl.create({
      header: '⚠️ Import Data',
      message: 'Import data akan menimpa (overwrite) semua data latihan, statistik, dan pencapaianmu saat ini dengan data dari file backup. Lanjutkan?',
      buttons: [
        { text: 'Batal', role: 'cancel' },
        {
          text: 'Ya, Import',
          role: 'destructive',
          handler: () => this.doImport(file)
        }
      ],
      cssClass: 'kinetic-alert danger-alert'
    });
    await alert.present();
    // Reset input so the same file can be selected again
    event.target.value = '';
  }

  private async doImport(file: File) {
    const loading = await this.loadingCtrl.create({ message: 'Memulihkan data...', spinner: 'dots' });
    await loading.present();

    try {
      const text = await file.text();
      const exportData = JSON.parse(text);
      
      if (exportData.app !== 'Kinetic Gym Tracker') {
        throw new Error('File backup tidak valid.');
      }

      await this.dbService.importDatabase(exportData);
      
      await loading.dismiss();
      await this.showToast('Data berhasil dipulihkan! 🎉');
      await this.loadProfile();
    } catch (err: any) {
      await loading.dismiss();
      console.error('Import failed:', err);
      await this.showToast('Import gagal 😢 Pastikan file valid.', 'danger');
    }
  }

  // ── Reset App ─────────────────────────────────────────────────────
  async resetApp() {
    const alert = await this.alertCtrl.create({
      header: '⚠️ Reset Aplikasi',
      message: 'Ini bakal hapus SEMUA data latihan, statistik, dan pencapaianmu. Beneran mau reset? Gak bisa dibatalin lho.',
      buttons: [
        { text: 'Batal', role: 'cancel' },
        {
          text: 'Ya, Reset',
          role: 'destructive',
          handler: async () => {
            const loading = await this.loadingCtrl.create({ message: 'Mereset data...', spinner: 'dots' });
            await loading.present();
            try {
              const db = this.dbService.getDb();
              await db.run('DELETE FROM set_logs');
              await db.run('DELETE FROM workout_sessions');
              await db.run('DELETE FROM body_stats');
              await db.run('DELETE FROM user_achievements');
              await db.run('DELETE FROM pr_history');
              await db.run('UPDATE exercises SET pr_weight = 0, pr_reps = 0, last_weight = 0, last_reps = 0');
              await loading.dismiss();
              await this.showToast('Data berhasil direset. Mulai dari awal! 💪');
              await this.loadProfile();
            } catch (e) {
              await loading.dismiss();
              await this.showToast('Reset gagal 😢', 'danger');
            }
          }
        }
      ],
      cssClass: 'kinetic-alert danger-alert'
    });
    await alert.present();
  }

  // ── Toast helper ─────────────────────────────────────────────────
  private async showToast(msg: string, color = 'success') {
    const t = await this.toastCtrl.create({
      message: msg,
      duration: 2500,
      position: 'top',
      color,
      cssClass: 'kinetic-toast'
    });
    await t.present();
  }
}
