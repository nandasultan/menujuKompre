'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Sidebar } from '@/components/Sidebar';
import { Search, Trash2, NotebookPen } from 'lucide-react';

interface NoteRow {
  id: string;
  material_id: string;
  title: string;
  content: string;
  created_at: string;
}
interface MaterialRow { id: string; title: string; }

export default function CatatanPage() {
  const supabase = createClient();
  const [userName, setUserName] = useState('Pengguna');
  const [role, setRole] = useState('student');
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [search, setSearch] = useState('');

  const loadData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [profRes, nRes, mRes] = await Promise.all([
      supabase.from('profiles').select('full_name, role').eq('id', user.id).single(),
      supabase.from('user_material_notes').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('materials').select('id, title')
    ]);
    if (profRes.data) { setUserName(profRes.data.full_name); setRole(profRes.data.role); }
    setNotes((nRes.data as NoteRow[]) || []);
    setMaterials((mRes.data as MaterialRow[]) || []);
  }, [supabase]);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleDelete(id: string) {
    await supabase.from('user_material_notes').delete().eq('id', id);
    setNotes((prev) => prev.filter((n) => n.id !== id));
  }

  const filtered = notes.filter((n) =>
    n.title.toLowerCase().includes(search.toLowerCase()) || n.content.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen flex bg-[#f6f8fa]">
      <Sidebar userName={userName} role={role} />
      <main className="flex-1 p-6 lg:p-8 max-w-5xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Catatan Materi</h1>
            <p className="text-xs text-slate-500">Perpustakaan catatan pribadi Anda ({filtered.length} catatan)</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari catatan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-400">
            <NotebookPen className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            Belum ada catatan. Tambahkan catatan melalui menu <strong>Topik</strong> dengan mengklik salah satu materi.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((n) => {
              const matTitle = materials.find((m) => m.id === n.material_id)?.title || 'Materi';
              return (
                <div key={n.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700">{matTitle}</span>
                      <h3 className="text-sm font-bold text-slate-900 mt-1.5">{n.title}</h3>
                    </div>
                    <button type="button" onClick={() => handleDelete(n.id)} className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                  </div>
                  <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">{n.content}</p>
                  <div className="text-[10px] text-slate-400 pt-1">{new Date(n.created_at).toLocaleDateString('id-ID')}</div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
