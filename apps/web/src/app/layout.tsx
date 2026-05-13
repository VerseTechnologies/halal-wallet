import type { Metadata, Viewport } from 'next';
import { Inter, Cairo } from 'next/font/google';
import { cookies, headers } from 'next/headers';
import { Providers } from '@/components/providers';
import { detectLocale } from '@/lib/i18n/locale-detector';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  variable: '--font-cairo',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Halal Wallet — Manage your money the halal way',
  description:
    'A Sharia-compliant personal finance app built for Tunisian young workers — halal/haram flagging, Zakat calculator and riba-free savings goals.',
  applicationName: 'Halal Wallet',
  authors: [{ name: 'Halal Wallet' }],
  icons: { icon: '/favicon.ico' },
  openGraph: {
    title: 'Halal Wallet',
    description: 'Manage your money the halal way.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0F766E',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = await cookies();
  const h = await headers();
  const cookieLocale = c.get('zubbi.locale')?.value;
  const accept = h.get('accept-language');
  const locale = detectLocale({ cookieValue: cookieLocale, acceptLanguage: accept });
  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  return (
    <html lang={locale} dir={dir} className={`${inter.variable} ${cairo.variable}`} suppressHydrationWarning>
      <body className="min-h-screen bg-[#f8fafc] text-slate-900 antialiased">
        <Providers initialLocale={locale}>{children}</Providers>
      </body>
    </html>
  );
}
