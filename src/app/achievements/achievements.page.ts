import { Component, OnInit, NgZone } from '@angular/core';
import { NavController } from '@ionic/angular';
import {
  AchievementService, Achievement, UnlockedAchievement,
  ALL_ACHIEVEMENTS, RANK_META, AchievementRank, AchievementCategory
} from '../core/services/achievement.service';

interface DisplayAchievement extends Achievement {
  unlocked: boolean;
  unlockedAt?: string;
}

@Component({
  selector: 'app-achievements',
  templateUrl: 'achievements.page.html',
  styleUrls: ['achievements.page.scss'],
  standalone: false,
})
export class AchievementsPage implements OnInit {

  displayList: DisplayAchievement[] = [];
  unlockedList: UnlockedAchievement[] = [];

  selectedCategory: AchievementCategory | 'all' = 'all';
  readonly categories: { key: AchievementCategory | 'all'; label: string; icon: string }[] = [
    { key: 'all',       label: 'All',      icon: 'apps-outline' },
    { key: 'awakening', label: 'Awakening', icon: 'shield-half-outline' },
    { key: 'hunter',    label: 'Hunter',    icon: 'flash-outline' },
    { key: 'volume',    label: 'Volume',    icon: 'barbell-outline' },
    { key: 'pr',        label: 'Records',   icon: 'trophy-outline' },
    { key: 'streak',    label: 'Streak',    icon: 'flame-outline' },
    { key: 'muscle',    label: 'Muscle',    icon: 'body-outline' },
    { key: 'monarch',   label: 'Monarch',   icon: 'star-outline' },
  ];

  totalXP = 0;
  hunterRank: AchievementRank = 'F';
  nextRankInfo = { current: 0, needed: 1500, rank: 'E' as AchievementRank };
  progressPct = 0;
  unlockedCount = 0;
  totalCount = ALL_ACHIEVEMENTS.length;

  rankMeta = RANK_META;
  isReady = false;

  constructor(
    private achievementService: AchievementService,
    private navCtrl: NavController,
    private zone: NgZone
  ) {}

  ngOnInit() {
    this.zone.run(async () => {
      await this.loadPage();
    });
  }

  async ionViewWillEnter() {
    this.zone.run(async () => {
      await this.loadPage();
    });
  }

  private async loadPage() {
    await this.achievementService.loadUnlocked();
    await this.achievementService.markAllSeen();
    this.unlockedList = await this.achievementService.getAllUnlocked();
    this.buildDisplay();
    this.loadStats();
    this.isReady = true;
  }

  buildDisplay() {
    const unlockedMap = new Map(this.unlockedList.map(u => [u.achievement_id, u.unlocked_at]));

    this.displayList = ALL_ACHIEVEMENTS
      .filter(a => {
        if (this.selectedCategory === 'all') return true;
        return a.category === this.selectedCategory;
      })
      .map(a => ({
        ...a,
        unlocked: unlockedMap.has(a.id),
        unlockedAt: unlockedMap.get(a.id),
      }))
      // Sort: unlocked first, then by rank
      .sort((a, b) => {
        if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
        const rankOrder = ['F','E','D','C','B','A','S','SS','SSS'];
        return rankOrder.indexOf(a.rank) - rankOrder.indexOf(b.rank);
      });
  }

  loadStats() {
    this.totalXP       = this.achievementService.getTotalXP();
    this.hunterRank    = this.achievementService.getHunterRank();
    this.nextRankInfo  = this.achievementService.getNextRankXP();
    this.unlockedCount = this.unlockedList.length;
    const { current, needed } = this.nextRankInfo;
    this.progressPct   = needed > 0 ? Math.min(100, Math.round((current / needed) * 100)) : 100;
  }

  selectCategory(cat: AchievementCategory | 'all') {
    this.selectedCategory = cat;
    this.buildDisplay();
  }

  get filteredUnlocked(): number {
    return this.displayList.filter(d => d.unlocked).length;
  }

  get filteredTotal(): number {
    return this.displayList.length;
  }

  formatDate(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  rankColor(rank: AchievementRank): string {
    return RANK_META[rank].color;
  }

  rankGlow(rank: AchievementRank): string {
    return RANK_META[rank].glow;
  }

  goBack() {
    this.navCtrl.back();
  }
}
