import Link from 'next/link';
import { Fragment } from 'react';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { Icon } from '@/components/Icon';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { CONTACT, DRAFT, PLACEHOLDER, UPDATED, type LegalDocs } from '@/content/legal';

const LEGAL_PAGES = [
  { href: '/privacy', key: 'privacy' },
  { href: '/terms', key: 'terms' },
  { href: '/data-protection', key: 'dataProtection' },
] as const;

/** Shows "[…]" placeholders highlighted, so nobody misses one before launch. */
function Text({ text }: { text: string }) {
  return text.split(PLACEHOLDER).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="rounded bg-amber/40 px-1 font-semibold text-ink">
        {part}
      </mark>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

/** Paragraphs as <p>, runs of "- " lines as one <ul>. */
function Body({ lines }: { lines: string[] }) {
  const blocks: (string | string[])[] = [];
  for (const line of lines) {
    if (line.startsWith('- ')) {
      const last = blocks.at(-1);
      if (Array.isArray(last)) last.push(line.slice(2));
      else blocks.push([line.slice(2)]);
    } else blocks.push(line);
  }
  return blocks.map((b, i) =>
    Array.isArray(b) ? (
      <ul key={i} className="flex list-disc flex-col gap-1.5 pl-5">
        {b.map((item, j) => (
          <li key={j}>
            <Text text={item} />
          </li>
        ))}
      </ul>
    ) : (
      <p key={i}>
        <Text text={b} />
      </p>
    ),
  );
}

export async function LegalPage({ doc, current }: { doc: LegalDocs; current: (typeof LEGAL_PAGES)[number]['key'] }) {
  const locale = (await getLocale()) === 'sw' ? 'sw' : 'en';
  const t = await getTranslations('legal');
  const format = await getFormatter();
  const d = doc[locale];
  return (
    <main className="mx-auto flex w-full flex-col gap-5 px-4 pb-24 pt-6 lg:max-w-2xl lg:px-8 lg:pb-16 lg:pt-10">
      <header className="flex items-center justify-between gap-3">
        <Link href="/" className="grid size-11 place-items-center rounded-full border border-line bg-surface" aria-label={t('back')}>
          <Icon name="back" />
        </Link>
        <div className="lg:hidden">
          <LanguageSwitch />
        </div>
      </header>
      <nav aria-label={t('documents')} className="flex flex-wrap gap-2">
        {LEGAL_PAGES.map((p) => (
          <Link
            key={p.key}
            href={p.href}
            aria-current={p.key === current ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${
              p.key === current ? 'border-forest bg-forest text-white' : 'border-line bg-surface'
            }`}
          >
            {t(p.key)}
          </Link>
        ))}
      </nav>
      <div className="flex flex-col gap-1">
        <h1 className="text-[26px] font-extrabold tracking-tight">{d.title}</h1>
        <p className="text-sm text-soil">
          {t('updated', { date: format.dateTime(new Date(`${UPDATED}T12:00:00+03:00`), { dateStyle: 'long' }) })}
        </p>
      </div>
      {DRAFT ? (
        <p role="note" className="rounded-xl border border-amber bg-amber/15 p-4 text-sm font-medium">
          {t('draft')}
        </p>
      ) : null}
      <p className="text-lg">
        <Text text={d.intro} />
      </p>
      <details className="rounded-xl border border-line bg-surface p-4">
        <summary className="cursor-pointer font-bold">{t('contents')}</summary>
        <ol className="mt-2 flex flex-col gap-1 text-sm">
          {d.sections.map((s, i) => (
            <li key={s.heading}>
              <a href={`#s${i + 1}`} className="inline-flex min-h-9 items-center underline">
                {s.heading}
              </a>
            </li>
          ))}
        </ol>
      </details>
      {d.sections.map((s, i) => (
        <section key={s.heading} id={`s${i + 1}`} className="flex scroll-mt-20 flex-col gap-2">
          <h2 className="text-lg font-bold">{s.heading}</h2>
          <Body lines={s.body} />
        </section>
      ))}
      <p className="rounded-xl bg-mint p-4 text-sm">{CONTACT ? t('contact', { email: CONTACT }) : t('contactInApp')}</p>
    </main>
  );
}

/** Small links row used under forms, on account pages and in the site footer. */
export async function LegalLinks() {
  const t = await getTranslations('legal');
  return (
    <p className="flex flex-wrap justify-center gap-x-4 text-sm text-soil">
      {LEGAL_PAGES.map((p) => (
        <Link key={p.key} href={p.href} className="inline-flex min-h-11 items-center px-2 underline">
          {t(p.key)}
        </Link>
      ))}
    </p>
  );
}

/** Desktop footer on every page (phones reach the same links from Account and sign-up). */
export async function SiteFooter() {
  const t = await getTranslations('legal');
  return (
    <footer className="hidden border-t border-line px-8 py-6 lg:flex lg:flex-col lg:items-center lg:gap-1">
      <LegalLinks />
      <p className="text-xs text-soil">{t('copyright', { year: new Date().getFullYear() })}</p>
    </footer>
  );
}
