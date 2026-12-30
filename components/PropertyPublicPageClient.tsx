'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Bed,
  Bath,
  Car,
  Maximize,
  MapPin,
  MessageCircle,
  Share2,
  Calendar,
  ExternalLink,
  PlayCircle,
  CheckCircle2,
} from 'lucide-react';
import { Property, AppSettings } from '@/lib/types';
import { PropertyGallery } from './ui/PropertyGallery';
import { Modal, FormField } from './ui/Shared';
import { useToast } from './ui/Toast';
import { formatWhatsAppNumber, maskPhone, formatPropertyExtraDetails } from '@/lib/utils';
import { db } from '@/lib/supabase-service';

export default function PropertyPublicPageClient({
  property,
  settings,
}: {
  property: Property;
  settings: AppSettings;
}) {
  const { toast } = useToast();
  const [isVisitModalOpen, setIsVisitModalOpen] = useState(false);
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadVisitDate, setLeadVisitDate] = useState('');
  const [leadMessage, setLeadMessage] = useState('');
  const [isSubmittingLead, setIsSubmittingLead] = useState(false);
  const [leadSubmitted, setLeadSubmitted] = useState(false);

  const rent = property.adjustedRentValue || property.rentValue;
  const totalMonthlyPackage = rent + (property.condoValue || 0) + (property.iptuValue || 0);
  const whatsappNumber = formatWhatsAppNumber(settings.phone);

  const buildWhatsAppUrl = (extraText?: string) => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    const base =
      extraText ||
      `Olá! Vi o imóvel no site e tenho interesse: ${property.type} em ${property.address} (${property.neighborhood}).${
        shareUrl ? `\nLink: ${shareUrl}` : ''
      }`;
    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(base)}`;
  };

  const handleCopyShareLink = async () => {
    try {
      const url = window.location.href;
      if (navigator.share) {
        await navigator.share({
          title: `${property.type} em ${property.neighborhood} - ${settings.name}`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('Link do imóvel copiado! Pronto para colar no WhatsApp.');
      }
    } catch {
      // user cancelled native share
    }
  };

  const handleVisitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim() || !leadPhone.trim()) {
      toast.warning('Informe seu nome e telefone/WhatsApp.');
      return;
    }
    setIsSubmittingLead(true);
    try {
      await db.leads.create({
        type: 'Interesse',
        name: leadName.trim(),
        phone: leadPhone.trim(),
        email: leadEmail.trim(),
        propertyId: property.id,
        propertyTitle: `${property.type} - ${property.address} (${property.neighborhood})`,
        preferredVisit: leadVisitDate.trim(),
        message: leadMessage.trim(),
        status: 'Novo',
      });
      setLeadSubmitted(true);
      toast.success('Solicitação registrada! A corretora entrará em contato.');
    } catch {
      toast.error('Não foi possível registrar agora. Chame diretamente no WhatsApp.');
    } finally {
      setIsSubmittingLead(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      <header className="bg-surface/80 backdrop-blur-xl border-b border-border sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-bold text-text-soft hover:text-primary transition-colors"
          >
            <ArrowLeft size={18} /> Voltar para Imóveis
          </Link>
          <div className="flex items-center gap-2">
            <div className="text-right sm:text-center">
              <div className="text-sm sm:text-base font-black tracking-tight text-primary leading-tight">
                {settings.name}
              </div>
              <div className="text-[0.6rem] font-bold uppercase tracking-widest text-text-muted hidden sm:block">
                Corretora de Imóveis
              </div>
            </div>
            {settings.creci && (
              <span className="px-2.5 py-1 rounded-full bg-primary/15 border border-primary/40 text-primary text-[0.65rem] font-black uppercase tracking-wider">
                CRECI {settings.creci}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="flex items-center gap-2 px-3.5 py-2 bg-surface2 border border-border rounded-xl text-xs font-bold hover:border-primary transition-all"
          >
            <Share2 size={15} /> Compartilhar
          </button>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-6 py-10 flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <PropertyGallery
              propertyId={property.id}
              title={property.address}
              mainPhotoUrl={property.mainPhotoUrl}
              photos={property.photos}
              videoLink={property.videoLink}
            />

            <div className="flex flex-wrap gap-3">
              {property.externalLink && (
                <a
                  href={property.externalLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-[220px] py-3.5 px-4 bg-surface border border-border rounded-2xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-2.5"
                >
                  <ExternalLink size={18} className="text-primary" /> Abrir Pasta Externa de Fotos
                </a>
              )}
              {property.videoLink && (
                <a
                  href={property.videoLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-[220px] py-3.5 px-4 bg-danger/10 text-danger border border-danger/20 rounded-2xl font-bold text-sm hover:bg-danger hover:text-white transition-all flex items-center justify-center gap-2.5"
                >
                  <PlayCircle size={18} /> Ver Vídeo Externo
                </a>
              )}
            </div>

            {property.observations && (
              <div className="bg-surface border border-border rounded-[28px] p-7">
                <h3 className="text-xs font-bold uppercase tracking-widest text-primary mb-3">
                  Descrição do Imóvel
                </h3>
                <p className="text-sm text-text-soft leading-relaxed whitespace-pre-wrap">
                  {property.observations}
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-surface border border-border rounded-[32px] p-8 space-y-6 shadow-xl shadow-black/10">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-3 py-1 rounded-full text-[0.65rem] font-black uppercase tracking-widest bg-primary/15 text-primary border border-primary/25">
                    {property.purpose}
                  </span>
                  <span className="text-xs font-bold uppercase tracking-widest text-text-muted">
                    {property.type}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                  {property.address}
                  {property.houseNumber ? `, ${property.houseNumber}` : ''}
                </h1>
                {formatPropertyExtraDetails(property) && (
                  <p className="text-sm font-bold text-primary mt-1.5">
                    {formatPropertyExtraDetails(property)}
                  </p>
                )}
                <p className="text-sm text-text-muted flex items-center gap-1.5 mt-2">
                  <MapPin size={15} className="text-primary shrink-0" />
                  {property.neighborhood}, {property.city} - {property.state}
                </p>
              </div>

              <div className="grid grid-cols-4 gap-3 py-5 border-y border-border">
                <div className="flex flex-col items-center p-2.5 bg-surface2 rounded-2xl">
                  <Bed size={18} className="text-primary mb-1" />
                  <span className="text-sm font-black">{property.bedrooms}</span>
                  <span className="text-[0.6rem] text-text-muted uppercase">Quartos</span>
                </div>
                <div className="flex flex-col items-center p-2.5 bg-surface2 rounded-2xl">
                  <Bath size={18} className="text-primary mb-1" />
                  <span className="text-sm font-black">{property.bathrooms}</span>
                  <span className="text-[0.6rem] text-text-muted uppercase">Banheiros</span>
                </div>
                <div className="flex flex-col items-center p-2.5 bg-surface2 rounded-2xl">
                  <Car size={18} className="text-primary mb-1" />
                  <span className="text-sm font-black">{property.parkingSpots}</span>
                  <span className="text-[0.6rem] text-text-muted uppercase">Vagas</span>
                </div>
                <div className="flex flex-col items-center p-2.5 bg-surface2 rounded-2xl">
                  <Maximize size={18} className="text-primary mb-1" />
                  <span className="text-sm font-black">{property.area || '-'}</span>
                  <span className="text-[0.6rem] text-text-muted uppercase">m²</span>
                </div>
              </div>

              <div className="p-6 bg-primary/5 border border-primary/15 rounded-2xl space-y-3">
                {property.purpose !== 'Venda' && (
                  <>
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-text-soft">Aluguel Mensal</span>
                      <span className="text-2xl font-black text-primary">
                        R$ {rent.toLocaleString('pt-BR')}
                      </span>
                    </div>
                    {property.condoValue > 0 && (
                      <div className="flex justify-between items-center text-sm text-text-muted">
                        <span>Condomínio</span>
                        <span>R$ {property.condoValue.toLocaleString('pt-BR')}</span>
                      </div>
                    )}
                    {property.iptuValue > 0 && (
                      <div className="flex justify-between items-center text-sm text-text-muted">
                        <span>IPTU</span>
                        <span>R$ {property.iptuValue.toLocaleString('pt-BR')}</span>
                      </div>
                    )}
                    {(property.condoValue > 0 || property.iptuValue > 0) && (
                      <div className="pt-3 border-t border-primary/15 flex justify-between items-center">
                        <span className="text-xs font-black uppercase tracking-wider text-text">
                          Pacote Total Mensal
                        </span>
                        <span className="text-lg font-black text-success">
                          R$ {totalMonthlyPackage.toLocaleString('pt-BR')}/mês
                        </span>
                      </div>
                    )}
                  </>
                )}

                {property.purpose !== 'Aluguel' && property.saleValue && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-text-soft">Valor de Venda</span>
                    <span className="text-2xl font-black text-primary">
                      R$ {property.saleValue.toLocaleString('pt-BR')}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <a
                  href={buildWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-4 bg-success text-white rounded-2xl font-bold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2.5 shadow-lg shadow-success/20"
                >
                  <MessageCircle size={20} /> Falar com {settings.name} no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setLeadSubmitted(false);
                    setIsVisitModalOpen(true);
                  }}
                  className="w-full py-3.5 bg-surface2 border border-border rounded-2xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-2"
                >
                  <Calendar size={18} className="text-primary" /> Agendar Visita / Deixar Contato
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {isVisitModalOpen && (
        <Modal
          title="Agendar Visita ao Imóvel"
          onClose={() => setIsVisitModalOpen(false)}
        >
          {leadSubmitted ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-success/15 text-success flex items-center justify-center mx-auto">
                <CheckCircle2 size={34} />
              </div>
              <h4 className="text-lg font-bold">Pedido de visita recebido!</h4>
              <p className="text-sm text-text-muted max-w-md mx-auto">
                Seus dados foram enviados para {settings.name}. Se desejar atendimento imediato,
                clique abaixo para confirmar pelo WhatsApp:
              </p>
              <a
                href={buildWhatsAppUrl(
                  `Olá! Meu nome é ${leadName} e solicitei uma visita ao imóvel ${property.type} em ${property.address} (${property.neighborhood}).${
                    leadVisitDate ? ` Preferência: ${leadVisitDate}.` : ''
                  }`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 bg-success text-white rounded-xl font-bold text-sm"
              >
                <MessageCircle size={18} /> Confirmar no WhatsApp
              </a>
            </div>
          ) : (
            <form onSubmit={handleVisitSubmit} className="space-y-4">
              <FormField
                label="Seu Nome *"
                placeholder="Como podemos te chamar?"
                value={leadName}
                onChange={e => setLeadName(e.target.value)}
                required
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="WhatsApp / Telefone *"
                  placeholder="(53) 99999-9999"
                  value={leadPhone}
                  onChange={e => {
                    maskPhone(e);
                    setLeadPhone(e.target.value);
                  }}
                  required
                />
                <FormField
                  label="E-mail (Opcional)"
                  type="email"
                  placeholder="seu@email.com"
                  value={leadEmail}
                  onChange={e => setLeadEmail(e.target.value)}
                />
              </div>
              <FormField
                label="Melhor dia e turno para visita"
                placeholder="Ex: Quinta-feira à tarde"
                value={leadVisitDate}
                onChange={e => setLeadVisitDate(e.target.value)}
              />
              <div>
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider mb-2 ml-1">
                  Mensagem ou Dúvida
                </label>
                <textarea
                  value={leadMessage}
                  onChange={e => setLeadMessage(e.target.value)}
                  placeholder="Gostaria de mais informações sobre este imóvel..."
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm min-h-[80px]"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsVisitModalOpen(false)}
                  className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-sm font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingLead}
                  className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:opacity-90 disabled:opacity-50"
                >
                  {isSubmittingLead ? 'Enviando...' : 'Solicitar Visita'}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
