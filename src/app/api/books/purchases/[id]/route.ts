import { NextResponse, type NextRequest } from 'next/server';
import { getBookPurchase } from '@/domains/books/queries';
import { getViewer } from '@/lib/auth/viewer';

// Status the book page polls while waiting for M-Pesa.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: 'signed out' }, { status: 401 });
  const purchase = await getBookPurchase(viewer, (await params).id);
  if (!purchase) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(purchase, { headers: { 'cache-control': 'no-store' } });
}
