'use client';

/**
 * ============================================================================
 * MENUJU KOMPRE — LULUS KEDOKTERAN (SRS V1.0)
 * Migrasi 1:1 dari menuju-kompre.html ke Next.js App Router + Supabase (Vercel)
 * ============================================================================
 * Fitur utama:
 * 1. Dashboard: Welcome Banner, Countdown Ujian (UKNPDPD/AKTAPRO/KOMPRE UMY),
 *    Doughnut Chart & Bar Chart SVG interaktif, Jadwal Hari Ini, & Statistik.
 * 2. Jadwal: Kalender bulanan, tambah/pindah/hapus jadwal, grouping bidang,
 *    checklist terpisah dari progres materi, & simulasi sync Google Calendar.
 * 3. Topik: 17 bidang kedokteran, filter gabungan (SKDI 2012, SKD 2026,
 *    Prioritas, Status), tambah materi (owner), & popup progres/catatan/referensi.
 * 4. Catatan Materi: Perpustakaan catatan dengan pencarian, filter, & modal baca.
 * 5. Latihan Soal: Bank soal, runner interaktif + pembahasan, antrean AI, & riwayat.
 * 6. Try Out: Paket CBT, preview ketentuan, timer deadline otomatis + autosave,
 *    ragu-ragu, navigasi grid, konfirmasi akhir, & pembahasan scroll panjang.
 * 7. Profil & Pengaturan: Nama, zona waktu, status sync Supabase, & reset data.
 *
 * Catatan: Tidak membutuhkan package eksternal baru (menggunakan inline SVG
 * & Tailwind warna bawaan `teal-*` agar pasti ter-build bersih di Vercel).
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/* ============================================================================
   TIPE DATA TYPESCRIPT (STRICT MODE SAFE)
============================================================================ */

type RouteId =
  | 'dashboard'
  | 'jadwal'
  | 'topik'
  | 'catatan'
  | 'latihan'
  | 'tryout'
  | 'profil';

type UserRole = 'owner' | 'student';
type MaterialStatus = 'Not Started' | 'In Progress' | 'Done' | 'Deadline Review';
type MaterialPriority = 'Tinggi' | 'Sedang' | 'Rendah';
type AiDraftStatus = 'Processing' | 'Needs Review' | 'Verified' | 'Published' | 'Rejected';
type ToastType = 'success' | 'info' | 'warn' | 'error';

interface Field {
  id: string;
  name: string;
  icon: string;
  color: string;
}

interface Topic {
  id: string;
  fieldId: string;
  name: string;
}

interface Material {
  id: string;
  fieldId: string;
  topicId: string;
  title: string;
  skdi: string;
  skd: string;
  priority: MaterialPriority;
  driveUrl: string;
  createdBy: string;
}

interface MaterialProgress {
  status: MaterialStatus;
  updatedAt: string;
}

interface NoteItem {
  id: string;
  materialId: string;
  title: string;
  content: string;
  attachmentName: string;
  createdAt: string;
}

interface ReferenceItem {
  id: string;
  materialId: string;
  title: string;
  url: string;
}

interface ScheduleMaterialItem {
  materialId: string;
  done: boolean;
}

interface Schedule {
  id: string;
  date: string;
  title: string;
  note: string;
  items: ScheduleMaterialItem[];
  googleEventId: string | null;
}

interface QuestionOption {
  key: string;
  text: string;
}

interface Question {
  id: string;
  fieldId: string;
  topicId: string;
  materialId: string | null;
  status: string;
  stem: string;
  options: QuestionOption[];
  answer: string;
  explanation: string;
  otherOptions: string;
  reference: string;
  keywords: string;
}

interface QuestionBank {
  id: string;
  fieldId: string;
  topicId: string;
  title: string;
  description: string;
  status: string;
  questionIds: string[];
}

interface AiDraft {
  id: string;
  sourceFile: string;
  answerKeyFile: string;
  fieldId: string;
  stem: string;
  answer: string;
  optionsText: string;
  status: AiDraftStatus;
  note: string;
  createdAt: string;
}

interface PracticeAttempt {
  id: string;
  bankId: string;
  date: string;
  total: number;
  correct: number;
  wrong: number;
  score: number;
  durationSec: number;
  answers: Record<string, string>;
}

interface TryOut {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  questionIds: string[];
  rules: string[];
}

interface TryOutAttempt {
  id: string;
  tryoutId: string;
  date: string;
  total: number;
  correct: number;
  wrong: number;
  unanswered: number;
  score: number;
  durationSec: number;
  answers: Record<string, string>;
}

interface ActiveTryOut {
  tryoutId: string;
  startedAt: number;
  deadlineAt: number;
  durationSec: number;
  currentIdx: number;
  answers: Record<string, string>;
  doubts: Record<string, boolean>;
}

interface ExamDate {
  id: string;
  name: string;
  date: string;
}

interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  timezone: string;
  googleCalendar: {
    connected: boolean;
    calendarName: string;
  };
}

interface AppState {
  currentUser: CurrentUser;
  examDates: ExamDate[];
  fields: Field[];
  topics: Topic[];
  materials: Material[];
  progress: Record<string, MaterialProgress>;
  notes: NoteItem[];
  references: ReferenceItem[];
  schedules: Schedule[];
  banks: QuestionBank[];
  questions: Question[];
  aiDrafts: AiDraft[];
  practiceAttempts: PracticeAttempt[];
  tryouts: TryOut[];
  tryoutAttempts: TryOutAttempt[];
  activeTryout: ActiveTryOut | null;
}

interface PracticeSession {
  bankId: string;
  idx: number;
  answers: Record<string, string>;
  revealed: Record<string, boolean>;
  startedAt: number;
}

interface ToastMessage {
  id: string;
  text: string;
  type: ToastType;
}

type ActiveModal =
  | { type: 'editExams' }
  | { type: 'addSchedule'; defaultDate: string }
  | { type: 'moveSchedule'; scheduleId: string }
  | { type: 'addMaterial' }
  | { type: 'material'; materialId: string }
  | { type: 'readNote'; noteId: string }
  | { type: 'uploadPdf'; mode: 'practice' | 'tryout' }
  | { type: 'confirmFinishTryout' }
  | { type: 'confirmResetData' }
  | null;

/* ============================================================================
   DATA AWAL (IDENTIK DENGAN MENUJU-KOMPRE.HTML — SRS V1.0)
============================================================================ */

const BASE_STORAGE_KEY = 'menuju_kompre_state_v1';

const INITIAL_FIELDS: Field[] = [
  { id: 'f-kulit', name: 'Kulit', icon: 'sparkles', color: 'rose' },
  { id: 'f-itr', name: 'Infeksi Tropis Respirasi', icon: 'wind', color: 'sky' },
  { id: 'f-psikiatri', name: 'Psikiatri', icon: 'brain', color: 'purple' },
  { id: 'f-obgyn', name: 'Obgyn', icon: 'baby', color: 'pink' },
  { id: 'f-tht', name: 'THT', icon: 'ear', color: 'amber' },
  { id: 'f-kardio', name: 'Kardiologi', icon: 'heart-pulse', color: 'red' },
  { id: 'f-geh', name: 'GEH', icon: 'utensils', color: 'orange' },
  { id: 'f-muskulo', name: 'Muskulo', icon: 'bone', color: 'stone' },
  { id: 'f-bedah', name: 'Bedah', icon: 'scissors', color: 'slate' },
  { id: 'f-saraf', name: 'Saraf', icon: 'activity', color: 'indigo' },
  { id: 'f-mata', name: 'Mata', icon: 'eye', color: 'teal' },
  { id: 'f-hemato', name: 'Hematologi', icon: 'droplets', color: 'rose' },
  { id: 'f-forensik', name: 'Forensik', icon: 'scale', color: 'zinc' },
  { id: 'f-nefro', name: 'Nefrologi', icon: 'filter', color: 'cyan' },
  { id: 'f-pediatri', name: 'Pediatri', icon: 'smile', color: 'emerald' },
  { id: 'f-endokrin', name: 'Endokrin', icon: 'flask-conical', color: 'violet' },
  { id: 'f-ikm', name: 'IKM', icon: 'users', color: 'blue' }
];

const FIELD_COLOR_MAP: Record<string, string> = {
  rose: 'bg-rose-50 text-rose-600 border-rose-100',
  sky: 'bg-sky-50 text-sky-600 border-sky-100',
  purple: 'bg-purple-50 text-purple-600 border-purple-100',
  pink: 'bg-pink-50 text-pink-600 border-pink-100',
  amber: 'bg-amber-50 text-amber-600 border-amber-100',
  red: 'bg-red-50 text-red-600 border-red-100',
  orange: 'bg-orange-50 text-orange-600 border-orange-100',
  stone: 'bg-stone-100 text-stone-600 border-stone-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  indigo: 'bg-indigo-50 text-indigo-600 border-indigo-100',
  teal: 'bg-teal-50 text-teal-600 border-teal-100',
  zinc: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  cyan: 'bg-cyan-50 text-cyan-600 border-cyan-100',
  emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  violet: 'bg-violet-50 text-violet-600 border-violet-100',
  blue: 'bg-blue-50 text-blue-600 border-blue-100'
};

const INITIAL_TOPICS: Topic[] = [
  { id: 't-kulit-1', fieldId: 'f-kulit', name: 'Dermatitis & Eksim' },
  { id: 't-kulit-2', fieldId: 'f-kulit', name: 'Papuloskuamosa' },
  { id: 't-itr-1', fieldId: 'f-itr', name: 'Infeksi Saluran Napas' },
  { id: 't-itr-2', fieldId: 'f-itr', name: 'Penyakit Tropis' },
  { id: 't-psi-1', fieldId: 'f-psikiatri', name: 'Gangguan Mood & Psikotik' },
  { id: 't-obg-1', fieldId: 'f-obgyn', name: 'Obstetri Patologis' },
  { id: 't-tht-1', fieldId: 'f-tht', name: 'Telinga & Vestibular' },
  { id: 't-kar-1', fieldId: 'f-kardio', name: 'Sindrom Koroner & Gagal Jantung' },
  { id: 't-geh-1', fieldId: 'f-geh', name: 'Saluran Cerna Atas & Hati' },
  { id: 't-mus-1', fieldId: 'f-muskulo', name: 'Trauma & Sendi' },
  { id: 't-bed-1', fieldId: 'f-bedah', name: 'Bedah Digestif' },
  { id: 't-sar-1', fieldId: 'f-saraf', name: 'Serebrovaskular & Nyeri Kepala' },
  { id: 't-mat-1', fieldId: 'f-mata', name: 'Lensa & Refraksi' },
  { id: 't-hem-1', fieldId: 'f-hemato', name: 'Anemia & Hemostasis' },
  { id: 't-for-1', fieldId: 'f-forensik', name: 'Traumatologi & Tanatologi' },
  { id: 't-nef-1', fieldId: 'f-nefro', name: 'Penyakit Ginjal Akut & Kronis' },
  { id: 't-ped-1', fieldId: 'f-pediatri', name: 'Tumbuh Kembang & Infeksi Anak' },
  { id: 't-end-1', fieldId: 'f-endokrin', name: 'Metabolik & Tiroid' },
  { id: 't-ikm-1', fieldId: 'f-ikm', name: 'Epidemiologi & Biostatistik' }
];

const INITIAL_MATERIALS: Material[] = [
  { id: 'm-1', fieldId: 'f-kulit', topicId: 't-kulit-1', title: 'Dermatitis Atopik', skdi: '4A', skd: 'Tuntas', priority: 'Tinggi', driveUrl: 'https://drive.google.com', createdBy: 'Pengelola Utama' },
  { id: 'm-2', fieldId: 'f-kulit', topicId: 't-kulit-2', title: 'Psoriasis Vulgaris', skdi: '3A', skd: 'Tx Awal & Rujuk', priority: 'Sedang', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-3', fieldId: 'f-kulit', topicId: 't-kulit-1', title: 'Dermatitis Kontak Alergi', skdi: '4A', skd: 'Tuntas', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-4', fieldId: 'f-itr', topicId: 't-itr-1', title: 'Tuberkulosis Paru (TB)', skdi: '4A', skd: 'Tuntas', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-5', fieldId: 'f-itr', topicId: 't-itr-2', title: 'Demam Berdarah Dengue (DBD)', skdi: '4A', skd: 'Tuntas', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-6', fieldId: 'f-itr', topicId: 't-itr-1', title: 'Pneumonia Komunitas', skdi: '4A', skd: 'Tuntas', priority: 'Sedang', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-7', fieldId: 'f-psikiatri', topicId: 't-psi-1', title: 'Skizofrenia', skdi: '3A', skd: 'Tx Awal & Rujuk', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-8', fieldId: 'f-psikiatri', topicId: 't-psi-1', title: 'Episode Depresi Berat', skdi: '3A', skd: 'Campuran', priority: 'Sedang', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-9', fieldId: 'f-obgyn', topicId: 't-obg-1', title: 'Preeklampsia & Eklampsia', skdi: '3B', skd: 'Tx Awal & Rujuk', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-10', fieldId: 'f-obgyn', topicId: 't-obg-1', title: 'Perdarahan Pasca Salin (HPP)', skdi: '3B', skd: 'Tx Awal & Rujuk', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-11', fieldId: 'f-tht', topicId: 't-tht-1', title: 'Otitis Media Akut (OMA)', skdi: '4A', skd: 'Tuntas', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-12', fieldId: 'f-kardio', topicId: 't-kar-1', title: 'Sindrom Koroner Akut (STEMI/NSTEMI)', skdi: '3B', skd: 'Tx Awal & Rujuk', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-13', fieldId: 'f-kardio', topicId: 't-kar-1', title: 'Hipertensi Esensial', skdi: '4A', skd: 'Tuntas', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-14', fieldId: 'f-geh', topicId: 't-geh-1', title: 'GERD & Dispepsia', skdi: '4A', skd: 'Tuntas', priority: 'Sedang', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-15', fieldId: 'f-geh', topicId: 't-geh-1', title: 'Hepatitis B Kronis', skdi: '3A', skd: 'Campuran', priority: 'Sedang', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-16', fieldId: 'f-muskulo', topicId: 't-mus-1', title: 'Osteoartritis', skdi: '3A', skd: 'Campuran', priority: 'Rendah', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-17', fieldId: 'f-bedah', topicId: 't-bed-1', title: 'Appendisitis Akut', skdi: '3B', skd: 'Tx Awal & Rujuk', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-18', fieldId: 'f-bedah', topicId: 't-bed-1', title: 'Ileus Obstruktif', skdi: '3B', skd: 'Tx Awal & Rujuk', priority: 'Sedang', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-19', fieldId: 'f-saraf', topicId: 't-sar-1', title: 'Stroke Iskemik Akut', skdi: '3B', skd: 'Tx Awal & Rujuk', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-20', fieldId: 'f-mata', topicId: 't-mat-1', title: 'Katarak Senilis', skdi: '2', skd: 'Tx Awal & Rujuk', priority: 'Sedang', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-21', fieldId: 'f-hemato', topicId: 't-hem-1', title: 'Anemia Defisiensi Besi', skdi: '4A', skd: 'Tuntas', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-22', fieldId: 'f-forensik', topicId: 't-for-1', title: 'Visum et Repertum & Luka', skdi: '4A', skd: 'Tuntas', priority: 'Sedang', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-23', fieldId: 'f-nefro', topicId: 't-nef-1', title: 'Penyakit Ginjal Kronik (CKD)', skdi: '2', skd: 'Tx Awal & Rujuk', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-24', fieldId: 'f-pediatri', topicId: 't-ped-1', title: 'Kejang Demam', skdi: '4A', skd: 'Tuntas', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-25', fieldId: 'f-endokrin', topicId: 't-end-1', title: 'Diabetes Melitus Tipe 2', skdi: '4A', skd: 'Tuntas', priority: 'Tinggi', driveUrl: '', createdBy: 'Pengelola Utama' },
  { id: 'm-26', fieldId: 'f-ikm', topicId: 't-ikm-1', title: 'Desain Penelitian & Uji Hipotesis', skdi: '4A', skd: 'Tuntas', priority: 'Sedang', driveUrl: '', createdBy: 'Pengelola Utama' }
];

const INITIAL_BANKS: QuestionBank[] = [
  { id: 'qb-1', fieldId: 'f-kulit', topicId: 't-kulit-1', title: 'Paket Kilat Dermatologi UKNPDPD', description: 'Latihan soal kasus dermatitis, psoriasis, dan efloresensi kulit tersering.', status: 'Published', questionIds: ['q-1', 'q-2', 'q-3'] },
  { id: 'qb-2', fieldId: 'f-kardio', topicId: 't-kar-1', title: 'Kardiologi Gawat Darurat & EKG', description: 'Kasus sindrom koroner akut, hipertensi emergensi, dan aritmia dasar.', status: 'Published', questionIds: ['q-4', 'q-5'] },
  { id: 'qb-3', fieldId: 'f-bedah', topicId: 't-bed-1', title: 'Bedah Digestif & Akut Abdomen', description: 'Penegakan diagnosis awal appendisitis, ileus, dan hernia inkarserata.', status: 'Published', questionIds: ['q-6', 'q-7'] },
  { id: 'qb-4', fieldId: 'f-itr', topicId: 't-itr-2', title: 'Infeksi Tropis & Paru Esensial', description: 'Evaluasi tata laksana lini pertama TB paru dan demam dengue.', status: 'Published', questionIds: ['q-8'] }
];

const INITIAL_QUESTIONS: Question[] = [
  {
    id: 'q-1', fieldId: 'f-kulit', topicId: 't-kulit-1', materialId: 'm-1', status: 'Published',
    stem: 'Seorang anak laki-laki usia 7 tahun dibawa ibunya ke puskesmas dengan keluhan bercak merah gatal di lipat siku dan belakang lutut sejak 2 minggu. Keluhan sering kambuh terutama saat cuaca dingin. Riwayat asma pada ayah (+). Pemeriksaan fisik ditemukan plak eritematosa dengan likenifikasi dan ekskoriasi di fossa kubiti bilateral. Diagnosis paling tepat adalah...',
    options: [
      { key: 'A', text: 'Dermatitis kontak alergi' },
      { key: 'B', text: 'Dermatitis atopik' },
      { key: 'C', text: 'Dermatitis seboroik' },
      { key: 'D', text: 'Psoriasis vulgaris' },
      { key: 'E', text: 'Tinea korporis' }
    ],
    answer: 'B',
    explanation: 'Predileksi di area fleksural (fossa kubiti/poplitea) pada anak disertai riwayat atopi keluarga (asma pada ayah) dan likenifikasi kronis khas untuk Dermatitis Atopik (kriteria Hanifin-Rajka).',
    otherOptions: 'A: membutuhkan riwayat pajanan alergen spesifik. C: predileksi area seboroik berminyak. D: plak eritematosa berskuama tebal di ekstensor. E: lesi polisiklik dengan central healing.',
    reference: 'PPK Dokter di FKTP & Modul Dermatitis Atopik (SKDI 4A)',
    keywords: 'fossa kubiti, atopi, likenifikasi, Hanifin-Rajka'
  },
  {
    id: 'q-2', fieldId: 'f-kulit', topicId: 't-kulit-2', materialId: 'm-2', status: 'Published',
    stem: 'Laki-laki 34 tahun datang dengan keluhan bercak merah bersisik putih tebal di siku, lutut, dan kulit kepala sejak 6 bulan. Bila sisik dikerok perlahan tampak titik-titik perdarahan kecil. Tanda pemeriksaan tersebut dikenal sebagai...',
    options: [
      { key: 'A', text: 'Nikolsky sign' },
      { key: 'B', text: 'Koebner phenomenon' },
      { key: 'C', text: 'Auspitz sign' },
      { key: 'D', text: 'Karsvlek phenomenon' },
      { key: 'E', text: 'Darier sign' }
    ],
    answer: 'C',
    explanation: 'Auspitz sign adalah timbulnya bintik-bintik perdarahan ketika skuama psoriasis diangkat sehingga kapiler papilla dermis yang memanjang terbuka.',
    otherOptions: 'A: pengelupasan epidermis (SJS/Pemfigus). B: lesi muncul di area trauma. D: bercak lilin saat skuama digores. E: urtika setelah goresan pada mastositosis.',
interface SupabaseAuthUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}

interface SupabaseBrowserClient {
  auth: {
    getUser: () => Promise<{ data: { user: SupabaseAuthUser | null }; error: Error | null }>;
    signOut: () => Promise<{ error: Error | null }>;
  };
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: Error | null }>;
      };
    };
    upsert: (
      payload: Record<string, unknown>,
      options?: { onConflict?: string }
    ) => Promise<{ error: Error | null }>;
  };
}

