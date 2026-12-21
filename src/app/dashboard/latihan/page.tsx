'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Sidebar } from '@/components/Sidebar';
import { ClipboardCheck } from 'lucide-react';

interface BankRow { id: string; title: string; description: string | null; status: string; }
interface AttemptRow { id: string; question_bank_id: string | null; total_questions: number; correct_count: number; score: number; created_at: string; }

export default function LatihanPage() {
  const supabase = createClient();
  const [userName, setUserName] = useState('Pengguna');
  const [role, setRole] = useState('student');
  const [banks, setBanks] = useState<BankRow[]>([]);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);

  const loadData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [profRes, bRes, aRes] = await Promise.all([
      supabase.from('profiles').select('full_name, role').eq('id', user.id).single(),
      supabase.from('question_banks').select('id, title, description, status').order('created_at', { ascending: false }),
      supabase.from('practice_attempts').select('id, question_bank_id, total_questions, correct_count, score, created_at').eq('user_id', user.id).order('created_at', { ascending: false })
    ]);
    if (profRes.data) { setUserName(profRes.data.full_name); setRole(profRes.data.role); }
    setBanks((bRes.data as BankRow[]) || []);
    setAttempts((aRes.data as AttemptRow[]) || []);
  }, [supabase]);

  useEffect(() => { loadData(); }, [loadData]);

  return (
    <div className="min-h-screen flex bg-[#f6f8fa]">
      <Sidebar userName={userName} role={role} />
      <main className="flex-1 p-6 lg:p-8 max-w-5xl space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Latihan Soal</h1>
          <p className="text-xs text-slate-500">Bank soal pilihan ganda &amp; riwayat sesi latihan Anda</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Daftar Paket Bank Soal ({banks.length})</h2>
          {banks.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              <ClipboardCheck className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              Belum ada paket bank soal yang dipublikasikan. Pengelola konten dapat menambahkannya melalui Supabase atau endpoint AI `/api/ai/extract`.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {banks.map((b) => (
                <div key={b.id} className="p-4 rounded-xl border border-slate-200 space-y-1">
                  <div className="text-xs font-semibold text-emerald-700">{b.status}</div>
                  <div className="text-sm font-bold text-slate-900">{b.title}</div>
                  {b.description && <p className="text-xs text-slate-500">{b.description}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 text-sm font-bold text-slate-900">Riwayat Latihan</div>
          {attempts.length === 0 ? (
            <div className="p-6 text-xs text-slate-400 text-center">Belum ada riwayat pengerjaan latihan.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr><th className="px-5 py-2.5">Tanggal</th><th className="px-4 py-2.5">Benar</th><th className="px-4 py-2.5">Skor</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-3 text-slate-600">{new Date(a.created_at).toLocaleDateString('id-ID')}</td>
                    <td className="px-4 py-3 text-slate-800">{a.correct_count} / {a.total_questions}</td>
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
