import { NextResponse } from 'next/server';
import { readDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = await readDb();
    return NextResponse.json(
      {
        status: 'ok',
        service: 'offertrust',
        database: 'ready',
        counts: {
          organizations: db.organizations.length,
          documents: db.documents.length,
          verificationReports: db.verificationReports.length,
        },
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        status: 'degraded',
        service: 'offertrust',
        database: 'unavailable',
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
