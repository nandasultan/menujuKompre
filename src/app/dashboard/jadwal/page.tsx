'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Sidebar } from '@/components/Sidebar';
import { Plus, Trash2, CalendarDays } from 'lucide-react';

interface ScheduleRow {
  id: string;
  schedule_date: string;
  title: string | null;
  notes: string | null;
}
interface SchedMatRow {
  id: string;
  schedule_id: string;
  material_id: string;
  is_done: boolean;
}
interface MaterialRow { id: string; title: string; }

export default function JadwalPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState('Pengguna');
  const [role, setRole] = useState('student');
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [schedMats, setSchedMats] = useState<SchedMatRow[]>([]);
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedMatId, setSelectedMatId] = useState('');

  const loadData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);
    const [profRes, sRes, smRes, mRes] = await Promise.all([
      supabase.from('profiles').select('full_name, role').eq('id', user.id).single(),
      supabase.from('schedules').select('*').eq('user_id', user.id).order('schedule_date', { ascending: false }),
      supabase.from('schedule_materials').select('*').eq('user_id', user.id),
      supabase.from('materials').select('id, title').order('title')
    ]);
    if (profRes.data) { setUserName(profRes.data.full_name); setRole(profRes.data.role); }
    setSchedules((sRes.data as ScheduleRow[]) || []);
    setSchedMats((smRes.data as SchedMatRow[]) || []);
    setMaterials((mRes.data as MaterialRow[]) || []);
  }, [supabase]);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const { data: created, error } = await supabase
      .from('schedules')
      .insert({ user_id: userId, schedule_date: date, title: title.trim() || 'Sesi Belajar', notes: notes.trim() || null })
      .select('id')
      .single();
    if (error || !created) return;

    if (selectedMatId) {
      await supabase.from('schedule_materials').insert({
        schedule_id: created.id,
        user_id: userId,
        material_id: selectedMatId,
        is_done: false
      });
    }
    setTitle('');
    setNotes('');
    setSelectedMatId('');
    loadData();
  }

  async function toggleDone(row: SchedMatRow) {
    await supabase.from('schedule_materials').update({ is_done: !row.is_done }).eq('id', row.id);
    loadData();
  }

  async function deleteSchedule(id: string) {
    await supabase.from('schedules').delete().eq('id', id);
    loadData();
  }

  return (
    <div className="min-h-screen flex bg-[#f6f8fa]">
      <Sidebar userName={userName} role={role} />
      <main className="flex-1 p-6 lg:p-8 max-w-5xl space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Jadwal Belajar</h1>
          <p className="text-xs text-slate-500">Perubahan jadwal tidak menghapus riwayat progres materi Anda</p>
        </div>

        <form onSubmit={handleAdd} className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          <input type="text" placeholder="Nama kegiatan" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          <select value={selectedMatId} onChange={(e) => setSelectedMatId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs">
            <option value="">Hubungkan materi (opsional)</option>
            {materials.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
          </select>
          <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold">
            <Plus className="w-4 h-4" /> Tambah Jadwal
          </button>
          <input type="text" placeholder="Catatan kegiatan (opsional)" value={notes} onChange={(e) => setNotes(e.target.value)} className="sm:col-span-2 lg:col-span-4 px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        </form>

        <div className="space-y-3">
          {schedules.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-400">
              <CalendarDays className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              Belum ada jadwal belajar tersimpan.
            </div>
          ) : schedules.map((s) => {
            const linked = schedMats.filter((sm) => sm.schedule_id === s.id);
            return (
              <div key={s.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold text-brand-700">{new Date(s.schedule_date).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
                    <div className="text-sm font-bold text-slate-900">{s.title || 'Sesi Belajar'}</div>
                    {s.notes && <div className="text-xs text-slate-500 mt-0.5">{s.notes}</div>}
                  </div>
                  <button type="button" onClick={() => deleteSchedule(s.id)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                </div>
                {linked.map((sm) => {
                  const matTitle = materials.find((m) => m.id === sm.material_id)?.title || 'Materi';
                  return (
                    <label key={sm.id} className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100 cursor-pointer text-xs">
                      <input type="checkbox" checked={sm.is_done} onChange={() => toggleDone(sm)} className="accent-brand-600 w-4 h-4" />
                      <span className={sm.is_done ? 'line-through text-slate-400' : 'text-slate-800 font-medium'}>{matTitle}</span>
                    </label>
                  );
                })}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
