'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  LayoutDashboard, CalendarDays, BookOpen, NotebookPen,
  ClipboardCheck, Timer, LogOut, Stethoscope
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/dashboard/jadwal', label: 'Jadwal', icon: CalendarDays },
  { href: '/dashboard/topik', label: 'Topik', icon: BookOpen },
  { href: '/dashboard/catatan', label: 'Catatan Materi', icon: NotebookPen },
  { href: '/dashboard/latihan', label: 'Latihan Soal', icon: ClipboardCheck },
  { href: '/dashboard/tryout', label: 'Try Out', icon: Timer }
];

export function Sidebar({ userName, role }: { userName: string; role: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  return (
    <aside className="w-64 shrink-0 bg-white border-r border-slate-200 min-h-screen flex flex-col p-4">
      <div className="flex items-center gap-2.5 px-2 pb-5 mb-4 border-b border-slate-100">
        <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center">
          <Stethoscope className="w-5 h-5" />
        </div>
        <div>
          <div className="text-sm font-bold text-slate-900">Menuju Kompre</div>
          <div className="text-[10px] font-semibold text-brand-700 uppercase tracking-wider">Full-Stack V1.0</div>
        </div>
      </div>

      <nav className="space-y-1 flex-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                active ? 'bg-brand-50 text-brand-700 font-semibold' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 truncate">{userName}</div>
          <div className="text-[10px] text-slate-500 uppercase">{role}</div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
          title="Logout"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
