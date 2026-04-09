'use client';

import React, { useState } from 'react';
import * as Lucide from 'lucide-react';
import Image from 'next/image';
import { Property } from '@/lib/types';
import { StatusBadge, Modal } from './ui/Shared';

export default function PublicPropertiesView({ 
  properties, 
  settings,
  onGoToLogin, 
  onGoToAbout 
}: { 
  properties: Property[], 
  settings: any,
  onGoToLogin: () => void,
  onGoToAbout: () => void
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('Todos');
  const [filterPurpose, setFilterPurpose] = useState('Todos');
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);

  const filtered = properties.filter(p => {
    if (!p.isPublic || p.status !== 'Disponível') return false;
    const matchesSearch = p.address.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         p.neighborhood.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'Todos' || p.type === filterType;
    const matchesPurpose = filterPurpose === 'Todos' || p.purpose === filterPurpose || p.purpose === 'Aluguel e Venda';
    return matchesSearch && matchesType && matchesPurpose;
  });

  return (
    <div className="min-h-screen bg-bg text-text">
      {/* Header */}
      <header className="bg-surface/80 backdrop-blur-xl border-b border-border sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="text-lg font-black tracking-tight text-primary">{settings.name}</div>
          <nav className="flex items-center gap-6">
            <button className="text-sm font-bold text-primary transition-all">
              Imóveis
            </button>
            <button 
              onClick={onGoToAbout}
              className="text-sm font-bold hover:text-primary transition-all"
            >
              Sobre
            </button>
          </nav>
        </div>
      </header>

      {/* Banner + Search */}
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

        {/* Search bar sobreposta ao banner */}
        <div className="relative max-w-4xl mx-auto px-6 -mt-12">
          <div className="bg-surface border border-border p-2 rounded-[24px] shadow-2xl flex flex-col md:flex-row gap-2">
            <div className="flex-1 flex items-center gap-3 px-4 py-3">
              <Lucide.Search className="text-primary" size={20} />
              <input 
                type="text" 
                placeholder="Busque por endereço, bairro ou cidade..." 
                className="bg-transparent border-none text-sm w-full outline-none"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <select 
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="bg-surface2 border border-border rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-primary"
              >
                <option>Todos</option>
                <option>Apartamento</option>
                <option>Casa</option>
                <option>Comercial</option>
                <option>Terreno</option>
                <option>Kitnet</option>
                <option>JK</option>
              </select>
              <button className="bg-primary text-white px-8 py-3 rounded-xl font-bold text-sm hover:opacity-90 transition-all">
                Buscar
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Results */}
      <main className="max-w-7xl mx-auto px-6 py-12">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-xl font-bold tracking-tight">{filtered.length} Imóveis encontrados</h2>
          <div className="flex gap-2">
            <button 
              onClick={() => setFilterPurpose('Todos')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${filterPurpose === 'Todos' ? 'bg-primary text-white' : 'bg-surface2 text-text-muted border border-border'}`}
            >
              Todos
            </button>
            <button 
              onClick={() => setFilterPurpose('Aluguel')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${filterPurpose === 'Aluguel' ? 'bg-primary text-white' : 'bg-surface2 text-text-muted border border-border'}`}
            >
              Aluguel
            </button>
            <button 
              onClick={() => setFilterPurpose('Venda')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${filterPurpose === 'Venda' ? 'bg-primary text-white' : 'bg-surface2 text-text-muted border border-border'}`}
            >
              Venda
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filtered.map((property) => (
            <div key={property.id} className="bg-surface border border-border rounded-[32px] overflow-hidden group hover:border-primary/40 transition-all shadow-lg hover:shadow-primary/5">
              <div className="h-64 bg-surface2 relative overflow-hidden">
                <Image 
                  src={property.mainPhotoUrl || property.photos?.[0] || `https://picsum.photos/seed/${property.id}/800/600`} 
                  alt={property.address}
                  fill
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute top-4 left-4">
                  <span className="px-3 py-1.5 bg-black/40 backdrop-blur-md border border-white/10 rounded-full text-[0.65rem] font-bold uppercase tracking-widest text-white">
                    {property.purpose}
                  </span>
                </div>
                {property.videoLink && (
                  <div className="absolute top-4 right-4">
                    <div className="w-10 h-10 bg-danger/90 backdrop-blur-md rounded-full flex items-center justify-center text-white shadow-lg">
                      <Lucide.Play size={18} fill="currentColor" />
                    </div>
                  </div>
                )}
              </div>
              <div className="p-8">
                <div className="text-[0.7rem] font-bold text-primary uppercase tracking-[0.2em] mb-2">{property.type}</div>
                <h3 className="text-xl font-black tracking-tight mb-2 truncate">{property.address}</h3>
                <p className="text-sm text-text-muted mb-6">{property.neighborhood}, {property.city}</p>
                
                <div className="flex items-center justify-between py-5 border-y border-border mb-6">
                  <div className="flex flex-col items-center">
                    <Lucide.Bed size={16} className="text-text-muted mb-1.5" />
                    <span className="text-xs font-bold">{property.bedrooms}</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <Lucide.Bath size={16} className="text-text-muted mb-1.5" />
                    <span className="text-xs font-bold">{property.bathrooms}</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <Lucide.Car size={16} className="text-text-muted mb-1.5" />
                    <span className="text-xs font-bold">{property.parkingSpots}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between mb-8">
                  <div>
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">Valor</div>
                    <div className="text-2xl font-black text-primary">
                      R$ {property.purpose === 'Venda' ? property.saleValue?.toLocaleString('pt-BR') : property.rentValue.toLocaleString('pt-BR')}
                      {property.purpose !== 'Venda' && <span className="text-xs font-normal text-text-muted">/mês</span>}
                    </div>
                  </div>
                  <a 
                    href={`https://wa.me/5553991651608?text=Olá! Tenho interesse no imóvel: ${property.address}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-12 h-12 bg-success/10 text-success border border-success/20 rounded-2xl flex items-center justify-center hover:bg-success hover:text-white transition-all"
                  >
                    <Lucide.MessageCircle size={22} />
                  </a>
                </div>

                <button 
                  onClick={() => setSelectedProperty(property)}
                  className="w-full py-4 bg-surface2 border border-border rounded-2xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-2"
                >
                  Ver Detalhes do Imóvel <Lucide.ChevronRight size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="py-20 text-center">
            <div className="w-20 h-20 bg-surface2 rounded-full flex items-center justify-center mx-auto mb-6 text-text-muted">
              <Lucide.Search size={32} />
            </div>
            <h3 className="text-xl font-bold mb-2">Nenhum imóvel encontrado</h3>
            <p className="text-text-muted">Tente ajustar seus filtros ou busca.</p>
          </div>
        )}
      </main>


      {/* Property Details Modal */}
      {selectedProperty && (
        <Modal title="Detalhes do Imóvel" onClose={() => setSelectedProperty(null)}>
          <div className="space-y-6">
            <div className="aspect-video relative rounded-2xl overflow-hidden bg-surface2">
              <Image 
                src={selectedProperty.mainPhotoUrl || selectedProperty.photos?.[0] || `https://picsum.photos/seed/${selectedProperty.id}/800/600`} 
                alt={selectedProperty.address}
                fill
                className="object-cover"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div>
                  <div className="text-[0.65rem] font-bold text-primary uppercase tracking-widest mb-1">{selectedProperty.type}</div>
                  <h2 className="text-2xl font-black tracking-tight">{selectedProperty.address}</h2>
                  <p className="text-text-muted">{selectedProperty.neighborhood}, {selectedProperty.city} - {selectedProperty.state}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">Quartos</div>
                    <div className="font-bold">{selectedProperty.bedrooms}</div>
                  </div>
                  <div className="p-4 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">Banheiros</div>
                    <div className="font-bold">{selectedProperty.bathrooms}</div>
                  </div>
                  <div className="p-4 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">Vagas</div>
                    <div className="font-bold">{selectedProperty.parkingSpots}</div>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                {/* 1. Fotos */}
                {selectedProperty.externalLink && (
                  <a 
                    href={selectedProperty.externalLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-4 bg-surface2 border border-border rounded-2xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-3"
                  >
                    <Lucide.Image size={20} /> Ver pasta de fotos do imóvel
                  </a>
                )}

                {/* 2. Vídeo */}
                {selectedProperty.videoLink && (
                  <a 
                    href={selectedProperty.videoLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-4 bg-danger/10 text-danger border border-danger/20 rounded-2xl font-bold text-sm hover:bg-danger hover:text-white transition-all flex items-center justify-center gap-3"
                  >
                    <Lucide.PlayCircle size={20} /> Assistir Vídeo do Imóvel
                  </a>
                )}

                {/* 3. Valores */}
                <div className="p-6 bg-primary/5 border border-primary/10 rounded-[24px]">
                  <div className="text-[0.65rem] font-bold text-primary uppercase tracking-widest mb-2">Valores</div>
                  <div className="space-y-3">
                    {selectedProperty.purpose !== 'Venda' && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Aluguel</span>
                        <span className="text-xl font-black text-primary">R$ {selectedProperty.rentValue.toLocaleString('pt-BR')}</span>
                      </div>
                    )}
                    {selectedProperty.purpose !== 'Aluguel' && selectedProperty.saleValue && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Venda</span>
                        <span className="text-xl font-black text-primary">R$ {selectedProperty.saleValue.toLocaleString('pt-BR')}</span>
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
                  </div>
                </div>

                {selectedProperty.observations && (
                  <div>
                    <div className="text-[0.65rem] font-bold text-text-muted uppercase tracking-widest mb-2">Observações</div>
                    <p className="text-sm text-text-soft leading-relaxed">{selectedProperty.observations}</p>
                  </div>
                )}

                {/* 4. WhatsApp */}
                <a 
                  href={`https://wa.me/5553991651608?text=Olá! Tenho interesse no imóvel: ${selectedProperty.address}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-4 bg-success text-white rounded-2xl font-bold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-3 shadow-lg shadow-success/20"
                >
                  <Lucide.MessageCircle size={20} /> Falar com Michelle no WhatsApp
                </a>
              </div>
            </div>
          </div>
        </Modal>
      )}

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
