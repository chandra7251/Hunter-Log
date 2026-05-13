import { Component, OnInit, OnDestroy, ElementRef, ViewChild, AfterViewInit, NgZone } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DatabaseService } from '../core/services/database.service';
import { SettingsService, GoalType } from '../core/services/settings.service';
import Chart from 'chart.js/auto';

export type RangeOption = '1M' | '3M' | 'ALL';

interface BodyStat {
  id: number;
  date: string;
  weight: number;
  note: string;
}

@Component({
  selector: 'app-body-progress',
  templateUrl: 'body-progress.page.html',
  styleUrls: ['body-progress.page.scss'],
  standalone: false
})
export class BodyProgressPage implements OnInit, AfterViewInit, OnDestroy {

  // ── Chart canvas ref ─────────────────────────────────────────────────
  @ViewChild('dualChart') dualChartRef!: ElementRef;
  private chartInstance: any = null;

  // ── Goal Setup ───────────────────────────────────────────────────────
  showGoalSetup = false;
  selectedGoal: GoalType = 'bulking';
  startWeightInput = '';
  targetWeightInput = '';

  // ── Loaded goal settings ─────────────────────────────────────────────
  goalType: GoalType = 'bulking';
  startWeight = 65;
  targetWeight = 75;

  // ── Live state ───────────────────────────────────────────────────────
  currentWeight = 65;
  newWeightStr = '';
  newNote = '';
  history: BodyStat[] = [];
  isReady = false;

  // ── Sprint 3: Range selector ──────────────────────────────────────────
  selectedRange: RangeOption = '1M';
  readonly ranges: RangeOption[] = ['1M', '3M', 'ALL'];

  // Raw trend data — protected: accessible in template but not from outside the class
  protected volumeTrend: { week_label: string; total_volume: number }[] = [];
  protected bodyTrend:   { date: string; weight: number }[] = [];

  // Sprint 3: Auto-insight text
  insightText = '';

