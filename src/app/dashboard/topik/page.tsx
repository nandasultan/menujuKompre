'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Sidebar } from '@/components/Sidebar';
import { Search, Plus, X, BookOpen, CheckCircle2 } from 'lucide-react';

interface FieldRow { id: string; name: string; slug: string; }
interface TopicRow { id: string; field_id: string; name: string; }
interface MaterialRow {
  id: string;
  field_id: string;
  topic_id: string;
  title: string;
  skdi_2012: string;
  skd_2026: string;
  priority: string;
  gdrive_url: string | null;
}

export default function TopikPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState<string>('');
  const [userName, setUserName] = useState<string>('Pengguna');
  const [role, setRole] = useState<string>('student');
  const [fields, setFields] = useState<FieldRow[]>([]);
  const [topics, setTopics] = useState<TopicRow[]>([]);
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [progress, setProgress] = useState<Record<string, string>>({});
  const [selectedField, setSelectedField] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [skdiFilter, setSkdiFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [activeMat, setActiveMat] = useState<MaterialRow | null>(null);
  const [noteTitle, setNoteTitle] = useState<string>('');
  const [noteContent, setNoteContent] = useState<string>('');
  const [showAddMat, setShowAddMat] = useState<boolean>(false);
  const [newMat, setNewMat] = useState({ field_id: '', topic_name: '', title: '', skdi_2012: '4A', skd_2026: 'Tuntas', priority: 'Sedang', gdrive_url: '' });
  const [loading, setLoading] = useState<boolean>(true);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const [profRes, fRes, tRes, mRes, pRes] = await Promise.all([
      supabase.from('profiles').select('full_name, role').eq('id', user.id).single(),
      supabase.from('fields').select('id, name, slug').order('sort_order'),
      supabase.from('topics').select('id, field_id, name').order('name'),
      supabase.from('materials').select('*').order('title'),
      supabase.from('user_material_progress').select('material_id, status').eq('user_id', user.id)
    ]);

    if (profRes.data) {
      setUserName(profRes.data.full_name);
      setRole(profRes.data.role);
    }
    setFields((fRes.data as FieldRow[]) || []);
    setTopics((tRes.data as TopicRow[]) || []);
    setMaterials((mRes.data as MaterialRow[]) || []);

    const pMap: Record<string, string> = {};
    ((pRes.data as { material_id: string; status: string }[]) || []).forEach((r) => {
      pMap[r.material_id] = r.status;
    });
    setProgress(pMap);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { loadData(); }, [loadData]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  async function updateStatus(materialId: string, status: string) {
    const { error } = await supabase.from('user_material_progress').upsert(
      { user_id: userId, material_id: materialId, status },
      { onConflict: 'user_id,material_id' }
    );
    if (error) return notify('Gagal menyimpan status: ' + error.message);
    setProgress((prev) => ({ ...prev, [materialId]: status }));
    notify(`Status materi diubah ke ${status}`);
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!activeMat || !noteTitle.trim() || !noteContent.trim()) return;
    const { error } = await supabase.from('user_material_notes').insert({
      user_id: userId,
      material_id: activeMat.id,
      title: noteTitle.trim(),
      content: noteContent.trim()
    });
    if (error) return notify('Gagal menyimpan catatan: ' + error.message);
    setNoteTitle('');
    setNoteContent('');
    notify('Catatan berhasil disimpan!');
  }

  async function handleAddMaterial(e: React.FormEvent) {
    e.preventDefault();
    if (!newMat.field_id || !newMat.topic_name.trim() || !newMat.title.trim()) return;

    let topicId = topics.find(
      (t) => t.field_id === newMat.field_id && t.name.toLowerCase() === newMat.topic_name.trim().toLowerCase()
    )?.id;

    if (!topicId) {
      const { data: createdTopic, error: tErr } = await supabase
        .from('topics')
        .insert({ field_id: newMat.field_id, name: newMat.topic_name.trim(), created_by: userId })
        .select('id')
        .single();
      if (tErr || !createdTopic) return notify('Gagal membuat subtopik: ' + (tErr?.message || ''));
      topicId = createdTopic.id;
    }

    const { error: mErr } = await supabase.from('materials').insert({
      field_id: newMat.field_id,
      topic_id: topicId,
      title: newMat.title.trim(),
      skdi_2012: newMat.skdi_2012,
      skd_2026: newMat.skd_2026,
      priority: newMat.priority,
      gdrive_url: newMat.gdrive_url.trim() || null,
      created_by: userId
    });
    if (mErr) return notify('Gagal menambah materi: ' + mErr.message);

    setShowAddMat(false);
    setNewMat({ field_id: '', topic_name: '', title: '', skdi_2012: '4A', skd_2026: 'Tuntas', priority: 'Sedang', gdrive_url: '' });
    notify('Materi baru berhasil ditambahkan!');
    loadData();
  }

  const isOwner = role === 'owner' || role === 'admin';
  const filtered = materials.filter((m) => {
    if (selectedField && m.field_id !== selectedField) return false;
    if (skdiFilter && m.skdi_2012 !== skdiFilter) return false;
    if (priorityFilter && m.priority !== priorityFilter) return false;
    const st = progress[m.id] || 'Not Started';
    if (statusFilter && st !== statusFilter) return false;
    if (search && !m.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="min-h-screen flex bg-[#f6f8fa]">
      <Sidebar userName={userName} role={role} />
      <main className="flex-1 p-6 lg:p-8 max-w-6xl space-y-6">
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg">
            {toast}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Topik &amp; Materi Kedokteran</h1>
            <p className="text-xs text-slate-500">17 bidang kedokteran terhubung langsung ke Supabase</p>
          </div>
          {isOwner && (
            <button
              type="button"
              onClick={() => setShowAddMat(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> Tambah Materi
            </button>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-5 gap-2.5">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari materi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <select value={selectedField} onChange={(e) => setSelectedField(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50">
            <option value="">Semua Bidang (17)</option>
            {fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          <select value={skdiFilter} onChange={(e) => setSkdiFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50">
            <option value="">SKDI 2012: Semua</option>
            {['4A', '3B', '3A', '2', '1', 'Tidak Ada'].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50">
            <option value="">Status: Semua</option>
            {['Not Started', 'In Progress', 'Done', 'Deadline Review'].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {fields.map((f) => {
            const mats = materials.filter((m) => m.field_id === f.id);
            const done = mats.filter((m) => progress[m.id] === 'Done').length;
            const pct = mats.length ? Math.round((done / mats.length) * 100) : 0;
            const active = selectedField === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedField(active ? '' : f.id)}
                className={`p-4 rounded-2xl border text-left transition ${active ? 'border-brand-600 bg-brand-50/70' : 'border-slate-200 bg-white hover:border-brand-300'}`}
              >
                <div className="flex items-center justify-between">
                  <BookOpen className="w-4 h-4 text-brand-600" />
                  <span className="text-xs font-bold text-brand-700">{pct}%</span>
                </div>
                <div className="text-sm font-bold text-slate-900 mt-2">{f.name}</div>
                <div className="text-[11px] text-slate-500">{done}/{mats.length} materi selesai</div>
              </button>
            );
          })}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">Daftar Materi ({filtered.length})</span>
            <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="text-[11px] px-2.5 py-1 rounded-lg border border-slate-200">
              <option value="">Prioritas: Semua</option>
              <option value="Tinggi">Tinggi</option>
              <option value="Sedang">Sedang</option>
              <option value="Rendah">Rendah</option>
            </select>
          </div>
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">Memuat materi...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Belum ada materi. {isOwner ? 'Klik "Tambah Materi" di kanan atas untuk mulai mengisi database.' : 'Materi akan muncul setelah ditambahkan oleh pengelola konten.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((m) => {
                const st = progress[m.id] || 'Not Started';
                const fName = fields.find((f) => f.id === m.field_id)?.name || '';
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveMat(m)}
                    className="w-full px-5 py-3.5 hover:bg-slate-50 flex items-center justify-between gap-3 text-left"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                        {st === 'Done' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                        {m.title}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {fName} · SKDI {m.skdi_2012} · {m.skd_2026} · Prioritas {m.priority}
                      </div>
                    </div>
                    <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                      st === 'Done' ? 'bg-emerald-50 text-emerald-700' :
                      st === 'In Progress' ? 'bg-sky-50 text-sky-700' :
                      st === 'Deadline Review' ? 'bg-amber-50 text-amber-800' :
                      'bg-slate-100 text-slate-600'
                    }`}>{st}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {activeMat && (
          <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-semibold text-brand-700">Progres &amp; Catatan Materi</div>
                  <h3 className="text-lg font-bold text-slate-900">{activeMat.title}</h3>
                </div>
                <button type="button" onClick={() => setActiveMat(null)} className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5" /></button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {['Not Started', 'In Progress', 'Done', 'Deadline Review'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => updateStatus(activeMat.id, s)}
                    className={`py-2 rounded-xl border text-xs font-semibold ${
                      (progress[activeMat.id] || 'Not Started') === s ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <form onSubmit={handleSaveNote} className="space-y-2.5 pt-3 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-800">Tambah Catatan Pribadi</div>
                <input
                  type="text"
                  placeholder="Judul catatan"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <textarea
                  rows={3}
                  placeholder="Tulis ringkasan materi..."
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <button type="submit" className="w-full py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold">Simpan Catatan</button>
              </form>
            </div>
          </div>
        )}

        {showAddMat && (
          <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
            <form onSubmit={handleAddMaterial} className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">Tambah Materi Baru</h3>
                <button type="button" onClick={() => setShowAddMat(false)} className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5" /></button>
              </div>
              <select required value={newMat.field_id} onChange={(e) => setNewMat({ ...newMat, field_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs">
                <option value="">Pilih Bidang...</option>
                {fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
              <input required type="text" placeholder="Nama Subtopik (baru atau existing)" value={newMat.topic_name} onChange={(e) => setNewMat({ ...newMat, topic_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
              <input required type="text" placeholder="Nama Materi" value={newMat.title} onChange={(e) => setNewMat({ ...newMat, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
              <div className="grid grid-cols-3 gap-2">
                <select value={newMat.skdi_2012} onChange={(e) => setNewMat({ ...newMat, skdi_2012: e.target.value })} className="px-2 py-2 rounded-xl border border-slate-200 text-xs">
                  {['4A', '3B', '3A', '2', '1', 'Tidak Ada'].map((v) => <option key={v} value={v}>SKDI {v}</option>)}
                </select>
                <select value={newMat.skd_2026} onChange={(e) => setNewMat({ ...newMat, skd_2026: e.target.value })} className="px-2 py-2 rounded-xl border border-slate-200 text-xs">
                  {['Tuntas', 'Campuran', 'Tx Awal & Rujuk', 'Tidak Ada'].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                <select value={newMat.priority} onChange={(e) => setNewMat({ ...newMat, priority: e.target.value })} className="px-2 py-2 rounded-xl border border-slate-200 text-xs">
                  <option value="Tinggi">Tinggi</option>
                  <option value="Sedang">Sedang</option>
                  <option value="Rendah">Rendah</option>
                </select>
              </div>
              <input type="url" placeholder="Link Google Drive (opsional)" value={newMat.gdrive_url} onChange={(e) => setNewMat({ ...newMat, gdrive_url: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold">Simpan ke Database</button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
