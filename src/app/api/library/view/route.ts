import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const fileUrl = searchParams.get('url');
    const isReadOnly = searchParams.get('readOnly') === '1';
    const wantDownload = searchParams.get('download') === '1' || searchParams.get('download') === 'true';

    if (!fileUrl) {
      return NextResponse.json({ error: 'Missing resource URL' }, { status: 400 });
    }

    if (isReadOnly && wantDownload) {
      return NextResponse.json(
        { error: 'Forbidden: This resource is marked Read-Only. Downloading is disabled.' },
        { status: 403 }
      );
    }

    // Only allow proxying valid http(s) URLs or local relative paths
    let targetUrl = fileUrl;
    if (fileUrl.startsWith('/')) {
      const origin = new URL(request.url).origin;
      targetUrl = `${origin}${fileUrl}`;
    } else if (!/^https?:\/\//i.test(fileUrl)) {
      return NextResponse.json({ error: 'Invalid resource URL' }, { status: 400 });
    }

    const upstream = await fetch(targetUrl, { cache: 'no-store' });
    if (!upstream.ok) {
      return NextResponse.json({ error: 'Failed to load resource' }, { status: upstream.status });
    }

    const contentType = upstream.headers.get('content-type') || 'application/pdf';
    const buffer = await upstream.arrayBuffer();

    const headers = new Headers();
    headers.set('Content-Type', contentType);
    headers.set('Content-Disposition', 'inline');
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    headers.set('Pragma', 'no-cache');

    return new NextResponse(buffer, { status: 200, headers });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Viewer error' }, { status: 500 });
  }
}
