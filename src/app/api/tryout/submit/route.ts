import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { attemptId } = await request.json();
  const { data: attempt } = await supabase
    .from('tryout_attempts')
    .select('id, tryout_id, user_id, deadline_at, status')
    .eq('id', attemptId)
    .eq('user_id', user.id)
    .single();

  if (!attempt) return NextResponse.json({ error: 'Attempt tidak ditemukan' }, { status: 404 });
  if (attempt.status !== 'in_progress') {
    return NextResponse.json({ error: 'Try Out sudah selesai sebelumnya' }, { status: 409 });
  }

  const [{ data: toQuestions }, { data: userAnswers }] = await Promise.all([
    supabase.from('tryout_questions').select('question_id, questions(correct_option_key)').eq('tryout_id', attempt.tryout_id),
    supabase.from('tryout_answers').select('question_id, selected_option_key').eq('attempt_id', attempt.id)
  ]);

  const ansMap = new Map((userAnswers || []).map((a) => [a.question_id, a.selected_option_key]));
  let correct = 0, wrong = 0, unanswered = 0;

  for (const row of toQuestions || []) {
    const selected = ansMap.get(row.question_id);
    const key = Array.isArray(row.questions) ? row.questions[0]?.correct_option_key : (row.questions as { correct_option_key?: string } | null)?.correct_option_key;
    if (!selected) unanswered++;
    else if (selected === key) correct++;
    else wrong++;
  }

  const total = toQuestions?.length || 0;
  const score = total > 0 ? Number(((correct / total) * 100).toFixed(2)) : 0;
  const expired = new Date() > new Date(attempt.deadline_at);

  const { data: updated, error } = await supabase
    .from('tryout_attempts')
    .update({
      finished_at: new Date().toISOString(),
      status: expired ? 'expired' : 'completed',
      correct_count: correct,
      wrong_count: wrong,
      unanswered_count: unanswered,
      score
    })
    .eq('id', attempt.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ result: updated });
}
