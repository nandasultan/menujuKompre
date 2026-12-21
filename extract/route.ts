import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { createServerSupabase } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (!profile || !['owner', 'admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden: khusus pengelola konten' }, { status: 403 });
  }

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({ error: 'OPENAI_API_KEY belum dikonfigurasi' }, { status: 500 });
  }

  const { jobId, rawQuestionText, rawAnswerKeyText } = await request.json();
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: 'Ekstrak soal pilihan ganda kedokteran menjadi JSON {"questions":[{"number":1,"stem":"...","options":[{"key":"A","text":"..."}],"source_answer_key":"B","draft_explanation":"...","confidence_note":"..."}]}. JANGAN mengubah kunci jawaban dari sumber.'
      },
      {
        role: 'user',
        content: `TEKS SOAL:
${rawQuestionText}

KUNCI JAWABAN SUMBER:
${rawAnswerKeyText || ''}`
      }
    ]
  });

  const parsed = JSON.parse(completion.choices[0].message.content || '{"questions":[]}');
  const rows = (parsed.questions || []).map((q: { number?: number; stem: string; options: unknown[]; source_answer_key?: string; draft_explanation?: string; confidence_note?: string }) => ({
    job_id: jobId,
    question_number: q.number || null,
    stem: q.stem,
    options_json: q.options || [],
    source_answer_key: q.source_answer_key || null,
    draft_explanation: q.draft_explanation || null,
    confidence_note: q.confidence_note || 'Harap validasi manual sebelum publikasi.',
    status: 'Needs Review'
  }));

  if (rows.length > 0) {
    await supabase.from('ai_extracted_questions').insert(rows);
  }
  await supabase.from('ai_processing_jobs').update({ status: 'Needs Review' }).eq('id', jobId);

  return NextResponse.json({ extractedCount: rows.length, status: 'Needs Review' });
}
