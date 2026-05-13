import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { DatabaseService } from './database.service';
import { MuscleRankService, MuscleRank, MUSCLE_RANK_ORDER } from './muscle-rank.service';

// ─── TYPES ───────────────────────────────────────────────────────────────────
export type AchievementRank = 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
export type AchievementCategory = 'awakening' | 'hunter' | 'volume' | 'pr' | 'streak' | 'muscle' | 'monarch';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  lore: string;
  rank: AchievementRank;
  icon: string;
  category: AchievementCategory;
  xp: number;
  secret?: boolean;
  condition: (stats: HunterStats) => boolean;
}

export interface HunterStats {
  activeDays: number;        // distinct days with at least 1 completed set
  totalVolume: number;       // SUM(weight*reps) all time
  totalPRs: number;          // rows in pr_history
  currentStreak: number;
  sessionVolume: number;
  muscleRanks: Record<string, MuscleRank>;
}

export interface UnlockedAchievement {
  achievement_id: string;
  unlocked_at: string;
  seen: number;
}

// ─── RANK META ────────────────────────────────────────────────────────────────
export const RANK_META: Record<AchievementRank, { label: string; color: string; glow: string; bg: string }> = {
  F:   { label: 'F',   color: '#666666', glow: 'rgba(102,102,102,0.3)',  bg: 'rgba(102,102,102,0.06)' },
  E:   { label: 'E',   color: '#9e9e9e', glow: 'rgba(158,158,158,0.4)',  bg: 'rgba(158,158,158,0.08)' },
  D:   { label: 'D',   color: '#4caf50', glow: 'rgba(76,175,80,0.5)',    bg: 'rgba(76,175,80,0.1)'    },
  C:   { label: 'C',   color: '#2196f3', glow: 'rgba(33,150,243,0.5)',   bg: 'rgba(33,150,243,0.1)'   },
  B:   { label: 'B',   color: '#9c27b0', glow: 'rgba(156,39,176,0.5)',   bg: 'rgba(156,39,176,0.1)'   },
  A:   { label: 'A',   color: '#ff9800', glow: 'rgba(255,152,0,0.5)',    bg: 'rgba(255,152,0,0.1)'    },
  S:   { label: 'S',   color: '#f44336', glow: 'rgba(244,67,54,0.6)',    bg: 'rgba(244,67,54,0.12)'   },
  SS:  { label: 'SS',  color: '#e91e63', glow: 'rgba(233,30,99,0.7)',    bg: 'rgba(233,30,99,0.15)'   },
  SSS: { label: 'SSS', color: '#ffd700', glow: 'rgba(255,215,0,0.8)',    bg: 'rgba(255,215,0,0.15)'   },
};

// Helper: compare muscle rank
const rankGte = (stats: HunterStats, cat: string, target: MuscleRank) =>
  MUSCLE_RANK_ORDER[stats.muscleRanks[cat] ?? 'F'] >= MUSCLE_RANK_ORDER[target];

