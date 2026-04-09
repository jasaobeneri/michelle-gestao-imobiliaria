'use client';

import React from 'react';
import * as Lucide from 'lucide-react';
import Image from 'next/image';
import { formatPhone } from '@/lib/utils';

export default function SobrePage({ 
  settings, 
  onBack,
  onGoToLogin
}: { 
  settings: any;
  onBack: () => void;
  onGoToLogin: () => void;
}) {
  return (
    <div className="min-h-screen bg-bg text-text">
      {/* Header */}
      <header className="bg-surface/80 backdrop-blur-xl border-b border-border sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="text-lg font-black tracking-tight text-primary">{settings.name}</div>
          <nav className="flex items-center gap-6">
            <button 
              onClick={onBack}
              className="text-sm font-bold hover:text-primary transition-all"
            >
              Imóveis
            </button>
            <button 
              className="text-sm font-bold text-primary transition-all"
            >
              Sobre
            </button>
          </nav>
        </div>
      </header>

      {/* Banner */}
      <section className="relative">
        {/* Banner Image */}
        <div className="relative w-full aspect-[21/9] md:aspect-[21/7] overflow-hidden">
          <Image 
            src="https://tacpxvcisivvaupnafri.supabase.co/storage/v1/object/public/Fotos/banner%20Michelle.png"
            alt="Banner Michelle Machado Corretora de Imóveis"
            fill
            priority
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-bg via-transparent to-transparent" />
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-6 py-16">
        {/* Title and Description */}
        <section className="text-center mb-16">
          <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-6">{settings.name}</h1>
          <p className="text-text-muted text-lg max-w-2xl mx-auto leading-relaxed">
            {settings.name}, corretora de imóveis com sólida experiência no mercado, inscrita no <span className="font-bold text-text">CRECI {settings.creci}</span>. Dedicada a realizar o sonho da casa própria e facilitar a gestão de aluguéis.
          </p>
        </section>

        {/* Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Card 1: Nossa Atuação */}
          <div className="bg-surface border border-border rounded-[32px] p-10 shadow-xl shadow-black/5">
            <div className="w-14 h-14 bg-success/10 rounded-2xl flex items-center justify-center text-success mb-8">
              <Lucide.Building2 size={28} />
            </div>
            <h3 className="text-2xl font-bold mb-4">Nossa Atuação</h3>
            <p className="text-text-muted mb-8 leading-relaxed">
              Trabalhamos com excelência no aluguel e venda de imóveis residenciais e comerciais na cidade de <span className="font-bold text-text">Rio Grande/RS</span>.
            </p>
            <ul className="space-y-4">
              <li className="flex items-center gap-3">
                <div className="w-5 h-5 bg-success/20 rounded-full flex items-center justify-center text-success">
                  <Lucide.Check size={12} strokeWidth={4} />
                </div>
                <span className="text-sm font-medium">Avaliação criteriosa de imóveis</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-5 h-5 bg-success/20 rounded-full flex items-center justify-center text-success">
                  <Lucide.Check size={12} strokeWidth={4} />
                </div>
                <span className="text-sm font-medium">Gestão completa de locação</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-5 h-5 bg-success/20 rounded-full flex items-center justify-center text-success">
                  <Lucide.Check size={12} strokeWidth={4} />
                </div>
                <span className="text-sm font-medium">Venda</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-5 h-5 bg-success/20 rounded-full flex items-center justify-center text-success">
                  <Lucide.Check size={12} strokeWidth={4} />
                </div>
                <span className="text-sm font-medium">Atendimento personalizado</span>
              </li>
            </ul>
          </div>

          {/* Card 2: Canais de Contato */}
          <div className="bg-[#1A1A2E] rounded-[32px] p-10 text-white shadow-2xl shadow-black/20">
            <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center mb-8">
              <Lucide.Phone size={28} className="text-white" />
            </div>
            <h3 className="text-2xl font-bold mb-2">Canais de Contato</h3>
            <p className="text-white/60 mb-10 leading-relaxed">
              Estamos à disposição para tirar suas dúvidas e agendar visitas.
            </p>
            
            <div className="space-y-6">
              {/* E-mail */}
              <div className="flex items-center gap-5">
                <div className="w-12 h-12 bg-[#C8A96E]/20 rounded-2xl flex items-center justify-center">
                  <Lucide.Mail size={22} className="text-[#C8A96E]" />
                </div>
                <div>
                  <div className="text-[10px] text-white/40 font-bold uppercase tracking-[0.2em] mb-0.5">E-MAIL</div>
                  <div className="font-bold text-sm">{settings.email}</div>
                </div>
              </div>

              {/* WhatsApp */}
              <div className="flex items-center gap-5">
                <div className="w-12 h-12 bg-success/20 rounded-2xl flex items-center justify-center">
                  <Lucide.MessageCircle size={22} className="text-success" />
                </div>
                <div>
                  <div className="text-[10px] text-white/40 font-bold uppercase tracking-[0.2em] mb-0.5">WHATSAPP / FONE</div>
                  <div className="font-bold text-sm">{formatPhone(settings.phone)}</div>
                </div>
              </div>

              {/* Horário */}
              <div className="flex items-center gap-5">
                <div className="w-12 h-12 bg-warning/20 rounded-2xl flex items-center justify-center">
                  <Lucide.Clock size={22} className="text-warning" />
                </div>
                <div>
                  <div className="text-[10px] text-white/40 font-bold uppercase tracking-[0.2em] mb-0.5">HORÁRIO DE ATENDIMENTO</div>
                  <div className="font-bold text-sm">Segunda a Sexta-feira — 09h às 12h e 14h às 18h</div>
                </div>
              </div>

              {/* Localização */}
              <div className="flex items-center gap-5">
                <div className="w-12 h-12 bg-danger/20 rounded-2xl flex items-center justify-center">
                  <Lucide.MapPin size={22} className="text-danger" />
                </div>
                <div>
                  <div className="text-[10px] text-white/40 font-bold uppercase tracking-[0.2em] mb-0.5">LOCALIZAÇÃO</div>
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
          <p className="text-text-muted text-[0.7rem]">© 2026 {settings.name}. Todos os direitos reservados.</p>
          <div className="flex items-center gap-5">
            <Lucide.Instagram size={18} className="text-text-muted hover:text-primary cursor-pointer transition-all" onClick={() => window.open('https://www.instagram.com/michellemachadocorretora/', '_blank')} />
            <Lucide.Facebook size={18} className="text-text-muted hover:text-primary cursor-pointer transition-all" onClick={() => window.open('https://www.facebook.com/michellemachadocorretoradeimoveis', '_blank')} />
            <button onClick={onGoToLogin} title="Acesso Administrativo" className="text-text-muted hover:text-primary cursor-pointer transition-all">
              <Lucide.Lock size={18} />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
