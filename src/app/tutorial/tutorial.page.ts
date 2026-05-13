import { Component, NgZone } from '@angular/core';
import { NavController } from '@ionic/angular';

export interface TutorialSlide {
  icon: string;
  iconColor: string;
  accentGlow: string;
  tag: string;
  title: string;
  subtitle: string;
  desc: string;
  steps: { icon: string; text: string }[];
  tip?: string;
}

@Component({
  selector: 'app-tutorial',
  templateUrl: 'tutorial.page.html',
  styleUrls: ['tutorial.page.scss'],
  standalone: false
})
export class TutorialPage {
  currentSlide = 0;

  slides: TutorialSlide[] = [
    {
      icon: 'shield-half-outline',
      iconColor: '#00f0ff',
      accentGlow: 'rgba(0,240,255,0.3)',
      tag: '01 / 07',
      title: 'ARISE.',
      subtitle: 'Selamat Datang, Hunter',
      desc: 'Hunter Log adalah gym tracker bergaya Solo Leveling. Setiap set yang kamu catat membangun kekuatan nyata — dan mengisi Quest Log-mu.',
      steps: [],
      tip: 'Panduan ini menjelaskan flow lengkap dari Skills → Log Set → Rest Timer → Quest.'
    },
    {
      icon: 'flash-outline',
      iconColor: '#00f0ff',
      accentGlow: 'rgba(0,240,255,0.25)',
      tag: '02 / 07',
      title: 'SKILLS',
      subtitle: 'Pilih Gerakan Latihan',
      desc: 'Tab Skills adalah tempat kamu memilih gerakan gym yang akan dilatih. Semua gerakan dikelompokkan per kategori otot.',
      steps: [
        { icon: 'list-outline', text: 'Buka tab Skills di navbar bawah (ikon petir)' },
        { icon: 'body-outline', text: 'Pilih kategori otot: Chest, Back, Legs, Shoulders, Arms, atau Core' },
        { icon: 'search-outline', text: 'Gunakan kolom pencarian untuk menemukan gerakan spesifik' },
        { icon: 'add-circle-outline', text: 'Ketuk tombol + di samping nama gerakan untuk mulai mencatat' },
      ],
      tip: 'Setiap gerakan menyimpan beban & reps terakhirmu sebagai default.'
    },
    {
      icon: 'barbell-outline',
      iconColor: '#9b59ff',
      accentGlow: 'rgba(155,89,255,0.25)',
      tag: '03 / 07',
      title: 'LOG SET',
      subtitle: 'Catat Beban, Reps & Set',
      desc: 'Setelah ketuk +, modal Log Set muncul. Di sini kamu input detail satu sesi gerakan.',
      steps: [
        { icon: 'layers-outline', text: 'Atur JUMLAH SET (1–10) menggunakan stepper atau ketuk chip 1× / 3× / 4× / 5×' },
        { icon: 'barbell-outline', text: 'Atur BEBAN (kg) dengan tombol –/+ atau chip preset berat' },
        { icon: 'refresh-outline', text: 'Atur REPETISI menggunakan stepper –/+' },
        { icon: 'checkmark-circle-outline', text: 'Ketuk SIMPAN N SET → REST untuk menyimpan semua set sekaligus' },
      ],
      tip: 'Kalau beban barumu lebih tinggi dari PR sebelumnya → animasi PERSONAL RECORD! akan muncul di Rest Timer.'
    },
    {
      icon: 'time-outline',
      iconColor: '#00f0ff',
      accentGlow: 'rgba(0,240,255,0.25)',
      tag: '04 / 07',
      title: 'REST TIMER',
      subtitle: 'Kelola Waktu Istirahat',
      desc: 'Setelah simpan set, kamu otomatis masuk ke halaman Rest Timer. Gunakan ini untuk mengatur jeda antar set.',
      steps: [
        { icon: 'hourglass-outline', text: 'Pilih preset istirahat: 60s, 90s, 2 menit, atau 3 menit' },
        { icon: 'play-circle-outline', text: 'Ketuk MULAI untuk memulai countdown. Ring biru akan berkurang' },
        { icon: 'notifications-outline', text: 'HP akan bergetar saat timer selesai sebagai pengingat' },
        { icon: 'arrow-forward-circle-outline', text: 'Ketuk "Latih Skills Lain" untuk kembali ke Skills dan pilih gerakan berikutnya' },
      ],
      tip: 'Timer berhenti otomatis ketika kamu ketuk "Latih Skills Lain".'
    },
    {
      icon: 'stats-chart-outline',
      iconColor: '#22c55e',
      accentGlow: 'rgba(34,197,94,0.2)',
      tag: '05 / 07',
      title: 'DASHBOARD',
      subtitle: 'Status & Aktivitas',
      desc: 'Dashboard menampilkan ringkasan perjalanan latihanmu secara real-time dari semua set yang sudah dicatat.',
      steps: [
        { icon: 'trending-up-outline', text: 'Grafik Volume menampilkan total kg diangkat per hari (14 hari terakhir)' },
        { icon: 'trophy-outline', text: 'Kartu PR terbaru menampilkan personal record terakhir yang kamu cetak' },
        { icon: 'flame-outline', text: 'Streak hari berturut-turut dihitung dari hari aktif di set_logs' },
        { icon: 'list-circle-outline', text: 'Aktivitas Terakhir menampilkan per-hari: gerakan apa, berapa set, total volume' },
      ],
      tip: 'Data muncul segera setelah kamu menyimpan set pertama — tidak perlu "selesaikan sesi".'
    },
    {
      icon: 'medal-outline',
      iconColor: '#ffd700',
      accentGlow: 'rgba(255,215,0,0.25)',
      tag: '06 / 07',
      title: 'QUEST LOG',
      subtitle: 'Rank & Achievement',
      desc: 'Setiap achievement yang kamu selesaikan memberikan XP. XP yang terkumpul menentukan Hunter Rank-mu.',
      steps: [
        { icon: 'shield-checkmark-outline', text: 'Achievement terbuka otomatis berdasarkan progres nyata — tidak bisa dicurangi' },
        { icon: 'calendar-outline', text: 'Quest berbasis "hari aktif" — bukan jumlah set. 1 hari = 1 latihan' },
        { icon: 'body-outline', text: 'Muscle Rank (Chest/Back/Legs/dll) ditentukan oleh estimated 1RM-mu' },
        { icon: 'arrow-up-circle-outline', text: 'Hunter Rank naik dari F → E → D → C → B → A → S → SS → SSS' },
      ],
      tip: 'Rank D butuh ~20 hari aktif. Rank S butuh 300+ hari aktif. Tidak ada jalan pintas.'
    },
    {
      icon: 'body-outline',
      iconColor: '#ff9800',
      accentGlow: 'rgba(255,152,0,0.25)',
      tag: '07 / 07',
      title: 'MUSCLE RANK',
      subtitle: 'Rank per Kelompok Otot',
      desc: 'Setiap kelompok otot punya rank sendiri berdasarkan Estimated 1RM terbaikmu di kategori tersebut.',
      steps: [
        { icon: 'calculator-outline', text: 'Estimated 1RM = Beban × (1 + Reps / 30) — Formula Epley' },
        { icon: 'pin-outline', text: 'Contoh: 60kg × 8 reps → est. 1RM = 76kg → Chest Rank C' },
        { icon: 'git-commit-outline', text: 'Threshold Chest: F→E (20kg), E→D (40kg), D→C (60kg), C→B (80kg)...' },
        { icon: 'star-outline', text: 'Capai Rank B di semua otot → unlock achievement "Balanced Hunter"' },
      ],
      tip: 'Kamu tidak perlu angkat 1RM sesungguhnya — cukup catat beban dan reps normalmu!'
    },
  ];

  get isFirst(): boolean { return this.currentSlide === 0; }
  get isLast():  boolean { return this.currentSlide === this.slides.length - 1; }
  get progress(): number { return ((this.currentSlide + 1) / this.slides.length) * 100; }

  constructor(private navCtrl: NavController, private zone: NgZone) {}

  next() { if (!this.isLast)  this.zone.run(() => this.currentSlide++); }
  prev() { if (!this.isFirst) this.zone.run(() => this.currentSlide--); }
  goTo(i: number) { this.zone.run(() => this.currentSlide = i); }

  /** Convert #rrggbb → "r,g,b" for use in rgba() expressions in template */
  hexToRgb(hex: string): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `${r},${g},${b}`;
  }

  close() {
    this.zone.run(() => this.navCtrl.navigateBack('/profile'));
  }
}
