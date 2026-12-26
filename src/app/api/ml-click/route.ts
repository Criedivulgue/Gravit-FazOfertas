import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { adminDb } from '@/lib/firebase/admin-sdk';

const ClickSchema = z.object({
  offerId: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(160),
  isCurated: z.boolean().optional().default(false),
  mattWord: z.string().trim().max(80).optional().default(''),
});

function getBrazilDateKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export async function POST(request: NextRequest) {
  try {
    const raw = await request.json().catch(() => null);
    const parsed = ClickSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const { offerId, title, isCurated, mattWord } = parsed.data;
    const dateKey = getBrazilDateKey();

    await Promise.all([
      adminDb
        .collection('analytics')
        .doc('mlClicks')
        .set(
          {
            totalClicks: FieldValue.increment(1),
            daily: {
              [dateKey]: FieldValue.increment(1),
            },
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        ),
      adminDb.collection('mlClickLogs').add({
        offerId,
        title,
        isCurated,
        mattWord: mattWord || 'padrao',
        dateKey,
        createdAt: FieldValue.serverTimestamp(),
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
