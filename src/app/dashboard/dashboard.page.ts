import { Component, OnInit, ElementRef, ViewChild, NgZone } from '@angular/core';
import { DatabaseService } from '../core/services/database.service';
import { SettingsService, GoalType, calcGoalProgress } from '../core/services/settings.service';
import { AchievementService } from '../core/services/achievement.service';
import Chart from 'chart.js/auto';

@Component({
  selector: 'app-dashboard',
  templateUrl: 'dashboard.page.html',
  styleUrls: ['dashboard.page.scss'],
  standalone: false
})
export class DashboardPage implements OnInit {
  @ViewChild('volumeChart') volumeChart!: ElementRef;

  recentActivity: { day: string; exerciseNames: string; totalVolume: number; setCount: number }[] = [];
  dailyVolume: { day: string; volume: number }[] = [];
  private chartInstance: any;

  latestPR: { name: string, weight: number } | null = null;
  consistencyStreak = 0;

  // Body Progress (goal-aware)
  currentWeight = 0;
  goalType: GoalType = 'bulking';
  startWeight = 65;
  targetWeight = 75;
  bodyProgress = 0;

  // Achievements
  hunterRank = 'E';
  unseenAchievements = 0;

  todayStr = '';

  constructor(
    private dbService: DatabaseService,
    private settingsService: SettingsService,
    private achievementService: AchievementService,
    private zone: NgZone
  ) {}

  ngOnInit() {
    const today = new Date();
    this.todayStr = today.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'short' });
    // Initial load on DB ready only — ionViewWillEnter handles subsequent visits
    this.dbService.isReady$.subscribe(ready => {
      if (ready) this.zone.run(() => this.loadData());
    });
  }



  ionViewWillEnter() {
    // DB is guaranteed ready before any navigation fires (app blocks on isDbReady).
    // No subscription needed — just reload data.
    this.zone.run(() => this.loadData());
  }

  async loadData() {
    this.dailyVolume    = await this.dbService.getDailyVolumeTrend(14);
    this.recentActivity = await this.dbService.getRecentActivity(7);
    this.latestPR       = await this.dbService.getLatestPR();
    this.consistencyStreak = await this.dbService.calculateStreak();

    this.goalType    = (await this.settingsService.getSetting('goal_type', 'bulking')) as GoalType;
    const sw = await this.settingsService.getSetting('start_weight', '65');
    const tw = await this.settingsService.getSetting('target_weight', '75');
    this.startWeight  = parseFloat(sw) || 65;
    this.targetWeight = parseFloat(tw) || 75;

    const w = await this.dbService.getLatestWeight();
    this.currentWeight = w ?? this.startWeight;
    this.bodyProgress  = this.calcProgress(this.currentWeight);

    this.renderChart();

    await this.achievementService.loadUnlocked();
    this.hunterRank        = this.achievementService.getHunterRank();
    this.unseenAchievements = await this.achievementService.unseenCount();
  }

  private calcProgress(w: number): number {
    return calcGoalProgress(this.goalType, w, this.startWeight, this.targetWeight);
  }

  get goalLabel(): string {
    const m: Record<GoalType, string> = {
      bulking: 'Vessel Expansion',
      cutting: 'Vessel Refinement',
      recomposition: 'Vessel Recomposition'
    };
    return m[this.goalType] ?? 'Vessel Stats';
  }

  get goalProgressGradient(): string {
    if (this.goalType === 'cutting') return 'linear-gradient(90deg, #ff3b30 0%, #ff9500 100%)';
    if (this.goalType === 'recomposition') return 'linear-gradient(90deg, #5856d6 0%, #007aff 100%)';
    return 'linear-gradient(90deg, #007aff 0%, #34c759 100%)';
  }

  get goalTargetLabel(): string {
    if (this.goalType === 'recomposition') return 'Stay consistent';
    return `Goal: ${this.targetWeight}kg`;
  }

  renderChart() {
    if (!this.volumeChart) return;
    if (this.chartInstance) this.chartInstance.destroy();

    const labels = this.dailyVolume.map(d => {
      const parts = d.day.split('-');
      return `${parts[2]}/${parts[1]}`;
    });
    const data = this.dailyVolume.map(d => d.volume);
    const hasData = data.length > 0;
    const chartLabels = hasData ? labels : ['Sen','Sel','Rab','Kam','Jum','Sab','Min'];
    const chartData   = hasData ? data   : [0,0,0,0,0,0,0];

    // ── Solo Leveling chart style ──────────────────────────────────
    const canvas = this.volumeChart.nativeElement as HTMLCanvasElement;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createLinearGradient(0, 0, 0, 220);
    gradient.addColorStop(0, 'rgba(0,240,255,0.35)');
    gradient.addColorStop(0.6, 'rgba(0,240,255,0.08)');
    gradient.addColorStop(1, 'rgba(0,240,255,0)');

    this.chartInstance = new Chart(canvas, {
      type: 'line',
      data: {
        labels: chartLabels,
        datasets: [{
          label: 'Volume (kg)',
          data: chartData,
          borderColor: '#00f0ff',
          backgroundColor: gradient,
          borderWidth: 2.5,
          fill: true,
          spanGaps: true,
          tension: 0.4,
          cubicInterpolationMode: 'monotone',
          pointBackgroundColor: '#00f0ff',
          pointBorderColor: 'rgba(0,240,255,0.3)',
          pointBorderWidth: 4,
          pointRadius: 0,
          pointHitRadius: 20,
          pointHoverRadius: 8,
          pointHoverBackgroundColor: '#fff',
          pointHoverBorderColor: '#00f0ff',
          pointHoverBorderWidth: 3,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 800, easing: 'easeInOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(5,7,15,0.95)',
            borderColor: 'rgba(0,240,255,0.4)',
            borderWidth: 1,
            titleColor: '#00f0ff',
            bodyColor: 'rgba(255,255,255,0.8)',
            titleFont: { family: 'Share Tech Mono, monospace', size: 11 },
            bodyFont:  { family: 'Share Tech Mono, monospace', size: 12 },
            callbacks: {
              label: (ctx: any) => ` ${ctx.parsed.y.toLocaleString()} kg volume`
            }
          }
        },
        scales: {
          x: {
            grid: { color: 'rgba(0,240,255,0.06)', lineWidth: 1 },
            ticks: { color: 'rgba(255,255,255,0.4)', font: { size: 10, family: 'Share Tech Mono, monospace' } },
            border: { color: 'rgba(0,240,255,0.15)' }
          },
          y: {
            grid: { color: 'rgba(0,240,255,0.06)', lineWidth: 1 },
            ticks: {
              color: 'rgba(255,255,255,0.4)',
              font: { size: 10, family: 'Share Tech Mono, monospace' },
              callback: (v: any) => v >= 1000 ? (v/1000).toFixed(1)+'k' : v
            },
            beginAtZero: true,
            border: { color: 'rgba(0,240,255,0.15)' }
          }
        }
      }
    });
  }
}
