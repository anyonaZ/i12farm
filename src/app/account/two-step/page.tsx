import Link from 'next/link';
import QRCode from 'qrcode';
import { getTranslations } from 'next-intl/server';
import { Icon } from '@/components/Icon';
import { newTotpSecret, otpauthUrl } from '@/lib/auth/totp';
import { requireViewer, displayName } from '@/lib/auth/viewer';
import { getSql } from '@/lib/db';
import { safeNextPath } from '@/lib/http';
import { titled } from '@/lib/titles';
import { TwoStepSetupForm } from './TwoStepSetupForm';

export const generateMetadata = titled('account', { robots: { index: false } });

// Turn on two-step sign-in. Required for admins: until it is on, an admin
// account has no admin powers in the app.
export default async function TwoStepSetupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNextPath((await searchParams).next, '/account');
  const viewer = await requireViewer(`/account/two-step?next=${encodeURIComponent(next)}`);
  const t = await getTranslations('twoStep');
  const sql = getSql();

  if (viewer.twoStep) {
    const [{ left }] = await sql<{ left: number }[]>`
      select coalesce(array_length(totp_recovery, 1), 0) as left from auth.users where id = ${viewer.id}`;
    return (
      <main className="mx-auto flex w-full flex-col gap-4 px-4 pb-24 pt-6 lg:max-w-xl lg:px-8 lg:pt-10">
        <Link href="/account" className="inline-flex min-h-11 items-center gap-2 self-start font-bold text-sprout-deep">
          <Icon name="back" size={18} />
          {t('back')}
        </Link>
        <h1 className="text-[26px] font-extrabold tracking-tight">{t('title')}</h1>
        <p className="flex items-center gap-2 font-semibold text-sprout-deep">
          <Icon name="check" size={18} />
          {t('isOn')}
        </p>
        <p className="text-soil">{t('recoveryLeft', { n: left })}</p>
      </main>
    );
  }

  // A secret waits here until the first code proves the app saved it.
  let [{ secret }] = await sql<{ secret: string | null }[]>`select totp_secret as secret from auth.users where id = ${viewer.id}`;
  if (!secret) {
    secret = newTotpSecret();
    await sql`update auth.users set totp_secret = ${secret} where id = ${viewer.id} and totp_enabled_at is null`;
  }
  const url = otpauthUrl(secret, viewer.email ?? displayName(viewer));
  const svg = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });

  return (
    <main className="mx-auto flex w-full flex-col gap-4 px-4 pb-24 pt-6 lg:max-w-xl lg:px-8 lg:pt-10">
      <Link href="/account" className="inline-flex min-h-11 items-center gap-2 self-start font-bold text-sprout-deep">
        <Icon name="back" size={18} />
        {t('back')}
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-[26px] font-extrabold tracking-tight">{t('title')}</h1>
        <p className="text-soil">{t('intro')}</p>
      </header>
      {viewer.adminNeedsTwoStep ? (
        <p role="status" className="rounded-xl bg-amber/15 px-4 py-3 text-sm font-semibold">
          {t('adminRequired')}
        </p>
      ) : null}
      <section className="card gap-3">
        <h2 className="text-lg font-bold">{t('step1')}</h2>
        <p className="text-sm text-soil">{t('step1Body')}</p>
        <div
          role="img"
          aria-label={t('qrLabel')}
          className="mx-auto w-52 rounded-xl bg-white p-2"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <p className="text-sm text-soil">{t('manual')}</p>
        <code className="select-all break-all rounded-xl bg-mint px-3 py-2 text-center font-mono text-base font-bold tracking-wider">
          {secret.match(/.{1,4}/g)?.join(' ')}
        </code>
        <a href={url} className="btn-secondary min-h-11 lg:hidden">
          {t('openApp')}
        </a>
      </section>
      <section className="card gap-3">
        <h2 className="text-lg font-bold">{t('step2')}</h2>
        <TwoStepSetupForm needsPassword={viewer.hasPassword} next={next} />
      </section>
    </main>
  );
}