/** Decode base64url (format cookie sesi @supabase/ssr) menjadi string UTF-8 */
function decodeBase64Url(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Ambil project ref dari URL Supabase (mis. https://abcd.supabase.co -> abcd) */
function extractSupabaseProjectRef(supabaseUrl: string): string | null {
  try {
    const host = new URL(supabaseUrl).hostname;
    return host.split('.')[0] || null;
  } catch {
    return null;
  }
}

/** Baca access_token dari cookie @supabase/ssr (tunggal/chunked) atau localStorage */
function readSupabaseAccessToken(projectRef: string | null): string | null {
  if (typeof window === 'undefined' || !projectRef) return null;
  const baseName = `sb-${projectRef}-auth-token`;

  const parseToken = (rawValue: string): string | null => {
    try {
      let val = rawValue;
      try {
        val = decodeURIComponent(rawValue);
      } catch {
        // Biarkan nilai asli bila bukan URI-encoded
      }
      if (val.startsWith('base64-')) {
        val = decodeBase64Url(val.slice('base64-'.length));
      }
      const parsed = JSON.parse(val) as {
        access_token?: unknown;
        currentSession?: { access_token?: unknown };
      };
      if (typeof parsed?.access_token === 'string') return parsed.access_token;
      if (typeof parsed?.currentSession?.access_token === 'string') {
        return parsed.currentSession.access_token;
      }
      return null;
    } catch {
      return null;
    }
  };

  try {
    const cookies = document.cookie ? document.cookie.split(';') : [];
    const exactMatch = cookies
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${baseName}=`));
    if (exactMatch) {
      const token = parseToken(exactMatch.slice(baseName.length + 1));
      if (token) return token;
    }

    const chunkPrefix = `${baseName}.`;
    const chunks = cookies
      .map((c) => c.trim())
      .filter((c) => c.startsWith(chunkPrefix))
      .map((c) => {
        const eqIdx = c.indexOf('=');
        const keyPart = eqIdx >= 0 ? c.slice(0, eqIdx) : c;
        const valPart = eqIdx >= 0 ? c.slice(eqIdx + 1) : '';
        const idx = Number.parseInt(keyPart.slice(chunkPrefix.length), 10);
        return { idx: Number.isNaN(idx) ? 0 : idx, valPart };
      })
      .sort((a, b) => a.idx - b.idx);

    if (chunks.length > 0) {
      const joined = chunks.map((ch) => ch.valPart).join('');
      const token = parseToken(joined);
      if (token) return token;
    }
  } catch {
    // Abaikan jika cookie tidak dapat diakses
  }

  try {
    const stored = window.localStorage.getItem(baseName);
    if (stored) return parseToken(stored);
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }

  return null;
}

/** Bersihkan cookie dan cache sesi lokal Supabase saat logout */
function clearSupabaseSession(projectRef: string | null): void {
  if (typeof window === 'undefined' || !projectRef) return;
  const baseName = `sb-${projectRef}-auth-token`;
  try {
    const cookies = document.cookie ? document.cookie.split(';') : [];
    cookies.forEach((c) => {
      const name = c.trim().split('=')[0];
      if (name === baseName || name.startsWith(`${baseName}.`)) {
        document.cookie = `${name}=; path=/; Max-Age=0`;
      }
    });
  } catch {
    // Abaikan jika cookie tidak dapat dimodifikasi
  }
  try {
    window.localStorage.removeItem(baseName);
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
}

/**
 * Klien Supabase browser ringan tanpa dependensi eksternal (@supabase/ssr).
 * Aman dikompilasi di esbuild/preview lokal (otomatis mode lokal bila env kosong)
 * dan tetap terhubung ke Supabase REST & Auth API saat dipasang di Vercel Next.js.
 */
function getBrowserSupabase(): SupabaseBrowserClient | null {
  try {
    const rawUrl =
      typeof process !== 'undefined' && process.env
        ? process.env.NEXT_PUBLIC_SUPABASE_URL
        : undefined;
    const key =
      typeof process !== 'undefined' && process.env
        ? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
        : undefined;
    if (!rawUrl || !key) return null;

    const baseUrl = rawUrl.replace(/\/+$/, '');
    const projectRef = extractSupabaseProjectRef(baseUrl);

    const buildHeaders = (withJson = false): Record<string, string> => {
      const token = readSupabaseAccessToken(projectRef);
      const headers: Record<string, string> = { apikey: key };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (withJson) headers['Content-Type'] = 'application/json';
      return headers;
    };

    return {
      auth: {
        async getUser() {
          const token = readSupabaseAccessToken(projectRef);
          if (!token) return { data: { user: null }, error: null };
          try {
            const res = await fetch(`${baseUrl}/auth/v1/user`, {
              method: 'GET',
              headers: buildHeaders(false)
            });
            if (!res.ok) {
              return { data: { user: null }, error: new Error(`Auth HTTP ${res.status}`) };
            }
            const user = (await res.json()) as SupabaseAuthUser;
            return { data: { user: user?.id ? user : null }, error: null };
          } catch (err) {
            return {
              data: { user: null },
              error: err instanceof Error ? err : new Error('Gagal membaca sesi Supabase')
            };
          }
        },
        async signOut() {
          try {
            const token = readSupabaseAccessToken(projectRef);
            if (token) {
              await fetch(`${baseUrl}/auth/v1/logout`, {
                method: 'POST',
                headers: buildHeaders(false)
              });
            }
            clearSupabaseSession(projectRef);
            return { error: null };
          } catch (err) {
            clearSupabaseSession(projectRef);
            return {
              error: err instanceof Error ? err : new Error('Gagal keluar dari Supabase')
            };
          }
        }
      },
      from(table: string) {
        return {
          select(columns: string) {
            return {
              eq(column: string, value: string) {
                return {
                  async maybeSingle() {
                    try {
                      const encodedCols = columns
                        .split(',')
                        .map((c) => encodeURIComponent(c.trim()))
                        .join(',');
                      const endpoint = `${baseUrl}/rest/v1/${encodeURIComponent(
                        table
                      )}?select=${encodedCols}&${encodeURIComponent(
                        column
                      )}=eq.${encodeURIComponent(value)}&limit=1`;
                      const res = await fetch(endpoint, {
                        method: 'GET',
                        headers: buildHeaders(false)
                      });
                      if (!res.ok) {
                        return { data: null, error: new Error(`REST HTTP ${res.status}`) };
                      }
                      const rows = (await res.json()) as Record<string, unknown>[];
                      return { data: Array.isArray(rows) ? (rows[0] ?? null) : null, error: null };
                    } catch (err) {
                      return {
                        data: null,
                        error: err instanceof Error ? err : new Error('Gagal mengambil data')
                      };
                    }
                  }
                };
              }
            };
          },
          async upsert(payload: Record<string, unknown>, options?: { onConflict?: string }) {
            try {
              const conflictQuery = options?.onConflict
                ? `?on_conflict=${encodeURIComponent(options.onConflict)}`
                : '';
              const endpoint = `${baseUrl}/rest/v1/${encodeURIComponent(table)}${conflictQuery}`;
              const res = await fetch(endpoint, {
                method: 'POST',
                headers: {
                  ...buildHeaders(true),
                  Prefer: 'resolution=merge-duplicates,return=minimal'
                },
                body: JSON.stringify(payload)
              });
              if (!res.ok) {
                return { error: new Error(`REST upsert HTTP ${res.status}`) };
              }
              return { error: null };
            } catch (err) {
              return {
                error: err instanceof Error ? err : new Error('Gagal menyinkronkan data')
              };
            }
          }
        };
      }
    };
  } catch {
    return null;
  }
}

/** Menggabungkan data tersimpan dengan default agar field baru tetap aman */
function normalizeState(raw: unknown): AppState {
  const def = createDefaultState();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Partial<AppState>;
  return {
    currentUser: {
      ...def.currentUser,
      ...(r.currentUser || {}),
      googleCalendar: {
        ...def.currentUser.googleCalendar,
        ...(r.currentUser?.googleCalendar || {})
      }
    },
    examDates: Array.isArray(r.examDates) && r.examDates.length ? r.examDates : def.examDates,
    fields: Array.isArray(r.fields) && r.fields.length ? r.fields : def.fields,
    topics: Array.isArray(r.topics) ? r.topics : def.topics,
    materials: Array.isArray(r.materials) ? r.materials : def.materials,
    progress: r.progress && typeof r.progress === 'object' ? r.progress : def.progress,
    notes: Array.isArray(r.notes) ? r.notes : def.notes,
    references: Array.isArray(r.references) ? r.references : def.references,
    schedules: Array.isArray(r.schedules) ? r.schedules : def.schedules,
    banks: Array.isArray(r.banks) ? r.banks : def.banks,
    questions: Array.isArray(r.questions) ? r.questions : def.questions,
    aiDrafts: Array.isArray(r.aiDrafts) ? r.aiDrafts : def.aiDrafts,
    practiceAttempts: Array.isArray(r.practiceAttempts) ? r.practiceAttempts : def.practiceAttempts,
    tryouts: Array.isArray(r.tryouts) ? r.tryouts : def.tryouts,
    tryoutAttempts: Array.isArray(r.tryoutAttempts) ? r.tryoutAttempts : def.tryoutAttempts,
    activeTryout: r.activeTryout ?? null
  };
}

/* ============================================================================
   KOMPONEN IKON INLINE SVG (GAYA LUCIDE — TANPA DEPENDENCY EKSTERNAL)
============================================================================ */

function Icon({ name, className = 'w-4 h-4' }: { name: string; className?: string }) {
  const baseProps = {
    className,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true
  };

  switch (name) {
    case 'stethoscope':
      return (
        <svg {...baseProps}>
          <path d="M11 2v2" /><path d="M5 2v2" />
          <path d="M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1" />
          <path d="M8 15a6 6 0 0 0 12 0v-3" /><circle cx="20" cy="10" r="2" />
        </svg>
      );
    case 'layout-dashboard':
      return (
        <svg {...baseProps}>
          <rect x="3" y="3" width="7" height="9" rx="1" />
          <rect x="14" y="3" width="7" height="5" rx="1" />
          <rect x="14" y="12" width="7" height="9" rx="1" />
          <rect x="3" y="16" width="7" height="5" rx="1" />
        </svg>
      );
    case 'calendar-days':
    case 'calendar':
      return (
        <svg {...baseProps}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      );
    case 'calendar-clock':
      return (
        <svg {...baseProps}>
          <path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5" />
          <path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h5" />
          <circle cx="16" cy="16" r="6" /><path d="M16 14v2l1.5 1.5" />
        </svg>
      );
    case 'calendar-plus':
      return (
        <svg {...baseProps}>
          <path d="M21 13V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8" />
          <line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
          <line x1="19" y1="16" x2="19" y2="22" /><line x1="16" y1="19" x2="22" y2="19" />
        </svg>
      );
    case 'calendar-sync':
      return (
        <svg {...baseProps}>
          <path d="M11 10v4h4" /><path d="M11 14l1.5-1.5a4 4 0 1 1 5.5 5.5" />
          <path d="M16 2v4" /><path d="M8 2v4" />
          <path d="M21 8.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4.5" />
          <path d="M3 10h4" />
        </svg>
      );
    case 'book-open':
      return (
        <svg {...baseProps}>
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
          <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
      );
    case 'notebook-pen':
      return (
        <svg {...baseProps}>
          <path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4" />
          <path d="M2 6h4" /><path d="M2 10h4" /><path d="M2 14h4" /><path d="M2 18h4" />
          <path d="M18.4 2.6a2.17 2.17 0 0 1 3 3L16 11l-4 1 1-4Z" />
        </svg>
      );
    case 'clipboard-check':
      return (
        <svg {...baseProps}>
          <rect x="8" y="2" width="8" height="4" rx="1" />
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <path d="m9 14 2 2 4-4" />
        </svg>
      );
    case 'timer':
      return (
        <svg {...baseProps}>
          <line x1="10" y1="2" x2="14" y2="2" /><line x1="12" y1="14" x2="15" y2="11" />
          <circle cx="12" cy="14" r="8" />
        </svg>
      );
    case 'user-cog':
      return (
        <svg {...baseProps}>
          <circle cx="9" cy="7" r="4" /><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
          <circle cx="19" cy="17" r="2.5" /><path d="M19 13v1.5M19 19.5V21M15.5 17H14M24 17h-1.5" />
        </svg>
      );
    case 'log-out':
      return (
        <svg {...baseProps}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      );
    case 'menu':
      return (
        <svg {...baseProps}>
          <line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" />
        </svg>
      );
    case 'x':
      return (<svg {...baseProps}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>);
    case 'plus':
      return (<svg {...baseProps}><path d="M5 12h14" /><path d="M12 5v14" /></svg>);
    case 'pencil':
      return (<svg {...baseProps}><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></svg>);
    case 'search':
      return (<svg {...baseProps}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>);
    case 'chevron-left':
      return (<svg {...baseProps}><path d="m15 18-6-6 6-6" /></svg>);
    case 'chevron-right':
      return (<svg {...baseProps}><path d="m9 18 6-6-6-6" /></svg>);
    case 'arrow-left':
      return (<svg {...baseProps}><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></svg>);
    case 'arrow-up-right':
      return (<svg {...baseProps}><path d="M7 7h10v10" /><path d="M7 17 17 7" /></svg>);
    case 'check':
      return (<svg {...baseProps}><path d="M20 6 9 17l-5-5" /></svg>);
    case 'check-circle-2':
      return (<svg {...baseProps}><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></svg>);
    case 'x-circle':
      return (<svg {...baseProps}><circle cx="12" cy="12" r="10" /><path d="m15 9-6 6" /><path d="m9 9 6 6" /></svg>);
    case 'alert-circle':
      return (<svg {...baseProps}><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>);
    case 'alert-triangle':
      return (<svg {...baseProps}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>);
    case 'circle':
      return (<svg {...baseProps}><circle cx="12" cy="12" r="9" /></svg>);
    case 'clock':
      return (<svg {...baseProps}><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>);
    case 'trash-2':
      return (<svg {...baseProps}><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>);
    case 'paperclip':
      return (<svg {...baseProps}><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>);
    case 'link':
      return (<svg {...baseProps}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>);
    case 'external-link':
      return (<svg {...baseProps}><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></svg>);
    case 'file-text':
      return (<svg {...baseProps}><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" /></svg>);
    case 'sparkles':
      return (<svg {...baseProps}><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" /></svg>);
    case 'cpu':
      return (<svg {...baseProps}><rect x="4" y="4" width="16" height="16" rx="2" /><rect x="9" y="9" width="6" height="6" /><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" /></svg>);
    case 'upload':
      return (<svg {...baseProps}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>);
    case 'list-checks':
      return (<svg {...baseProps}><path d="m3 17 2 2 4-4" /><path d="m3 7 2 2 4-4" /><path d="M13 6h8" /><path d="M13 12h8" /><path d="M13 18h8" /></svg>);
    case 'cloud-check':
      return (<svg {...baseProps}><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" /><path d="m9 14 2 2 4-4" /></svg>);
    case 'wind':
      return (<svg {...baseProps}><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" /><path d="M9.6 4.6A2 2 0 1 1 11 8H2" /><path d="M12.6 19.4A2 2 0 1 0 14 16H2" /></svg>);
    case 'brain':
      return (<svg {...baseProps}><path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44A2.5 2.5 0 0 1 4.5 17a2.5 2.5 0 0 1-1-4.8A2.5 2.5 0 0 1 5 7.5a2.5 2.5 0 0 1 4.5-5.5Z" /><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44A2.5 2.5 0 0 0 19.5 17a2.5 2.5 0 0 0 1-4.8A2.5 2.5 0 0 0 19 7.5a2.5 2.5 0 0 0-4.5-5.5Z" /></svg>);
    case 'baby':
      return (<svg {...baseProps}><circle cx="12" cy="12" r="9" /><path d="M9 10h.01" /><path d="M15 10h.01" /><path d="M10 15c.5.7 1.2 1 2 1s1.5-.3 2-1" /></svg>);
    case 'ear':
      return (<svg {...baseProps}><path d="M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3.5 3.5 0 1 1-7 0" /><path d="M15 8.5a2.5 2.5 0 0 0-5 0v1a2 2 0 1 1 0 4" /></svg>);
    case 'heart-pulse':
      return (<svg {...baseProps}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /><path d="M3.22 12H9.5l1.5-3 2 6 1.5-3h5.27" /></svg>);
    case 'utensils':
      return (<svg {...baseProps}><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" /><path d="M7 2v20" /><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" /></svg>);
    case 'bone':
      return (<svg {...baseProps}><path d="M17 10c.7-.7 1.69 0 2.5 0a2.5 2.5 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.5 2.5 0 1 0-5 0c0 .81.7 1.8 0 2.5l-7 7c-.7.7-1.69 0-2.5 0a2.5 2.5 0 0 0 0 5c.28 0 .5.22.5.5a2.5 2.5 0 1 0 5 0c0-.81-.7-1.8 0-2.5Z" /></svg>);
    case 'scissors':
      return (<svg {...baseProps}><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><line x1="20" y1="4" x2="8.12" y2="15.88" /><line x1="14.47" y1="14.48" x2="20" y2="20" /><line x1="8.12" y1="8.12" x2="12" y2="12" /></svg>);
    case 'activity':
      return (<svg {...baseProps}><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>);
    case 'eye':
      return (<svg {...baseProps}><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>);
    case 'droplets':
      return (<svg {...baseProps}><path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z" /><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97" /></svg>);
    case 'scale':
      return (<svg {...baseProps}><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" /><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" /><path d="M7 21h10" /><path d="M12 3v18" /><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" /></svg>);
    case 'filter':
      return (<svg {...baseProps}><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></svg>);
    case 'smile':
      return (<svg {...baseProps}><circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" /></svg>);
    case 'flask-conical':
      return (<svg {...baseProps}><path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2" /><path d="M8.5 2h7" /><path d="M7 16h10" /></svg>);
    case 'users':
      return (<svg {...baseProps}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>);
    default:
      return (<svg {...baseProps}><circle cx="12" cy="12" r="9" /></svg>);
  }
}

/* ============================================================================
   BADGE STATUS & PRIORITAS
============================================================================ */

function StatusBadge({ status }: { status: MaterialStatus }) {
  const map: Record<MaterialStatus, { cls: string; icon: string }> = {
    'Not Started': { cls: 'bg-slate-100 text-slate-600 border-slate-200', icon: 'circle' },
    'In Progress': { cls: 'bg-sky-50 text-sky-700 border-sky-200', icon: 'clock' },
    Done: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: 'check-circle-2' },
    'Deadline Review': { cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'alert-circle' }
  };
  const cfg = map[status] || map['Not Started'];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.cls}`}>
      <Icon name={cfg.icon} className="w-3 h-3" />
      {status}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: MaterialPriority }) {
  const map: Record<MaterialPriority, string> = {
    Tinggi: 'bg-rose-50 text-rose-700 border-rose-200',
    Sedang: 'bg-amber-50 text-amber-700 border-amber-200',
    Rendah: 'bg-slate-100 text-slate-600 border-slate-200'
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${map[priority] || map.Rendah}`}>
      {priority}
    </span>
  );
}

/* ============================================================================
   GRAFIK SVG INTERAKTIF (DOUGHNUT & BAR CHART — TANPA CHART.JS)
============================================================================ */

function ProgressDoughnutChart({
  counts,
  pctOverall
}: {
  counts: Record<MaterialStatus, number>;
  pctOverall: number;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const segments = [
    { label: 'Done', value: counts.Done, color: '#10b981' },
    { label: 'In Progress', value: counts['In Progress'], color: '#0ea5e9' },
    { label: 'Deadline Review', value: counts['Deadline Review'], color: '#f59e0b' },
    { label: 'Not Started', value: counts['Not Started'], color: '#cbd5e1' }
  ];
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const radius = 66;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;

  const activeSeg = segments.find((s) => s.label === hovered);

  return (
    <div className="relative h-52 flex items-center justify-center">
      <svg viewBox="0 0 180 180" className="w-48 h-48 -rotate-90">
        <circle cx="90" cy="90" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="24" />
        {total > 0 &&
          segments.map((seg) => {
            if (seg.value === 0) return null;
            const dash = (seg.value / total) * circumference;
            const offset = -accumulated;
            accumulated += dash;
            const isActive = hovered === seg.label;
            return (
              <circle
                key={seg.label}
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isActive ? 28 : 24}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
                className="transition-all duration-200 cursor-pointer"
                onMouseEnter={() => setHovered(seg.label)}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6">
        <span className="text-2xl font-extrabold text-slate-900">
          {activeSeg ? activeSeg.value : `${pctOverall}%`}
        </span>
        <span className="text-[11px] font-medium text-slate-500">
          {activeSeg ? activeSeg.label : 'Selesai'}
        </span>
      </div>
    </div>
  );
}

function FieldsBarChart({ data }: { data: { name: string; fullName: string; pct: number }[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgW = 720;
  const svgH = 240;
  const padL = 40;
  const padR = 16;
  const padT = 18;
  const padB = 46;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;
  const slotW = data.length ? innerW / data.length : innerW;
  const barW = Math.min(34, Math.max(14, slotW * 0.56));
  const yTicks = [0, 25, 50, 75, 100];

  return (
    <div className="relative w-full h-64 overflow-x-auto">
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-full min-w-[540px]">
        {yTicks.map((t) => {
          const y = padT + innerH - (t / 100) * innerH;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#f1f5f9" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#94a3b8">
                {t}%
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const cx = padL + i * slotW + slotW / 2;
          const h = (d.pct / 100) * innerH;
          const y = padT + innerH - h;
          const isHover = hoverIdx === i;
          return (
            <g
              key={d.fullName}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              {/* Area tangkap hover */}
              <rect x={cx - slotW / 2} y={padT} width={slotW} height={innerH} fill="transparent" />
              {/* Track latar */}
              <rect x={cx - barW / 2} y={padT} width={barW} height={innerH} rx="6" fill="#f8fafc" />
              {/* Batang progres */}
              {d.pct > 0 && (
                <rect
                  x={cx - barW / 2}
                  y={y}
                  width={barW}
                  height={h}
                  rx="6"
                  fill={isHover ? '#0f766e' : '#0d9488'}
                  className="transition-all duration-200"
                />
              )}
              {isHover && (
                <g>
                  <rect x={cx - 24} y={Math.max(2, y - 24)} width="48" height="20" rx="6" fill="#0f172a" />
                  <text x={cx} y={Math.max(15, y - 11)} textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff">
                    {d.pct}%
                  </text>
                </g>
              )}
              <text
                x={cx}
                y={svgH - 22}
                textAnchor="middle"
                fontSize="9.5"
                fill={isHover ? '#0f172a' : '#64748b'}
                fontWeight={isHover ? '700' : '500'}
              >
                {d.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ============================================================================
   KOMPONEN UTAMA: MENUJU KOMPRE (NEXT.JS / VERCEL)
============================================================================ */

export default function MenujuKompreDashboardPage() {
  // State inti (inisialisasi deterministik agar aman dari hydration mismatch SSR)
  const [state, setState] = useState<AppState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [storageKey, setStorageKey] = useState<string>(BASE_STORAGE_KEY);
  const [supabaseUserId, setSupabaseUserId] = useState<string | null>(null);
  const [actualAccountRole, setActualAccountRole] = useState<UserRole>('owner');
  const [cloudStatus, setCloudStatus] = useState<'local' | 'syncing' | 'synced'>('local');

  // UI Navigasi & Filter
  const [currentRoute, setCurrentRoute] = useState<RouteId>('dashboard');
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [authOverlayOpen, setAuthOverlayOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [modal, setModal] = useState<ActiveModal>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Filter Topik
  const [topicSearch, setTopicSearch] = useState('');
  const [topicFieldId, setTopicFieldId] = useState<string | null>(null);
  const [topicSkdi, setTopicSkdi] = useState('');
  const [topicSkd, setTopicSkd] = useState('');
  const [topicPriority, setTopicPriority] = useState('');
  const [topicStatus, setTopicStatus] = useState('');

  // Filter Catatan
  const [noteSearch, setNoteSearch] = useState('');
  const [noteFieldId, setNoteFieldId] = useState('');

  // Kalender Jadwal
  const [scheduleYear, setScheduleYear] = useState<number>(2026);
  const [scheduleMonth, setScheduleMonth] = useState<number>(11);
  const [selectedDate, setSelectedDate] = useState<string>('');

  // Sesi Latihan & Try Out
  const [practiceSession, setPracticeSession] = useState<PracticeSession | null>(null);
  const [tryoutPreviewId, setTryoutPreviewId] = useState<string | null>(null);
  const [tryoutResultAttemptId, setTryoutResultAttemptId] = useState<string | null>(null);
  const [tryoutNavOpenMobile, setTryoutNavOpenMobile] = useState(false);
  const [nowTick, setNowTick] = useState<number>(0);

  // Refs untuk mencegah stale closure di timer & debounced cloud sync
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cloudAvailableRef = useRef<boolean>(false);

  /* ---------------- Toast Helper ---------------- */
  const showToast = useCallback((text: string, type: ToastType = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  /* ---------------- Persist State (localStorage + Optional Supabase Cloud) ---------------- */
  const persistState = useCallback(
    (next: AppState, keyOverride?: string, userIdOverride?: string | null) => {
      const targetKey = keyOverride || storageKey;
      try {
        localStorage.setItem(targetKey, JSON.stringify(next));
      } catch {
        // Abaikan bila quota penuh
      }

      const activeUid = userIdOverride !== undefined ? userIdOverride : supabaseUserId;
      if (!activeUid) return;

      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(async () => {
        const supabase = getBrowserSupabase();
        if (!supabase) return;
        try {
          setCloudStatus('syncing');
          const { error } = await supabase
            .from('user_app_state')
            .upsert(
              { user_id: activeUid, state: next, updated_at: new Date().toISOString() },
              { onConflict: 'user_id' }
            );
          if (!error) {
            cloudAvailableRef.current = true;
            setCloudStatus('synced');
          } else {
            // Tabel opsional user_app_state belum dibuat -> tetap aman mode lokal
            setCloudStatus('local');
          }
        } catch {
          setCloudStatus('local');
        }
      }, 700);
    },
    [storageKey, supabaseUserId]
  );

  const updateState = useCallback(
    (updater: (prev: AppState) => AppState) => {
      setState((prev) => {
        const next = updater(prev);
        persistState(next);
        return next;
      });
    },
    [persistState]
  );

  /* ---------------- Hydrate Client + Koneksi Supabase Auth ---------------- */
  useEffect(() => {
    let cancelled = false;
    const now = new Date();
    setScheduleYear(now.getFullYear());
    setScheduleMonth(now.getMonth());
    setSelectedDate(offsetDateStr(0));
    setNowTick(Date.now());

    // 1. Muat cepat dari localStorage lokal agar tidak berkedip
    let localLoaded: AppState | null = null;
    try {
      const raw = localStorage.getItem(BASE_STORAGE_KEY);
      if (raw) localLoaded = normalizeState(JSON.parse(raw));
    } catch {
      localLoaded = null;
    }
    if (localLoaded && !cancelled) setState(localLoaded);
    if (!cancelled) setHydrated(true);

    // 2. Cek akun aktif di Supabase Auth (bila dijalankan di Vercel)
    const initSupabase = async () => {
      const supabase = getBrowserSupabase();
      if (!supabase) return;

      try {
        const { data: userData } = await supabase.auth.getUser();
        const user = userData?.user;
        if (!user || cancelled) return;

        const userKey = `${BASE_STORAGE_KEY}_${user.id}`;
        setSupabaseUserId(user.id);
        setStorageKey(userKey);

        let fullName =
          (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
          (typeof user.user_metadata?.name === 'string' && user.user_metadata.name) ||
          user.email?.split('@')[0] ||
          'Mahasiswa Kedokteran';
        let role: UserRole = 'student';

        // Baca profil jika tabel profiles tersedia
        try {
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, role')
            .eq('id', user.id)
            .maybeSingle();
          if (profile) {
            if (typeof profile.full_name === 'string' && profile.full_name.trim()) {
              fullName = profile.full_name.trim();
            }
            if (profile.role === 'owner' || profile.role === 'admin') {
              role = 'owner';
            }
          }
        } catch {
          // Abaikan bila struktur kolom berbeda
        }
        if (!cancelled) setActualAccountRole(role);

        // Coba muat state tersinkron dari tabel opsional user_app_state
        let resolvedState: AppState | null = null;
        try {
          const { data: cloudRow, error: cloudErr } = await supabase
            .from('user_app_state')
            .select('state')
            .eq('user_id', user.id)
            .maybeSingle();

          if (!cloudErr) {
            cloudAvailableRef.current = true;
            setCloudStatus('synced');
            if (cloudRow?.state) {
              resolvedState = normalizeState(cloudRow.state);
            }
          }
        } catch {
          setCloudStatus('local');
        }

        // Fallback ke localStorage khusus akun user tersebut
        if (!resolvedState) {
          try {
            const rawUserLocal = localStorage.getItem(userKey);
            if (rawUserLocal) resolvedState = normalizeState(JSON.parse(rawUserLocal));
          } catch {
            resolvedState = null;
          }
        }

        const finalState = resolvedState || localLoaded || createDefaultState();
        finalState.currentUser = {
          ...finalState.currentUser,
          id: user.id,
          name: fullName,
          email: user.email || finalState.currentUser.email,
          role
        };

        if (!cancelled) {
          setState(finalState);
          persistState(finalState, userKey, user.id);
        }
      } catch {
        // Tetap berjalan normal dengan state lokal
      }
    };

    void initSupabase();

    return () => {
      cancelled = true;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [persistState]);

  /* ---------------- Shortcut Escape Tutup Modal ---------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* ---------------- Submit Try Out & Timer Global ---------------- */
  const submitTryOut = useCallback(
    (auto = false) => {
      const act = stateRef.current.activeTryout;
      if (!act) return;
      const to = stateRef.current.tryouts.find((x) => x.id === act.tryoutId);
      if (!to) return;

      let correct = 0;
      let wrong = 0;
      let unanswered = 0;
      to.questionIds.forEach((id) => {
        const ans = act.answers[id];
        const q = stateRef.current.questions.find((qq) => qq.id === id);
        if (!ans) unanswered++;
        else if (ans === q?.answer) correct++;
        else wrong++;
      });

      const total = to.questionIds.length || 1;
      const score = Math.round((correct / total) * 100);
      const durationSec = Math.min(act.durationSec, Math.max(1, Math.round((Date.now() - act.startedAt) / 1000)));
      const attempt: TryOutAttempt = {
        id: `ta-${Date.now()}`,
        tryoutId: to.id,
        date: offsetDateStr(0),
        total: to.questionIds.length,
        correct,
        wrong,
        unanswered,
        score,
        durationSec,
        answers: { ...act.answers }
      };

      updateState((prev) => ({
        ...prev,
        tryoutAttempts: [...prev.tryoutAttempts, attempt],
        activeTryout: null
      }));
      setTryoutResultAttemptId(attempt.id);
      showToast(
        auto ? 'Waktu habis! Try Out otomatis diselesaikan.' : `Try Out selesai! Nilai Anda: ${score}%`,
        auto ? 'warn' : 'success'
      );
    },
    [showToast, updateState]
  );

  const submitTryOutRef = useRef(submitTryOut);
  submitTryOutRef.current = submitTryOut;

  useEffect(() => {
    if (!state.activeTryout) return;
    const interval = setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      const act = stateRef.current.activeTryout;
      if (act && Math.floor((act.deadlineAt - now) / 1000) <= 0) {
        submitTryOutRef.current(true);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [state.activeTryout]);

  /* ---------------- Helper Pencarian Entitas ---------------- */
  const getField = useCallback((id?: string | null) => state.fields.find((f) => f.id === id), [state.fields]);
  const getTopic = useCallback((id?: string | null) => state.topics.find((t) => t.id === id), [state.topics]);
  const getMaterial = useCallback((id?: string | null) => state.materials.find((m) => m.id === id), [state.materials]);
  const getQuestion = useCallback((id?: string | null) => state.questions.find((q) => q.id === id), [state.questions]);
  const getMaterialStatus = useCallback(
    (matId: string): MaterialStatus => state.progress[matId]?.status || 'Not Started',
    [state.progress]
  );

  const isOwner = state.currentUser.role === 'owner';

  const navigate = (route: RouteId) => {
    setCurrentRoute(route);
    if (route !== 'tryout') setTryoutPreviewId(null);
    setSidebarOpenMobile(false);
  };

  const handleLogout = async () => {
    const supabase = getBrowserSupabase();
    if (supabase && supabaseUserId) {
      try {
        await supabase.auth.signOut();
        window.location.href = '/login';
        return;
      } catch {
        // Fallback tampilkan layar login lokal
      }
    }
    setAuthOverlayOpen(true);
  };

  const activeTryoutRemaining = state.activeTryout
    ? Math.max(0, Math.floor((state.activeTryout.deadlineAt - (nowTick || Date.now())) / 1000))
    : 0;

  /* ---------------- Statistik Dashboard ---------------- */
  const dashboardStats = useMemo(() => {
    const counts: Record<MaterialStatus, number> = {
      'Not Started': 0,
      'In Progress': 0,
      Done: 0,
      'Deadline Review': 0
    };
    state.materials.forEach((m) => {
      const st = state.progress[m.id]?.status || 'Not Started';
      counts[st]++;
    });
    const totalMat = state.materials.length;
    const pctOverall = totalMat ? Math.round((counts.Done / totalMat) * 100) : 0;

    const todayStr = hydrated ? offsetDateStr(0) : '';
    const todaySchedules = todayStr ? state.schedules.filter((s) => s.date === todayStr) : [];
    let plannedToday = 0;
    let doneToday = 0;
    todaySchedules.forEach((s) => {
      plannedToday += s.items.length;
      doneToday += s.items.filter((i) => i.done).length;
    });
    const pctToday = plannedToday ? Math.round((doneToday / plannedToday) * 100) : 0;

    const totalPracticedQ = state.practiceAttempts.reduce((a, b) => a + b.total, 0);
    const totalPracticedCorrect = state.practiceAttempts.reduce((a, b) => a + b.correct, 0);
    const avgPracticeScore = state.practiceAttempts.length
      ? Math.round(state.practiceAttempts.reduce((a, b) => a + b.score, 0) / state.practiceAttempts.length)
      : 0;
    const totalTryOutDone = state.tryoutAttempts.length;
    const lastTryOutScore = totalTryOutDone ? state.tryoutAttempts[totalTryOutDone - 1].score : 0;

    const barData = state.fields.slice(0, 12).map((f) => {
      const mats = state.materials.filter((m) => m.fieldId === f.id);
      const done = mats.filter((m) => (state.progress[m.id]?.status || 'Not Started') === 'Done').length;
      const pct = mats.length ? Math.round((done / mats.length) * 100) : 0;
      return {
        name: f.name.length > 9 ? `${f.name.slice(0, 8)}…` : f.name,
        fullName: f.name,
        pct
      };
    });

    return {
      counts,
      totalMat,
      pctOverall,
      todaySchedules,
      plannedToday,
      doneToday,
      pctToday,
      totalPracticedQ,
      totalPracticedCorrect,
      avgPracticeScore,
      totalTryOutDone,
      lastTryOutScore,
      barData
    };
  }, [state.materials, state.progress, state.schedules, state.practiceAttempts, state.tryoutAttempts, state.fields, hydrated]);

  /* ---------------- Mutasi Jadwal & Materi ---------------- */
  const toggleScheduleItem = (schedId: string, matId: string) => {
    updateState((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) =>
        s.id === schedId
          ? {
              ...s,
              items: s.items.map((it) => (it.materialId === matId ? { ...it, done: !it.done } : it))
            }
          : s
      )
    }));
  };

  const removeScheduleItem = (schedId: string, matId: string) => {
    updateState((prev) => ({
      ...prev,
      schedules: prev.schedules
        .map((s) => (s.id === schedId ? { ...s, items: s.items.filter((i) => i.materialId !== matId) } : s))
        .filter((s) => s.items.length > 0 || s.title.trim().length > 0)
    }));
    showToast('Materi dihapus dari jadwal (progres materi tetap aman)');
  };

  const deleteSchedule = (schedId: string) => {
    updateState((prev) => ({
      ...prev,
      schedules: prev.schedules.filter((s) => s.id !== schedId)
    }));
    showToast('Kegiatan dihapus dari jadwal');
  };

  const setMaterialStatus = (matId: string, status: MaterialStatus) => {
    updateState((prev) => ({
      ...prev,
      progress: {
        ...prev.progress,
        [matId]: { status, updatedAt: offsetDateStr(0) }
      }
    }));
    showToast(`Status materi diubah ke ${status}`);
  };

  const deleteNote = (noteId: string) => {
    updateState((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== noteId) }));
    showToast('Catatan dihapus');
  };

  const deleteRef = (refId: string) => {
    updateState((prev) => ({ ...prev, references: prev.references.filter((r) => r.id !== refId) }));
  };

  const syncGoogleCalendar = () => {
    const wasConnected = state.currentUser.googleCalendar.connected;
    let syncedCount = 0;
    updateState((prev) => {
      const updatedSchedules = prev.schedules.map((s) => {
        if (!s.googleEventId) {
          syncedCount++;
          return { ...s, googleEventId: `gcal_${Math.random().toString(36).slice(2, 10)}` };
        }
        return s;
      });
      return {
        ...prev,
        currentUser: {
          ...prev.currentUser,
          googleCalendar: { ...prev.currentUser.googleCalendar, connected: true }
        },
        schedules: updatedSchedules
      };
    });
    if (!wasConnected) {
      showToast('Akun Google Calendar berhasil dihubungkan (One-Way Sync)');
    }
    showToast(
      syncedCount > 0
        ? `${syncedCount} event baru disinkronkan ke Google Calendar`
        : 'Semua jadwal sudah tersinkronisasi (tanpa duplikasi)',
      'info'
    );
  };

  const updateAiDraftStatus = (draftId: string, status: AiDraftStatus) => {
    const target = state.aiDrafts.find((d) => d.id === draftId);
    if (!target) return;
    updateState((prev) => {
      const nextDrafts = prev.aiDrafts.map((d) => (d.id === draftId ? { ...d, status } : d));
      if (status !== 'Published') {
        return { ...prev, aiDrafts: nextDrafts };
      }
      const fallbackTopicId =
        prev.topics.find((t) => t.fieldId === target.fieldId)?.id || prev.topics[0]?.id || 't-kulit-1';
      const newQ: Question = {
        id: `q-ai-${Date.now()}`,
        fieldId: target.fieldId,
        topicId: fallbackTopicId,
        materialId: null,
        status: 'Published',
        stem: target.stem,
        options: target.optionsText.split('|').map((seg) => {
          const parts = seg.trim().split('.');
          return {
            key: (parts[0] || 'A').trim(),
            text: parts.slice(1).join('.').trim() || seg.trim()
          };
        }),
        answer: target.answer,
        explanation: 'Divalidasi manual oleh pengelola konten dari ekstraksi PDF AI.',
        otherOptions: '-',
        reference: target.sourceFile,
        keywords: 'AI validated'
      };
      return { ...prev, aiDrafts: nextDrafts, questions: [...prev.questions, newQ] };
    });
    showToast(status === 'Published' ? 'Soal dipublikasikan ke bank soal utama' : 'Draft soal ditolak', status === 'Published' ? 'success' : 'warn');
  };

  const forceCloudSyncNow = async () => {
    const supabase = getBrowserSupabase();
    if (!supabase || !supabaseUserId) {
      showToast('Mode lokal aktif — login melalui Supabase untuk sinkronisasi cloud.', 'info');
      return;
    }
    try {
      setCloudStatus('syncing');
      const { error } = await supabase
        .from('user_app_state')
        .upsert(
          { user_id: supabaseUserId, state: stateRef.current, updated_at: new Date().toISOString() },
          { onConflict: 'user_id' }
        );
      if (error) {
        setCloudStatus('local');
        showToast('Tabel cloud user_app_state belum dibuat di Supabase — data tersimpan lokal.', 'warn');
        return;
      }
      cloudAvailableRef.current = true;
      setCloudStatus('synced');
      showToast('Data berhasil disinkronkan ke Supabase Cloud!');
    } catch {
      setCloudStatus('local');
      showToast('Gagal menghubungi Supabase Cloud — data tetap aman di lokal.', 'error');
    }
  };

  /* ---------------- Metadata Header Dinamis ---------------- */
  const pageMeta: Record<RouteId, { title: string; subtitle: string }> = {
    dashboard: { title: 'Dashboard', subtitle: 'Ringkasan persiapan ujian UKNPDPD, AKTAPRO, dan KOMPRE UMY' },
    jadwal: { title: 'Jadwal Belajar', subtitle: 'Kalender bulanan, rencana harian, dan sinkronisasi Google Calendar' },
    topik: { title: 'Topik & Materi', subtitle: '17 bidang kedokteran terintegrasi dengan SKDI 2012 dan SKD 2026' },
    catatan: { title: 'Catatan Materi', subtitle: 'Perpustakaan seluruh catatan pribadi dan referensi pembelajaran Anda' },
    latihan: { title: 'Latihan Soal', subtitle: 'Bank soal interaktif pilihan ganda & pipeline ekstraksi PDF berbasis AI' },
    tryout: { title: 'Simulasi Try Out', subtitle: 'Ujian CBT berbatas waktu dengan autosave dan pembahasan lengkap' },
    profil: { title: 'Profil & Pengaturan', subtitle: 'Kelola identitas akun, zona waktu, dan integrasi eksternal' }
  };

  const navItems: { id: RouteId; label: string; icon: string; badge?: string }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard' },
    { id: 'jadwal', label: 'Jadwal', icon: 'calendar-days' },
    { id: 'topik', label: 'Topik', icon: 'book-open', badge: String(state.fields.length) },
    { id: 'catatan', label: 'Catatan Materi', icon: 'notebook-pen' },
    { id: 'latihan', label: 'Latihan Soal', icon: 'clipboard-check' },
    { id: 'tryout', label: 'Try Out', icon: 'timer' }
  ];

  const userInitials =
    state.currentUser.name
      .replace(/^dr\.\s*/i, '')
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'MK';

  const canSwitchRole = !supabaseUserId || actualAccountRole === 'owner';

  /* ============================================================================
     RENDER KONTEN TIAP MODUL
  ============================================================================ */

  const renderDashboardView = () => {
    const {
      counts,
      totalMat,
      pctOverall,
      todaySchedules,
      plannedToday,
      doneToday,
      pctToday,
      totalPracticedQ,
      totalPracticedCorrect,
      avgPracticeScore,
      totalTryOutDone,
      lastTryOutScore,
      barData
    } = dashboardStats;

    return (
      <div className="space-y-6 animate-in-mk">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-teal-700 via-teal-600 to-teal-500 rounded-2xl p-5 sm:p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-teal-100 uppercase tracking-wider mb-1">
              Selamat belajar kembali
            </p>
            <h3 className="text-xl sm:text-2xl font-bold">{state.currentUser.name}</h3>
            <p className="text-xs sm:text-sm text-teal-50 mt-1">
              Progres keseluruhan Anda sudah mencapai{' '}
              <span className="font-bold underline decoration-teal-200">{pctOverall}%</span> ({counts.Done} dari{' '}
              {totalMat} materi selesai).
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('topik')}
              className="px-4 py-2 rounded-xl bg-white text-teal-800 hover:bg-teal-50 text-xs font-semibold transition shadow-sm"
            >
              Lanjut Materi
            </button>
            <button
              type="button"
              onClick={() => navigate('tryout')}
              className="px-4 py-2 rounded-xl bg-teal-800/50 hover:bg-teal-800/70 text-white border border-white/25 text-xs font-semibold transition"
            >
              Simulasi Try Out
            </button>
          </div>
        </div>

        {/* Countdown Ujian */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Icon name="calendar-clock" className="w-4 h-4 text-teal-600" />
              Countdown Ujian
            </h3>
            <button
              type="button"
              onClick={() => setModal({ type: 'editExams' })}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 flex items-center gap-1"
            >
              <Icon name="pencil" className="w-3.5 h-3.5" />
              Atur Tanggal
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {state.examDates.map((ex) => {
              const diff = hydrated ? daysUntil(ex.date) : null;
              let statusText = 'Belum diatur';
              let badgeClass = 'bg-slate-100 text-slate-600';
              let dayDisplay = '—';
              if (diff !== null) {
                if (diff > 0) {
                  statusText = 'Mendatang';
                  badgeClass = 'bg-teal-50 text-teal-700';
                  dayDisplay = `H-${diff}`;
                } else if (diff === 0) {
                  statusText = 'Hari Ini!';
                  badgeClass = 'bg-amber-100 text-amber-800';
                  dayDisplay = 'H-0';
                } else {
                  statusText = 'Selesai / Terlewat';
                  badgeClass = 'bg-rose-50 text-rose-700';
                  dayDisplay = `+${Math.abs(diff)} hr`;
                }
              }
              return (
                <div
                  key={ex.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-teal-300 transition"
                >
                  <div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${badgeClass}`}>
                      {statusText}
                    </span>
                    <div className="text-base font-bold text-slate-900 mt-2">{ex.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{formatDateId(ex.date)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-extrabold text-teal-700 tracking-tight">{dayDisplay}</div>
                    <div className="text-[10px] font-medium text-slate-400">sisa hari</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Grid Utama: Ringkasan Progres Materi + Jadwal Hari Ini */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Ringkasan Progres Materi</h3>
                <p className="text-xs text-slate-500">Rumus: (Done / Total) × 100% = {pctOverall}%</p>
              </div>
              <span className="text-lg font-extrabold text-teal-700">{pctOverall}%</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center flex-1">
              <ProgressDoughnutChart counts={counts} pctOverall={pctOverall} />
              <div className="space-y-2.5">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
                  <span className="text-xs font-semibold text-emerald-800 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    Done
                  </span>
                  <span className="text-sm font-bold text-emerald-900">{counts.Done}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-sky-50/70 border border-sky-100">
                  <span className="text-xs font-semibold text-sky-800 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                    In Progress
                  </span>
                  <span className="text-sm font-bold text-sky-900">{counts['In Progress']}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/70 border border-amber-100">
                  <span className="text-xs font-semibold text-amber-800 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    Deadline Review
                  </span>
                  <span className="text-sm font-bold text-amber-900">{counts['Deadline Review']}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="text-xs font-semibold text-slate-600 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    Not Started
                  </span>
                  <span className="text-sm font-bold text-slate-800">{counts['Not Started']}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">Jadwal Hari Ini</h3>
              <button
                type="button"
                onClick={() => navigate('jadwal')}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Lihat Semua
              </button>
            </div>
            <div className="flex items-end justify-between mb-2">
              <div>
                <div className="text-2xl font-extrabold text-slate-900">
                  {doneToday}
                  <span className="text-sm font-semibold text-slate-400">/{plannedToday}</span>
                </div>
                <div className="text-[11px] text-slate-500">materi selesai direncanakan</div>
              </div>
              <span className="text-sm font-bold text-teal-700">{pctToday}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-4">
              <div className="h-full bg-teal-600 rounded-full transition-all" style={{ width: `${pctToday}%` }} />
            </div>
            <div className="space-y-2 flex-1 overflow-y-auto custom-scroll-mk max-h-48">
              {todaySchedules.flatMap((s) => s.items.map((it) => ({ s, it }))).length > 0 ? (
                todaySchedules.flatMap((s) =>
                  s.items.map((it) => {
                    const m = getMaterial(it.materialId);
                    if (!m) return null;
                    return (
                      <div
                        key={`${s.id}-${it.materialId}`}
                        className="flex items-center gap-2.5 p-2 rounded-xl border border-slate-100 bg-slate-50/70"
                      >
                        <input
                          type="checkbox"
                          checked={it.done}
                          onChange={() => toggleScheduleItem(s.id, it.materialId)}
                          className="w-4 h-4 rounded accent-teal-600 cursor-pointer shrink-0"
                        />
                        <button
                          type="button"
                          onClick={() => setModal({ type: 'material', materialId: m.id })}
                          className="text-left min-w-0 flex-1"
                        >
                          <div
                            className={`text-xs font-semibold truncate ${
                              it.done ? 'line-through text-slate-400' : 'text-slate-800'
                            }`}
                          >
                            {m.title}
                          </div>
                          <div className="text-[10px] text-slate-500">{getField(m.fieldId)?.name || ''}</div>
                        </button>
                      </div>
                    );
                  })
                )
              ) : (
                <div className="text-xs text-slate-400 text-center py-6">
                  Belum ada materi dijadwalkan hari ini.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Ringkasan Latihan & Try Out */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-medium text-slate-500">Soal Dikerjakan</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{totalPracticedQ}</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-1">{totalPracticedCorrect} jawaban benar</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-medium text-slate-500">Rata-rata Skor Latihan</div>
            <div className="text-2xl font-extrabold text-teal-700 mt-1">{avgPracticeScore}%</div>
            <div className="text-[11px] text-slate-400 mt-1">{state.practiceAttempts.length} sesi latihan</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-medium text-slate-500">Try Out Selesai</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{totalTryOutDone}</div>
            <div className="text-[11px] text-slate-400 mt-1">terpisah dari latihan</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-medium text-slate-500">Skor Try Out Terakhir</div>
            <div className="text-2xl font-extrabold text-indigo-600 mt-1">{lastTryOutScore}%</div>
            <div className="text-[11px] text-slate-400 mt-1">
              {totalTryOutDone ? formatDateId(state.tryoutAttempts[totalTryOutDone - 1].date) : 'Belum ada attempt'}
            </div>
          </div>
        </div>

        {/* Bar Chart Progres per Bidang */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900">Progres Penyelesaian Materi per Bidang</h3>
            <span className="text-xs text-slate-500">Top 12 bidang aktif</span>
          </div>
          <FieldsBarChart data={barData} />
        </div>
      </div>
    );
  };

  const renderJadwalView = () => {
    const firstDay = new Date(scheduleYear, scheduleMonth, 1);
    const lastDay = new Date(scheduleYear, scheduleMonth + 1, 0);
    const startWeekday = (firstDay.getDay() + 6) % 7; // Senin = 0
    const monthName = firstDay.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    const todayStr = hydrated ? offsetDateStr(0) : '';

    const dayCells: ({ day: number; dateStr: string } | null)[] = [];
    for (let i = 0; i < startWeekday; i++) dayCells.push(null);
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const ds = `${scheduleYear}-${String(scheduleMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      dayCells.push({ day: d, dateStr: ds });
    }

    const daySchedules = state.schedules.filter((s) => s.date === selectedDate);
    const groupedByField: Record<string, { schedule: Schedule; item: ScheduleMaterialItem; material: Material }[]> = {};
    daySchedules.forEach((s) => {
      s.items.forEach((it) => {
        const m = getMaterial(it.materialId);
        if (!m) return;
        if (!groupedByField[m.fieldId]) groupedByField[m.fieldId] = [];
        groupedByField[m.fieldId].push({ schedule: s, item: it, material: m });
      });
    });

    const gcal = state.currentUser.googleCalendar;

    return (
      <div className="space-y-6 animate-in-mk">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 w-fit">
            <Icon name="calendar-sync" className={`w-4 h-4 ${gcal.connected ? 'text-emerald-600' : 'text-slate-400'}`} />
            <span className="text-xs font-medium text-slate-700">
              {gcal.connected
                ? `Google Calendar terhubung (${gcal.calendarName})`
                : 'Google Calendar belum terhubung'}
            </span>
            <button
              type="button"
              onClick={syncGoogleCalendar}
              className={`ml-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                gcal.connected
                  ? 'bg-teal-50 text-teal-700 hover:bg-teal-100'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {gcal.connected ? 'Sinkronkan' : 'Hubungkan'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setModal({ type: 'addSchedule', defaultDate: selectedDate || offsetDateStr(0) })}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm transition"
          >
            <Icon name="plus" className="w-4 h-4" />
            Tambah Jadwal
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Kalender Bulanan */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 capitalize">{monthName}</h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (scheduleMonth === 0) {
                      setScheduleMonth(11);
                      setScheduleYear((y) => y - 1);
                    } else {
                      setScheduleMonth((m) => m - 1);
                    }
                  }}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50"
                  aria-label="Bulan sebelumnya"
                >
                  <Icon name="chevron-left" className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setScheduleYear(now.getFullYear());
                    setScheduleMonth(now.getMonth());
                    setSelectedDate(offsetDateStr(0));
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (scheduleMonth === 11) {
                      setScheduleMonth(0);
                      setScheduleYear((y) => y + 1);
                    } else {
                      setScheduleMonth((m) => m + 1);
                    }
                  }}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50"
                  aria-label="Bulan berikutnya"
                >
                  <Icon name="chevron-right" className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-2 text-center text-[11px] font-semibold text-slate-400">
              <div>Sen</div><div>Sel</div><div>Rab</div><div>Kam</div><div>Jum</div><div>Sab</div><div>Min</div>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {dayCells.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} className="h-14 sm:h-16" />;
                const scheds = state.schedules.filter((s) => s.date === cell.dateStr);
                const totalActs = scheds.reduce((a, s) => a + Math.max(1, s.items.length), 0);
                const allItems = scheds.flatMap((s) => s.items);
                const doneCount = allItems.filter((i) => i.done).length;
                const isSelected = cell.dateStr === selectedDate;
                const isToday = cell.dateStr === todayStr;
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateStr)}
                    className={`h-14 sm:h-16 p-1.5 rounded-xl border text-left flex flex-col justify-between transition ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-500'
                        : 'border-slate-100 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold ${
                        isToday
                          ? 'w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center text-[10px]'
                          : isSelected
                          ? 'text-teal-800'
                          : 'text-slate-700'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {scheds.length > 0 && (
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-[9px] font-semibold px-1 rounded ${
                            allItems.length && doneCount === allItems.length
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {totalActs} akt
                        </span>
                        {allItems.length > 0 && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              doneCount === allItems.length ? 'bg-emerald-500' : 'bg-teal-500'
                            }`}
                          />
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 mt-4">
              Perubahan jadwal tidak otomatis menghapus riwayat progres materi Anda.
            </p>
          </div>

          {/* Rencana Belajar Harian */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Rencana Belajar Harian</h3>
                <p className="text-xs text-slate-500">{formatDateId(selectedDate)}</p>
              </div>
              <button
                type="button"
                onClick={() => setModal({ type: 'addSchedule', defaultDate: selectedDate || offsetDateStr(0) })}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                + Kegiatan
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto custom-scroll-mk flex-1">
              {daySchedules.length > 0 ? (
                <>
                  {daySchedules
                    .filter((s) => s.items.length === 0)
                    .map((s) => (
                      <div
                        key={s.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-bold text-slate-800">{s.title || 'Kegiatan Belajar'}</div>
                          {s.note && <div className="text-[11px] text-slate-500 mt-0.5">{s.note}</div>}
                          {s.googleEventId && (
                            <div className="text-[10px] text-emerald-600 mt-1 flex items-center gap-1">
                              <Icon name="check" className="w-3 h-3" />
                              Tersinkron ke GCal
                            </div>
                          )}
                        </div>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => setModal({ type: 'moveSchedule', scheduleId: s.id })}
                            title="Pindah tanggal"
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200"
                          >
                            <Icon name="calendar" className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSchedule(s.id)}
                            title="Hapus"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Icon name="trash-2" className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}

                  {Object.entries(groupedByField).map(([fieldId, entries]) => {
                    const f = getField(fieldId);
                    return (
                      <div key={fieldId}>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="w-2 h-2 rounded-full bg-teal-600" />
                          <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                            {f?.name || 'Bidang'}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {entries.map(({ schedule, item, material }) => (
                            <div
                              key={`${schedule.id}-${material.id}`}
                              className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                                item.done ? 'bg-emerald-50/50 border-emerald-200' : 'bg-white border-slate-200'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={item.done}
                                onChange={() => toggleScheduleItem(schedule.id, material.id)}
                                className="mt-0.5 w-4 h-4 rounded accent-teal-600 cursor-pointer shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() => setModal({ type: 'material', materialId: material.id })}
                                  className={`text-left text-xs font-semibold block ${
                                    item.done
                                      ? 'line-through text-slate-400'
                                      : 'text-slate-900 hover:text-teal-700'
                                  }`}
                                >
                                  {material.title}
                                </button>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                  <span className="text-[10px] text-slate-500">
                                    {schedule.title || 'Sesi belajar'}
                                  </span>
                                  {schedule.googleEventId && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-semibold">
                                      GCal Sync
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setModal({ type: 'moveSchedule', scheduleId: schedule.id })}
                                  title="Pindah tanggal"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50"
                                >
                                  <Icon name="calendar" className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeScheduleItem(schedule.id, material.id)}
                                  title="Hapus dari jadwal"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                >
                                  <Icon name="trash-2" className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </>
              ) : (
                <div className="text-center py-10">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                    <Icon name="calendar-plus" className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-medium text-slate-600">Tidak ada rencana belajar pada tanggal ini.</p>
                  <button
                    type="button"
                    onClick={() => setModal({ type: 'addSchedule', defaultDate: selectedDate || offsetDateStr(0) })}
                    className="mt-3 px-3.5 py-2 rounded-xl bg-teal-50 text-teal-700 text-xs font-semibold hover:bg-teal-100"
                  >
                    + Tambah Jadwal
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderTopikView = () => {
    const activeFilters = Boolean(topicSearch || topicSkdi || topicSkd || topicPriority || topicStatus);
    const showSubtopicView = Boolean(topicFieldId || activeFilters);

    const filteredMaterials = state.materials.filter((m) => {
      if (topicFieldId && m.fieldId !== topicFieldId) return false;
      if (topicSkdi && m.skdi !== topicSkdi) return false;
      if (topicSkd && m.skd !== topicSkd) return false;
      if (topicPriority && m.priority !== topicPriority) return false;
      if (topicStatus && getMaterialStatus(m.id) !== topicStatus) return false;
      if (topicSearch.trim()) {
        const q = topicSearch.toLowerCase();
        const fName = (getField(m.fieldId)?.name || '').toLowerCase();
        const tName = (getTopic(m.topicId)?.name || '').toLowerCase();
        if (!m.title.toLowerCase().includes(q) && !fName.includes(q) && !tName.includes(q)) return false;
      }
      return true;
    });

    const groupedByTopic: Record<string, Material[]> = {};
    filteredMaterials.forEach((m) => {
      if (!groupedByTopic[m.topicId]) groupedByTopic[m.topicId] = [];
      groupedByTopic[m.topicId].push(m);
    });

    const currentField = topicFieldId ? getField(topicFieldId) : null;

    return (
      <div className="space-y-5 animate-in-mk">
        {/* Search & Filter */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Icon name="search" className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={topicSearch}
                onChange={(e) => setTopicSearch(e.target.value)}
                placeholder="Cari nama bidang, subtopik, atau materi..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (!isOwner) {
                  showToast('Hanya Pengelola Konten yang dapat menambahkan materi utama.', 'warn');
                  return;
                }
                setModal({ type: 'addMaterial' });
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold transition shadow-sm shrink-0 ${
                isOwner
                  ? 'bg-teal-600 hover:bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
              title={isOwner ? 'Tambah materi baru' : 'Hanya pengelola konten yang dapat menambah materi utama'}
            >
              <Icon name="plus" className="w-4 h-4" />
              Materi
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            <select
              value={topicSkdi}
              onChange={(e) => setTopicSkdi(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">SKDI 2012: Semua</option>
              {['4A', '3B', '3A', '2', '1', 'Tidak Ada'].map((v) => (
                <option key={v} value={v}>SKDI {v}</option>
              ))}
            </select>
            <select
              value={topicSkd}
              onChange={(e) => setTopicSkd(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">SKD 2026: Semua</option>
              {['Tuntas', 'Campuran', 'Tx Awal & Rujuk', 'Tidak Ada'].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
            <select
              value={topicPriority}
              onChange={(e) => setTopicPriority(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">Prioritas: Semua</option>
              {['Tinggi', 'Sedang', 'Rendah'].map((v) => (
                <option key={v} value={v}>Prioritas {v}</option>
              ))}
            </select>
            <select
              value={topicStatus}
              onChange={(e) => setTopicStatus(e.target.value)}
              className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">Status: Semua</option>
              {(['Not Started', 'In Progress', 'Done', 'Deadline Review'] as MaterialStatus[]).map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setTopicSearch('');
                setTopicFieldId(null);
                setTopicSkdi('');
                setTopicSkd('');
                setTopicPriority('');
                setTopicStatus('');
              }}
              className="col-span-2 md:col-span-1 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
            >
              Reset Filter
            </button>
          </div>
        </div>

        {!showSubtopicView ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {state.fields.map((f) => {
              const subCount = state.topics.filter((t) => t.fieldId === f.id).length;
              const mats = state.materials.filter((m) => m.fieldId === f.id);
              const done = mats.filter((m) => getMaterialStatus(m.id) === 'Done').length;
              const pct = mats.length ? Math.round((done / mats.length) * 100) : 0;
              const cls = FIELD_COLOR_MAP[f.color] || FIELD_COLOR_MAP.teal;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTopicFieldId(f.id)}
                  className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-teal-400 hover:shadow-md transition group flex flex-col"
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${cls}`}>
                      <Icon name={f.icon} className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-bold text-teal-700">{pct}%</span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 group-hover:text-teal-700 transition">
                    {f.name}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {subCount} subtopik · {mats.length} materi
                  </div>
                  <div className="mt-3 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-teal-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1.5">
                    {done} dari {mats.length} materi selesai
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setTopicFieldId(null)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-teal-700"
              >
                <Icon name="arrow-left" className="w-4 h-4" />
                Kembali ke {state.fields.length} Bidang
              </button>
              <div className="text-xs font-semibold text-slate-500">{filteredMaterials.length} materi ditemukan</div>
            </div>

            {currentField && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${
                    FIELD_COLOR_MAP[currentField.color] || FIELD_COLOR_MAP.teal
                  }`}
                >
                  <Icon name={currentField.icon} className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{currentField.name}</h3>
                  <p className="text-xs text-slate-500">
                    Klik materi untuk mengubah status belajar, menambah catatan, atau menyimpan referensi pribadi.
                  </p>
                </div>
              </div>
            )}

            {filteredMaterials.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                Tidak ada materi yang sesuai dengan kriteria filter Anda.
              </div>
            ) : (
              Object.entries(groupedByTopic).map(([topicId, list]) => {
                const t = getTopic(topicId);
                const f = getField(list[0].fieldId);
                return (
                  <div key={topicId} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
                      <div className="text-xs font-bold text-slate-800">
                        {f?.name || ''} <span className="text-slate-300 mx-1">/</span> {t?.name || 'Umum'}
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">{list.length} materi</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {list.map((m) => {
                        const st = getMaterialStatus(m.id);
                        const noteCount = state.notes.filter((n) => n.materialId === m.id).length;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setModal({ type: 'material', materialId: m.id })}
                            className="w-full px-5 py-3.5 hover:bg-teal-50/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                  st === 'Done'
                                    ? 'bg-emerald-100 text-emerald-600'
                                    : 'bg-slate-100 text-slate-400'
                                }`}
                              >
                                <Icon name={st === 'Done' ? 'check' : 'book-open'} className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-slate-900 truncate">{m.title}</div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                  <PriorityBadge priority={m.priority} />
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                    SKDI {m.skdi}
                                  </span>
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                                    {m.skd}
                                  </span>
                                  {noteCount > 0 && (
                                    <span className="text-[10px] font-semibold text-slate-500 inline-flex items-center gap-0.5">
                                      <Icon name="notebook-pen" className="w-3 h-3" />
                                      {noteCount}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="shrink-0 pl-9 sm:pl-0">
                              <StatusBadge status={st} />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    );
  };

  const renderCatatanView = () => {
    const filtered = state.notes.filter((n) => {
      const m = getMaterial(n.materialId);
      if (!m) return false;
      if (noteFieldId && m.fieldId !== noteFieldId) return false;
      if (noteSearch.trim()) {
        const q = noteSearch.toLowerCase();
        if (
          !n.title.toLowerCase().includes(q) &&
          !n.content.toLowerCase().includes(q) &&
          !m.title.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    return (
      <div className="space-y-5 animate-in-mk">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Icon name="search" className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
              placeholder="Cari judul catatan, isi, atau materi..."
              className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <select
            value={noteFieldId}
            onChange={(e) => setNoteFieldId(e.target.value)}
            className="text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50"
          >
            <option value="">Semua Bidang</option>
            {state.fields.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
          <div className="text-xs font-bold text-teal-700 bg-teal-50 px-3 py-2 rounded-xl text-center shrink-0">
            {filtered.length} Catatan
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.length > 0 ? (
            filtered.map((n) => {
              const m = getMaterial(n.materialId);
              const f = getField(m?.fieldId);
              const t = getTopic(m?.topicId);
              return (
                <div
                  key={n.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col hover:border-teal-300 transition"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700">
                      {f?.name || ''}
                    </span>
                    <span className="text-[10px] text-slate-400">{formatDateId(n.createdAt)}</span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mb-1">{n.title}</h4>
                  <div className="text-[11px] font-medium text-slate-500 mb-2">
                    {t?.name || ''} · {m?.title || ''}
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-3 flex-1">{n.content}</p>
                  {n.attachmentName && (
                    <div className="mt-3 text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-1 rounded-lg w-fit inline-flex items-center gap-1">
                      <Icon name="paperclip" className="w-3 h-3" />
                      {n.attachmentName}
                    </div>
                  )}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setModal({ type: 'readNote', noteId: n.id })}
                      className="text-xs font-semibold text-teal-700 hover:underline"
                    >
                      Baca Catatan
                    </button>
                    {m && (
                      <button
                        type="button"
                        onClick={() => setModal({ type: 'material', materialId: m.id })}
                        className="text-xs font-medium text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                      >
                        Materi Asal <Icon name="arrow-up-right" className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              Belum ada catatan yang cocok. Tambah catatan melalui halaman Topik & Materi.
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderLatihanView = () => {
    if (practiceSession) {
      const bank = state.banks.find((b) => b.id === practiceSession.bankId);
      const qId = bank?.questionIds[practiceSession.idx];
      const q = getQuestion(qId);
      if (!bank || !q) {
        return (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <p className="text-sm text-slate-600">Soal tidak ditemukan.</p>
            <button
              type="button"
              onClick={() => setPracticeSession(null)}
              className="mt-3 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
            >
              Kembali
            </button>
          </div>
        );
      }
      const chosen = practiceSession.answers[q.id] || null;
      const revealed = Boolean(practiceSession.revealed[q.id]);
      const isCorrect = chosen === q.answer;
      const isLast = practiceSession.idx === bank.questionIds.length - 1;

      return (
        <div className="max-w-3xl mx-auto space-y-5 animate-in-mk">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPracticeSession(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <Icon name="arrow-left" className="w-4 h-4" />
              Kembali ke Bank Soal
            </button>
            <span className="text-xs font-bold text-teal-700 bg-teal-50 px-3 py-1 rounded-full">
              Soal {practiceSession.idx + 1} / {bank.questionIds.length}
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
            <div className="text-xs font-semibold text-slate-500">{bank.title}</div>
            <p className="text-sm sm:text-base text-slate-900 leading-relaxed font-medium">{q.stem}</p>
            <div className="space-y-2.5">
              {q.options.map((opt) => {
                let cls = 'border-slate-200 hover:border-teal-400 hover:bg-teal-50/40 bg-white';
                if (revealed) {
                  if (opt.key === q.answer) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                  else if (opt.key === chosen) cls = 'border-rose-400 bg-rose-50 text-rose-900';
                } else if (opt.key === chosen) {
                  cls = 'border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-500';
                }
                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={revealed}
                    onClick={() =>
                      setPracticeSession((prev) =>
                        prev ? { ...prev, answers: { ...prev.answers, [q.id]: opt.key } } : prev
                      )
                    }
                    className={`w-full p-3.5 rounded-xl border text-left flex items-start gap-3 transition ${cls}`}
                  >
                    <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                      {opt.key}
                    </span>
                    <span className="text-sm">{opt.text}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={practiceSession.idx === 0}
                onClick={() => setPracticeSession((prev) => (prev ? { ...prev, idx: prev.idx - 1 } : prev))}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <div className="flex gap-2">
                {!revealed ? (
                  <button
                    type="button"
                    disabled={!chosen}
                    onClick={() =>
                      setPracticeSession((prev) =>
                        prev ? { ...prev, revealed: { ...prev.revealed, [q.id]: true } } : prev
                      )
                    }
                    className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-40"
                  >
                    Jawab
                  </button>
                ) : isLast ? (
                  <button
                    type="button"
                    onClick={() => {
                      let correct = 0;
                      bank.questionIds.forEach((id) => {
                        if (practiceSession.answers[id] === getQuestion(id)?.answer) correct++;
                      });
                      const total = bank.questionIds.length;
                      const score = Math.round((correct / total) * 100);
                      const durationSec = Math.max(5, Math.round((Date.now() - practiceSession.startedAt) / 1000));
                      updateState((prev) => ({
                        ...prev,
                        practiceAttempts: [
                          ...prev.practiceAttempts,
                          {
                            id: `pa-${Date.now()}`,
                            bankId: bank.id,
                            date: offsetDateStr(0),
                            total,
                            correct,
                            wrong: total - correct,
                            score,
                            durationSec,
                            answers: { ...practiceSession.answers }
                          }
                        ]
                      }));
                      setPracticeSession(null);
                      showToast(`Latihan selesai! Skor Anda: ${score}%`);
                    }}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Selesai & Simpan Skor
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPracticeSession((prev) => (prev ? { ...prev, idx: prev.idx + 1 } : prev))}
                    className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                  >
                    Soal Berikutnya
                  </button>
                )}
              </div>
            </div>
          </div>

          {revealed && (
            <div
              className={`rounded-2xl border p-5 space-y-3 animate-in-mk ${
                isCorrect ? 'bg-emerald-50/70 border-emerald-200' : 'bg-rose-50/70 border-rose-200'
              }`}
            >
              <div
                className={`flex items-center gap-2 font-bold text-sm ${
                  isCorrect ? 'text-emerald-800' : 'text-rose-800'
                }`}
              >
                <Icon name={isCorrect ? 'check-circle-2' : 'x-circle'} className="w-5 h-5" />
                {isCorrect ? 'Jawaban Anda Benar!' : `Kurang tepat. Kunci jawaban: ${q.answer}`}
              </div>
              <div className="text-xs text-slate-800 leading-relaxed">
                <strong>Pembahasan:</strong> {q.explanation}
              </div>
              <div className="text-xs text-slate-700 leading-relaxed">
                <strong>Pilihan lainnya:</strong> {q.otherOptions}
              </div>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                <span className="px-2.5 py-1 rounded-lg bg-white/80 border border-slate-200 font-medium text-slate-700">
                  Ref: {q.reference}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/80 border border-slate-200 font-medium text-teal-700">
                  Keyword: {q.keywords}
                </span>
              </div>
            </div>
          )}
        </div>
      );
    }

    const totalQ = state.questions.filter((q) => q.status === 'Published').length;
    const doneQ = state.practiceAttempts.reduce((a, b) => a + b.total, 0);
    const correctQ = state.practiceAttempts.reduce((a, b) => a + b.correct, 0);
    const wrongQ = state.practiceAttempts.reduce((a, b) => a + b.wrong, 0);
    const accPct = doneQ ? Math.round((correctQ / doneQ) * 100) : 0;

    const draftStatusCls: Record<AiDraftStatus, string> = {
      Processing: 'bg-slate-100 text-slate-600',
      'Needs Review': 'bg-amber-100 text-amber-800',
      Verified: 'bg-sky-100 text-sky-800',
      Published: 'bg-emerald-100 text-emerald-700',
      Rejected: 'bg-rose-100 text-rose-700'
    };

    return (
      <div className="space-y-6 animate-in-mk">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] text-slate-500">Bank Soal</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1">{state.banks.length}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] text-slate-500">Soal Tersedia</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1">{totalQ}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] text-slate-500">Total Dikerjakan</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1">{doneQ}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] text-slate-500">Benar / Salah</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1">
              <span className="text-emerald-600">{correctQ}</span> / <span className="text-rose-600">{wrongQ}</span>
            </div>
          </div>
          <div className="col-span-2 lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] text-slate-500">Akurasi</div>
            <div className="text-xl font-extrabold text-teal-700 mt-1">{accPct}%</div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">Daftar Paket Bank Soal</h3>
          {isOwner ? (
            <button
              type="button"
              onClick={() => setModal({ type: 'uploadPdf', mode: 'practice' })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition w-fit"
            >
              <Icon name="sparkles" className="w-4 h-4" />
              Upload PDF Soal (AI)
            </button>
          ) : (
            <span className="text-[11px] text-slate-400">Upload PDF tersedia khusus mode Pengelola Konten</span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.banks.map((b) => {
            const f = getField(b.fieldId);
            const t = getTopic(b.topicId);
            const atts = state.practiceAttempts.filter((a) => a.bankId === b.id);
            const lastScore = atts.length ? atts[atts.length - 1].score : null;
            return (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col hover:border-teal-300 transition"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700">
                    {f?.name || ''} · {t?.name || ''}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                    {b.status}
                  </span>
                </div>
                <h4 className="text-base font-bold text-slate-900">{b.title}</h4>
                <p className="text-xs text-slate-500 mt-1 flex-1">{b.description}</p>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="text-xs text-slate-500">
                    <span className="font-bold text-slate-800">{b.questionIds.length}</span> soal
                    {lastScore !== null && (
                      <>
                        {' '}· Terakhir: <span className="font-bold text-teal-700">{lastScore}%</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPracticeSession({
                        bankId: b.id,
                        idx: 0,
                        answers: {},
                        revealed: {},
                        startedAt: Date.now()
                      })
                    }
                    className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition"
                  >
                    Mulai Latihan
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {isOwner && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div className="flex items-center gap-2">
                <Icon name="cpu" className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Antrean Validasi Ekstraksi AI ({state.aiDrafts.length})
                </h3>
              </div>
              <span className="text-[10px] font-medium text-slate-400">
                AI tidak mengubah kunci jawaban sumber secara otomatis
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {state.aiDrafts.map((d) => (
                <div key={d.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          draftStatusCls[d.status] || draftStatusCls['Needs Review']
                        }`}
                      >
                        {d.status}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {d.sourceFile} · Kunci: {d.answer}
                      </span>
                    </div>
                    <p className="text-xs text-slate-800 line-clamp-2">{d.stem}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{d.note}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {d.status !== 'Published' && d.status !== 'Rejected' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => updateAiDraftStatus(d.id, 'Published')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                        >
                          Publikasikan
                        </button>
                        <button
                          type="button"
                          onClick={() => updateAiDraftStatus(d.id, 'Rejected')}
                          className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] font-semibold"
                        >
                          Tolak
                        </button>
                      </>
                    ) : (
                      <span className="text-[11px] text-slate-400">Selesai divalidasi</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Riwayat Sesi Latihan</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[540px]">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Paket Soal</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Benar</th>
                  <th className="px-4 py-3">Skor</th>
                  <th className="px-4 py-3">Durasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...state.practiceAttempts].reverse().map((a) => {
                  const b = state.banks.find((x) => x.id === a.bankId);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-semibold text-slate-800">{b?.title || 'Paket Dihapus'}</td>
                      <td className="px-4 py-3 text-slate-500">{formatDateId(a.date)}</td>
                      <td className="px-4 py-3 text-slate-700">
                        {a.correct} / {a.total}
                      </td>
                      <td className={`px-4 py-3 font-bold ${a.score >= 70 ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {a.score}%
                      </td>
                      <td className="px-4 py-3 text-slate-500">{formatDuration(a.durationSec)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderTryOutView = () => {
    // 1. Mode Pengerjaan CBT
    if (state.activeTryout) {
      const act = state.activeTryout;
      const to = state.tryouts.find((x) => x.id === act.tryoutId);
      const q = to ? getQuestion(to.questionIds[act.currentIdx]) : undefined;
      if (!to || !q) return null;
      const chosen = act.answers[q.id] || null;
      const isDoubt = Boolean(act.doubts[q.id]);

      return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-in-mk">
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <div className="text-[11px] font-semibold text-slate-500">{to.title}</div>
                <div className="text-sm font-bold text-slate-900">
                  Soal Nomor {act.currentIdx + 1} dari {to.questionIds.length}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div
                  className={`px-3.5 py-1.5 rounded-xl font-mono text-sm font-bold text-white ${
                    activeTryoutRemaining <= 60 ? 'bg-rose-600 animate-pulse' : 'bg-slate-900'
                  }`}
                >
                  {formatDuration(activeTryoutRemaining)}
                </div>
                <button
                  type="button"
                  onClick={() => setTryoutNavOpenMobile((o) => !o)}
                  className="lg:hidden px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Nomor
                </button>
              </div>
            </div>

            <p className="text-sm sm:text-base text-slate-900 leading-relaxed font-medium">{q.stem}</p>

            <div className="space-y-2.5 flex-1">
              {q.options.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() =>
                    updateState((prev) =>
                      prev.activeTryout
                        ? {
                            ...prev,
                            activeTryout: {
                              ...prev.activeTryout,
                              answers: { ...prev.activeTryout.answers, [q.id]: opt.key }
                            }
                          }
                        : prev
                    )
                  }
                  className={`w-full p-3.5 rounded-xl border text-left flex items-start gap-3 transition ${
                    chosen === opt.key
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-500'
                      : 'border-slate-200 hover:border-teal-400 bg-white'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                      chosen === opt.key ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {opt.key}
                  </span>
                  <span className="text-sm">{opt.text}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                disabled={act.currentIdx === 0}
                onClick={() =>
                  updateState((prev) =>
                    prev.activeTryout
                      ? { ...prev, activeTryout: { ...prev.activeTryout, currentIdx: prev.activeTryout.currentIdx - 1 } }
                      : prev
                  )
                }
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <label
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border cursor-pointer text-xs font-semibold transition ${
                  isDoubt ? 'bg-amber-100 border-amber-400 text-amber-900' : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isDoubt}
                  onChange={() =>
                    updateState((prev) =>
                      prev.activeTryout
                        ? {
                            ...prev,
                            activeTryout: {
                              ...prev.activeTryout,
                              doubts: { ...prev.activeTryout.doubts, [q.id]: !isDoubt }
                            }
                          }
                        : prev
                    )
                  }
                  className="w-4 h-4 accent-amber-500"
                />
                Tandai Ragu-ragu
              </label>
              {act.currentIdx < to.questionIds.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    updateState((prev) =>
                      prev.activeTryout
                        ? {
                            ...prev,
                            activeTryout: { ...prev.activeTryout, currentIdx: prev.activeTryout.currentIdx + 1 }
                          }
                        : prev
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                >
                  Berikutnya
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setModal({ type: 'confirmFinishTryout' })}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  Selesai
                </button>
              )}
            </div>
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Icon name="cloud-check" className="w-3.5 h-3.5 text-emerald-500" />
              Autosave aktif · Waktu berjalan sesuai deadline server
            </div>
          </div>

          <div className={`lg:col-span-4 ${tryoutNavOpenMobile ? 'block' : 'hidden lg:block'}`}>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sticky top-20 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Navigasi Nomor Soal</h4>
                <span className="text-[11px] font-semibold text-emerald-600">
                  {Object.keys(act.answers).length}/{to.questionIds.length} terjawab
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {to.questionIds.map((id, i) => {
                  const answered = Boolean(act.answers[id]);
                  const doubt = Boolean(act.doubts[id]);
                  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
                  if (doubt) cls = 'bg-amber-400 text-amber-950 border-amber-500';
                  else if (answered) cls = 'bg-emerald-500 text-white border-emerald-600';
                  if (i === act.currentIdx) cls += ' ring-2 ring-teal-600 ring-offset-1';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setTryoutNavOpenMobile(false);
                        updateState((prev) =>
                          prev.activeTryout
                            ? { ...prev, activeTryout: { ...prev.activeTryout, currentIdx: i } }
                            : prev
                        );
                      }}
                      className={`h-10 rounded-xl border text-xs font-bold transition ${cls}`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-3 text-[10px] text-slate-500 pt-2 border-t border-slate-100">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-emerald-500" />
                  Dijawab
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-amber-400" />
                  Ragu-ragu
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-slate-200" />
                  Belum
                </span>
              </div>
              <button
                type="button"
                onClick={() => setModal({ type: 'confirmFinishTryout' })}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
              >
                Akhiri Try Out
              </button>
            </div>
          </div>
        </div>
      );
    }

    // 2. Halaman Hasil & Pembahasan Panjang
    if (tryoutResultAttemptId) {
      const a = state.tryoutAttempts.find((x) => x.id === tryoutResultAttemptId);
      if (a) {
        const to = state.tryouts.find((x) => x.id === a.tryoutId);
        return (
          <div className="max-w-4xl mx-auto space-y-6 animate-in-mk">
            <button
              type="button"
              onClick={() => setTryoutResultAttemptId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <Icon name="arrow-left" className="w-4 h-4" />
              Kembali ke Daftar Try Out
            </button>

            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <div className="text-xs font-semibold text-teal-700">{to?.title || 'Try Out'}</div>
              <h3 className="text-xl font-bold text-slate-900 mt-1">Hasil & Pembahasan Lengkap</h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-5">
                <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-100">
                  <div className="text-[10px] font-semibold text-teal-700">Skor Akhir</div>
                  <div className="text-2xl font-extrabold text-teal-800">{a.score}%</div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-100">
                  <div className="text-[10px] font-semibold text-emerald-700">Benar</div>
                  <div className="text-2xl font-extrabold text-emerald-800">{a.correct}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-100">
                  <div className="text-[10px] font-semibold text-rose-700">Salah</div>
                  <div className="text-2xl font-extrabold text-rose-800">{a.wrong}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-semibold text-slate-500">Tidak Dijawab</div>
                  <div className="text-2xl font-extrabold text-slate-700">{a.unanswered}</div>
                </div>
                <div className="col-span-2 sm:col-span-1 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-semibold text-slate-500">Waktu</div>
                  <div className="text-lg font-extrabold text-slate-800 mt-1">{formatDuration(a.durationSec)}</div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {(to?.questionIds || []).map((id, idx) => {
                const q = getQuestion(id);
                if (!q) return null;
                const uAns = a.answers[id] || null;
                const ok = uAns === q.answer;
                return (
                  <div
                    key={id}
                    className={`bg-white rounded-2xl border p-5 space-y-3 ${
                      ok ? 'border-emerald-200' : 'border-rose-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">Soal #{idx + 1}</span>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          ok ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {ok ? 'Benar' : uAns ? 'Salah' : 'Tidak Dijawab'}
                      </span>
                    </div>
                    <p className="text-sm text-slate-900 leading-relaxed">{q.stem}</p>
                    <div className="flex flex-wrap gap-3 text-xs">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                        Jawaban Anda: <strong>{uAns || '-'}</strong>
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800">
                        Kunci Jawaban: <strong>{q.answer}</strong>
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-700 leading-relaxed space-y-1.5">
                      <div>
                        <strong>Penjelasan:</strong> {q.explanation}
                      </div>
                      <div>
                        <strong>Referensi:</strong> {q.reference}
                      </div>
                      <div>
                        <strong>Kata kunci:</strong> <span className="text-teal-700 font-medium">{q.keywords}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }
    }

    // 3. Preview Sebelum Mulai
    if (tryoutPreviewId) {
      const to = state.tryouts.find((x) => x.id === tryoutPreviewId);
      if (to) {
        return (
          <div className="max-w-2xl mx-auto space-y-5 animate-in-mk">
            <button
              type="button"
              onClick={() => setTryoutPreviewId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <Icon name="arrow-left" className="w-4 h-4" />
              Kembali ke Daftar Try Out
            </button>
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                  Informasi Sebelum Mulai
                </span>
                <h3 className="text-xl font-bold text-slate-900 mt-2">{to.title}</h3>
                <p className="text-sm text-slate-600 mt-1">{to.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Jumlah Soal</div>
                  <div className="text-lg font-extrabold text-slate-900">{to.questionIds.length} Soal</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Durasi Ujian</div>
                  <div className="text-lg font-extrabold text-teal-700">{to.durationMinutes} Menit</div>
                </div>
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">Ketentuan Ujian</h4>
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc list-inside">
                  {to.rules.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => {
                  const now = Date.now();
                  const durationSec = to.durationMinutes * 60;
                  updateState((prev) => ({
                    ...prev,
                    activeTryout: {
                      tryoutId: to.id,
                      startedAt: now,
                      deadlineAt: now + durationSec * 1000,
                      durationSec,
                      currentIdx: 0,
                      answers: {},
                      doubts: {}
                    }
                  }));
                  setNowTick(now);
                  setTryoutPreviewId(null);
                  setTryoutResultAttemptId(null);
                }}
                className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm transition"
              >
                Mulai Try Out Sekarang
              </button>
            </div>
          </div>
        );
      }
    }

    // 4. Daftar Paket Try Out
    return (
      <div className="space-y-6 animate-in-mk">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">Daftar Paket Try Out</h3>
          {isOwner && (
            <button
              type="button"
              onClick={() => setModal({ type: 'uploadPdf', mode: 'tryout' })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm w-fit"
            >
              <Icon name="upload" className="w-4 h-4" />
              Upload Paket Try Out
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.tryouts.map((to) => {
            const atts = state.tryoutAttempts.filter((a) => a.tryoutId === to.id);
            const last = atts.length ? atts[atts.length - 1] : null;
            return (
              <div
                key={to.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col hover:border-teal-400 transition"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                    CBT Server Timer
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      last ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {last ? 'Pernah Dikerjakan' : 'Belum Dikerjakan'}
                  </span>
                </div>
                <h4 className="text-base font-bold text-slate-900">{to.title}</h4>
                <p className="text-xs text-slate-500 mt-1 flex-1">{to.description}</p>
                <div className="flex flex-wrap items-center gap-4 mt-4 text-xs font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Icon name="list-checks" className="w-4 h-4 text-slate-400" />
                    {to.questionIds.length} soal
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Icon name="clock" className="w-4 h-4 text-slate-400" />
                    {to.durationMinutes} menit
                  </span>
                  {last && <span className="text-emerald-700 font-bold">Terakhir: {last.score}%</span>}
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  {last && (
                    <button
                      type="button"
                      onClick={() => setTryoutResultAttemptId(last.id)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Lihat Pembahasan
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTryoutPreviewId(to.id)}
                    className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                  >
                    Buka Try Out
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Riwayat Hasil Try Out</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[560px]">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Try Out</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Benar / Salah / Kosong</th>
                  <th className="px-4 py-3">Nilai</th>
                  <th className="px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...state.tryoutAttempts].reverse().map((a) => {
                  const to = state.tryouts.find((x) => x.id === a.tryoutId);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-semibold text-slate-800">{to?.title || 'Try Out'}</td>
                      <td className="px-4 py-3 text-slate-500">{formatDateId(a.date)}</td>
                      <td className="px-4 py-3">
                        <span className="text-emerald-600 font-semibold">{a.correct}</span> /{' '}
                        <span className="text-rose-600 font-semibold">{a.wrong}</span> /{' '}
                        <span className="text-slate-400">{a.unanswered}</span>
                      </td>
                      <td className="px-4 py-3 font-bold text-teal-700">{a.score}%</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setTryoutResultAttemptId(a.id)}
                          className="text-teal-700 font-semibold hover:underline"
                        >
                          Pembahasan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  /* ============================================================================
     RENDER SHELL UTAMA
  ============================================================================ */

  return (
    <div className="min-h-screen bg-[#f6f8fa] text-slate-900 antialiased selection:bg-teal-100 selection:text-teal-900 flex flex-col lg:flex-row">
      {/* Animasi & Scrollbar khusus */}
      <style>{`
        .custom-scroll-mk::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scroll-mk::-webkit-scrollbar-track { background: transparent; }
        .custom-scroll-mk::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 999px; }
        .custom-scroll-mk::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
        @keyframes fadeSlideMk { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        .animate-in-mk { animation: fadeSlideMk 0.2s ease-out both; }
      `}</style>

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpenMobile && (
        <div
          onClick={() => setSidebarOpenMobile(false)}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-30 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-white border-r border-slate-200/90 flex flex-col transform transition-transform duration-200 ease-out shrink-0 ${
          sidebarOpenMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm">
              <Icon name="stethoscope" className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold text-slate-900">Menuju Kompre</div>
              <div className="text-[10px] font-medium text-teal-700 uppercase tracking-wider">Lulus Kedokteran</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpenMobile(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Tutup menu"
          >
            <Icon name="x" className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto custom-scroll-mk p-3 space-y-1">
          <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Menu Utama
          </p>
          {navItems.map((item) => {
            const active = currentRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition border ${
                  active
                    ? 'font-semibold bg-teal-50 text-teal-700 border-teal-100'
                    : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-transparent'
                }`}
              >
                <Icon name={item.icon} className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {item.badge && (
                  <span className="ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500">
                    {item.badge}
                  </span>
                )}
                {item.id === 'tryout' && state.activeTryout && (
                  <span className="ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 animate-pulse">
                    LIVE
                  </span>
                )}
              </button>
            );
          })}

          <p className="px-3 pt-5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Akun & Sistem
          </p>
          <button
            type="button"
            onClick={() => navigate('profil')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition border ${
              currentRoute === 'profil'
                ? 'font-semibold bg-teal-50 text-teal-700 border-teal-100'
                : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-transparent'
            }`}
          >
            <Icon name="user-cog" className="w-4 h-4 shrink-0" />
            <span>Profil & Pengaturan</span>
          </button>
        </nav>

        {/* Role Switcher & Info User */}
        <div className="p-3 border-t border-slate-100 space-y-2.5 shrink-0">
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/70">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Mode Akses</span>
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                  isOwner ? 'bg-teal-100 text-teal-800' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {isOwner ? 'Pengelola' : 'Umum'}
              </span>
            </div>
            {canSwitchRole ? (
              <select
                value={state.currentUser.role}
                onChange={(e) => {
                  const nextRole = e.target.value as UserRole;
                  updateState((prev) => ({
                    ...prev,
                    currentUser: { ...prev.currentUser, role: nextRole }
                  }));
                  showToast(
                    `Mode akses diubah ke ${nextRole === 'owner' ? 'Pengelola Konten' : 'Pengguna Umum'}`,
                    'info'
                  );
                }}
                className="w-full text-xs font-medium bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="owner">Pengelola Konten (V1.0)</option>
                <option value="student">Pengguna Umum (Mahasiswa)</option>
              </select>
            ) : (
              <div className="text-[11px] font-medium text-slate-600">Akun Mahasiswa (Read-only konten)</div>
            )}
            <div className="flex items-center gap-1.5 mt-2 text-[10px] text-slate-500">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  cloudStatus === 'synced'
                    ? 'bg-emerald-500'
                    : cloudStatus === 'syncing'
                    ? 'bg-amber-500 animate-pulse'
                    : 'bg-slate-400'
                }`}
              />
              {cloudStatus === 'synced'
                ? 'Tersinkron Supabase Cloud'
                : cloudStatus === 'syncing'
                ? 'Menyinkronkan...'
                : supabaseUserId
                ? 'Akun Supabase · Cache Lokal'
                : 'Mode Lokal Browser'}
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="w-9 h-9 rounded-full bg-teal-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
              {userInitials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-900 truncate">{state.currentUser.name}</div>
              <div className="text-[11px] text-slate-500 truncate">{state.currentUser.email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
            >
              <Icon name="log-out" className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpenMobile(true)}
              className="lg:hidden p-2 -ml-2 rounded-xl text-slate-600 hover:bg-slate-100"
              aria-label="Buka menu"
            >
              <Icon name="menu" className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {pageMeta[currentRoute].title}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate hidden sm:block">
                {pageMeta[currentRoute].subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {state.activeTryout && (
              <button
                type="button"
                onClick={() => navigate('tryout')}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold hover:bg-amber-100 transition"
              >
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <span className="font-mono">{formatDuration(activeTryoutRemaining)}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setModal({ type: 'addSchedule', defaultDate: selectedDate || offsetDateStr(0) })}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition shadow-sm"
            >
              <Icon name="plus" className="w-3.5 h-3.5" />
              <span>Jadwal</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1400px] w-full mx-auto">
          {currentRoute === 'dashboard' && renderDashboardView()}
          {currentRoute === 'jadwal' && renderJadwalView()}
          {currentRoute === 'topik' && renderTopikView()}
          {currentRoute === 'catatan' && renderCatatanView()}
          {currentRoute === 'latihan' && renderLatihanView()}
          {currentRoute === 'tryout' && renderTryOutView()}
          {currentRoute === 'profil' && (
            <ProfileSettingsView
              user={state.currentUser}
              cloudStatus={cloudStatus}
              isSupabaseConnected={Boolean(supabaseUserId)}
              onSave={(name, timezone) => {
                updateState((prev) => ({
                  ...prev,
                  currentUser: { ...prev.currentUser, name, timezone }
                }));
                showToast('Profil berhasil diperbarui');
              }}
              onSyncCloud={() => void forceCloudSyncNow()}
              onOpenReset={() => setModal({ type: 'confirmResetData' })}
            />
          )}
        </main>
      </div>

      {/* Modal Container */}
      {modal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px] overflow-y-auto"
        >
          <ModalRouter
            modal={modal}
            state={state}
            topicFieldId={topicFieldId}
            onClose={() => setModal(null)}
            getField={getField}
            getTopic={getTopic}
            getMaterial={getMaterial}
            getMaterialStatus={getMaterialStatus}
            onSaveExamDates={(updated) => {
              updateState((prev) => ({ ...prev, examDates: updated }));
              setModal(null);
              showToast('Tanggal ujian berhasil diperbarui');
            }}
            onAddSchedule={(sched) => {
              updateState((prev) => ({ ...prev, schedules: [...prev.schedules, sched] }));
              setSelectedDate(sched.date);
              setModal(null);
              showToast('Jadwal berhasil ditambahkan');
              navigate('jadwal');
            }}
            onMoveSchedule={(schedId, newDate) => {
              updateState((prev) => ({
                ...prev,
                schedules: prev.schedules.map((s) => (s.id === schedId ? { ...s, date: newDate } : s))
              }));
              setSelectedDate(newDate);
              setModal(null);
              showToast('Jadwal berhasil dipindahkan');
            }}
            onAddMaterial={(payload) => {
              updateState((prev) => {
                let existing = prev.topics.find(
                  (t) => t.fieldId === payload.fieldId && t.name.toLowerCase() === payload.topicName.toLowerCase()
                );
                const nextTopics = [...prev.topics];
                if (!existing) {
                  existing = { id: `t-${Date.now()}`, fieldId: payload.fieldId, name: payload.topicName };
                  nextTopics.push(existing);
                }
                const newMat: Material = {
                  id: `m-${Date.now()}`,
                  fieldId: payload.fieldId,
                  topicId: existing.id,
                  title: payload.title,
                  skdi: payload.skdi,
                  skd: payload.skd,
                  priority: payload.priority,
                  driveUrl: payload.driveUrl,
                  createdBy: prev.currentUser.name
                };
                return { ...prev, topics: nextTopics, materials: [...prev.materials, newMat] };
              });
              setModal(null);
              showToast('Materi baru berhasil ditambahkan ke database bersama');
            }}
            onSetMaterialStatus={setMaterialStatus}
            onAddNote={(note) => {
              updateState((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
              showToast('Catatan pembelajaran disimpan');
            }}
            onDeleteNote={deleteNote}
            onAddRef={(refItem) => {
              updateState((prev) => ({ ...prev, references: [...prev.references, refItem] }));
              showToast('Referensi pribadi ditambahkan');
            }}
            onDeleteRef={deleteRef}
            onOpenMaterial={(matId) => setModal({ type: 'material', materialId: matId })}
            onUploadPdfDraft={(draft) => {
              updateState((prev) => ({ ...prev, aiDrafts: [draft, ...prev.aiDrafts] }));
              setModal(null);
              showToast('PDF berhasil masuk antrean validasi AI (Needs Review)', 'info');
              navigate('latihan');
            }}
            onConfirmFinishTryout={() => {
              setModal(null);
              submitTryOut(false);
            }}
            onConfirmReset={() => {
              const fresh = createDefaultState({
                id: state.currentUser.id,
                name: state.currentUser.name,
                email: state.currentUser.email,
                role: actualAccountRole
              });
              setState(fresh);
              persistState(fresh);
              setPracticeSession(null);
              setTryoutPreviewId(null);
              setTryoutResultAttemptId(null);
              setModal(null);
              showToast('Data simulasi dikembalikan ke kondisi awal', 'info');
              navigate('dashboard');
            }}
          />
        </div>
      )}

      {/* Auth Overlay Fallback (hanya muncul bila logout di mode lokal tanpa Supabase) */}
      {authOverlayOpen && (
        <AuthFallbackOverlay
          tab={authTab}
          setTab={setAuthTab}
          defaultEmail={state.currentUser.email}
          onLogin={(email) => {
            updateState((prev) => ({
              ...prev,
              currentUser: { ...prev.currentUser, email }
            }));
            setAuthOverlayOpen(false);
            showToast('Berhasil masuk ke Menuju Kompre');
          }}
          onGoogle={() => {
            setAuthOverlayOpen(false);
            showToast('Masuk menggunakan akun Google (simulasi)');
          }}
          onRegister={(name, email) => {
            updateState((prev) => ({
              ...prev,
              currentUser: { ...prev.currentUser, name, email, role: 'student' }
            }));
            setAuthOverlayOpen(false);
            showToast('Akun baru berhasil dibuat!');
          }}
          onShowToast={showToast}
        />
      )}

      {/* Toast Container */}
      <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
        {toasts.map((t) => {
          const colors: Record<ToastType, string> = {
            success: 'bg-slate-900 text-white border-slate-800',
            info: 'bg-teal-700 text-white border-teal-600',
            warn: 'bg-amber-600 text-white border-amber-500',
            error: 'bg-rose-600 text-white border-rose-500'
          };
          return (
            <div
              key={t.id}
              className={`pointer-events-auto px-4 py-3 rounded-xl border shadow-lg text-xs font-medium flex items-center gap-2.5 animate-in-mk ${colors[t.type]}`}
            >
              <Icon
                name={t.type === 'error' ? 'x-circle' : t.type === 'warn' ? 'alert-triangle' : 'check-circle-2'}
                className="w-4 h-4 shrink-0"
              />
              <span>{t.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
   SUB-KOMPONEN PROFIL & PENGATURAN
============================================================================ */

function ProfileSettingsView({
  user,
  cloudStatus,
  isSupabaseConnected,
  onSave,
  onSyncCloud,
  onOpenReset
}: {
  user: CurrentUser;
  cloudStatus: 'local' | 'syncing' | 'synced';
  isSupabaseConnected: boolean;
  onSave: (name: string, timezone: string) => void;
  onSyncCloud: () => void;
  onOpenReset: () => void;
}) {
  const [name, setName] = useState(user.name);
  const [timezone, setTimezone] = useState(user.timezone);

  useEffect(() => {
    setName(user.name);
    setTimezone(user.timezone);
  }, [user.name, user.timezone]);

  return (
    <div className="max-w-2xl space-y-5 animate-in-mk">
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h3 className="text-sm font-bold text-slate-900 mb-4">Profil Pengguna</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave(name.trim() || user.name, timezone);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={user.email}
                disabled
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Zona Waktu</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="WIB (UTC+7)">WIB (UTC+7)</option>
                <option value="WITA (UTC+8)">WITA (UTC+8)</option>
                <option value="WIT (UTC+9)">WIT (UTC+9)</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition"
          >
            Simpan Perubahan
          </button>
        </form>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Sinkronisasi Supabase Cloud</h4>
          <p className="text-xs text-slate-500 mt-0.5">
            {cloudStatus === 'synced'
              ? 'Aktif — seluruh progres, jadwal, catatan, dan nilai tersinkron otomatis lintas perangkat.'
              : isSupabaseConnected
              ? 'Akun Supabase aktif. Jalankan SQL opsional tabel user_app_state agar tersinkron lintas perangkat.'
              : 'Berjalan di mode browser lokal. Masuk lewat akun Supabase di Vercel untuk mengaktifkan sinkronisasi cloud.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onSyncCloud}
          className="px-4 py-2 rounded-xl bg-teal-50 text-teal-700 hover:bg-teal-100 text-xs font-semibold shrink-0 transition"
        >
          Sinkronkan Sekarang
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Reset Data Simulasi</h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Kembalikan seluruh data contoh (materi, jadwal, catatan, riwayat) ke kondisi awal V1.0.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenReset}
          className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold shrink-0 transition"
        >
          Reset Data
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
   SUB-KOMPONEN MODAL ROUTER (SEMUA POPUP APLIKASI)
============================================================================ */

function ModalRouter(props: {
  modal: NonNullable<ActiveModal>;
  state: AppState;
  topicFieldId: string | null;
  onClose: () => void;
  getField: (id?: string | null) => Field | undefined;
  getTopic: (id?: string | null) => Topic | undefined;
  getMaterial: (id?: string | null) => Material | undefined;
  getMaterialStatus: (matId: string) => MaterialStatus;
  onSaveExamDates: (dates: ExamDate[]) => void;
  onAddSchedule: (s: Schedule) => void;
  onMoveSchedule: (id: string, newDate: string) => void;
  onAddMaterial: (p: {
    fieldId: string;
    topicName: string;
    title: string;
    skdi: string;
    skd: string;
    priority: MaterialPriority;
    driveUrl: string;
  }) => void;
  onSetMaterialStatus: (matId: string, status: MaterialStatus) => void;
  onAddNote: (n: NoteItem) => void;
  onDeleteNote: (id: string) => void;
  onAddRef: (r: ReferenceItem) => void;
  onDeleteRef: (id: string) => void;
  onOpenMaterial: (matId: string) => void;
  onUploadPdfDraft: (draft: AiDraft) => void;
  onConfirmFinishTryout: () => void;
  onConfirmReset: () => void;
}) {
  const { modal, state, onClose } = props;

  if (modal.type === 'editExams') {
    return <EditExamsModal exams={state.examDates} onClose={onClose} onSave={props.onSaveExamDates} />;
  }
  if (modal.type === 'addSchedule') {
    return (
      <AddScheduleModal
        defaultDate={modal.defaultDate}
        fields={state.fields}
        topics={state.topics}
        materials={state.materials}
        onClose={onClose}
        onSubmit={props.onAddSchedule}
      />
    );
  }
  if (modal.type === 'moveSchedule') {
    const sched = state.schedules.find((s) => s.id === modal.scheduleId);
    if (!sched) return null;
    return <MoveScheduleModal schedule={sched} onClose={onClose} onSubmit={props.onMoveSchedule} />;
  }
  if (modal.type === 'addMaterial') {
    return (
      <AddMaterialModal
        fields={state.fields}
        topics={state.topics}
        defaultFieldId={props.topicFieldId || state.fields[0]?.id || 'f-kulit'}
        onClose={onClose}
        onSubmit={props.onAddMaterial}
      />
    );
  }
  if (modal.type === 'material') {
    const mat = props.getMaterial(modal.materialId);
    if (!mat) return null;
    return (
      <MaterialProgressModal
        material={mat}
        field={props.getField(mat.fieldId)}
        topic={props.getTopic(mat.topicId)}
        status={props.getMaterialStatus(mat.id)}
        notes={state.notes.filter((n) => n.materialId === mat.id)}
        refs={state.references.filter((r) => r.materialId === mat.id)}
        onClose={onClose}
        onSetStatus={(st) => props.onSetMaterialStatus(mat.id, st)}
        onAddNote={props.onAddNote}
        onDeleteNote={props.onDeleteNote}
        onAddRef={props.onAddRef}
        onDeleteRef={props.onDeleteRef}
      />
    );
  }
  if (modal.type === 'readNote') {
    const n = state.notes.find((x) => x.id === modal.noteId);
    if (!n) return null;
    const m = props.getMaterial(n.materialId);
    const f = props.getField(m?.fieldId);
    return (
      <div className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto animate-in-mk max-h-[90vh] flex flex-col">
        <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-teal-700">
              {f?.name || ''} · {m?.title || ''}
            </div>
            <h3 className="text-lg font-bold text-slate-900 mt-0.5">{n.title}</h3>
            <div className="text-[11px] text-slate-400 mt-0.5">Dibuat {formatDateId(n.createdAt)}</div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <Icon name="x" className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 space-y-4 overflow-y-auto custom-scroll-mk">
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{n.content}</p>
          {n.attachmentName && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-2">
              <Icon name="file-text" className="w-4 h-4 text-teal-600" />
              Lampiran: {n.attachmentName}
            </div>
          )}
          {m && (
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => props.onOpenMaterial(m.id)}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
              >
                Edit di Halaman Materi
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }
  if (modal.type === 'uploadPdf') {
    return (
      <UploadPdfModal
        mode={modal.mode}
        fields={state.fields}
        onClose={onClose}
        onSubmit={props.onUploadPdfDraft}
      />
    );
  }
  if (modal.type === 'confirmFinishTryout') {
    const act = state.activeTryout;
    const to = act ? state.tryouts.find((x) => x.id === act.tryoutId) : undefined;
    const unanswered = to && act ? to.questionIds.length - Object.keys(act.answers).length : 0;
    return (
      <div className="bg-white w-full max-w-sm rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto animate-in-mk p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
          <Icon name="alert-triangle" className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">Akhiri Try Out Sekarang?</h3>
        <p className="text-xs text-slate-600">
          {unanswered > 0 ? (
            <>
              Masih ada <strong>{unanswered} soal</strong> belum dijawab dan akan dinilai nol.
            </>
          ) : (
            'Seluruh soal sudah Anda jawab.'
          )}{' '}
          Setelah diakhiri, jawaban tidak dapat diubah.
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
          >
            Kembali
          </button>
          <button
            type="button"
            onClick={props.onConfirmFinishTryout}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            Ya, Akhiri
          </button>
        </div>
      </div>
    );
  }
  if (modal.type === 'confirmResetData') {
    return (
      <div className="bg-white w-full max-w-sm rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto animate-in-mk p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
          <Icon name="alert-triangle" className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">Reset Seluruh Data Simulasi?</h3>
        <p className="text-xs text-slate-600">
          Seluruh jadwal, catatan, progres, dan riwayat latihan akan dikembalikan ke data awal V1.0.
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={props.onConfirmReset}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            Ya, Reset
          </button>
        </div>
      </div>
    );
  }
  return null;
}

function EditExamsModal({
  exams,
  onClose,
  onSave
}: {
  exams: ExamDate[];
  onClose: () => void;
  onSave: (dates: ExamDate[]) => void;
}) {
  const [draft, setDraft] = useState<ExamDate[]>(() => exams.map((e) => ({ ...e })));
  return (
    <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto animate-in-mk">
      <div className="p-5 border-b border-slate-100 flex items-center justify-between">
        <h3 className="text-base font-bold text-slate-900">Atur Tanggal Ujian Pribadi</h3>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
          <Icon name="x" className="w-5 h-5" />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(draft);
        }}
        className="p-5 space-y-4"
      >
        {draft.map((ex, idx) => (
          <div key={ex.id}>
            <label className="block text-xs font-semibold text-slate-700 mb-1">{ex.name}</label>
            <input
              type="date"
              value={ex.date}
              onChange={(e) => {
                const nextVal = e.target.value;
                setDraft((prev) => prev.map((it, i) => (i === idx ? { ...it, date: nextVal } : it)));
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        ))}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
          >
            Simpan Tanggal
          </button>
        </div>
      </form>
    </div>
  );
}

function AddScheduleModal({
  defaultDate,
  fields,
  topics,
  materials,
  onClose,
  onSubmit
}: {
  defaultDate: string;
  fields: Field[];
  topics: Topic[];
  materials: Material[];
  onClose: () => void;
  onSubmit: (s: Schedule) => void;
}) {
  const [date, setDate] = useState(defaultDate || offsetDateStr(0));
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [fieldFilter, setFieldFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const visibleMats = fieldFilter ? materials.filter((m) => m.fieldId === fieldFilter) : materials;

  return (
    <div className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto animate-in-mk max-h-[90vh] flex flex-col">
      <div className="p-5 border-b border-slate-100 flex items-center justify-between shrink-0">
        <h3 className="text-base font-bold text-slate-900">Tambah Jadwal Belajar</h3>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
          <Icon name="x" className="w-5 h-5" />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            id: `s-${Date.now()}`,
            date,
            title: title.trim(),
            note: note.trim(),
            items: selectedIds.map((id) => ({ materialId: id, done: false })),
            googleEventId: null
          });
        }}
        className="p-5 space-y-4 overflow-y-auto custom-scroll-mk"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal *</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kegiatan (opsional)</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Review Malam Kulit"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Filter Bidang Materi</label>
          <select
            value={fieldFilter}
            onChange={(e) => setFieldFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <option value="">Semua Bidang (Pilih satu atau beberapa materi)</option>
            {fields.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Pilih Materi ({selectedIds.length} dipilih, boleh kosong)
          </label>
          <div className="max-h-48 overflow-y-auto custom-scroll-mk border border-slate-200 rounded-xl divide-y divide-slate-100">
            {visibleMats.map((m) => {
              const f = fields.find((x) => x.id === m.fieldId);
              const t = topics.find((x) => x.id === m.topicId);
              const checked = selectedIds.includes(m.id);
              return (
                <label key={m.id} className="flex items-center gap-2.5 px-3 py-2 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedIds((prev) =>
                        prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                      )
                    }
                    className="w-4 h-4 accent-teal-600 rounded"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-800 truncate">{m.title}</div>
                    <div className="text-[10px] text-slate-500">
                      {f?.name || ''} · {t?.name || ''}
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-400">SKDI {m.skdi}</span>
                </label>
              );
            })}
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Kegiatan (opsional)</label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Target halaman atau poin penting..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
          >
            Simpan Jadwal
          </button>
        </div>
      </form>
    </div>
  );
}

function MoveScheduleModal({
  schedule,
  onClose,
  onSubmit
}: {
  schedule: Schedule;
  onClose: () => void;
  onSubmit: (id: string, newDate: string) => void;
}) {
  const [newDate, setNewDate] = useState(schedule.date);
  return (
    <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto animate-in-mk">
      <div className="p-5 border-b border-slate-100 flex items-center justify-between">
        <h3 className="text-base font-bold text-slate-900">Pindahkan Tanggal Jadwal</h3>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
          <Icon name="x" className="w-5 h-5" />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(schedule.id, newDate);
        }}
        className="p-5 space-y-4"
      >
        <p className="text-xs text-slate-600">
          Kegiatan: <strong>{schedule.title || 'Sesi belajar'}</strong>
        </p>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Baru</label>
          <input
            type="date"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
          >
            Batal
          </button>
          <button type="submit" className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold">
            Pindahkan
          </button>
        </div>
      </form>
    </div>
  );
}

function AddMaterialModal({
  fields,
  topics,
  defaultFieldId,
  onClose,
  onSubmit
}: {
  fields: Field[];
  topics: Topic[];
  defaultFieldId: string;
  onClose: () => void;
  onSubmit: (p: {
    fieldId: string;
    topicName: string;
    title: string;
    skdi: string;
    skd: string;
    priority: MaterialPriority;
    driveUrl: string;
  }) => void;
}) {
  const [fieldId, setFieldId] = useState(defaultFieldId);
  const [topicName, setTopicName] = useState('');
  const [title, setTitle] = useState('');
  const [skdi, setSkdi] = useState('4A');
  const [skd, setSkd] = useState('Tuntas');
  const [priority, setPriority] = useState<MaterialPriority>('Sedang');
  const [driveUrl, setDriveUrl] = useState('');

  return (
    <div className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto animate-in-mk max-h-[90vh] flex flex-col">
      <div className="p-5 border-b border-slate-100 flex items-center justify-between shrink-0">
        <h3 className="text-base font-bold text-slate-900">Tambah Materi Baru (Shared Content)</h3>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
          <Icon name="x" className="w-5 h-5" />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            fieldId,
            topicName: topicName.trim(),
            title: title.trim(),
            skdi,
            skd,
            priority,
            driveUrl: driveUrl.trim()
          });
        }}
        className="p-5 space-y-3.5 overflow-y-auto custom-scroll-mk"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Bidang *</label>
            <select
              value={fieldId}
              onChange={(e) => setFieldId(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-teal-500"
            >
              {fields.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subtopik (pilih / ketik baru) *</label>
            <input
              list="mk-topic-datalist"
              value={topicName}
              onChange={(e) => setTopicName(e.target.value)}
              placeholder="Contoh: Infeksi Jamur Kulit"
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-teal-500"
            />
            <datalist id="mk-topic-datalist">
              {topics.map((t) => (
                <option key={t.id} value={t.name} />
              ))}
            </datalist>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Materi *</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Tinea Versikolor"
            required
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-teal-500"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">SKDI 2012</label>
            <select
              value={skdi}
              onChange={(e) => setSkdi(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            >
              {['4A', '3B', '3A', '2', '1', 'Tidak Ada'].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">SKD 2026</label>
            <select
              value={skd}
              onChange={(e) => setSkd(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            >
              {['Tuntas', 'Campuran', 'Tx Awal & Rujuk', 'Tidak Ada'].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Prioritas</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as MaterialPriority)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            >
              <option value="Tinggi">Tinggi</option>
              <option value="Sedang">Sedang</option>
              <option value="Rendah">Rendah</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Link Google Drive (opsional)</label>
          <input
            type="url"
            value={driveUrl}
            onChange={(e) => setDriveUrl(e.target.value)}
            placeholder="https://drive.google.com/..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
            Batal
          </button>
          <button type="submit" className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">
            Simpan Materi
          </button>
        </div>
      </form>
    </div>
  );
}

function MaterialProgressModal({
  material,
  field,
  topic,
  status,
  notes,
  refs,
  onClose,
  onSetStatus,
  onAddNote,
  onDeleteNote,
  onAddRef,
  onDeleteRef
}: {
  material: Material;
  field?: Field;
  topic?: Topic;
  status: MaterialStatus;
  notes: NoteItem[];
  refs: ReferenceItem[];
  onClose: () => void;
  onSetStatus: (s: MaterialStatus) => void;
  onAddNote: (n: NoteItem) => void;
  onDeleteNote: (id: string) => void;
  onAddRef: (r: ReferenceItem) => void;
  onDeleteRef: (id: string) => void;
}) {
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const noteFileRef = useRef<HTMLInputElement | null>(null);
  const [refTitle, setRefTitle] = useState('');
  const [refUrl, setRefUrl] = useState('');

  return (
    <div className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto animate-in-mk max-h-[90vh] flex flex-col">
      <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
        <div>
          <div className="text-[11px] font-semibold text-teal-700">
            {field?.name || ''} · {topic?.name || ''}
          </div>
          <h3 className="text-lg font-bold text-slate-900 mt-0.5">{material.title}</h3>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <PriorityBadge priority={material.priority} />
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              SKDI 2012: {material.skdi}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
              SKD 2026: {material.skd}
            </span>
            {material.driveUrl && (
              <a
                href={material.driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 hover:underline inline-flex items-center gap-1"
              >
                <Icon name="external-link" className="w-3 h-3" />
                Materi Drive
              </a>
            )}
          </div>
        </div>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
          <Icon name="x" className="w-5 h-5" />
        </button>
      </div>

      <div className="p-5 space-y-5 overflow-y-auto custom-scroll-mk flex-1">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">Status Belajar Pribadi</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['Not Started', 'In Progress', 'Done', 'Deadline Review'] as MaterialStatus[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSetStatus(s)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold transition ${
                  status === s
                    ? 'border-teal-600 bg-teal-50 text-teal-800 ring-1 ring-teal-500'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">
            Catatan Pembelajaran ({notes.length})
          </label>
          <div className="space-y-2 mb-3">
            {notes.length > 0 ? (
              notes.map((n) => (
                <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-bold text-slate-800">{n.title}</div>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(n.id)}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Icon name="trash-2" className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 whitespace-pre-line">{n.content}</p>
                  {n.attachmentName && (
                    <div className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-teal-700 bg-teal-50 px-2 py-1 rounded-lg">
                      <Icon name="paperclip" className="w-3 h-3" />
                      {n.attachmentName}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 italic">Belum ada catatan untuk materi ini.</p>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fileName = noteFileRef.current?.files?.[0]?.name || '';
              onAddNote({
                id: `n-${Date.now()}`,
                materialId: material.id,
                title: noteTitle.trim(),
                content: noteContent.trim(),
                attachmentName: fileName,
                createdAt: offsetDateStr(0)
              });
              setNoteTitle('');
              setNoteContent('');
              if (noteFileRef.current) noteFileRef.current.value = '';
            }}
            className="p-3 rounded-xl border border-dashed border-slate-300 bg-white space-y-2"
          >
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Judul catatan baru..."
              required
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <textarea
              rows={2}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Tulis ringkasan, poin klinis, atau mnemonic..."
              required
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <input
                ref={noteFileRef}
                type="file"
                accept=".pdf,.doc,.docx"
                className="text-[11px] text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-slate-100 file:text-slate-700"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shrink-0"
              >
                + Simpan Catatan
              </button>
            </div>
          </form>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">Referensi Pribadi ({refs.length})</label>
          <div className="space-y-1.5 mb-2.5">
            {refs.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80"
              >
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-teal-700 hover:underline truncate flex items-center gap-1.5"
                >
                  <Icon name="link" className="w-3.5 h-3.5 shrink-0" />
                  {r.title}
                </a>
                <button
                  type="button"
                  onClick={() => onDeleteRef(r.id)}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Icon name="x" className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onAddRef({
                id: `r-${Date.now()}`,
                materialId: material.id,
                title: refTitle.trim(),
                url: refUrl.trim()
              });
              setRefTitle('');
              setRefUrl('');
            }}
            className="grid grid-cols-1 sm:grid-cols-5 gap-2"
          >
            <input
              type="text"
              value={refTitle}
              onChange={(e) => setRefTitle(e.target.value)}
              placeholder="Nama referensi"
              required
              className="sm:col-span-2 px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <input
              type="url"
              value={refUrl}
              onChange={(e) => setRefUrl(e.target.value)}
              placeholder="https://..."
              required
              className="sm:col-span-2 px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold"
            >
              + Tambah
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function UploadPdfModal({
  mode,
  fields,
  onClose,
  onSubmit
}: {
  mode: 'practice' | 'tryout';
  fields: Field[];
  onClose: () => void;
  onSubmit: (d: AiDraft) => void;
}) {
  const [fieldId, setFieldId] = useState(fields[0]?.id || 'f-kulit');
  const soalRef = useRef<HTMLInputElement | null>(null);
  const kunciRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto animate-in-mk">
      <div className="p-5 border-b border-slate-100 flex items-center justify-between">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Icon name="sparkles" className="w-4 h-4 text-indigo-600" />
          Upload PDF {mode === 'tryout' ? 'Paket Try Out' : 'Bank Soal'} (AI Assist)
        </h3>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
          <Icon name="x" className="w-5 h-5" />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const sFile = soalRef.current?.files?.[0]?.name || 'Soal_Baru.pdf';
          const kFile = kunciRef.current?.files?.[0]?.name || 'Kunci_Baru.pdf';
          onSubmit({
            id: `aid-${Date.now()}`,
            sourceFile: sFile,
            answerKeyFile: kFile,
            fieldId,
            stem: `[Draft Ekstraksi AI dari ${sFile}] Pasien datang dengan keluhan klinis sesuai modul yang diunggah. Diagnosis dan penatalaksanaan awal paling tepat adalah...`,
            answer: 'B',
            optionsText: 'A. Opsi A | B. Opsi B | C. Opsi C | D. Opsi D | E. Opsi E',
            status: 'Needs Review',
            note: 'Ekstraksi selesai (simulasi UI). Harap tinjau sebelum publikasi.',
            createdAt: offsetDateStr(0)
          });
        }}
        className="p-5 space-y-4"
      >
        <p className="text-xs text-slate-500">
          AI akan mengekstrak nomor soal, opsi pilihan ganda, mencocokkan kunci jawaban sumber, dan menempatkan hasil ke
          antrean <strong>Needs Review</strong> sebelum dipublikasikan.
        </p>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Bidang Utama</label>
          <select
            value={fieldId}
            onChange={(e) => setFieldId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          >
            {fields.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">PDF Soal *</label>
          <input
            ref={soalRef}
            type="file"
            accept=".pdf"
            required
            className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">PDF Kunci Jawaban *</label>
          <input
            ref={kunciRef}
            type="file"
            accept=".pdf"
            required
            className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-slate-100 file:text-slate-700 file:font-semibold"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
            Batal
          </button>
          <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">
            Jalankan Ekstraksi AI
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
   OVERLAY LOGIN FALLBACK (MODE LOKAL)
============================================================================ */

function AuthFallbackOverlay({
  tab,
  setTab,
  defaultEmail,
  onLogin,
  onGoogle,
  onRegister,
  onShowToast
}: {
  tab: 'login' | 'register';
  setTab: (t: 'login' | 'register') => void;
  defaultEmail: string;
  onLogin: (email: string) => void;
  onGoogle: () => void;
  onRegister: (name: string, email: string) => void;
  onShowToast: (text: string, type: ToastType) => void;
}) {
  const [loginEmail, setLoginEmail] = useState(defaultEmail);
  const [loginPass, setLoginPass] = useState('••••••••');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regPass2, setRegPass2] = useState('');

  return (
    <div className="fixed inset-0 z-[80] bg-slate-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8 animate-in-mk">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-teal-600 text-white flex items-center justify-center shadow-sm">
            <Icon name="stethoscope" className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 leading-tight">Menuju Kompre</h1>
            <p className="text-xs font-medium text-slate-500">Lulus Kedokteran · UKNPDPD · AKTAPRO · KOMPRE</p>
          </div>
        </div>

        <div className="flex bg-slate-100 p-1 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
              tab === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => setTab('register')}
            className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
              tab === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Daftar Akun
          </button>
        </div>

        {tab === 'login' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onLogin(loginEmail.trim());
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email</label>
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <input
                type="password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl text-sm transition shadow-sm"
            >
              Masuk ke Dashboard
            </button>
            <div className="relative py-2 flex items-center">
              <div className="flex-grow border-t border-slate-200" />
              <span className="px-3 text-xs text-slate-400">atau</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>
            <button
              type="button"
              onClick={onGoogle}
              className="w-full py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-sm transition flex items-center justify-center gap-2"
            >
              <span className="w-4 h-4 rounded-full bg-gradient-to-tr from-blue-500 via-red-500 to-amber-400 inline-block" />
              Lanjutkan dengan Google
            </button>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (regPass !== regPass2) {
                onShowToast('Konfirmasi password tidak cocok', 'error');
                return;
              }
              onRegister(regName.trim(), regEmail.trim());
            }}
            className="space-y-3.5"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Pengguna</label>
              <input
                type="text"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Contoh: dr. Budi Santoso"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="nama@univ.ac.id"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                value={regPass}
                onChange={(e) => setRegPass(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Konfirmasi Password</label>
              <input
                type="password"
                value={regPass2}
                onChange={(e) => setRegPass2(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl text-sm transition"
            >
              Buat Akun Baru
            </button>
          </form>
        )}
        <p className="text-[11px] text-slate-400 text-center mt-5">
          Mode pratinjau lokal — data disimpan di browser (bukan server Supabase).
        </p>
      </div>
    </div>
  );
}
