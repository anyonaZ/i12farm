import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { cookies } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { AppRuntime } from '@/components/AppRuntime';
import { EmailRequired } from '@/components/EmailRequired';
import { FieldErrors } from '@/components/FieldErrors';
import { SiteFooter } from '@/components/LegalPage';
import { TopNav } from '@/components/TopNav';
import { displayName, getViewer } from '@/lib/auth/viewer';
import { publicDemo } from '@/lib/demo';
import { siteUrl } from '@/lib/env';
import { BAR_DARK, BAR_LIGHT, parseTheme, THEME_COOKIE, type Theme } from '@/lib/theme';
import './globals.css';

// Self-hosted (SIL OFL, see fonts/OFL.txt): no build-time call to Google Fonts,
// and the fonts are cached with the app shell for offline use.
// Inter for text, Outfit for headings and big numbers.
const inter = localFont({
  src: './fonts/Inter-latin.woff2',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
});
const outfit = localFont({
  src: './fonts/Outfit-latin.woff2',
  weight: '100 900',
  variable: '--font-outfit',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app');
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `i12farm · ${t('tagline')}`, template: '%s · i12farm' },
    description: t('tagline'),
    applicationName: 'i12farm',
    appleWebApp: { capable: true, title: 'i12farm', statusBarStyle: 'default' },
    icons: {
      // Browser tab: Seed i (the Field Pin's rows blur under 24 px). Brand guide.
      icon: [
        { url: '/favicon.ico', sizes: '16x16 32x32 48x48' },
        { url: '/icons/favicon.svg', type: 'image/svg+xml' },
        { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      ],
      apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
    },
    openGraph: { siteName: 'i12farm', type: 'website' },
  };
}

async function chosenTheme(): Promise<Theme> {
  return parseTheme((await cookies()).get(THEME_COOKIE)?.value);
}

export async function generateViewport(): Promise<Viewport> {
  const theme = await chosenTheme();
  return {
    // Browser bar colour: the chosen theme, or the phone's setting for "Same as device".
    themeColor:
      theme === 'system'
        ? [
            { media: '(prefers-color-scheme: light)', color: BAR_LIGHT },
            { media: '(prefers-color-scheme: dark)', color: BAR_DARK },
          ]
        : theme === 'dark'
          ? BAR_DARK
          : BAR_LIGHT,
    colorScheme: theme === 'system' ? 'light dark' : theme,
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const viewer = await getViewer().catch(() => null);
  const tApp = await getTranslations('app');
  const theme = await chosenTheme();
  return (
    // data-theme drives the colours (globals.css); the switch changes it in place, hence suppressHydrationWarning.
    <html lang={locale} data-theme={theme} className={`${inter.variable} ${outfit.variable}`} suppressHydrationWarning>
      <body className="antialiased">
        <NextIntlClientProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-4 focus:py-3 focus:font-bold focus:text-white"
          >
            {tApp('skip')}
          </a>
          {publicDemo ? (
            <p className="bg-amber px-4 py-1.5 text-center text-xs font-bold text-ink" role="note">
              {tApp('demoBanner')}
            </p>
          ) : null}
          <TopNav
            viewer={
              viewer
                ? {
                    name: displayName(viewer),
                    admin: viewer.roles.includes('admin'),
                    partner: viewer.roles.includes('partner') || viewer.roles.includes('admin'),
                  }
                : null
            }
          />
          {/* Phones: one centred column. Desktop: each page sets its own width. */}
          <div id="main" tabIndex={-1} className="mx-auto min-h-dvh max-w-md outline-none lg:min-h-[calc(100dvh-4rem)] lg:max-w-none">
            {children}
          </div>
          <SiteFooter />
          <BottomNav />
          {/* Accounts from before email was required add one before carrying on. */}
          {viewer && !viewer.email ? <EmailRequired /> : null}
          <AppRuntime />
          <FieldErrors />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