// ─── ACHIEVEMENT DEFINITIONS ──────────────────────────────────────────────────
// XP calibration: Rank D ≈ 30+ active days, Rank S ≈ 300+ active days
export const ALL_ACHIEVEMENTS: Achievement[] = [

  // ── AWAKENING ──────────────────────────────────────────────────────────────
  {
    id: 'awakening', title: 'The Awakening', rank: 'F', icon: 'shield-half-outline',
    category: 'awakening', xp: 800,
    description: 'Log set pertamamu',
    lore: '"Pada hari itu, gerbang terbuka — dan sesuatu di dalam dirimu juga ikut terbuka."',
    condition: s => s.activeDays >= 1,
  },
  {
    id: 'double_dungeon', title: 'Double Dungeon', rank: 'F', icon: 'skull-outline',
    category: 'awakening', xp: 1500,
    description: 'Latihan di 3 hari berbeda',
    lore: '"Sistem tidak mengampuni mereka yang berhenti."',
    condition: s => s.activeDays >= 3,
  },

  // ── HUNTER PROGRESSION (activeDays, bukan sesi — anti-cheat) ──────────────
  {
    id: 'e_rank_hunter', title: 'E-Rank Hunter', rank: 'E', icon: 'star-outline',
    category: 'hunter', xp: 3000,
    description: 'Latihan di 7 hari berbeda',
    lore: '"Bahkan hunter paling lemah pun berani masuk dungeon."',
    condition: s => s.activeDays >= 7,
  },
  {
    id: 'd_rank_hunter', title: 'D-Rank Hunter', rank: 'D', icon: 'star-outline',
    category: 'hunter', xp: 8000,
    description: 'Latihan di 20 hari berbeda',
    lore: '"Kamu sudah membuktikan bahwa kamu lebih dari sekedar penonton."',
    condition: s => s.activeDays >= 20,
  },
  {
    id: 'c_rank_hunter', title: 'C-Rank Hunter', rank: 'C', icon: 'star-outline',
    category: 'hunter', xp: 20000,
    description: 'Latihan di 45 hari berbeda',
    lore: '"Kamu tidak lagi sekadar bertahan hidup — kamu sudah berjuang."',
    condition: s => s.activeDays >= 45,
  },
  {
    id: 'b_rank_hunter', title: 'B-Rank Hunter', rank: 'B', icon: 'star-half-outline',
    category: 'hunter', xp: 60000,
    description: 'Latihan di 90 hari berbeda',
    lore: '"Para monster mulai takut mendengar namamu."',
    condition: s => s.activeDays >= 90,
  },
  {
    id: 'a_rank_hunter', title: 'A-Rank Hunter', rank: 'A', icon: 'star',
    category: 'hunter', xp: 150000,
    description: 'Latihan di 180 hari berbeda',
    lore: '"Kamu berdiri di mana sedikit orang berani menginjak."',
    condition: s => s.activeDays >= 180,
  },
  {
    id: 's_rank_hunter', title: 'S-Rank Hunter', rank: 'S', icon: 'flame',
    category: 'hunter', xp: 400000,
    description: 'Latihan di 300 hari berbeda',
    lore: '"Hanya segelintir hunter di dunia yang bisa mengklaim rank ini."',
    condition: s => s.activeDays >= 300,
  },
  {
    id: 'national_level', title: 'National Level Hunter', rank: 'SS', icon: 'planet',
    category: 'hunter', xp: 1000000,
    description: 'Latihan di 500 hari berbeda — setengah dekade konsistensi',
    lore: '"Pemerintah memperhatikan. Dunia memperhatikan."',
    condition: s => s.activeDays >= 500,
  },
  {
    id: 'shadow_monarch', title: 'Shadow Monarch', rank: 'SSS', icon: 'moon',
    category: 'monarch', xp: 5000000, secret: true,
    description: 'Latihan di 800 hari berbeda',
    lore: '"Aku seorang diri yang terus naik level. Aku seorang diri yang berdiri di puncak."',
    condition: s => s.activeDays >= 800,
  },

  // ── VOLUME GATES ───────────────────────────────────────────────────────────
  {
    id: 'first_ton', title: 'Iron Bones', rank: 'F', icon: 'barbell-outline',
    category: 'volume', xp: 1000,
    description: 'Angkat total 5,000 kg',
    lore: '"Lima ribu kilo terukir dari besi dan tekad."',
    condition: s => s.totalVolume >= 5000,
  },
  {
    id: 'ten_tons', title: 'Gate Crusher', rank: 'D', icon: 'barbell-outline',
    category: 'volume', xp: 5000,
    description: 'Angkat total 50,000 kg',
    lore: '"Lima puluh ton gaya mentah. Gerbang itu retak."',
    condition: s => s.totalVolume >= 50000,
  },
  {
    id: 'fifty_tons', title: 'Dungeon Breaker', rank: 'C', icon: 'barbell',
    category: 'volume', xp: 15000,
    description: 'Angkat total 200,000 kg',
    lore: '"Kamu telah merobek dua ratus ton resistansi."',
    condition: s => s.totalVolume >= 200000,
  },
  {
    id: 'hundred_tons', title: 'Mana Surge', rank: 'B', icon: 'barbell',
    category: 'volume', xp: 50000,
    description: 'Angkat total 500,000 kg',
    lore: '"Mana memancar dari setiap gerakanmu."',
    condition: s => s.totalVolume >= 500000,
  },
  {
    id: 'half_million', title: 'Raid Boss Slayer', rank: 'A', icon: 'trending-up',
    category: 'volume', xp: 150000,
    description: 'Angkat total 1,500,000 kg',
    lore: '"Satu setengah juta kilo. Raid boss tidak punya kesempatan."',
    condition: s => s.totalVolume >= 1500000,
  },
  {
    id: 'one_million', title: 'Monarch of Iron', rank: 'S', icon: 'diamond',
    category: 'volume', xp: 500000, secret: true,
    description: 'Angkat total 5,000,000 kg',
    lore: '"Lima juta kilo. Bahkan tanah tunduk pada langkahmu."',
    condition: s => s.totalVolume >= 5000000,
  },
  {
    id: 'single_session_beast', title: 'Dungeon Sweep', rank: 'B', icon: 'flash',
    category: 'volume', xp: 8000,
    description: 'Capai 5,000 kg volume dalam satu hari latihan',
    lore: '"Kamu menyapu dungeon sebelum orang lain sempat berkedip."',
    condition: s => s.sessionVolume >= 5000,
  },

  // ── PERSONAL RECORDS ───────────────────────────────────────────────────────
  {
    id: 'first_pr', title: 'First Blood', rank: 'F', icon: 'trophy-outline',
    category: 'pr', xp: 1200,
    description: 'Cetak Personal Record pertamamu',
    lore: '"Sistem mencatat kekuatanmu untuk pertama kali."',
    condition: s => s.totalPRs >= 1,
  },
  {
    id: 'five_prs', title: 'Power Spike', rank: 'D', icon: 'trophy-outline',
    category: 'pr', xp: 5000,
    description: 'Cetak 10 Personal Record',
    lore: '"Sepuluh kali sistem memperbarui rekormu."',
    condition: s => s.totalPRs >= 10,
  },
  {
    id: 'twenty_prs', title: 'Stat Window Warrior', rank: 'C', icon: 'trophy',
    category: 'pr', xp: 18000,
    description: 'Cetak 30 Personal Record',
    lore: '"Setiap stat di stat window-mu bersinar lebih terang."',
    condition: s => s.totalPRs >= 30,
  },
  {
    id: 'fifty_prs', title: 'Limit Breaker', rank: 'A', icon: 'medal',
    category: 'pr', xp: 80000, secret: true,
    description: 'Cetak 75 Personal Record',
    lore: '"Kamu tidak hanya mencapai langit-langit. Kamu menembusnya."',
    condition: s => s.totalPRs >= 75,
  },

  // ── STREAK ─────────────────────────────────────────────────────────────────
  {
    id: 'streak_3', title: 'Daily Quest', rank: 'F', icon: 'flame-outline',
    category: 'streak', xp: 1500,
    description: 'Streak 3 hari berturut-turut',
    lore: '"Tiga hari berturut-turut. Sistem menyetujui."',
    condition: s => s.currentStreak >= 3,
  },
  {
    id: 'streak_7', title: 'Weekly Raid', rank: 'E', icon: 'flame-outline',
    category: 'streak', xp: 4000,
    description: 'Streak 7 hari — satu minggu penuh',
    lore: '"Tujuh hari tanpa jeda. Hunter sejati tidak berhenti."',
    condition: s => s.currentStreak >= 7,
  },
  {
    id: 'streak_14', title: 'Iron Will', rank: 'D', icon: 'flame',
    category: 'streak', xp: 12000,
    description: 'Streak 14 hari',
    lore: '"Dua minggu penggilingan tanpa henti. Kehendakmu telah ditempa."',
    condition: s => s.currentStreak >= 14,
  },
  {
    id: 'streak_30', title: 'Guild Master', rank: 'C', icon: 'bonfire-outline',
    category: 'streak', xp: 35000,
    description: 'Streak 30 hari — satu bulan penuh',
    lore: '"Sebulan tanpa putus. Guild-guild mencari kepemimpinanmu."',
    condition: s => s.currentStreak >= 30,
  },
  {
    id: 'streak_100', title: 'Unbroken', rank: 'SS', icon: 'bonfire',
    category: 'streak', xp: 300000, secret: true,
    description: 'Streak 100 hari',
    lore: '"Seratus hari. Bahkan Sistem terpesona."',
    condition: s => s.currentStreak >= 100,
  },

  // ── MUSCLE RANK ACHIEVEMENTS ───────────────────────────────────────────────
  // Chest
  {
    id: 'chest_c', title: 'Iron Chest', rank: 'C', icon: 'body-outline',
    category: 'muscle', xp: 3000,
    description: 'Capai Rank C pada otot Chest (est. 1RM ≥ 60kg)',
    lore: '"Dadamu kini lebih kuat dari baja."',
    condition: s => rankGte(s, 'Chest', 'C'),
  },
  {
    id: 'chest_a', title: 'Steel Chest', rank: 'A', icon: 'body',
    category: 'muscle', xp: 20000,
    description: 'Capai Rank A pada otot Chest (est. 1RM ≥ 100kg)',
    lore: '"100kg dada — kamu sudah melampaui batas rata-rata."',
    condition: s => rankGte(s, 'Chest', 'A'),
  },
  {
    id: 'chest_s', title: 'Chest of the Monarch', rank: 'S', icon: 'body',
    category: 'muscle', xp: 80000, secret: true,
    description: 'Capai Rank S pada otot Chest (est. 1RM ≥ 120kg)',
    lore: '"Dada Sang Monarki."',
    condition: s => rankGte(s, 'Chest', 'S'),
  },
  // Back
  {
    id: 'back_c', title: 'Iron Back', rank: 'C', icon: 'body-outline',
    category: 'muscle', xp: 3000,
    description: 'Capai Rank C pada otot Back (est. 1RM ≥ 60kg)',
    lore: '"Punggungmu sekuat tembok penjara dungeon."',
    condition: s => rankGte(s, 'Back', 'C'),
  },
  {
    id: 'back_a', title: 'Steel Back', rank: 'A', icon: 'body',
    category: 'muscle', xp: 20000,
    description: 'Capai Rank A pada otot Back (est. 1RM ≥ 100kg)',
    lore: '"Punggung baja. Tidak ada beban yang bisa mematahkanmu."',
    condition: s => rankGte(s, 'Back', 'A'),
  },
  {
    id: 'back_s', title: 'Back of the Monarch', rank: 'S', icon: 'body',
    category: 'muscle', xp: 80000, secret: true,
    description: 'Capai Rank S pada otot Back (est. 1RM ≥ 120kg)',
    lore: '"Punggung Sang Monarki."',
    condition: s => rankGte(s, 'Back', 'S'),
  },
  // Legs
  {
    id: 'legs_c', title: 'Iron Legs', rank: 'C', icon: 'body-outline',
    category: 'muscle', xp: 3000,
    description: 'Capai Rank C pada otot Legs (est. 1RM ≥ 75kg)',
    lore: '"Kakimu kini membawa kekuatan seorang hunter sejati."',
    condition: s => rankGte(s, 'Legs', 'C'),
  },
  {
    id: 'legs_a', title: 'Thunder Legs', rank: 'A', icon: 'body',
    category: 'muscle', xp: 20000,
    description: 'Capai Rank A pada otot Legs (est. 1RM ≥ 130kg)',
    lore: '"Kakimu menggelegar seperti petir."',
    condition: s => rankGte(s, 'Legs', 'A'),
  },
  {
    id: 'legs_s', title: 'Legs of the Monarch', rank: 'S', icon: 'body',
    category: 'muscle', xp: 80000, secret: true,
    description: 'Capai Rank S pada otot Legs (est. 1RM ≥ 160kg)',
    lore: '"Kaki Sang Monarki."',
    condition: s => rankGte(s, 'Legs', 'S'),
  },
  // Shoulders
  {
    id: 'shoulders_a', title: 'Boulder Shoulders', rank: 'A', icon: 'body',
    category: 'muscle', xp: 20000,
    description: 'Capai Rank A pada otot Shoulders (est. 1RM ≥ 70kg)',
    lore: '"Bahumu sebesar batu dungeon."',
    condition: s => rankGte(s, 'Shoulders', 'A'),
  },
  // Arms
  {
    id: 'arms_a', title: 'Iron Fist', rank: 'A', icon: 'body',
    category: 'muscle', xp: 20000,
    description: 'Capai Rank A pada otot Arms (est. 1RM ≥ 50kg)',
    lore: '"Tinjumu sekarang adalah senjata."',
    condition: s => rankGte(s, 'Arms', 'A'),
  },
  // All Muscles
  {
    id: 'all_muscles_b', title: 'Balanced Hunter', rank: 'B', icon: 'fitness',
    category: 'muscle', xp: 50000, secret: true,
    description: 'Semua kelompok otot mencapai Rank B atau lebih tinggi',
    lore: '"Seorang hunter yang seimbang tidak punya kelemahan."',
    condition: s => ['Chest','Back','Legs','Shoulders','Arms','Core'].every(c => rankGte(s, c, 'B')),
  },

  // ── MONARCH / SECRET ───────────────────────────────────────────────────────
  {
    id: 'arise', title: 'ARISE.', rank: 'SSS', icon: 'eye',
    category: 'monarch', xp: 2000000, secret: true,
    description: 'Selesaikan 20 achievement lain',
    lore: '"ARISE. Prajurit bayangan — bangkitlah dari medan perang."',
    condition: _ => false, // checked manually in checkAll
  },
];

