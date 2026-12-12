import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Logo } from '@/components/Logo';
import { getPendingSession } from '@/lib/auth/session';
import { getViewer } from '@/lib/auth/viewer';
import { safeNextPath } from '@/lib/http';
import { titled } from '@/lib/titles';
import { TwoStepCodeForm } from './TwoStepCodeForm';

export const generateMetadata = titled('signIn', { robots: { index: false } });

// Second step of sign-in for accounts with two-step sign-in on (all admins).
export default async function TwoStepPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNextPath((await searchParams).next);
  if (await getViewer()) redirect(next);
  const t = await getTranslations('twoStep');
  const pending = await getPendingSession();
  return (
    <main className="mx-auto flex w-full flex-col gap-6 px-4 pb-24 pt-10 lg:max-w-md lg:px-8">
      <Logo height={44} />
      <header className="flex flex-col gap-1">
        <h1 className="text-[26px] font-extrabold tracking-tight">{t('signInTitle')}</h1>
        <p className="text-soil">{t('signInIntro')}</p>
      </header>
      {pending ? (
        <TwoStepCodeForm next={next} />
      ) : (
        <p role="alert" className="rounded-xl bg-amber/15 px-4 py-3 text-sm font-semibold">
          {t('expired')}{' '}
          <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="underline">
            {t('signInAgain')}
          </Link>
        </p>
      )}
    </main>
  );
}
