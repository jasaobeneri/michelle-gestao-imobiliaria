'use client';

import React from 'react';
import {
  Building2,
  Check,
  Phone,
  Mail,
  MessageCircle,
  Clock,
  MapPin,
  Instagram,
  Facebook,
  Lock,
} from 'lucide-react';
import { AppSettings } from '@/lib/types';
import { formatPhone, formatWhatsAppNumber } from '@/lib/utils';

export default function SobrePage({
  settings,
  onBack,
  onGoToLogin,
}: {
  settings: AppSettings;
  onBack: () => void;
  onGoToLogin: () => void;
}) {
  const whatsappUrl = `https://wa.me/${formatWhatsAppNumber(settings.phone)}`;

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      {/* Header */}
      <header className="bg-surface/80 backdrop-blur-xl border-b border-border sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="min-w-0">
              <div className="text-base sm:text-lg font-black tracking-tight text-primary truncate leading-tight">
                {settings.name}
              </div>
              <div className="text-[0.62rem] font-bold uppercase tracking-widest text-text-muted hidden sm:block">
                Corretora de Imóveis
              </div>
            </div>
            {settings.creci && (
              <span className="px-2.5 py-1 rounded-full bg-primary/15 border border-primary/40 text-primary text-[0.68rem] font-black uppercase tracking-wider shrink-0">
                CRECI {settings.creci}
              </span>
            )}
          </div>
          <nav className="flex items-center gap-6">
            <button
              type="button"
              onClick={onBack}
              className="text-sm font-bold hover:text-primary transition-all"
            >
              Imóveis
            </button>
            <button type="button" className="text-sm font-bold text-primary transition-all">
              Sobre
            </button>
          </nav>
        </div>
      </header>

      {/* Banner */}
      <section className="relative w-full bg-gradient-to-b from-surface2/80 via-bg to-bg border-b border-border/40 py-7 px-6 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_50%_0%,rgba(200,169,110,0.10)_0%,transparent_70%)] pointer-events-none" />
        <div className="relative w-fit max-w-full mx-auto rounded-2xl overflow-hidden border border-border/60 shadow-xl shadow-black/40">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://tacpxvcisivvaupnafri.supabase.co/storage/v1/object/public/Fotos/banner%20Michelle.png"
            alt="Banner Michelle Machado Corretora de Imóveis"
            className="w-auto h-auto max-h-24 sm:max-h-28 md:max-h-32 max-w-full object-contain block"
          />
        </div>
      </section>

      <main className="max-w-7xl w-full mx-auto px-6 py-12 flex-1">
        <section className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/15 border border-primary/40 text-primary text-xs font-black uppercase tracking-widest mb-5 shadow-sm">
            Corretora de Imóveis {settings.creci ? `· CRECI ${settings.creci}` : ''}
          </div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-6">{settings.name}</h1>
          <p className="text-text-muted text-lg max-w-2xl mx-auto leading-relaxed">
            {settings.name}, Corretora de Imóveis com sólida experiência no mercado, inscrita no{' '}
            <span className="font-black text-primary px-2 py-0.5 rounded-md bg-primary/10 border border-primary/30">
              CRECI {settings.creci}
            </span>
            . Dedicada a realizar o sonho da casa própria e facilitar a administração e locação de
            imóveis com transparência e segurança.
          </p>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-surface border border-border rounded-[32px] p-10 shadow-xl shadow-black/5">
            <div className="w-14 h-14 bg-success/10 rounded-2xl flex items-center justify-center text-success mb-8">
              <Building2 size={28} />
            </div>
            <h3 className="text-2xl font-bold mb-4">Nossa Atuação</h3>
            <p className="text-text-muted mb-8 leading-relaxed">
              Trabalhamos com excelência no aluguel e venda de imóveis residenciais e comerciais na
              cidade de <span className="font-bold text-text">Rio Grande/RS</span>.
            </p>
            <ul className="space-y-4">
              {[
                'Avaliação criteriosa de imóveis',
                'Gestão completa de locação',
                'Venda de imóveis residenciais e comerciais',
                'Atendimento personalizado',
              ].map(item => (
                <li key={item} className="flex items-center gap-3">
                  <div className="w-5 h-5 bg-success/20 rounded-full flex items-center justify-center text-success shrink-0">
                    <Check size={12} strokeWidth={4} />
                  </div>
                  <span className="text-sm font-medium">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-[#1A1A2E] rounded-[32px] p-10 text-white shadow-2xl shadow-black/20">
            <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center mb-8">
              <Phone size={28} className="text-white" />
            </div>
            <h3 className="text-2xl font-bold mb-2">Canais de Contato</h3>
            <p className="text-white/60 mb-10 leading-relaxed">
              Estamos à disposição para tirar suas dúvidas e agendar visitas.
            </p>

            <div className="space-y-6">
              <a
                href={`mailto:${settings.email}`}
                className="flex items-center gap-5 hover:opacity-85 transition-opacity"
              >
                <div className="w-12 h-12 bg-[#C8A96E]/20 rounded-2xl flex items-center justify-center shrink-0">
                  <Mail size={22} className="text-[#C8A96E]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] text-white/40 font-bold uppercase tracking-[0.2em] mb-0.5">
                    E-MAIL
                  </div>
                  <div className="font-bold text-sm truncate">{settings.email}</div>
                </div>
              </a>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-5 hover:opacity-85 transition-opacity"
              >
                <div className="w-12 h-12 bg-success/20 rounded-2xl flex items-center justify-center shrink-0">
                  <MessageCircle size={22} className="text-success" />
                </div>
                <div>
                  <div className="text-[10px] text-white/40 font-bold uppercase tracking-[0.2em] mb-0.5">
                    WHATSAPP / FONE
                  </div>
                  <div className="font-bold text-sm">{formatPhone(settings.phone)}</div>
                </div>
              </a>

              <div className="flex items-center gap-5">
                <div className="w-12 h-12 bg-warning/20 rounded-2xl flex items-center justify-center shrink-0">
                  <Clock size={22} className="text-warning" />
                </div>
                <div>
                  <div className="text-[10px] text-white/40 font-bold uppercase tracking-[0.2em] mb-0.5">
                    HORÁRIO DE ATENDIMENTO
                  </div>
                  <div className="font-bold text-sm">
                    Segunda a Sexta-feira — 09h às 12h e 14h às 18h
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-5">
                <div className="w-12 h-12 bg-danger/20 rounded-2xl flex items-center justify-center shrink-0">
                  <MapPin size={22} className="text-danger" />
                </div>
                <div>
                  <div className="text-[10px] text-white/40 font-bold uppercase tracking-[0.2em] mb-0.5">
                    LOCALIZAÇÃO
                  </div>
                  <div className="font-bold text-sm">Rio Grande, RS</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-surface border-t border-border py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5">
            <p className="text-text-muted text-xs">
              © {new Date().getFullYear()} <strong className="text-text">{settings.name}</strong> —
              Corretora de Imóveis.
            </p>
            {settings.creci && (
              <span className="px-2.5 py-0.5 rounded-full bg-primary/15 border border-primary/35 text-primary text-[0.68rem] font-black uppercase tracking-wider">
                CRECI {settings.creci}
              </span>
            )}
          </div>
          <div className="flex items-center gap-5">
            <a
              href="https://www.instagram.com/michellemachadocorretora/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="text-text-muted hover:text-primary transition-all"
            >
              <Instagram size={18} />
            </a>
            <a
              href="https://www.facebook.com/michellemachadocorretoradeimoveis"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="text-text-muted hover:text-primary transition-all"
            >
              <Facebook size={18} />
            </a>
            <button
              type="button"
              onClick={onGoToLogin}
              title="Acesso Administrativo"
              aria-label="Acesso Administrativo"
              className="text-text-muted hover:text-primary cursor-pointer transition-all"
            >
              <Lock size={18} />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