// ─── SERVICE ─────────────────────────────────────────────────────────────────
@Injectable({ providedIn: 'root' })
export class AchievementService {
  justUnlocked$ = new BehaviorSubject<Achievement | null>(null);
  private unlockedIds = new Set<string>();
  private loaded = false;

  constructor(
    private dbService: DatabaseService,
    private muscleRankService: MuscleRankService
  ) {
    this.dbService.isReady$.subscribe(async ready => {
      if (ready) await this.loadUnlocked();
    });
  }

  async loadUnlocked() {
    const db = this.dbService.getDb();
    const res = await db.query('SELECT achievement_id FROM user_achievements');
    this.unlockedIds = new Set((res.values || []).map((r: any) => r.achievement_id));
    this.loaded = true;
  }

  async getAllUnlocked(): Promise<UnlockedAchievement[]> {
    const db = this.dbService.getDb();
    const res = await db.query('SELECT * FROM user_achievements ORDER BY unlocked_at DESC');
    return (res.values || []) as UnlockedAchievement[];
  }

  async markAllSeen() {
    const db = this.dbService.getDb();
    await db.run('UPDATE user_achievements SET seen = 1 WHERE seen = 0');
  }

  async unseenCount(): Promise<number> {
    const db = this.dbService.getDb();
    const res = await db.query('SELECT COUNT(*) as cnt FROM user_achievements WHERE seen = 0');
    return (res.values?.[0]?.cnt ?? 0) as number;
  }

