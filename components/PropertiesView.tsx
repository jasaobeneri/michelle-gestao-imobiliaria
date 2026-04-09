'use client';

import React, { useState, useEffect } from 'react';
import * as Lucide from 'lucide-react';
import Image from 'next/image';
import { Property, Owner } from '@/lib/types';
import { Modal, FormField, StatusBadge } from './ui/Shared';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { propertySchema, PropertyFormValues } from '@/lib/validations/property';

export default function PropertiesView({ 
  properties, 
  owners,
  onAdd, 
  onUpdate, 
  onDelete 
}: { 
  properties: Property[]; 
  owners: Owner[];
  onAdd: (property: Property) => void; 
  onUpdate: (property: Property) => void; 
  onDelete: (id: string) => void; 
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [viewingProperty, setViewingProperty] = useState<Property | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('Todos');
  const [filterPurpose, setFilterPurpose] = useState('Todos');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isSearchingCep, setIsSearchingCep] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState<string | null>(null);

  const { register, handleSubmit, reset, setValue, watch, formState: { errors, isSubmitting } } = useForm<PropertyFormValues>({
    resolver: zodResolver(propertySchema) as any,
    defaultValues: {
      status: 'Disponível',
      purpose: 'Aluguel',
      isPublic: false,
      type: 'Casa',
      zipCode: '',
      bedrooms: 0,
      bathrooms: 0,
      parkingSpots: 0,
      rentValue: 0,
      adjustedRentValue: undefined,
      lastAdjustmentDate: '',
      iptuValue: 0,
      condoValue: 0,
      ownerId: ''
    }
  });

  const zipCodeValue = watch('zipCode');

  useEffect(() => {
    const fetchCep = async () => {
      const cep = zipCodeValue?.replace(/\D/g, '');
      if (cep && cep.length === 8) {
        setIsSearchingCep(true);
        try {
          const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
          const data = await response.json();
          if (!data.erro) {
            setValue('address', data.logradouro, { shouldValidate: true });
            setValue('neighborhood', data.bairro, { shouldValidate: true });
            setValue('city', data.localidade, { shouldValidate: true });
            setValue('state', data.uf, { shouldValidate: true });
          }
        } catch (error) {
          console.error('Erro ao buscar CEP:', error);
        } finally {
          setIsSearchingCep(false);
        }
      }
    };
    
    if (zipCodeValue?.replace(/\D/g, '').length === 8) {
      fetchCep();
    }
  }, [zipCodeValue, setValue]);

  const filteredProperties = properties.filter(p => {
    const matchSearch = p.address.toLowerCase().includes(searchTerm.toLowerCase()) || 
      p.neighborhood.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = filterStatus === 'Todos' || p.status === filterStatus;
    const matchPurpose = filterPurpose === 'Todos' || p.purpose === filterPurpose;
    return matchSearch && matchStatus && matchPurpose;
  });

  const onSubmit = (data: PropertyFormValues) => {
    const propertyData = {
      ...data,
      id: data.id || Math.random().toString(36).substr(2, 9)
    };

    if (editingProperty) {
      onUpdate(propertyData as any);
    } else {
      onAdd(propertyData as any);
    }
    closeModal();
  };

  const handleDelete = (id: string) => {
    onDelete(id);
    setShowConfirmDelete(null);
  };

  const openEditModal = (property: Property) => {
    setEditingProperty(property);
    reset({
      id: property.id,
      ownerId: property.ownerId || '',
      type: property.type,
      address: property.address,
      houseNumber: property.houseNumber || '',
      neighborhood: property.neighborhood,
      city: property.city,
      state: property.state,
      zipCode: property.zipCode || '',
      bedrooms: property.bedrooms || 0,
      bathrooms: property.bathrooms || 0,
      parkingSpots: property.parkingSpots || 0,
      rentValue: property.rentValue || 0,
      adjustedRentValue: property.adjustedRentValue,
      lastAdjustmentDate: property.lastAdjustmentDate || '',
      iptuValue: property.iptuValue || 0,
      condoValue: property.condoValue || 0,
      saleValue: property.saleValue || undefined,
      status: property.status as any,
      purpose: property.purpose as any,
      isPublic: property.isPublic || false,
      externalLink: property.externalLink || '',
      videoLink: property.videoLink || '',
      mainPhotoUrl: property.mainPhotoUrl || '',
      observations: property.observations || '',
    });
    setIsModalOpen(true);
  };

  const openNewModal = () => {
    setEditingProperty(null);
    reset({
      status: 'Disponível',
      purpose: 'Aluguel',
      isPublic: false,
      type: 'Casa',
      zipCode: '',
      bedrooms: 0,
      bathrooms: 0,
      parkingSpots: 0,
      rentValue: 0,
      adjustedRentValue: undefined,
      lastAdjustmentDate: '',
      iptuValue: 0,
      condoValue: 0,
      ownerId: ''
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingProperty(null);
    reset();
  };

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Imóveis</h1>
          <p className="text-sm text-text-muted">Gestão do portfólio de propriedades</p>
        </div>
        <button 
          onClick={openNewModal}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all"
        >
          <Lucide.Plus size={18} /> Novo Imóvel
        </button>
      </div>

      <div className="flex flex-col md:flex-row gap-3 items-center">
        <div className="flex-1 flex items-center gap-2 bg-surface border border-border rounded-xl px-4 py-2.5 w-full">
          <Lucide.Search size={18} className="text-text-muted" />
          <input 
            type="text" 
            placeholder="Buscar por endereço ou bairro..." 
            className="bg-transparent border-none text-sm w-full outline-none" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select 
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="bg-surface border border-border rounded-xl px-4 py-2.5 text-sm outline-none cursor-pointer w-full md:w-auto text-text"
        >
          <option value="Todos">Todos os Status</option>
          <option value="Disponível">Disponível</option>
          <option value="Alugado">Alugado</option>
          <option value="Indisponível">Indisponível</option>
        </select>
        <select 
          value={filterPurpose}
          onChange={(e) => setFilterPurpose(e.target.value)}
          className="bg-surface border border-border rounded-xl px-4 py-2.5 text-sm outline-none cursor-pointer w-full md:w-auto text-text"
        >
          <option value="Todos">Todas as Finalidades</option>
          <option value="Aluguel">Aluguel</option>
          <option value="Venda">Venda</option>
          <option value="Aluguel e Venda">Aluguel e Venda</option>
        </select>
        <div className="flex bg-surface border border-border rounded-xl p-1 w-full md:w-auto">
          <button 
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-surface2 text-primary shadow-sm' : 'text-text-muted hover:text-text'}`}
          >
            <Lucide.LayoutGrid size={18} />
          </button>
          <button 
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-surface2 text-primary shadow-sm' : 'text-text-muted hover:text-text'}`}
          >
            <Lucide.List size={18} />
          </button>
        </div>
      </div>

      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProperties.map((property) => (
            <div key={property.id} className="bg-surface border border-border rounded-[24px] overflow-hidden group hover:border-primary/30 transition-all cursor-pointer" onClick={() => setViewingProperty(property)}>
              <div className="h-48 bg-surface2 relative overflow-hidden">
                {property.mainPhotoUrl ? (
                  <img 
                    src={property.mainPhotoUrl} 
                    alt={property.address}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Image 
                    src={`https://picsum.photos/seed/${property.id}/600/400`} 
                    alt={property.address}
                    fill
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    referrerPolicy="no-referrer"
                  />
                )}
                <div className="absolute top-4 left-4 flex gap-2">
                  <StatusBadge status={property.status} />
                  {property.isPublic && (
                    <span className="px-2 py-1 bg-primary/20 text-primary border border-primary/30 rounded-full text-[0.6rem] font-bold uppercase tracking-wider backdrop-blur-md">Público</span>
                  )}
                </div>
                <div className="absolute bottom-4 left-4 right-4 flex justify-between items-end">
                  <div className="bg-black/40 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-xl text-white">
                    <div className="text-[0.6rem] uppercase font-bold opacity-70 leading-none mb-1">{property.purpose}</div>
                    <div className="text-lg font-black leading-none">
                      R$ {property.purpose === 'Venda' 
                          ? property.saleValue?.toLocaleString('pt-BR') 
                          : (property.adjustedRentValue || property.rentValue).toLocaleString('pt-BR')}
                      {property.purpose !== 'Venda' && <span className="text-xs font-normal opacity-70"> /mês</span>}
                      {property.adjustedRentValue && <Lucide.TrendingUp size={14} className="inline ml-1 text-success-light" />}
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-6">
                <div className="text-[0.7rem] font-bold text-primary uppercase tracking-widest mb-1">{property.type}</div>
                <h3 className="text-base font-bold truncate mb-1">
                  {property.address}{property.houseNumber ? `, ${property.houseNumber}` : ''}
                </h3>
                <p className="text-xs text-text-muted mb-4">{property.neighborhood}, {property.city}</p>
                
                <div className="flex items-center justify-between py-4 border-y border-border mb-4">
                  <div className="flex flex-col items-center">
                    <Lucide.Bed size={14} className="text-text-muted mb-1" />
                    <span className="text-[0.7rem] font-bold">{property.bedrooms}</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <Lucide.Bath size={14} className="text-text-muted mb-1" />
                    <span className="text-[0.7rem] font-bold">{property.bathrooms}</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <Lucide.Car size={14} className="text-text-muted mb-1" />
                    <span className="text-[0.7rem] font-bold">{property.parkingSpots}</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button 
                    onClick={(e) => { e.stopPropagation(); openEditModal(property); }}
                    className="flex-1 py-2 bg-surface2 border border-border rounded-xl text-xs font-bold hover:border-primary transition-all flex items-center justify-center gap-2"
                  >
                    <Lucide.Edit2 size={14} /> Editar
                  </button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); setShowConfirmDelete(property.id); }}
                    className="p-2 bg-danger/10 border border-danger/20 rounded-xl text-danger hover:bg-danger/20 transition-all"
                  >
                    <Lucide.Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface2 border-b border-border">
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">Imóvel</th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">Tipo/Finalidade</th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">Valores</th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">Status</th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredProperties.map((property) => (
                <tr key={property.id} className="hover:bg-surface2 transition-colors cursor-pointer" onClick={() => setViewingProperty(property)}>
                  <td className="px-6 py-4">
                    <div className="text-sm font-semibold">
                      {property.address}{property.houseNumber ? `, ${property.houseNumber}` : ''}
                    </div>
                    <div className="text-[0.7rem] text-text-muted">{property.neighborhood}, {property.city}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-xs font-bold">{property.type}</div>
                    <div className="text-[0.65rem] text-primary uppercase tracking-wider">{property.purpose}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm font-bold">
                      R$ {(property.adjustedRentValue || property.rentValue).toLocaleString('pt-BR')}
                      {property.adjustedRentValue && <Lucide.TrendingUp size={12} className="inline ml-1 text-success" />}
                    </div>
                    {property.saleValue && <div className="text-[0.65rem] text-text-muted">Venda: R$ {property.saleValue.toLocaleString('pt-BR')}</div>}
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={property.status} />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                       <button onClick={(e) => { e.stopPropagation(); openEditModal(property); }} className="p-1.5 bg-surface2 border border-border rounded-lg text-text-muted hover:text-primary transition-all"><Lucide.Edit2 size={14} /></button>
                       <button onClick={(e) => { e.stopPropagation(); setShowConfirmDelete(property.id); }} className="p-1.5 bg-danger/10 border border-danger/20 rounded-lg text-danger hover:bg-danger/20 transition-all"><Lucide.Trash2 size={14} /></button>
                     </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
       )}
 
       {/* Modal de confirmação de exclusão */}
       {showConfirmDelete && (
         <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
           <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
             <p className="text-sm font-semibold mb-5 text-center">Tem certeza que deseja excluir este imóvel?</p>
             <div className="flex gap-3 justify-end">
               <button onClick={() => setShowConfirmDelete(null)} className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-xs font-bold hover:border-primary transition-all">Cancelar</button>
               <button onClick={() => handleDelete(showConfirmDelete)} className="px-5 py-2.5 bg-danger text-white rounded-xl text-xs font-bold hover:opacity-90 transition-all">Excluir</button>
             </div>
           </div>
         </div>
       )}
 
       {isModalOpen && (
        <Modal title={editingProperty ? "Editar Imóvel" : "Novo Imóvel"} onClose={closeModal}>
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <FormField 
                  label="CEP" 
                  placeholder="00000-000"
                  error={errors.zipCode?.message}
                  {...register('zipCode')}
                />
              </div>
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">Tipo *</label>
                <select 
                  {...register('type')}
                  className={`w-full p-3 bg-surface2 border rounded-xl text-text text-sm outline-none focus:border-primary ${errors.type ? 'border-danger focus:ring-1 focus:ring-danger' : 'border-border'}`}
                >
                  <option value="Casa">Casa</option>
                  <option value="Apartamento">Apartamento</option>
                  <option value="Kitnet">Kitnet</option>
                  <option value="JK">JK</option>
                  <option value="Terreno">Terreno</option>
                  <option value="Comercial">Comercial</option>
                </select>
                {errors.type && <p className="text-danger text-xs font-semibold ml-1">{errors.type.message}</p>}
              </div>
              
              <div className="md:col-span-2">
                <FormField 
                  label="Endereço *" 
                  placeholder="Rua / Avenida" 
                  error={errors.address?.message}
                  {...register('address')}
                />
              </div>
              <FormField 
                label="Número" 
                placeholder="Ex: 123" 
                error={errors.houseNumber?.message}
                {...register('houseNumber')}
              />
              
              <FormField 
                label="Bairro *" 
                error={errors.neighborhood?.message}
                {...register('neighborhood')}
              />
              <FormField 
                label="Cidade *" 
                error={errors.city?.message}
                {...register('city')}
              />
              <FormField 
                label="Estado *" 
                error={errors.state?.message}
                {...register('state')}
              />

              <FormField label="Quartos" type="number" error={errors.bedrooms?.message} {...register('bedrooms')} />
              <FormField label="Banheiros" type="number" error={errors.bathrooms?.message} {...register('bathrooms')} />
              <FormField label="Vagas" type="number" error={errors.parkingSpots?.message} {...register('parkingSpots')} />
              <FormField label="Valor Aluguel (Base) *" type="number" error={errors.rentValue?.message} {...register('rentValue')} />
              <FormField label="Aluguel Reajustado" type="number" error={errors.adjustedRentValue?.message} {...register('adjustedRentValue')} />
              <FormField label="Data do Reajuste" type="date" error={errors.lastAdjustmentDate?.message} {...register('lastAdjustmentDate')} />
              <FormField label="Valor Venda" type="number" error={errors.saleValue?.message} {...register('saleValue')} />
              <FormField label="IPTU" type="number" error={errors.iptuValue?.message} {...register('iptuValue')} />
              <FormField label="Condomínio" type="number" error={errors.condoValue?.message} {...register('condoValue')} />
              
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">Status</label>
                <select {...register('status')} className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary">
                  <option value="Disponível">Disponível</option>
                  <option value="Alugado">Alugado</option>
                  <option value="Indisponível">Indisponível</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">Finalidade</label>
                <select {...register('purpose')} className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary">
                  <option value="Aluguel">Aluguel</option>
                  <option value="Venda">Venda</option>
                  <option value="Aluguel e Venda">Aluguel e Venda</option>
                </select>
              </div>
              
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">Proprietário *</label>
                <select 
                  {...register('ownerId')}
                  className={`w-full p-3 bg-surface2 border rounded-xl text-text text-sm outline-none focus:border-primary ${errors.ownerId ? 'border-danger focus:ring-1 focus:ring-danger' : 'border-border'}`}
                >
                  <option value="">Selecione um proprietário</option>
                  {owners.filter(o => !o.isArchived || o.id === editingProperty?.ownerId).map(owner => (
                    <option key={owner.id} value={owner.id}>
                      {owner.code ? `[${owner.code}] ` : ''}{owner.name} {owner.isArchived ? '(Arquivado)' : ''}
                    </option>
                  ))}
                </select>
                {errors.ownerId && <p className="text-danger text-xs font-semibold ml-1">{errors.ownerId.message}</p>}
              </div>

              <div className="md:col-span-3 flex items-center gap-3 p-4 bg-surface2 border border-border rounded-xl">
                <input type="checkbox" {...register('isPublic')} className="w-5 h-5 accent-primary" />
                <div>
                  <div className="text-sm font-bold">Publicar no Site</div>
                  <div className="text-[0.7rem] text-text-muted">Tornar este imóvel visível na página pública de imóveis</div>
                </div>
              </div>
              
              <div className="md:col-span-3">
                <FormField label="URL da Foto Principal" placeholder="https://images.unsplash.com/..." error={errors.mainPhotoUrl?.message} {...register('mainPhotoUrl')} />
              </div>
              <div className="md:col-span-3">
                <FormField label="Link do Vídeo (YouTube/Vimeo)" placeholder="https://..." error={errors.videoLink?.message} {...register('videoLink')} />
              </div>
              <div className="md:col-span-3">
                <FormField label="Link Externo (Drive, Fotos, etc.)" placeholder="https://..." error={errors.externalLink?.message} {...register('externalLink')} />
              </div>
              
              <div className="md:col-span-3 space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">Observações</label>
                <textarea {...register('observations')} className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm min-h-[80px] outline-none focus:border-primary" />
              </div>
            </div>
            
            <div className="flex justify-end gap-3 mt-6">
              <button type="button" onClick={closeModal} className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-text-soft font-bold text-sm hover:border-primary transition-all">Cancelar</button>
              <button type="submit" disabled={isSubmitting} className="px-5 py-2.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all disabled:opacity-50">
                {isSubmitting ? 'Salvando...' : (isSearchingCep ? 'Buscando CEP...' : 'Salvar')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {viewingProperty && (
        <Modal title="Detalhes do Imóvel" onClose={() => setViewingProperty(null)}>
          <div className="space-y-6">
            <div className="aspect-video relative rounded-2xl overflow-hidden bg-surface2">
              <Image 
                src={viewingProperty.mainPhotoUrl || viewingProperty.photos?.[0] || `https://picsum.photos/seed/${viewingProperty.id}/800/600`} 
                alt={viewingProperty.address}
                fill
                className="object-cover"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <StatusBadge status={viewingProperty.status} />
                    <div className="text-[0.65rem] font-bold text-primary uppercase tracking-widest">{viewingProperty.type}</div>
                  </div>
                  <h2 className="text-2xl font-black tracking-tight">{viewingProperty.address}{viewingProperty.houseNumber ? `, ${viewingProperty.houseNumber}` : ''}</h2>
                  <p className="text-text-muted">{viewingProperty.neighborhood}, {viewingProperty.city} - {viewingProperty.state}</p>
                  <p className="text-xs text-text-muted mt-1">CEP: {viewingProperty.zipCode}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">Quartos</div>
                    <div className="font-bold">{viewingProperty.bedrooms}</div>
                  </div>
                  <div className="p-4 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">Banheiros</div>
                    <div className="font-bold">{viewingProperty.bathrooms}</div>
                  </div>
                  <div className="p-4 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">Vagas</div>
                    <div className="font-bold">{viewingProperty.parkingSpots}</div>
                  </div>
                </div>
                
                <div className="p-4 bg-surface2 border border-border rounded-2xl">
                  <div className="text-[0.65rem] font-bold text-text-muted uppercase tracking-widest mb-2">Proprietário Vinculado</div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
                      <Lucide.User size={18} />
                    </div>
                    <div>
                      <div className="text-sm font-bold">{owners.find(o => o.id === viewingProperty.ownerId)?.name || 'Proprietário Desconhecido'}</div>
                      <div className="text-xs text-text-muted">{owners.find(o => o.id === viewingProperty.ownerId)?.email || 'Sem e-mail'}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <div className="flex flex-col gap-3">
                  {viewingProperty.externalLink && (
                    <a href={viewingProperty.externalLink} target="_blank" rel="noopener noreferrer" className="w-full py-3 bg-surface2 border border-border rounded-xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-3">
                      <Lucide.Folder size={18} /> Ver Pasta do Imóvel
                    </a>
                  )}
                  {viewingProperty.videoLink && (
                    <a href={viewingProperty.videoLink} target="_blank" rel="noopener noreferrer" className="w-full py-3 bg-danger/10 text-danger border border-danger/20 rounded-xl font-bold text-sm hover:bg-danger hover:text-white transition-all flex items-center justify-center gap-3">
                      <Lucide.PlayCircle size={18} /> Ver Vídeo / Tour Virtual
                    </a>
                  )}
                </div>

                <div className="p-6 bg-primary/5 border border-primary/10 rounded-[24px]">
                  <div className="text-[0.65rem] font-bold text-primary uppercase tracking-widest mb-2">Valores e Finalidade ({viewingProperty.purpose})</div>
                  <div className="space-y-3">
                    {viewingProperty.purpose !== 'Venda' && (
                      <div className="space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-medium">Aluguel Base</span>
                          <span className={`text-lg font-bold ${viewingProperty.adjustedRentValue ? 'text-text-muted line-through opacity-50' : 'text-primary font-black'}`}>
                            R$ {viewingProperty.rentValue?.toLocaleString('pt-BR')}
                          </span>
                        </div>
                        {viewingProperty.adjustedRentValue && (
                          <div className="flex justify-between items-center p-2 bg-success/10 border border-success/20 rounded-xl">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-success">Valor Reajustado</span>
                              <div className="text-[0.6rem] bg-success/20 text-success px-2 py-0.5 rounded-full font-black uppercase">Ativo</div>
                            </div>
                            <span className="text-xl font-black text-success">R$ {viewingProperty.adjustedRentValue.toLocaleString('pt-BR')}</span>
                          </div>
                        )}
                        {viewingProperty.lastAdjustmentDate && (
                          <div className="text-[0.65rem] text-text-muted italic text-right mt-1">Último reajuste em {new Date(viewingProperty.lastAdjustmentDate + 'T12:00:00').toLocaleDateString('pt-BR')}</div>
                        )}
                      </div>
                    )}
                    {viewingProperty.purpose !== 'Aluguel' && viewingProperty.saleValue && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Preço de Venda</span>
                        <span className="text-xl font-black text-primary">R$ {viewingProperty.saleValue.toLocaleString('pt-BR')}</span>
                      </div>
                    )}
                    {viewingProperty.iptuValue > 0 && (
                      <div className="flex justify-between items-center text-sm text-text-muted">
                        <span>IPTU Mensal</span>
                        <span>R$ {viewingProperty.iptuValue?.toLocaleString('pt-BR')}</span>
                      </div>
                    )}
                    {viewingProperty.condoValue > 0 && (
                      <div className="flex justify-between items-center text-sm text-text-muted">
                        <span>Condomínio</span>
                        <span>R$ {viewingProperty.condoValue?.toLocaleString('pt-BR')}</span>
                      </div>
                    )}
                  </div>
                </div>

                {viewingProperty.observations && (
                  <div>
                    <div className="text-[0.65rem] font-bold text-text-muted uppercase tracking-widest mb-2">Observações Internas</div>
                    <p className="text-sm text-text-soft leading-relaxed whitespace-pre-wrap">{viewingProperty.observations}</p>
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex justify-end pt-4 border-t border-border gap-3">
               <button onClick={() => setViewingProperty(null)} className="px-6 py-2 bg-surface2 border border-border rounded-xl font-bold text-sm hover:opacity-80 transition-all">Fechar</button>
               <button onClick={() => { setViewingProperty(null); openEditModal(viewingProperty); }} className="px-6 py-2 bg-primary text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all flex items-center gap-2">
                 <Lucide.Edit2 size={16} /> Editar Imóvel
               </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
