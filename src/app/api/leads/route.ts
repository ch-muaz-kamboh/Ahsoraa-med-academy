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

export async function GET() {
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase
      .from('leads')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { success: true, leads: data || [] },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load leads' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = (body?.name || '').trim() || 'Student Lead';
    const email = (body?.email || '').trim();
    if (!email) {
      return NextResponse.json({ success: false, error: 'Email is required' }, { status: 400 });
    }

    // Store structured inquiry/subscription metadata inside academic_background JSON
    // because the leads table schema does not have a separate notes/source column.
    const metaObj: Record<string, any> = {};
    if (body?.academic_background) metaObj.label = body.academic_background;
    if (body?.source) metaObj.source = body.source;
    if (body?.topic) metaObj.topic = body.topic;
    if (body?.message) metaObj.message = body.message;
    if (body?.notes) metaObj.notes = body.notes;
    if (body?.type) metaObj.type = body.type;

    const academicBackground =
      Object.keys(metaObj).length > 0
        ? JSON.stringify(metaObj)
        : body?.academic_background || 'Website Lead';

    const supabase = getAdminSupabase();
    const { data, error } = await supabase
      .from('leads')
      .insert([
        {
          name,
          email,
          phone: (body?.phone || '').trim() || 'Not provided',
          target_exam: body?.target_exam || body?.targetExam || 'IMAT 2027',
          target_country: body?.target_country || body?.targetCountry || 'Italy',
          academic_background: academicBackground,
          status: body?.status || 'new',
        },
      ])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, lead: data });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save lead' }, { status: 500 });
  }
}
