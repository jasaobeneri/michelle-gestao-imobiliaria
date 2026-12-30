'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Search,
  Play,
  Bed,
  Bath,
  Car,
  MessageCircle,
  ChevronRight,
  Image as ImageIcon,
  PlayCircle,
  Instagram,
  Facebook,
  Lock,
  SlidersHorizontal,
  Share2,
  Calendar,
  PlusCircle,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { Property, AppSettings, Lead } from '@/lib/types';
import { Modal, SmartImage, FormField } from './ui/Shared';
import { PropertyGallery } from './ui/PropertyGallery';
import { useToast } from './ui/Toast';
import { formatWhatsAppNumber, maskPhone, formatPropertyExtraDetails } from '@/lib/utils';
import { db } from '@/lib/supabase-service';

export default function PublicPropertiesView({
  properties,
  settings,
  onGoToLogin,
  onGoToAbout,
  onLeadCreated,
}: {
  properties: Property[];
  settings: AppSettings;
  onGoToLogin: () => void;
  onGoToAbout: () => void;
  onLeadCreated?: (lead: Lead) => void;
}) {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('Todos');
  const [filterPurpose, setFilterPurpose] = useState('Todos');
  const [filterNeighborhood, setFilterNeighborhood] = useState('Todos');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minBedrooms, setMinBedrooms] = useState(0);
  const [minParking, setMinParking] = useState(0);
  const [sortBy, setSortBy] = useState<'recent' | 'price_asc' | 'price_desc'>('recent');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);

  // Modal: Agendar Visita (Lead Interesse)
  const [visitProperty, setVisitProperty] = useState<Property | null>(null);
  const [visitName, setVisitName] = useState('');
  const [visitPhone, setVisitPhone] = useState('');
  const [visitEmail, setVisitEmail] = useState('');
  const [visitPreferred, setVisitPreferred] = useState('');
  const [visitMessage, setVisitMessage] = useState('');
  const [isSendingVisit, setIsSendingVisit] = useState(false);
  const [visitSuccess, setVisitSuccess] = useState(false);

  // Modal: Anuncie seu Imóvel (Lead Captação)
  const [isAnnounceOpen, setIsAnnounceOpen] = useState(false);
  const [ownerLeadName, setOwnerLeadName] = useState('');
  const [ownerLeadPhone, setOwnerLeadPhone] = useState('');
  const [ownerLeadEmail, setOwnerLeadEmail] = useState('');
  const [offeredPurpose, setOfferedPurpose] = useState('Aluguel');
  const [offeredType, setOfferedType] = useState('Casa');
  const [offeredNeighborhood, setOfferedNeighborhood] = useState('');
  const [offeredValue, setOfferedValue] = useState('');
  const [offeredMessage, setOfferedMessage] = useState('');
  const [isSendingAnnounce, setIsSendingAnnounce] = useState(false);
  const [announceSuccess, setAnnounceSuccess] = useState(false);

  const whatsappNumber = useMemo(() => formatWhatsAppNumber(settings.phone), [settings.phone]);

  const getDisplayRent = (property: Property) =>
    property.adjustedRentValue || property.rentValue;

  const getPrimaryPrice = (property: Property) =>
    property.purpose === 'Venda' ? property.saleValue || 0 : getDisplayRent(property);

  const availableNeighborhoods = useMemo(() => {
    const set = new Set<string>();
    properties.forEach(p => {
      if (p.isPublic && p.status === 'Disponível' && p.neighborhood?.trim()) {
        set.add(p.neighborhood.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [properties]);

  const hasActiveFilters =
    Boolean(searchTerm) ||
    filterType !== 'Todos' ||
    filterPurpose !== 'Todos' ||
    filterNeighborhood !== 'Todos' ||
    Boolean(minPrice) ||
    Boolean(maxPrice) ||
    minBedrooms > 0 ||
    minParking > 0 ||
    sortBy !== 'recent';

  const clearAllFilters = () => {
    setSearchTerm('');
    setFilterType('Todos');
    setFilterPurpose('Todos');
    setFilterNeighborhood('Todos');
    setMinPrice('');
    setMaxPrice('');
    setMinBedrooms(0);
    setMinParking(0);
    setSortBy('recent');
  };

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const minV = minPrice ? Number(minPrice) : null;
    const maxV = maxPrice ? Number(maxPrice) : null;

    const list = properties.filter(p => {
      if (!p.isPublic || p.status !== 'Disponível') return false;
      const extraDetails = formatPropertyExtraDetails(p).toLowerCase();
      const matchesSearch =
        !term ||
        p.address.toLowerCase().includes(term) ||
        extraDetails.includes(term) ||
        p.neighborhood.toLowerCase().includes(term) ||
        p.city.toLowerCase().includes(term) ||
        p.type.toLowerCase().includes(term);
      const matchesType = filterType === 'Todos' || p.type === filterType;
      const matchesPurpose =
        filterPurpose === 'Todos' ||
        p.purpose === filterPurpose ||
        p.purpose === 'Aluguel e Venda';
      const matchesNeighborhood =
        filterNeighborhood === 'Todos' || p.neighborhood.trim() === filterNeighborhood;
      const matchesBedrooms = p.bedrooms >= minBedrooms;
      const matchesParking = p.parkingSpots >= minParking;

      const price =
        filterPurpose === 'Venda'
          ? p.saleValue || 0
          : filterPurpose === 'Aluguel'
          ? p.adjustedRentValue || p.rentValue
          : p.purpose === 'Venda'
          ? p.saleValue || 0
          : p.adjustedRentValue || p.rentValue;

      const matchesMin = minV === null || isNaN(minV) || price >= minV;
      const matchesMax = maxV === null || isNaN(maxV) || price <= maxV;

      return (
        matchesSearch &&
        matchesType &&
        matchesPurpose &&
        matchesNeighborhood &&
        matchesBedrooms &&
        matchesParking &&
        matchesMin &&
        matchesMax
      );
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => getPrimaryPrice(a) - getPrimaryPrice(b));
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => getPrimaryPrice(b) - getPrimaryPrice(a));
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    properties,
    searchTerm,
    filterType,
    filterPurpose,
    filterNeighborhood,
    minPrice,
    maxPrice,
    minBedrooms,
    minParking,
    sortBy,
  ]);

  const buildWhatsAppUrl = (property: Property) => {
    const link =
      typeof window !== 'undefined' ? `${window.location.origin}/imovel/${property.id}` : '';
    const text = `Olá! Tenho interesse no imóvel: ${property.type} em ${property.address} (${property.neighborhood}).${
      link ? `\nLink: ${link}` : ''
    }`;
    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`;
  };

  const handleShareProperty = async (property: Property, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const url = `${window.location.origin}/imovel/${property.id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${property.type} em ${property.neighborhood} - ${settings.name}`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('Link exclusivo do imóvel copiado!');
      }
    } catch {
      // cancelled
    }
  };

  const handleSubmitVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitProperty || !visitName.trim() || !visitPhone.trim()) return;
    setIsSendingVisit(true);
    try {
      const created = await db.leads.create({
        type: 'Interesse',
        name: visitName.trim(),
        phone: visitPhone.trim(),
        email: visitEmail.trim(),
        propertyId: visitProperty.id,
        propertyTitle: `${visitProperty.type} - ${visitProperty.address} (${visitProperty.neighborhood})`,
        preferredVisit: visitPreferred.trim(),
        message: visitMessage.trim(),
        status: 'Novo',
      });
      onLeadCreated?.(created);
      setVisitSuccess(true);
      toast.success('Solicitação de visita enviada com sucesso!');
    } catch {
      toast.error('Erro ao registrar solicitação. Chame pelo WhatsApp.');
    } finally {
      setIsSendingVisit(false);
    }
  };

  const handleSubmitAnnounce = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerLeadName.trim() || !ownerLeadPhone.trim()) return;
    setIsSendingAnnounce(true);
    try {
      const created = await db.leads.create({
        type: 'Captacao',
        name: ownerLeadName.trim(),
        phone: ownerLeadPhone.trim(),
        email: ownerLeadEmail.trim(),
        offeredPurpose,
        offeredType,
        offeredNeighborhood: offeredNeighborhood.trim(),
        offeredValue: offeredValue ? Number(offeredValue) : undefined,
        message: offeredMessage.trim(),
        status: 'Novo',
      });
      onLeadCreated?.(created);
      setAnnounceSuccess(true);
      toast.success('Imóvel enviado para avaliação da corretora!');
    } catch {
      toast.error('Erro ao enviar dados. Chame diretamente pelo WhatsApp.');
    } finally {
      setIsSendingAnnounce(false);
    }
  };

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
          <nav className="flex items-center gap-4 sm:gap-6">
            <button type="button" className="text-sm font-bold text-primary transition-all">
              Imóveis
            </button>
            <button
              type="button"
              onClick={onGoToAbout}
              className="text-sm font-bold hover:text-primary transition-all"
            >
              Sobre
            </button>
            <button
              type="button"
              onClick={() => {
                setAnnounceSuccess(false);
                setIsAnnounceOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-primary/15 text-primary border border-primary/30 text-xs font-bold hover:bg-primary hover:text-white transition-all flex items-center gap-1.5"
            >
              <PlusCircle size={15} />
              <span className="hidden sm:inline">Anuncie seu Imóvel</span>
              <span className="sm:hidden">Anunciar</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Banner + Search */}
      <section className="relative">
        <div className="relative w-full bg-gradient-to-b from-surface2/80 via-bg to-bg border-b border-border/40 pt-7 pb-12 px-6 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_50%_0%,rgba(200,169,110,0.10)_0%,transparent_70%)] pointer-events-none" />
          <div className="relative w-fit max-w-full mx-auto rounded-2xl overflow-hidden border border-border/60 shadow-xl shadow-black/40">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://tacpxvcisivvaupnafri.supabase.co/storage/v1/object/public/Fotos/banner%20Michelle.png"
              alt="Banner Michelle Machado Corretora de Imóveis"
              className="w-auto h-auto max-h-24 sm:max-h-28 md:max-h-32 max-w-full object-contain block"
            />
          </div>
        </div>

        <div className="relative max-w-5xl mx-auto px-6 -mt-6 space-y-3">
          <div className="bg-surface border border-border p-2 rounded-[24px] shadow-2xl flex flex-col md:flex-row gap-2">
            <div className="flex-1 flex items-center gap-3 px-4 py-3">
              <Search className="text-primary shrink-0" size={20} />
              <input
                type="text"
                aria-label="Buscar imóveis"
                placeholder="Busque por endereço, bairro, cidade ou tipo..."
                className="bg-transparent border-none text-sm w-full outline-none"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <select
                aria-label="Filtrar por tipo de imóvel"
                value={filterType}
                onChange={e => setFilterType(e.target.value)}
                className="bg-surface2 border border-border rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-primary flex-1 md:flex-none"
              >
                <option value="Todos">Todos os Tipos</option>
                <option value="Apartamento">Apartamento</option>
                <option value="Casa">Casa</option>
                <option value="Comercial">Comercial</option>
                <option value="Terreno">Terreno</option>
                <option value="Kitnet">Kitnet</option>
                <option value="JK">JK</option>
              </select>

              <button
                type="button"
                onClick={() => setShowAdvancedFilters(v => !v)}
                className={`px-4 py-3 rounded-xl border text-xs font-bold transition-all flex items-center gap-2 ${
                  showAdvancedFilters
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface2 border-border text-text-soft hover:border-primary'
                }`}
              >
                <SlidersHorizontal size={16} /> Filtros
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="bg-surface2 border border-border text-danger px-4 py-3 rounded-xl font-bold text-xs hover:border-danger transition-all"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          {showAdvancedFilters && (
            <div className="bg-surface border border-border p-5 rounded-[24px] shadow-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 animate-fade-up">
              <div className="space-y-1.5">
                <label className="block text-[0.68rem] font-bold uppercase tracking-wider text-text-muted">
                  Bairro
                </label>
                <select
                  value={filterNeighborhood}
                  onChange={e => setFilterNeighborhood(e.target.value)}
                  className="w-full p-2.5 bg-surface2 border border-border rounded-xl text-xs font-bold outline-none focus:border-primary"
                >
                  <option value="Todos">Todos os Bairros</option>
                  {availableNeighborhoods.map(nb => (
                    <option key={nb} value={nb}>
                      {nb}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[0.68rem] font-bold uppercase tracking-wider text-text-muted">
                  Valor Mínimo (R$)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="Ex: 1000"
                  value={minPrice}
                  onChange={e => setMinPrice(e.target.value)}
                  className="w-full p-2.5 bg-surface2 border border-border rounded-xl text-xs outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[0.68rem] font-bold uppercase tracking-wider text-text-muted">
                  Valor Máximo (R$)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="Ex: 3500"
                  value={maxPrice}
                  onChange={e => setMaxPrice(e.target.value)}
                  className="w-full p-2.5 bg-surface2 border border-border rounded-xl text-xs outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[0.68rem] font-bold uppercase tracking-wider text-text-muted">
                  Quartos Mínimos
                </label>
                <div className="flex gap-1 bg-surface2 border border-border rounded-xl p-1">
                  {[0, 1, 2, 3, 4].map(n => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setMinBedrooms(n)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        minBedrooms === n ? 'bg-primary text-white' : 'text-text-muted'
                      }`}
                    >
                      {n === 0 ? 'Todos' : `${n}+`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[0.68rem] font-bold uppercase tracking-wider text-text-muted">
                  Vagas Mínimas
                </label>
                <div className="flex gap-1 bg-surface2 border border-border rounded-xl p-1">
                  {[0, 1, 2, 3].map(n => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setMinParking(n)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        minParking === n ? 'bg-primary text-white' : 'text-text-muted'
                      }`}
                    >
                      {n === 0 ? 'Todas' : `${n}+`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Results */}
      <main className="max-w-7xl w-full mx-auto px-6 py-12 flex-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <h2 className="text-xl font-bold tracking-tight">
            {filtered.length} {filtered.length === 1 ? 'Imóvel encontrado' : 'Imóveis encontrados'}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {(['Todos', 'Aluguel', 'Venda'] as const).map(purpose => (
              <button
                key={purpose}
                type="button"
                onClick={() => setFilterPurpose(purpose)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  filterPurpose === purpose
                    ? 'bg-primary text-white'
                    : 'bg-surface2 text-text-muted border border-border hover:border-primary/40'
                }`}
              >
                {purpose}
              </button>
            ))}

            <select
              aria-label="Ordenar imóveis"
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="ml-auto sm:ml-2 px-3 py-2 bg-surface2 border border-border rounded-xl text-xs font-bold outline-none focus:border-primary"
            >
              <option value="recent">Mais recentes</option>
              <option value="price_asc">Menor valor</option>
              <option value="price_desc">Maior valor</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filtered.map(property => {
            const rent = getDisplayRent(property);
            const hasExtraCharges =
              property.purpose !== 'Venda' &&
              ((property.condoValue || 0) > 0 || (property.iptuValue || 0) > 0);
            const totalPackage =
              rent + (property.condoValue || 0) + (property.iptuValue || 0);
            const photoCount =
              (property.photos?.length || 0) || (property.mainPhotoUrl ? 1 : 0);

            return (
              <div
                key={property.id}
                className="bg-surface border border-border rounded-[32px] overflow-hidden group hover:border-primary/40 transition-all shadow-lg hover:shadow-primary/5 flex flex-col"
              >
                <div
                  className="h-64 bg-surface2 relative overflow-hidden cursor-pointer"
                  onClick={() => setSelectedProperty(property)}
                >
                  <SmartImage
                    src={property.mainPhotoUrl || property.photos?.[0]}
                    fallbackSrc={`https://picsum.photos/seed/${property.id}/800/600`}
                    alt={property.address}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <span className="px-3 py-1.5 bg-black/55 backdrop-blur-md border border-white/10 rounded-full text-[0.65rem] font-bold uppercase tracking-widest text-white">
                      {property.purpose}
                    </span>
                    {photoCount > 1 && (
                      <span className="px-2.5 py-1 bg-black/55 backdrop-blur-md rounded-full text-[0.62rem] font-bold text-white">
                        {photoCount} fotos
                      </span>
                    )}
                  </div>
                  <div className="absolute top-4 right-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={e => handleShareProperty(property, e)}
                      title="Compartilhar link do imóvel"
                      className="w-9 h-9 bg-black/55 hover:bg-black/80 backdrop-blur-md rounded-full flex items-center justify-center text-white transition-all"
                    >
                      <Share2 size={15} />
                    </button>
                    {property.videoLink && (
                      <div className="w-9 h-9 bg-danger/90 backdrop-blur-md rounded-full flex items-center justify-center text-white shadow-lg">
                        <Play size={15} fill="currentColor" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-8 flex-1 flex flex-col">
                  <div className="text-[0.7rem] font-bold text-primary uppercase tracking-[0.2em] mb-2">
                    {property.type}
                  </div>
                  <h3 className="text-xl font-black tracking-tight mb-1 truncate">
                    {property.address}
                    {property.houseNumber ? `, ${property.houseNumber}` : ''}
                  </h3>
                  {formatPropertyExtraDetails(property) && (
                    <p className="text-xs font-bold text-primary truncate mb-1">
                      {formatPropertyExtraDetails(property)}
                    </p>
                  )}
                  <p className="text-sm text-text-muted mb-6">
                    {property.neighborhood}, {property.city}
                  </p>

                  <div className="flex items-center justify-between py-5 border-y border-border mb-6">
                    <div className="flex flex-col items-center" title="Quartos">
                      <Bed size={16} className="text-text-muted mb-1.5" />
                      <span className="text-xs font-bold">{property.bedrooms}</span>
                    </div>
                    <div className="flex flex-col items-center" title="Banheiros">
                      <Bath size={16} className="text-text-muted mb-1.5" />
                      <span className="text-xs font-bold">{property.bathrooms}</span>
                    </div>
                    <div className="flex flex-col items-center" title="Vagas">
                      <Car size={16} className="text-text-muted mb-1.5" />
                      <span className="text-xs font-bold">{property.parkingSpots}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between mb-6 mt-auto">
                    <div>
                      <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">
                        {property.purpose === 'Venda' ? 'Valor de Venda' : 'Aluguel'}
                      </div>
                      <div className="text-2xl font-black text-primary">
                        R${' '}
                        {property.purpose === 'Venda'
                          ? (property.saleValue || 0).toLocaleString('pt-BR')
                          : rent.toLocaleString('pt-BR')}
                        {property.purpose !== 'Venda' && (
                          <span className="text-xs font-normal text-text-muted">/mês</span>
                        )}
                      </div>
                      {hasExtraCharges && (
                        <div className="text-[0.7rem] font-bold text-text-soft mt-1">
                          Pacote Total: R$ {totalPackage.toLocaleString('pt-BR')}/mês
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setVisitProperty(property);
                          setVisitSuccess(false);
                        }}
                        title="Agendar visita"
                        className="w-11 h-11 bg-primary/10 text-primary border border-primary/25 rounded-2xl flex items-center justify-center hover:bg-primary hover:text-white transition-all"
                      >
                        <Calendar size={19} />
                      </button>
                      <a
                        href={buildWhatsAppUrl(property)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Falar no WhatsApp sobre ${property.address}`}
                        className="w-11 h-11 bg-success/10 text-success border border-success/20 rounded-2xl flex items-center justify-center hover:bg-success hover:text-white transition-all"
                      >
                        <MessageCircle size={20} />
                      </a>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedProperty(property)}
                      className="col-span-4 py-3.5 bg-surface2 border border-border rounded-2xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-1.5"
                    >
                      Ver Detalhes <ChevronRight size={17} />
                    </button>
                    <Link
                      href={`/imovel/${property.id}`}
                      title="Abrir página individual do imóvel"
                      className="col-span-1 py-3.5 bg-surface2 border border-border rounded-2xl font-bold text-sm hover:border-primary hover:text-primary transition-all flex items-center justify-center"
                    >
                      <ExternalLink size={16} />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <div className="py-20 text-center">
            <div className="w-20 h-20 bg-surface2 rounded-full flex items-center justify-center mx-auto mb-6 text-text-muted">
              <Search size={32} />
            </div>
            <h3 className="text-xl font-bold mb-2">Nenhum imóvel encontrado</h3>
            <p className="text-text-muted mb-5">Tente ajustar seus filtros ou termos de busca.</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-6 py-2.5 bg-primary text-white rounded-xl text-xs font-bold"
              >
                Limpar todos os filtros
              </button>
            )}
          </div>
        )}
      </main>

      {/* Property Details Modal */}
      {selectedProperty && (
        <Modal title="Detalhes do Imóvel" onClose={() => setSelectedProperty(null)}>
          <div className="space-y-6">
            <PropertyGallery
              propertyId={selectedProperty.id}
              title={selectedProperty.address}
              mainPhotoUrl={selectedProperty.mainPhotoUrl}
              photos={selectedProperty.photos}
              videoLink={selectedProperty.videoLink}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div>
                  <div className="text-[0.65rem] font-bold text-primary uppercase tracking-widest mb-1">
                    {selectedProperty.type}
                  </div>
                  <h2 className="text-2xl font-black tracking-tight">
                    {selectedProperty.address}
                    {selectedProperty.houseNumber ? `, ${selectedProperty.houseNumber}` : ''}
                  </h2>
                  {formatPropertyExtraDetails(selectedProperty) && (
                    <p className="text-sm font-bold text-primary mt-1">
                      {formatPropertyExtraDetails(selectedProperty)}
                    </p>
                  )}
                  <p className="text-text-muted">
                    {selectedProperty.neighborhood}, {selectedProperty.city} -{' '}
                    {selectedProperty.state}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">
                      Quartos
                    </div>
                    <div className="font-bold">{selectedProperty.bedrooms}</div>
                  </div>
                  <div className="p-4 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">
                      Banheiros
                    </div>
                    <div className="font-bold">{selectedProperty.bathrooms}</div>
                  </div>
                  <div className="p-4 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">
                      Vagas
                    </div>
                    <div className="font-bold">{selectedProperty.parkingSpots}</div>
                  </div>
                  {selectedProperty.area > 0 && (
                    <div className="p-4 bg-surface2 rounded-2xl">
                      <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">
                        Área
                      </div>
                      <div className="font-bold">{selectedProperty.area} m²</div>
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleShareProperty(selectedProperty)}
                    className="flex-1 py-3 bg-surface2 border border-border rounded-xl text-xs font-bold hover:border-primary transition-all flex items-center justify-center gap-2"
                  >
                    <Share2 size={15} /> Copiar Link
                  </button>
                  <Link
                    href={`/imovel/${selectedProperty.id}`}
                    className="flex-1 py-3 bg-surface2 border border-border rounded-xl text-xs font-bold hover:border-primary transition-all flex items-center justify-center gap-2"
                  >
                    <ExternalLink size={15} /> Página Completa
                  </Link>
                </div>
              </div>

              <div className="space-y-5">
                {selectedProperty.externalLink && (
                  <a
                    href={selectedProperty.externalLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3.5 bg-surface2 border border-border rounded-2xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-3"
                  >
                    <ImageIcon size={19} /> Ver pasta externa de fotos
                  </a>
                )}

                {selectedProperty.videoLink && (
                  <a
                    href={selectedProperty.videoLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3.5 bg-danger/10 text-danger border border-danger/20 rounded-2xl font-bold text-sm hover:bg-danger hover:text-white transition-all flex items-center justify-center gap-3"
                  >
                    <PlayCircle size={19} /> Assistir Vídeo em Nova Aba
                  </a>
                )}

                <div className="p-6 bg-primary/5 border border-primary/10 rounded-[24px]">
                  <div className="text-[0.65rem] font-bold text-primary uppercase tracking-widest mb-2">
                    Valores
                  </div>
                  <div className="space-y-3">
                    {selectedProperty.purpose !== 'Venda' && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Aluguel</span>
                        <span className="text-xl font-black text-primary">
                          R$ {getDisplayRent(selectedProperty).toLocaleString('pt-BR')}
                        </span>
                      </div>
                    )}
                    {selectedProperty.purpose !== 'Aluguel' && selectedProperty.saleValue && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Venda</span>
                        <span className="text-xl font-black text-primary">
                          R$ {selectedProperty.saleValue.toLocaleString('pt-BR')}
                        </span>
                      </div>
                    )}
                    {selectedProperty.iptuValue > 0 && (
                      <div className="flex justify-between items-center text-sm text-text-muted">
                        <span>IPTU</span>
                        <span>R$ {selectedProperty.iptuValue.toLocaleString('pt-BR')}</span>
                      </div>
                    )}
                    {selectedProperty.condoValue > 0 && (
                      <div className="flex justify-between items-center text-sm text-text-muted">
                        <span>Condomínio</span>
                        <span>R$ {selectedProperty.condoValue.toLocaleString('pt-BR')}</span>
                      </div>
                    )}
                    {selectedProperty.purpose !== 'Venda' &&
                      (selectedProperty.condoValue > 0 || selectedProperty.iptuValue > 0) && (
                        <div className="pt-2.5 border-t border-primary/20 flex justify-between items-center">
                          <span className="text-xs font-black uppercase">Pacote Total Mensal</span>
                          <span className="text-base font-black text-success">
                            R${' '}
                            {(
                              getDisplayRent(selectedProperty) +
                              (selectedProperty.condoValue || 0) +
                              (selectedProperty.iptuValue || 0)
                            ).toLocaleString('pt-BR')}
                            /mês
                          </span>
                        </div>
                      )}
                  </div>
                </div>

                {selectedProperty.observations && (
                  <div>
                    <div className="text-[0.65rem] font-bold text-text-muted uppercase tracking-widest mb-2">
                      Descrição
                    </div>
                    <p className="text-sm text-text-soft leading-relaxed whitespace-pre-wrap">
                      {selectedProperty.observations}
                    </p>
                  </div>
                )}

                <div className="space-y-2.5">
                  <a
                    href={buildWhatsAppUrl(selectedProperty)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-4 bg-success text-white rounded-2xl font-bold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-3 shadow-lg shadow-success/20"
                  >
                    <MessageCircle size={20} /> Falar com Michelle no WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const prop = selectedProperty;
                      setSelectedProperty(null);
                      setVisitProperty(prop);
                      setVisitSuccess(false);
                    }}
                    className="w-full py-3.5 bg-surface2 border border-border rounded-2xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-2"
                  >
                    <Calendar size={18} className="text-primary" /> Agendar Visita
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Agendar Visita */}
      {visitProperty && (
        <Modal
          title="Agendar Visita ao Imóvel"
          onClose={() => setVisitProperty(null)}
        >
          {visitSuccess ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-success/15 text-success flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <h4 className="text-lg font-bold">Pedido de visita registrado!</h4>
              <p className="text-sm text-text-muted max-w-md mx-auto">
                Recebemos seu interesse em <strong>{visitProperty.address}</strong>. Se quiser
                agilizar o atendimento agora, envie a confirmação pelo WhatsApp:
              </p>
              <a
                href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
                  `Olá! Meu nome é ${visitName} e solicitei visita para o imóvel ${visitProperty.type} em ${visitProperty.address} (${visitProperty.neighborhood}).${
                    visitPreferred ? ` Preferência: ${visitPreferred}.` : ''
                  }`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 bg-success text-white rounded-xl font-bold text-sm"
              >
                <MessageCircle size={18} /> Confirmar pelo WhatsApp
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmitVisit} className="space-y-4">
              <div className="p-3.5 bg-surface2 border border-border rounded-xl text-xs">
                <span className="text-text-muted">Imóvel selecionado: </span>
                <strong className="text-primary">
                  {visitProperty.type} — {visitProperty.address} ({visitProperty.neighborhood})
                </strong>
              </div>
              <FormField
                label="Seu Nome Completo *"
                placeholder="Ex: Ana Paula"
                value={visitName}
                onChange={e => setVisitName(e.target.value)}
                required
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="WhatsApp / Telefone *"
                  placeholder="(53) 99999-9999"
                  value={visitPhone}
                  onChange={e => {
                    maskPhone(e);
                    setVisitPhone(e.target.value);
                  }}
                  required
                />
                <FormField
                  label="E-mail (Opcional)"
                  type="email"
                  placeholder="seu@email.com"
                  value={visitEmail}
                  onChange={e => setVisitEmail(e.target.value)}
                />
              </div>
              <FormField
                label="Melhor dia/horário para visita"
                placeholder="Ex: Terça ou Quinta à tarde"
                value={visitPreferred}
                onChange={e => setVisitPreferred(e.target.value)}
              />
              <div>
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider mb-2 ml-1">
                  Mensagem (Opcional)
                </label>
                <textarea
                  value={visitMessage}
                  onChange={e => setVisitMessage(e.target.value)}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm min-h-[75px]"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setVisitProperty(null)}
                  className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-sm font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSendingVisit}
                  className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:opacity-90 disabled:opacity-50"
                >
                  {isSendingVisit ? 'Enviando...' : 'Solicitar Visita'}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}

      {/* Modal: Anuncie seu Imóvel (Captação de Proprietários) */}
      {isAnnounceOpen && (
        <Modal
          title="Anuncie seu Imóvel Conosco"
          onClose={() => setIsAnnounceOpen(false)}
        >
          {announceSuccess ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-success/15 text-success flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <h4 className="text-lg font-bold">Dados recebidos com sucesso!</h4>
              <p className="text-sm text-text-muted max-w-md mx-auto">
                Agradecemos a confiança! {settings.name} analisará as informações do seu imóvel e
                entrará em contato para avaliação e divulgação.
              </p>
              <a
                href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
                  `Olá Michelle! Meu nome é ${ownerLeadName}. Cadastrei meu imóvel (${offeredType} para ${offeredPurpose} no bairro ${offeredNeighborhood}) no site para avaliação.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 bg-success text-white rounded-xl font-bold text-sm"
              >
                <MessageCircle size={18} /> Falar pelo WhatsApp Agora
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmitAnnounce} className="space-y-4">
              <p className="text-xs text-text-muted leading-relaxed">
                Quer alugar com segurança ou vender seu imóvel em Rio Grande/RS? Preencha os dados
                abaixo para nossa equipe entrar em contato:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="Seu Nome *"
                  placeholder="Nome do proprietário"
                  value={ownerLeadName}
                  onChange={e => setOwnerLeadName(e.target.value)}
                  required
                />
                <FormField
                  label="WhatsApp / Telefone *"
                  placeholder="(53) 99999-9999"
                  value={ownerLeadPhone}
                  onChange={e => {
                    maskPhone(e);
                    setOwnerLeadPhone(e.target.value);
                  }}
                  required
                />
                <FormField
                  label="E-mail (Opcional)"
                  type="email"
                  placeholder="seu@email.com"
                  value={ownerLeadEmail}
                  onChange={e => setOwnerLeadEmail(e.target.value)}
                />
                <div className="space-y-2">
                  <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                    Objetivo
                  </label>
                  <select
                    value={offeredPurpose}
                    onChange={e => setOfferedPurpose(e.target.value)}
                    className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm"
                  >
                    <option value="Aluguel">Colocar para Alugar</option>
                    <option value="Venda">Colocar à Venda</option>
                    <option value="Aluguel e Venda">Aluguel e Venda</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                    Tipo do Imóvel
                  </label>
                  <select
                    value={offeredType}
                    onChange={e => setOfferedType(e.target.value)}
                    className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm"
                  >
                    <option value="Casa">Casa</option>
                    <option value="Apartamento">Apartamento</option>
                    <option value="Comercial">Comercial</option>
                    <option value="Terreno">Terreno</option>
                    <option value="Kitnet">Kitnet / JK</option>
                  </select>
                </div>
                <FormField
                  label="Bairro / Localização *"
                  placeholder="Ex: Centro, Cassino..."
                  value={offeredNeighborhood}
                  onChange={e => setOfferedNeighborhood(e.target.value)}
                  required
                />
                <div className="sm:col-span-2">
                  <FormField
                    label="Valor Pretendido (R$ - Opcional)"
                    type="number"
                    placeholder="Ex: 1800"
                    value={offeredValue}
                    onChange={e => setOfferedValue(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider mb-2 ml-1">
                  Detalhes do Imóvel (quartos, diferenciais, observações)
                </label>
                <textarea
                  value={offeredMessage}
                  onChange={e => setOfferedMessage(e.target.value)}
                  placeholder="Conte um pouco sobre o imóvel..."
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm min-h-[80px]"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAnnounceOpen(false)}
                  className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-sm font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSendingAnnounce}
                  className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:opacity-90 disabled:opacity-50"
                >
                  {isSendingAnnounce ? 'Enviando...' : 'Enviar Imóvel para Avaliação'}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}

      {/* Footer */}
      <footer className="bg-surface border-t border-border py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 text-center md:text-left">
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