  async checkAll(sessionVolume: number = 0) {
    if (!this.loaded) await this.loadUnlocked();
    const stats = await this.buildStats(sessionVolume);
    const newlyUnlocked: Achievement[] = [];

    for (const ach of ALL_ACHIEVEMENTS) {
      if (this.unlockedIds.has(ach.id)) continue;
      const passes = ach.id === 'arise'
        ? this.unlockedIds.size >= 20
        : ach.condition(stats);
      if (passes) {
        await this.unlock(ach.id);
        newlyUnlocked.push(ach);
      }
    }

    for (let i = 0; i < newlyUnlocked.length; i++) {
      setTimeout(() => { this.justUnlocked$.next(newlyUnlocked[i]); }, i * 4500);
    }
  }

  private async unlock(id: string) {
    const db = this.dbService.getDb();
    await db.run(
      'INSERT OR IGNORE INTO user_achievements (achievement_id, unlocked_at, seen) VALUES (?, ?, 0)',
      [id, new Date().toISOString()]
    );
    this.unlockedIds.add(id);
  }

  private async buildStats(sessionVolume: number): Promise<HunterStats> {
    const db = this.dbService.getDb();

    // Run all queries concurrently instead of sequentially
    const [daysRes, volRes, prRes, streak, muscleRanks] = await Promise.all([
      db.query(`
        SELECT COUNT(DISTINCT date(logged_at)) as cnt
        FROM set_logs WHERE logged_at IS NOT NULL AND is_completed = 1
      `),
      db.query(`
        SELECT COALESCE(SUM(weight * reps), 0) as vol FROM set_logs WHERE is_completed = 1
      `),
      db.query('SELECT COUNT(id) as cnt FROM pr_history'),
      this.dbService.calculateStreak(),
      this.muscleRankService.getMuscleRankMap(),
    ]);

    return {
      activeDays:     daysRes.values?.[0]?.cnt ?? 0,
      totalVolume:    volRes.values?.[0]?.vol  ?? 0,
      totalPRs:       prRes.values?.[0]?.cnt   ?? 0,
      currentStreak:  streak,
      sessionVolume,
      muscleRanks,
    };
  }

