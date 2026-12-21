import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import { Sidebar } from '@/components/Sidebar';

export default async function DashboardPage() {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: profile }, { count: totalMaterials }, { data: progressRows }, { data: examDates }, { data: practiceRows }, { data: tryoutRows }] = await Promise.all([
    supabase.from('profiles').select('full_name, role').eq('id', user.id).single(),
    supabase.from('materials').select('*', { count: 'exact', head: true }),
    supabase.from('user_material_progress').select('status').eq('user_id', user.id),
    supabase.from('user_exam_dates').select('exam_name, exam_date').eq('user_id', user.id),
    supabase.from('practice_attempts').select('score, total_questions, correct_count').eq('user_id', user.id),
    supabase.from('tryout_attempts').select('score, status').eq('user_id', user.id).eq('status', 'completed')
  ]);

  const doneCount = (progressRows || []).filter((p) => p.status === 'Done').length;
  const total = totalMaterials ?? 0;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  const avgPractice = practiceRows?.length
    ? Math.round(practiceRows.reduce((a, b) => a + Number(b.score), 0) / practiceRows.length)
    : 0;
  const lastTryout = tryoutRows?.length ? Number(tryoutRows[tryoutRows.length - 1].score) : 0;

  return (
    <div className="min-h-screen flex bg-[#f6f8fa]">
      <Sidebar userName={profile?.full_name || user.email || 'Pengguna'} role={profile?.role || 'student'} />
      <main className="flex-1 p-6 lg:p-8 max-w-6xl space-y-6">
        <div className="bg-gradient-to-r from-brand-700 to-teal-500 rounded-2xl p-6 text-white">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-100">Dashboard Multi-User (Supabase Live)</p>
          <h1 className="text-2xl font-bold mt-1">Selamat belajar, {profile?.full_name || 'Mahasiswa'}</h1>
          <p className="text-sm text-brand-50 mt-1">Progres materi: {pct}% ({doneCount} / {total} materi selesai)</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {['UKNPDPD', 'AKTAPRO', 'KOMPRE UMY'].map((name) => {
            const found = examDates?.find((e) => e.exam_name === name);
            return (
              <div key={name} className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="text-xs font-semibold text-brand-700">{name}</div>
                <div className="text-lg font-bold text-slate-900 mt-1">
                  {found?.exam_date ? new Date(found.exam_date).toLocaleDateString('id-ID') : 'Belum diatur'}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Progres Materi</div>
            <div className="text-2xl font-extrabold text-brand-700 mt-1">{pct}%</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Rata-rata Latihan</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{avgPractice}%</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Try Out Selesai</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{tryoutRows?.length || 0}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Skor TO Terakhir</div>
            <div className="text-2xl font-extrabold text-indigo-600 mt-1">{lastTryout}%</div>
          </div>
        </div>
      </main>
    </div>
  );
}
