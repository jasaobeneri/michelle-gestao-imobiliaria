import type { Metadata, Viewport } from 'next';
import { Sora } from 'next/font/google';
import './globals.css';
import { ToastProvider } from '@/components/ui/Toast';

const sora = Sora({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sora',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'Michelle Machado | Corretora de Imóveis — CRECI 58340 F',
  description:
    'Aluguel, venda e administração completa de imóveis residenciais e comerciais em Rio Grande/RS. Atendimento personalizado com Michelle Machado — Corretora de Imóveis (CRECI 58340 F).',
  keywords: [
    'imóveis Rio Grande RS',
    'aluguel Rio Grande',
    'venda de imóveis Rio Grande',
    'Michelle Machado corretora de imóveis',
    'CRECI 58340 F',
  ],
  openGraph: {
    title: 'Michelle Machado - Corretora de Imóveis | CRECI 58340 F',
    description:
      'Aluguel, venda e administração completa de imóveis em Rio Grande/RS — CRECI 58340 F.',
    locale: 'pt_BR',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={sora.variable} suppressHydrationWarning>
      <body suppressHydrationWarning className="font-sans">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
