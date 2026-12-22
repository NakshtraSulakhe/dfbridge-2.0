import type { Metadata } from 'next';
import { Inter, JetBrains_Mono, Manrope, Plus_Jakarta_Sans } from 'next/font/google';
import { Providers } from '@/components/providers';
import './globals.css';

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'DemandFlow Bridge 2.0',
  description: 'Enterprise Business Management Platform',
};

const PRE_HYDRATION_THEME_SCRIPT = `
(function() {
  try {
    var raw = window.localStorage.getItem('df_theme_config_v2');
    var mode = 'light';
    var style = 'neumorphism';
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && (parsed.mode === 'dark' || parsed.mode === 'light')) mode = parsed.mode;
      if (parsed && parsed.style) style = parsed.style;
    } else {
      var legacy = window.localStorage.getItem('df_theme');
      if (legacy === 'dark' || legacy === 'light') mode = legacy;
    }
    var root = document.documentElement;
    root.setAttribute('data-theme', mode);
    root.setAttribute('data-style', style);
    root.classList.toggle('dark', mode === 'dark');
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
    document.documentElement.setAttribute('data-style', 'neumorphism');
  }
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      data-style="neumorphism"
      suppressHydrationWarning
      className={`${manrope.variable} ${inter.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_HYDRATION_THEME_SCRIPT }} />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
