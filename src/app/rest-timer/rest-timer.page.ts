import { Component, OnInit, OnDestroy, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { NavController } from '@ionic/angular';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

@Component({
  selector: 'app-rest-timer',
  templateUrl: 'rest-timer.page.html',
  styleUrls: ['rest-timer.page.scss'],
  standalone: false,
})
export class RestTimerPage implements OnInit, OnDestroy {
  exerciseName = 'Latihan';
  setInfo = '';
  isNewPR = false;
  showPRBanner = false;

  timerSeconds = 90;
  isRunning = false;
  finished = false;
  private interval: any;

  presets = [
    { label: '60s',  value: 60  },
    { label: '90s',  value: 90  },
    { label: '2 min', value: 120 },
    { label: '3 min', value: 180 },
  ];
  selectedPreset = 90;

  get displayMinutes(): string { return String(Math.floor(this.timerSeconds / 60)).padStart(2, '0'); }
  get displaySeconds(): string { return String(this.timerSeconds % 60).padStart(2, '0'); }
  get progressPct(): number { return Math.max(0, (this.timerSeconds / this.selectedPreset) * 100); }

  constructor(private router: Router, private navCtrl: NavController, private zone: NgZone) {}

  ngOnInit() {
    const state = history.state;
    this.exerciseName = state?.exerciseName ?? 'Latihan';
    this.setInfo      = state?.setInfo      ?? '';
    this.isNewPR      = state?.isNewPR      ?? false;
    this.timerSeconds = this.selectedPreset;

    // Show PR banner briefly if this was a new personal record
    if (this.isNewPR) {
      setTimeout(() => this.zone.run(() => { this.showPRBanner = true; }), 400);
      setTimeout(() => this.zone.run(() => { this.showPRBanner = false; }), 4000);
    }
  }

  selectPreset(value: number) {
    if (this.isRunning) return;
    this.selectedPreset = value;
    this.timerSeconds   = value;
    this.finished       = false;
  }

  toggleTimer() {
    if (this.isRunning) {
      this.stopTimer();
    } else {
      if (this.timerSeconds <= 0) {
        this.timerSeconds = this.selectedPreset;
      }
      this.startTimer();
    }
  }

  startTimer() {
    if (this.isRunning || this.timerSeconds <= 0) return;
    this.isRunning = true;
    this.finished  = false;
    this.interval  = setInterval(() => {
      this.zone.run(() => {
        this.timerSeconds = Math.max(0, this.timerSeconds - 1);
        if (this.timerSeconds === 0) {
          this.isRunning = false;
          this.finished  = true;
          clearInterval(this.interval);
          this.onFinished();
        }
      });
    }, 1000);
  }

  stopTimer() {
    clearInterval(this.interval);
    this.interval  = null;
    this.isRunning = false;
  }

  resetTimer() {
    this.stopTimer();
    this.timerSeconds = this.selectedPreset;
    this.finished     = false;
  }

  private async onFinished() {
    try {
      await Haptics.impact({ style: ImpactStyle.Heavy });
      await Haptics.vibrate();
    } catch (_) {}
  }

  goToSkills() {
    this.stopTimer();
    this.zone.run(() => {
      this.navCtrl.navigateRoot('/exercises');
    });
  }

  ngOnDestroy() { this.stopTimer(); }
}
