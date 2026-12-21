import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { tryoutId } = await request.json();
  const { data: tryout, error: toErr } = await supabase
    .from('tryouts')
    .select('id, duration_minutes')
    .eq('id', tryoutId)
    .single();

  if (toErr || !tryout) {
    return NextResponse.json({ error: 'Paket Try Out tidak ditemukan' }, { status: 404 });
  }

  const startedAt = new Date();
  const durationSeconds = tryout.duration_minutes * 60;
  const deadlineAt = new Date(startedAt.getTime() + durationSeconds * 1000);

  // Gunakan service_role di produksi untuk insert jika RLS membatasi insert attempt
  const { data: attempt, error } = await supabase
    .from('tryout_attempts')
    .insert({
      user_id: user.id,
      tryout_id: tryout.id,
      started_at: startedAt.toISOString(),
      deadline_at: deadlineAt.toISOString(),
      duration_seconds: durationSeconds,
      status: 'in_progress'
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ attempt });
}
