'use server';

import { revalidatePath } from 'next/cache';
import { getViewer } from '@/lib/auth/viewer';
import { recordEvent } from '@/lib/analytics/server';
import { dbMessage, withUser } from '@/lib/db';
import { toInternational } from '@/lib/phone';
import { requestPromotionPayment, simulatePromotionPayment } from '@/domains/orders/payments';
import { paidContentLocked } from '@/lib/pesi';

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string; detail?: string };

export async function retryFeaturedPayment(promotionId: string, phone: string): Promise<Result> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: 'signedOut' };
  const intl = toInternational(phone);
  if (!intl) return { ok: false, error: 'phone' };
  const pay = await requestPromotionPayment(viewer.id, promotionId, intl);
  return pay.ok ? { ok: true, data: undefined } : { ok: false, error: pay.error, detail: pay.detail };
}

export async function simulateFeatured(promotionId: string, outcome: 'success' | 'cancel'): Promise<Result<{ state: string }>> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: 'signedOut' };
  // On the live demo a simulated payment would put a real Sponsored spot in
  // front of every visitor for free. Admins can still try the flow.
  if (paidContentLocked && outcome === 'success' && !viewer.roles.includes('admin')) return { ok: false, error: 'demoPaid' };
  const state = await simulatePromotionPayment(viewer.id, promotionId, outcome);
  revalidatePath('/my-farm');
  revalidatePath('/');
  return { ok: true, data: { state } };
}

/** Ask for an ad. It waits for an admin, or goes straight to payment when review is off. */
export async function requestAd(
  farmId: string,
  input: { placement: string; weeks: number; listingId?: string | null; county?: number | null; headline?: string | null },
): Promise<Result<{ id: string; status: string; amount: number }>> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: 'signedOut' };
  try {
    const row = await withUser(viewer.id, async (tx) => {
      const [r] = await tx<{ id: string; status: string; amount_kes: number }[]>`
        select id, status, amount_kes from public.request_ad(
          ${farmId}, ${input.placement}, ${Math.round(input.weeks)},
          ${input.listingId ?? null}::uuid, ${input.county ?? null}::smallint, ${input.headline ?? null}::text)`;
      await recordEvent(tx, {
        name: 'promotion.started',
        userId: viewer.id,
        properties: { farm: farmId, placement: input.placement, weeks: input.weeks, ad: r.id },
        path: '/my-farm/promote',
      });
      return r;
    });
    revalidatePath(`/my-farm/promote/${farmId}`);
    revalidatePath('/admin');
    return { ok: true, data: { id: row.id, status: row.status, amount: row.amount_kes } };
  } catch (error) {
    return { ok: false, error: 'failed', detail: dbMessage(error) };
  }
}

/** Send the M-Pesa prompt for an approved ad. */
export async function payAd(promotionId: string, phone: string): Promise<Result> {
  return retryFeaturedPayment(promotionId, phone);
}

/** Withdraw an ad that has not been paid for. */
export async function cancelAd(promotionId: string, farmId: string): Promise<Result> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: 'signedOut' };
  try {
    await withUser(viewer.id, (tx) => tx`select public.cancel_ad(${promotionId})`);
  } catch (error) {
    return { ok: false, error: 'failed', detail: dbMessage(error) };
  }
  revalidatePath(`/my-farm/promote/${farmId}`);
  return { ok: true, data: undefined };
}