  constructor(
    private dbService: DatabaseService,
    private settingsService: SettingsService,
    private route: ActivatedRoute,
    private router: Router,
    private zone: NgZone
  ) {}

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      this.zone.run(() => {
        if (params['showGoalSetup'] === 'true') {
          this.showGoalSetup = true;
        }
      });
    });

    this.dbService.isReady$.subscribe(ready => {
      if (ready) {
        this.zone.run(async () => {
          await this.loadGoalSettings();
          await this.loadHistory();
          await this.loadTrendData();
          this.isReady = true;
        });
      }
    });
  }

  ngAfterViewInit() {
    // Chart rendered once isReady flips via *ngIf — handled in loadTrendData
  }

  ngOnDestroy() {
    if (this.chartInstance) {
      this.chartInstance.destroy();
      this.chartInstance = null;
    }
  }

  // ── Goal settings ────────────────────────────────────────────────────

  async loadGoalSettings() {
    this.goalType = (await this.settingsService.getSetting('goal_type', 'bulking')) as GoalType;
    this.selectedGoal = this.goalType;
    const sw = await this.settingsService.getSetting('start_weight', '65');
    const tw = await this.settingsService.getSetting('target_weight', '75');
    this.startWeight = parseFloat(sw) || 65;
    this.targetWeight = parseFloat(tw) || 75;
    this.startWeightInput = this.startWeight.toString();
    this.targetWeightInput = this.targetWeight.toString();
  }

  async loadHistory() {
    const db = this.dbService.getDb();
    const result = await db.query('SELECT * FROM body_stats ORDER BY date DESC');
    this.history = (result.values || []) as BodyStat[];
    this.currentWeight = this.history.length > 0 ? this.history[0].weight : this.startWeight;
  }

  // ── Sprint 3: Trend data + chart ──────────────────────────────────────

  async loadTrendData() {
    const weeks = this.selectedRange === '1M' ? 4 : this.selectedRange === '3M' ? 12 : 52;
    const days  = this.selectedRange === '1M' ? 30 : this.selectedRange === '3M' ? 90 : 365;

    this.volumeTrend = await this.dbService.getWeeklyVolumeTrend(weeks);
    this.bodyTrend   = await this.dbService.getBodyStatsTrend(days);

    this.buildInsightText();

    // Chart renders after *ngIf resolves — use setTimeout for DOM availability
    setTimeout(() => this.renderDualChart(), 80);
  }

  async onRangeChange(range: RangeOption) {
    this.selectedRange = range;
    await this.loadTrendData();
  }

  /** Builds a one-line insight string based on trends */
  buildInsightText() {
    if (this.volumeTrend.length < 2 && this.bodyTrend.length < 2) {
      this.insightText = 'Log more data to see insights.';
      return;
    }

    const parts: string[] = [];

    // Volume trend: compare last 2 weeks
    if (this.volumeTrend.length >= 2) {
      const last  = this.volumeTrend[this.volumeTrend.length - 1].total_volume;
      const prev  = this.volumeTrend[this.volumeTrend.length - 2].total_volume;
      if (prev > 0) {
        const pct = Math.round(((last - prev) / prev) * 100);
        if (pct > 0)  parts.push(`Volume naik ${pct}% minggu ini 🔥`);
        else if (pct < 0) parts.push(`Volume turun ${Math.abs(pct)}% minggu ini`);
        else parts.push('Volume stabil minggu ini');
      }
    }

    // Body weight trend
    if (this.bodyTrend.length >= 2) {
      const first = this.bodyTrend[0].weight;
      const last  = this.bodyTrend[this.bodyTrend.length - 1].weight;
      const diff  = parseFloat((last - first).toFixed(1));
      if (this.goalType === 'bulking' && diff > 0)
        parts.push(`Berat naik ${diff}kg — bulking on track! 💪`);
      else if (this.goalType === 'cutting' && diff < 0)
        parts.push(`Berat turun ${Math.abs(diff)}kg — cutting on track! 🎯`);
      else if (diff !== 0)
        parts.push(`Berat berubah ${diff > 0 ? '+' : ''}${diff}kg`);
    }

    this.insightText = parts.length > 0 ? parts.join(' · ') : 'Terus latihan dan log berat badanmu!';
  }

  renderDualChart() {
    if (!this.dualChartRef) return;
    if (this.chartInstance) {
      this.chartInstance.destroy();
      this.chartInstance = null;
    }

    // ── Volume dataset (weekly) ──────────────────────────────────────
    const volLabels = this.volumeTrend.map(v => {
      // Convert "2024-W12" → "W12"
      return v.week_label.split('-')[1] || v.week_label;
    });
    const volData = this.volumeTrend.map(v => Math.round(v.total_volume));

    // ── Body weight dataset: sample to match volume weeks or use all ──
    // Build a map of date string → weight, pick the closest to each week
    const weightMap = new Map<string, number>();
    this.bodyTrend.forEach(b => {
      const weekKey = this.dateToWeekLabel(b.date);
      weightMap.set(weekKey, b.weight); // last entry per week wins
    });

    // Align body weight to the same week labels as volume
    const weightData: (number | null)[] = volLabels.map((_, i) => {
      const key = this.volumeTrend[i]?.week_label;
      return key ? (weightMap.get(key) ?? null) : null;
    });

    // Fallback: if no volume data but body data exists, chart body only
    const useBodyOnly = volLabels.length === 0 && this.bodyTrend.length > 0;
    const finalLabels = useBodyOnly
      ? this.bodyTrend.map(b => {
          const d = new Date(b.date);
          return `${d.getDate()}/${d.getMonth() + 1}`;
        })
      : (volLabels.length ? volLabels : ['—']);

    const finalVolData  = useBodyOnly ? [] : (volData.length ? volData : []);
    const finalWtData   = useBodyOnly
      ? this.bodyTrend.map(b => b.weight)
      : (weightData.some(v => v !== null) ? weightData : []);

    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    const textColor = isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.4)';

    const datasets: any[] = [];
    
    const ctx = this.dualChartRef.nativeElement.getContext('2d');
    const volGradient = ctx.createLinearGradient(0, 0, 0, 300);
    volGradient.addColorStop(0, 'rgba(0, 122, 255, 0.4)');
    volGradient.addColorStop(1, 'rgba(0, 122, 255, 0.0)');

    const wtGradient = ctx.createLinearGradient(0, 0, 0, 300);
    wtGradient.addColorStop(0, 'rgba(255, 149, 0, 0.4)');
    wtGradient.addColorStop(1, 'rgba(255, 149, 0, 0.0)');

    if (finalVolData.length > 0) {
      datasets.push({
        label: 'Volume (kg)',
        data: finalVolData,
        yAxisID: 'yVol',
        borderColor: '#007aff',
        backgroundColor: volGradient,
        borderWidth: 2.5,
        fill: true,
        tension: 0.4,
        cubicInterpolationMode: 'monotone',
        pointBackgroundColor: '#007aff',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointRadius: finalVolData.length <= 1 ? 6 : 0,
        pointHitRadius: 20,
        pointHoverRadius: 6,
      });
    }

    if (finalWtData.length > 0) {
      datasets.push({
        label: 'Berat (kg)',
        data: finalWtData,
        yAxisID: 'yWt',
        borderColor: '#ff9500',
        backgroundColor: wtGradient,
        borderWidth: 2.5,
        fill: true,
        tension: 0.4,
        cubicInterpolationMode: 'monotone',
        pointBackgroundColor: '#ff9500',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointRadius: finalWtData.length <= 1 ? 6 : 0,
        pointHitRadius: 20,
        pointHoverRadius: 6,
        spanGaps: true,
      });
    }

    if (datasets.length === 0) return; // nothing to render

    this.chartInstance = new Chart(this.dualChartRef.nativeElement, {
      type: 'line',
      data: { labels: finalLabels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            align: 'end',
            labels: {
              boxWidth: 10,
              boxHeight: 10,
              borderRadius: 3,
              useBorderRadius: true,
              color: textColor,
              font: { size: 11, weight: 'bold' },
              padding: 12,
            }
          },
          tooltip: {
            backgroundColor: isDark ? '#2c2c2e' : '#fff',
            titleColor: isDark ? '#fff' : '#000',
            bodyColor: isDark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)',
            borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
            borderWidth: 1,
            padding: 10,
            cornerRadius: 12,
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: textColor, font: { size: 10 } }
          },
          yVol: {
            display: finalVolData.length > 0,
            position: 'left',
            beginAtZero: true,
            grid: { color: gridColor },
            ticks: { color: '#007aff', font: { size: 10 }, maxTicksLimit: 5 },
            title: { display: false },
          },
          yWt: {
            display: finalWtData.length > 0,
            position: 'right',
            grid: { drawOnChartArea: false },
            ticks: { color: '#ff9500', font: { size: 10 }, maxTicksLimit: 5 },
          }
        }
      }
    });
  }

  private dateToWeekLabel(dateStr: string): string {
    const d = new Date(dateStr);
    const year = d.getFullYear();
    const start = new Date(year, 0, 1);
    const week  = Math.ceil(((d.getTime() - start.getTime()) / 86400000 + start.getDay() + 1) / 7);
    return `${year}-W${String(week).padStart(2, '0')}`;
  }

  // ── Goal setup ───────────────────────────────────────────────────────

  openGoalSetup() { this.showGoalSetup = true; }

  async saveGoalSetup() {
    const sw = parseFloat(this.startWeightInput);
    const tw = parseFloat(this.targetWeightInput);
    if (isNaN(sw) || isNaN(tw)) return;
    this.goalType    = this.selectedGoal;
    this.startWeight = sw;
    this.targetWeight = tw;
    await this.settingsService.setSetting('goal_type',     this.goalType);
    await this.settingsService.setSetting('start_weight',  sw.toString());
    await this.settingsService.setSetting('target_weight', tw.toString());
    this.showGoalSetup = false;
    this.buildInsightText();
  }

  cancelGoalSetup() {
    this.selectedGoal = this.goalType;
    this.showGoalSetup = false;
  }

  // ── Weight logging ───────────────────────────────────────────────────

  async logWeight() {
    const w = parseFloat(this.newWeightStr);
    if (isNaN(w) || w <= 0) return;
    const db = this.dbService.getDb();
    await db.run(
      'INSERT INTO body_stats (date, weight, note) VALUES (?, ?, ?)',
      [new Date().toISOString(), w, this.newNote]
    );
    this.newWeightStr = '';
    this.newNote = '';
    await this.loadHistory();
    await this.loadTrendData();
  }

  // ── Progress calculation ─────────────────────────────────────────────

  get progressPercentage(): number {
    if (this.goalType === 'recomposition') return 0;
    if (this.goalType === 'bulking') {
      if (this.currentWeight <= this.startWeight)  return 0;
      if (this.currentWeight >= this.targetWeight) return 100;
      return ((this.currentWeight - this.startWeight) / (this.targetWeight - this.startWeight)) * 100;
    }
    if (this.currentWeight >= this.startWeight)  return 0;
    if (this.currentWeight <= this.targetWeight) return 100;
    return ((this.startWeight - this.currentWeight) / (this.startWeight - this.targetWeight)) * 100;
  }

  get progressLabel(): string {
    if (this.goalType === 'bulking') {
      const diff = this.targetWeight - this.currentWeight;
      return diff > 0 ? `${diff.toFixed(1)} kg to go` : 'Goal reached! 🎉';
    }
    if (this.goalType === 'cutting') {
      const diff = this.currentWeight - this.targetWeight;
      return diff > 0 ? `${diff.toFixed(1)} kg to lose` : 'Goal reached! 🎉';
    }
    return 'Consistency is the goal';
  }

  get goalTitle(): string {
    const map: Record<GoalType, string> = {
      bulking: 'Bulking Journey', cutting: 'Cutting Progress', recomposition: 'Body Recomposition',
    };
    return map[this.goalType];
  }

  get goalIcon(): string {
    return { bulking: 'trending-up-outline', cutting: 'flame-outline', recomposition: 'shield-half-outline' }[this.goalType];
  }

  get progressGradient(): string {
    if (this.goalType === 'cutting')       return 'linear-gradient(90deg, #ff3b30 0%, #ff9500 100%)';
    if (this.goalType === 'recomposition') return 'linear-gradient(90deg, #5856d6 0%, #007aff 100%)';
    return 'linear-gradient(90deg, #007aff 0%, #34c759 100%)';
  }

  get consistencyDots(): boolean[] {
    const days = 30;
    const dots: boolean[] = new Array(days).fill(false);
    const now = new Date();
    this.history.forEach(stat => {
      const d = new Date(stat.date);
      const diffDays = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays < days) dots[days - 1 - diffDays] = true;
    });
    return dots;
  }
}
