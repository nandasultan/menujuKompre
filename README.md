# Menuju Kompre — Lulus Kedokteran (Full-Stack V1.0)

Boilerplate full-stack siap deploy berbasis **Next.js (App Router) + TypeScript + Tailwind CSS + Supabase (PostgreSQL, Auth, RLS, Storage) + OpenAI API** sesuai spesifikasi SRS **Menuju Kompre V1.0**.

## Struktur Proyek
- `supabase/schema.sql` — Skema PostgreSQL lengkap (30 tabel sesuai BAB V SRS), index, trigger `updated_at`, auto-create profile, dan kebijakan **Row Level Security (RLS)**.
- `supabase/seed.sql` — Data awal **17 bidang kedokteran**, contoh subtopik, dan materi awal.
- `src/lib/supabase/` — Client browser & server (SSR) serta `src/middleware.ts` untuk menjaga sesi autentikasi.
- `src/app/login/page.tsx` — Login Email/Password, Registrasi, dan Google Sign-In.
- `src/app/dashboard/page.tsx` — Dashboard terhubung ke database PostgreSQL Supabase (Countdown ujian, progres materi, jadwal hari ini, statistik latihan & Try Out).
- `src/app/api/tryout/start/route.ts` — Memulai Try Out dengan **timer server** (`started_at` dan `deadline_at`).
- `src/app/api/tryout/submit/route.ts` — Mengunci jawaban, menghitung skor di server, dan menyimpan hasil secara permanen.
- `src/app/api/ai/extract/route.ts` — Pipeline ekstraksi soal dari teks PDF menggunakan OpenAI API di backend (hasil masuk `Needs Review`, tidak pernah mengubah kunci sumber secara otomatis).

## Langkah Menjalankan & Deploy ke Vercel

### 1. Setup Database Supabase
1. Buat project baru di [supabase.com](https://supabase.com).
2. Buka menu **SQL Editor → New Query**.
3. Copy-paste seluruh isi `supabase/schema.sql` lalu klik **Run**.
4. Ulangi dengan seluruh isi `supabase/seed.sql` lalu klik **Run**.
5. (Opsional) Buat akun pertama di aplikasi, lalu ubah role Anda menjadi pengelola konten melalui SQL Editor:
   ```sql
   update public.profiles set role = 'owner' where email = 'EMAIL_ANDA';
   ```
6. Buat bucket privat di **Storage** bernama `user-notes-files` dan `content-pdfs`.

### 2. Aktifkan Google Sign-In (Opsional)
Di **Authentication → Providers → Google**, aktifkan provider dan masukkan Client ID / Secret dari Google Cloud Console.

### 3. Jalankan Lokal
```bash
npm install
cp .env.example .env.local
# Isi NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, dan lainnya
npm run dev
```
Buka `http://localhost:3000`.

### 4. Deploy ke Vercel
1. Push folder ini ke repository GitHub baru.
2. Buka [vercel.com](https://vercel.com) → **Add New Project** → pilih repository.
3. Masukkan seluruh Environment Variables dari `.env.local`.
4. Klik **Deploy**.