  isUnlocked(id: string): boolean { return this.unlockedIds.has(id); }

  getAchievement(id: string): Achievement | undefined {
    return ALL_ACHIEVEMENTS.find(a => a.id === id);
  }

  getTotalXP(): number {
    return ALL_ACHIEVEMENTS
      .filter(a => this.unlockedIds.has(a.id))
      .reduce((sum, a) => sum + a.xp, 0);
  }

  // Rank thresholds calibrated: Rank D ≈ 2-4 months serious training
  getHunterRank(): AchievementRank {
    const xp = this.getTotalXP();
    if (xp >= 8000000) return 'SSS';
    if (xp >= 2000000) return 'SS';
    if (xp >= 600000)  return 'S';
    if (xp >= 200000)  return 'A';
    if (xp >= 70000)   return 'B';
    if (xp >= 20000)   return 'C';
    if (xp >= 6000)    return 'D';
    if (xp >= 1500)    return 'E';
    return 'F';
  }

  getNextRankXP(): { current: number; needed: number; rank: AchievementRank } {
    const xp = this.getTotalXP();
    const thresholds: [number, AchievementRank][] = [
      [1500, 'E'], [6000, 'D'], [20000, 'C'], [70000, 'B'],
      [200000, 'A'], [600000, 'S'], [2000000, 'SS'], [8000000, 'SSS'],
    ];
    for (const [needed, rank] of thresholds) {
      if (xp < needed) return { current: xp, needed, rank };
    }
    return { current: xp, needed: xp, rank: 'SSS' };
  }
}
