'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Sidebar } from '@/components/Sidebar';
import { Timer } from 'lucide-react';

interface TryoutRow { id: string; title: string; description: string | null; duration_minutes: number; status: string; }
interface AttemptRow { id: string; tryout_id: string; score: number; status: string; correct_count: number; wrong_count: number; unanswered_count: number; created_at: string; }

export default function TryoutPage() {
  const supabase = createClient();
  const [userName, setUserName] = useState('Pengguna');
  const [role, setRole] = useState('student');
  const [tryouts, setTryouts] = useState<TryoutRow[]>([]);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);

  const loadData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [profRes, tRes, aRes] = await Promise.all([
      supabase.from('profiles').select('full_name, role').eq('id', user.id).single(),
      supabase.from('tryouts').select('id, title, description, duration_minutes, status').order('created_at', { ascending: false }),
      supabase.from('tryout_attempts').select('id, tryout_id, score, status, correct_count, wrong_count, unanswered_count, created_at').eq('user_id', user.id).order('created_at', { ascending: false })
    ]);
    if (profRes.data) { setUserName(profRes.data.full_name); setRole(profRes.data.role); }
    setTryouts((tRes.data as TryoutRow[]) || []);
    setAttempts((aRes.data as AttemptRow[]) || []);
  }, [supabase]);

  useEffect(() => { loadData(); }, [loadData]);

  return (
    <div className="min-h-screen flex bg-[#f6f8fa]">
      <Sidebar userName={userName} role={role} />
      <main className="flex-1 p-6 lg:p-8 max-w-5xl space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Simulasi Try Out</h1>
          <p className="text-xs text-slate-500">Timer berjalan otomatis di server melalui `/api/tryout/start` &amp; `/api/tryout/submit`</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Paket Try Out Tersedia ({tryouts.length})</h2>
          {tryouts.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              <Timer className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              Belum ada paket Try Out yang dipublikasikan. Tambahkan paket melalui tabel `tryouts` di Supabase.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {tryouts.map((t) => (
                <div key={t.id} className="p-4 rounded-xl border border-slate-200 space-y-1">
                  <div className="text-[11px] font-semibold text-indigo-700">{t.duration_minutes} menit · {t.status}</div>
                  <div className="text-sm font-bold text-slate-900">{t.title}</div>
                  {t.description && <p className="text-xs text-slate-500">{t.description}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 text-sm font-bold text-slate-900">Riwayat Hasil Try Out</div>
          {attempts.length === 0 ? (
            <div className="p-6 text-xs text-slate-400 text-center">Belum ada riwayat Try Out.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr><th className="px-5 py-2.5">Tanggal</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Benar/Salah/Kosong</th><th className="px-4 py-2.5">Nilai</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-3 text-slate-600">{new Date(a.created_at).toLocaleDateString('id-ID')}</td>
                    <td className="px-4 py-3 text-slate-700">{a.status}</td>
                    <td className="px-4 py-3">{a.correct_count} / {a.wrong_count} / {a.unanswered_count}</td>
                    <td className="px-4 py-3 font-bold text-brand-700">{a.score}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}
