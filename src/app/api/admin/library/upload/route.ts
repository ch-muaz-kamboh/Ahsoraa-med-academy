import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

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

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ success: false, error: 'No file provided' }, { status: 400 });
    }

    const supabase = getAdminSupabase();
    const ext = file.name.split('.').pop()?.toLowerCase() || 'pdf';
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Best-effort PDF page count detection
    let detectedPages = 0;
    if (ext === 'pdf' || file.type === 'application/pdf') {
      try {
        const matches = buffer.toString('latin1').match(/\/Type\s*\/Page(?![a-zA-Z])/g);
        if (matches && matches.length > 0) {
          detectedPages = matches.length;
        }
      } catch {}
    }

    // Ensure bucket exists
    try {
      const { data: buckets } = await supabase.storage.listBuckets();
      if (!buckets?.some((b) => b.name === 'library-docs')) {
        await supabase.storage.createBucket('library-docs', { public: true });
      }
    } catch {}

    const { error: uploadErr } = await supabase.storage
      .from('library-docs')
      .upload(safeName, buffer, {
        contentType: file.type || 'application/pdf',
        upsert: true,
      });

    if (!uploadErr) {
      const { data } = supabase.storage.from('library-docs').getPublicUrl(safeName);
      return NextResponse.json({
        success: true,
        url: data.publicUrl,
        sizeBytes: file.size,
        pagesCount: detectedPages,
      });
    }

    // Fallback to base64 data URL if file is under 4MB
    if (file.size <= 4 * 1024 * 1024) {
      const base64 = buffer.toString('base64');
      const mime = file.type || 'application/pdf';
      return NextResponse.json({
        success: true,
        url: `data:${mime};base64,${base64}`,
        sizeBytes: file.size,
        pagesCount: detectedPages,
      });
    }

    return NextResponse.json(
      { success: false, error: uploadErr.message || 'Storage upload failed' },
      { status: 500 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Upload error' },
      { status: 500 }
    );
  }
}
