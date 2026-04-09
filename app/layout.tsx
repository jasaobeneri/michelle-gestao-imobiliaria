import type { Metadata } from 'next';
import { Sora } from 'next/font/google';
import './globals.css';

const sora = Sora({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-sora',
});

export const metadata: Metadata = {
  title: 'Michelle Machado - Corretora de Imóveis',
  description: 'Sistema avançado de gestão imobiliária para controle de propriedades, contratos e financeiro.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={sora.variable} suppressHydrationWarning>
      <body suppressHydrationWarning className="font-sans">{children}</body>
    </html>
  );
}
