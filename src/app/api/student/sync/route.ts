import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://couhzxvhzdipbffrkerf.supabase.co';
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  '';

function getAdminSupabase() {
  return createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const emailLower = (searchParams.get('email') || '').toLowerCase().trim();
    const userId = (searchParams.get('userId') || '').trim();

    if (!emailLower && !userId) {
      return NextResponse.json({ success: true, attempts: [], mistakes: [] });
    }

    const supabase = getAdminSupabase();

    // 1. Fetch all mock test attempts for this student from cbt_test_questions (__ATTEMPT__)
    const attempts: any[] = [];
    try {
      const { data: attemptRows } = await supabase
        .from('cbt_test_questions')
        .select('*')
        .eq('subject', '__ATTEMPT__')
        .order('updated_at', { ascending: false });

      if (attemptRows && Array.isArray(attemptRows)) {
        for (const row of attemptRows) {
          try {
            if (!row.explanation) continue;
            const parsed = JSON.parse(row.explanation);
            const aEmail = (parsed.studentEmail || row.topic || '').toLowerCase().trim();
            const aId = (parsed.studentId || '').trim();
            const matchesEmail = Boolean(emailLower && aEmail && aEmail === emailLower);
            const matchesId = Boolean(userId && UUID_REGEX.test(userId) && aId && aId === userId);
            if (matchesEmail || matchesId) {
              attempts.push(parsed);
            }
          } catch {}
        }
      }
    } catch (e) {
      console.warn('Student sync attempts fetch warning:', e);
    }

    // 2. Fetch all mistakes for this student from portal_mistakes
    // Note: portal_mistakes uses `student_id` (uuid) and has no `student_email` column.
    let resolvedUuid = UUID_REGEX.test(userId) ? userId : '';
    if (!resolvedUuid && emailLower) {
      try {
        const { data: prof } = await supabase
          .from('profiles')
          .select('id')
          .ilike('email', emailLower)
          .maybeSingle();
        if (prof?.id && UUID_REGEX.test(prof.id)) {
          resolvedUuid = prof.id;
        }
      } catch {}
    }

    const mistakes: any[] = [];
    try {
      if (resolvedUuid) {
        const { data: mistakeRows } = await supabase
          .from('portal_mistakes')
          .select('*')
          .eq('student_id', resolvedUuid)
          .order('failed_at', { ascending: false });

        if (mistakeRows && Array.isArray(mistakeRows)) {
          for (const m of mistakeRows) {
            mistakes.push({
              id: m.id,
              questionId: m.question_id,
              questionText: m.question_text,
              options: typeof m.options === 'string' ? JSON.parse(m.options) : (m.options || []),
              correctOption: m.correct_option,
              selectedOption: m.selected_option,
              explanation: m.explanation || '',
              source: m.source,
              testTitle: m.test_title || '',
              subject: m.subject,
              topic: m.topic || '',
              failedAt: m.failed_at,
              isResolved: Boolean(m.is_resolved),
              studentId: m.student_id,
              studentEmail: emailLower,
            });
          }
        }
      }
    } catch (e) {
      console.warn('Student sync mistakes fetch warning:', e);
    }

    // 3. Fetch completed lesson IDs for this student
    let completedLessons: string[] = [];
    if (emailLower) {
      try {
        const { data: progRow } = await supabase
          .from('cbt_test_questions')
          .select('explanation')
          .eq('id', '__progress__' + emailLower)
          .maybeSingle();
        if (progRow?.explanation) {
          const parsed = JSON.parse(progRow.explanation);
          if (Array.isArray(parsed)) completedLessons = parsed;
        }
      } catch (e) {
        console.warn('Student sync progress fetch warning:', e);
      }
    }

    return NextResponse.json(
      { success: true, attempts, mistakes, completedLessons, resolvedUserId: resolvedUuid || userId },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to sync student data' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action } = body;
    const supabase = getAdminSupabase();

    if (action === 'save_mistakes') {
      const items = Array.isArray(body.items) ? body.items : [];
      const emailLower = (body.email || '').toLowerCase().trim();
      let studentUuid = UUID_REGEX.test(body.studentId || '') ? body.studentId : null;

      if (!studentUuid && emailLower) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('id')
          .ilike('email', emailLower)
          .maybeSingle();
        if (prof?.id && UUID_REGEX.test(prof.id)) {
          studentUuid = prof.id;
        }
      }

      if (items.length === 0) {
        return NextResponse.json({ success: true });
      }

      const rows = items.map((m: any) => ({
        id: m.id,
        student_id: studentUuid,
        question_id: m.questionId,
        question_text: m.questionText,
        options: m.options || [],
        correct_option: m.correctOption,
        selected_option: m.selectedOption,
        explanation: m.explanation || '',
        source: m.source || 'practice',
        test_title: m.testTitle || '',
        subject: m.subject || 'General',
        topic: m.topic || '',
        failed_at: m.failedAt || new Date().toISOString(),
        is_resolved: Boolean(m.isResolved),
      }));

      const { error } = await supabase.from('portal_mistakes').upsert(rows, { onConflict: 'id' });
      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'toggle_mistake') {
      const { id, isResolved } = body;
      const { error } = await supabase
        .from('portal_mistakes')
        .update({ is_resolved: Boolean(isResolved) })
        .eq('id', id);
      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'delete_mistake') {
      const { id } = body;
      const { error } = await supabase.from('portal_mistakes').delete().eq('id', id);
      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'save_attempt') {
      const attempt = body.attempt;
      if (!attempt || !attempt.id) {
        return NextResponse.json({ success: false, error: 'Missing attempt' }, { status: 400 });
      }
      const { error } = await supabase.from('cbt_test_questions').upsert({
        id: '__attempt__' + attempt.id,
        test_id: attempt.testId,
        order_index: -99,
        subject: '__ATTEMPT__',
        topic: attempt.studentEmail || attempt.studentId || 'student',
        difficulty: 'medium',
        question_text: attempt.studentName || 'Student',
        options: [],
        correct_option: 'A',
        explanation: JSON.stringify(attempt),
        updated_at: new Date().toISOString(),
      });
      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'save_progress') {
      const emailLower = (body.email || '').toLowerCase().trim();
      const completedIds = Array.isArray(body.completedIds) ? body.completedIds : [];
      if (!emailLower) {
        return NextResponse.json({ success: false, error: 'Missing email' }, { status: 400 });
      }
      const { error } = await supabase.from('cbt_test_questions').upsert({
        id: '__progress__' + emailLower,
        test_id: 'progress',
        order_index: -98,
        subject: '__PROGRESS__',
        topic: emailLower,
        difficulty: 'medium',
        question_text: emailLower,
        options: [],
        correct_option: 'A',
        explanation: JSON.stringify(completedIds),
        updated_at: new Date().toISOString(),
      });
      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Sync error' },
      { status: 500 }
    );
  }
}
