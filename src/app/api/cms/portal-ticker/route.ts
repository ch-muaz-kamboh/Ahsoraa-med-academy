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

// site_content has a `only_one_row` check constraint (id = 1 only).
// Store portalTicker inside `imat_ticker_config.portalTicker` on row id = 1.
export async function GET() {
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase
      .from('site_content')
      .select('imat_ticker_config, updated_at')
      .eq('id', 1)
      .maybeSingle();

    if (!error && data?.imat_ticker_config?.portalTicker) {
      return NextResponse.json(
        { success: true, config: data.imat_ticker_config.portalTicker, updatedAt: data.updated_at },
        { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' } }
      );
    }

    return NextResponse.json(
      { success: true, config: null },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load portal ticker' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const config = body?.config;
    if (!config || typeof config !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid config payload' }, { status: 400 });
    }

    const supabase = getAdminSupabase();
    const { data: existing } = await supabase
      .from('site_content')
      .select('imat_ticker_config')
      .eq('id', 1)
      .maybeSingle();

    const mergedImatTicker = {
      ...(existing?.imat_ticker_config || {}),
      portalTicker: config,
    };

    const { error } = await supabase
      .from('site_content')
      .update({
        imat_ticker_config: mergedImatTicker,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { success: true, config },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save portal ticker' },
      { status: 500 }
    );
  }
}
