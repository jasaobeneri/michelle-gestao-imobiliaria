# Michelle Machado — Gestão Imobiliária

Sistema web completo de vitrine pública e gestão imobiliária (proprietários, imóveis, inquilinos, contratos, financeiro, recibos e relatórios) construído com **Next.js 15**, **React 19**, **Tailwind CSS 4** e **Supabase**.

## Como executar localmente

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Configure as variáveis do Supabase no arquivo `.env.local` (veja `.env.example`):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=sua_url_do_supabase
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sua_anon_key_do_supabase
   ```
3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
