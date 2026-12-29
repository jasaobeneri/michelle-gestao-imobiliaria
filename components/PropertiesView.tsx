'use client';

import React, { useState, useMemo, useRef } from 'react';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  TrendingUp,
  Bed,
  Bath,
  Car,
  Edit2,
  Trash2,
  User,
  Folder,
  PlayCircle,
  Home,
  Upload,
  Star,
  X,
  Share2,
  Link2,
  Percent,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { Property, Owner } from '@/lib/types';
import { Modal, FormField, StatusBadge, SmartImage } from './ui/Shared';
import { PropertyGallery } from './ui/PropertyGallery';
import { useToast } from './ui/Toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { propertySchema, PropertyFormValues } from '@/lib/validations/property';
import {
  formatDateBR,
  createTempId,
  compareCodes,
  extractPortfolioCode,
  formatPropertyExtraDetails,
  normalizeOwnerBaseCode,
  generatePropertyCodeForOwner,
} from '@/lib/utils';
import { uploadMultipleImages } from '@/lib/storage-service';

export default function PropertiesView({
  properties,
  owners,
  canDelete = true,
  onAdd,
  onUpdate,
  onDelete,
}: {
  properties: Property[];
  owners: Owner[];
  canDelete?: boolean;
  onAdd: (property: Property) => void;
  onUpdate: (property: Property) => void;
  onDelete: (id: string) => void;
}) {
  const { toast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [viewingProperty, setViewingProperty] = useState<Property | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('Todos');
  const [filterPurpose, setFilterPurpose] = useState('Todos');
  const [sortBy, setSortBy] = useState<
    | 'owner_code_asc'
    | 'owner_code_desc'
    | 'owner_name_asc'
    | 'address_asc'
    | 'price_asc'
    | 'price_desc'
    | 'default'
  >('owner_code_asc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isSearchingCep, setIsSearchingCep] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState<string | null>(null);

  // Estado da galeria de múltiplas fotos (upload + URLs avulsas)
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>([]);
  const [extraPhotoUrl, setExtraPhotoUrl] = useState('');
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Modal rápido de Calculadora de Reajuste (%)
  const [adjustingProperty, setAdjustingProperty] = useState<Property | null>(null);
  const [adjustPercent, setAdjustPercent] = useState('4.5');
  const [adjustDate, setAdjustDate] = useState(() => new Date().toISOString().slice(0, 10));

  const cepAbortRef = useRef<AbortController | null>(null);
  const lastFetchedCepRef = useRef<string>('');

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<PropertyFormValues>({
    resolver: zodResolver(propertySchema) as any,
    defaultValues: {
      status: 'Disponível',
      purpose: 'Aluguel',
      isPublic: false,
      type: 'Casa',
      code: '',
      complement: '',
      block: '',
      condoName: '',
      zipCode: '',
      area: 0,
      bedrooms: 0,
      bathrooms: 0,
      parkingSpots: 0,
      rentValue: 0,
      adjustedRentValue: undefined,
      lastAdjustmentDate: '',
      iptuValue: 0,
      condoValue: 0,
      ownerId: '',
    },
  });

  const watchedMainPhoto = watch('mainPhotoUrl');
  const watchedType = watch('type');
  const watchedOwnerId = watch('ownerId');
  const watchedCode = watch('code');

  const ownerMap = useMemo(() => new Map(owners.map(o => [o.id, o])), [owners]);

  // Auto-gera o código interno próprio do imóvel (ex: 026.01, 026.02) ao escolher o proprietário
  React.useEffect(() => {
    if (!isModalOpen || !watchedOwnerId) return;
    const selectedOwner = ownerMap.get(watchedOwnerId);
    if (!selectedOwner) return;
    const base = normalizeOwnerBaseCode(selectedOwner.code);
    if (!base) return;

    const currentTrimmed = (watchedCode || '').trim();
    if (
      editingProperty &&
      editingProperty.ownerId === watchedOwnerId &&
      currentTrimmed.startsWith(`${base}.`)
    ) {
      return;
    }

    if (!currentTrimmed || !currentTrimmed.startsWith(`${base}.`)) {
      const ownerProps = properties.filter(p => p.ownerId === watchedOwnerId);
      const nextCode = generatePropertyCodeForOwner(base, ownerProps, editingProperty?.id);
      if (nextCode && nextCode !== currentTrimmed) {
        setValue('code', nextCode);
      }
    }
  }, [isModalOpen, watchedOwnerId, watchedCode, ownerMap, properties, editingProperty, setValue]);

  const handleCepChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
    e.target.value = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;

    if (digits.length !== 8) {
      lastFetchedCepRef.current = '';
      return;
    }
    if (lastFetchedCepRef.current === digits) return;
    lastFetchedCepRef.current = digits;

    cepAbortRef.current?.abort();
    const controller = new AbortController();
    cepAbortRef.current = controller;

    setIsSearchingCep(true);
    try {
      const response = await fetch(`/api/cep/${digits}`, {
        signal: controller.signal,
      });
      if (!response.ok) return;
      const data = await response.json();
      if (data?.found) {
        if (data.address) setValue('address', data.address, { shouldValidate: true });
        if (data.neighborhood)
          setValue('neighborhood', data.neighborhood, { shouldValidate: true });
        if (data.city) setValue('city', data.city, { shouldValidate: true });
        if (data.state) setValue('state', data.state, { shouldValidate: true });
      } else if (data?.reason === 'not_found') {
        toast.warning('CEP não encontrado. Preencha o endereço manualmente.');
      } else if (data?.reason === 'unavailable') {
        toast.info('Serviço de CEP indisponível no momento. Preencha o endereço manualmente.');
      }
    } catch (error: any) {
      if (error?.name !== 'AbortError') {
        toast.info(
          'Não foi possível consultar o CEP automaticamente. Preencha o endereço manualmente.'
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsSearchingCep(false);
      }
    }
  };

  const handlePhotoFilesUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploadingPhotos(true);
    try {
      const { urls, usedFallback } = await uploadMultipleImages(files, 'imoveis');
      if (urls.length > 0) {
        setGalleryPhotos(prev => {
          const merged = [...prev];
          for (const u of urls) {
            if (!merged.includes(u)) merged.push(u);
          }
          if (!watchedMainPhoto && merged[0]) {
            setValue('mainPhotoUrl', merged[0]);
          }
          return merged;
        });
        if (usedFallback) {
          toast.info(`${urls.length} foto(s) comprimida(s) e anexada(s) ao imóvel!`);
        } else {
          toast.success(`${urls.length} foto(s) enviada(s) para o Storage com sucesso!`);
        }
      }
    } catch (err: any) {
      toast.error('Erro ao processar imagens: ' + (err?.message || 'Tente novamente.'));
    } finally {
      setIsUploadingPhotos(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddPhotoUrl = () => {
    const clean = extraPhotoUrl.trim();
    if (!clean) return;
    if (!/^https?:\/\//i.test(clean)) {
      toast.warning('Informe uma URL de imagem começando com http:// ou https://');
      return;
    }
    setGalleryPhotos(prev => (prev.includes(clean) ? prev : [...prev, clean]));
    if (!watchedMainPhoto) {
      setValue('mainPhotoUrl', clean);
    }
    setExtraPhotoUrl('');
  };

  const handleRemoveGalleryPhoto = (urlToRemove: string) => {
    setGalleryPhotos(prev => {
      const next = prev.filter(u => u !== urlToRemove);
      if (watchedMainPhoto === urlToRemove) {
        setValue('mainPhotoUrl', next[0] || '');
      }
      return next;
    });
  };

  const handleCopyPublicLink = async (propertyId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const url = `${window.location.origin}/imovel/${propertyId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link público do imóvel copiado!');
    } catch {
      window.open(url, '_blank');
    }
  };

  const handleApplyAdjustment = () => {
    if (!adjustingProperty) return;
    const pct = Number(adjustPercent.replace(',', '.'));
    if (isNaN(pct) || pct <= 0) {
      toast.warning('Informe um percentual válido maior que zero.');
      return;
    }
    const base = adjustingProperty.adjustedRentValue || adjustingProperty.rentValue;
    const nextRent = Math.round(base * (1 + pct / 100) * 100) / 100;
    onUpdate({
      ...adjustingProperty,
      adjustedRentValue: nextRent,
      lastAdjustmentDate: adjustDate || new Date().toISOString().slice(0, 10),
    });
    setAdjustingProperty(null);
  };

  const getPropertyDisplayCode = (p: Property): string => {
    if (p.code?.trim()) return p.code.trim();
    const legacy = extractPortfolioCode(p.observations);
    if (legacy) return legacy;
    const owner = ownerMap.get(p.ownerId);
    const base = normalizeOwnerBaseCode(owner?.code);
    return base ? `${base}.01` : '';
  };

  const filteredProperties = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const list = properties.filter(p => {
      const owner = ownerMap.get(p.ownerId);
      const propCode = (
        p.code?.trim() ||
        extractPortfolioCode(p.observations) ||
        ''
      ).toLowerCase();
      const ownerCode = (owner?.code || '').toLowerCase();
      const ownerName = (owner?.name || '').toLowerCase();
      const extraDetails = formatPropertyExtraDetails(p).toLowerCase();
      const matchSearch =
        !term ||
        p.address.toLowerCase().includes(term) ||
        extraDetails.includes(term) ||
        p.neighborhood.toLowerCase().includes(term) ||
        p.city.toLowerCase().includes(term) ||
        p.type.toLowerCase().includes(term) ||
        ownerCode.includes(term) ||
        propCode.includes(term) ||
        ownerName.includes(term);
      const matchStatus = filterStatus === 'Todos' || p.status === filterStatus;
      const matchPurpose = filterPurpose === 'Todos' || p.purpose === filterPurpose;
      return matchSearch && matchStatus && matchPurpose;
    });

    if (sortBy === 'default') return list;

    return [...list].sort((a, b) => {
      const ownerA = ownerMap.get(a.ownerId);
      const ownerB = ownerMap.get(b.ownerId);
      const codeA =
        a.code?.trim() ||
        extractPortfolioCode(a.observations) ||
        normalizeOwnerBaseCode(ownerA?.code);
      const codeB =
        b.code?.trim() ||
        extractPortfolioCode(b.observations) ||
        normalizeOwnerBaseCode(ownerB?.code);

      if (sortBy === 'owner_code_asc' || sortBy === 'owner_code_desc') {
        const dir = sortBy === 'owner_code_asc' ? 'asc' : 'desc';
        const cmp = compareCodes(codeA, codeB, dir);
        if (cmp !== 0) return cmp;
        return a.address.localeCompare(b.address, 'pt-BR', { sensitivity: 'base' });
      }
      if (sortBy === 'owner_name_asc') {
        const nameA = ownerA?.name || '';
        const nameB = ownerB?.name || '';
        if (!nameA && nameB) return 1;
        if (nameA && !nameB) return -1;
        const cmp = nameA.localeCompare(nameB, 'pt-BR', { sensitivity: 'base' });
        if (cmp !== 0) return cmp;
        return compareCodes(codeA, codeB, 'asc');
      }
      if (sortBy === 'address_asc') {
        return a.address.localeCompare(b.address, 'pt-BR', { sensitivity: 'base' });
      }
      const valA =
        a.purpose === 'Venda' ? a.saleValue || 0 : a.adjustedRentValue || a.rentValue || 0;
      const valB =
        b.purpose === 'Venda' ? b.saleValue || 0 : b.adjustedRentValue || b.rentValue || 0;
      return sortBy === 'price_asc' ? valA - valB : valB - valA;
    });
  }, [properties, searchTerm, filterStatus, filterPurpose, sortBy, ownerMap]);

  const onSubmit = (data: PropertyFormValues) => {
    const mergedPhotos = [...galleryPhotos];
    if (data.mainPhotoUrl && !mergedPhotos.includes(data.mainPhotoUrl)) {
      mergedPhotos.unshift(data.mainPhotoUrl);
    }
    const cover = data.mainPhotoUrl || mergedPhotos[0] || '';

    const isApartment = data.type === 'Apartamento';
    const selectedOwner = ownerMap.get(data.ownerId);
    const ownerProps = properties.filter(p => p.ownerId === data.ownerId);
    const resolvedCode =
      data.code?.trim() ||
      generatePropertyCodeForOwner(selectedOwner?.code, ownerProps, editingProperty?.id);

    const propertyData = {
      ...data,
      code: resolvedCode,
      complement: data.complement?.trim() || '',
      block: isApartment ? data.block?.trim() || '' : '',
      condoName: isApartment ? data.condoName?.trim() || '' : '',
      area: data.area || 0,
      mainPhotoUrl: cover,
      photos: mergedPhotos,
      id: data.id || createTempId(),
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
    const initialPhotos = Array.isArray(property.photos) ? [...property.photos] : [];
    if (property.mainPhotoUrl && !initialPhotos.includes(property.mainPhotoUrl)) {
      initialPhotos.unshift(property.mainPhotoUrl);
    }
    setGalleryPhotos(initialPhotos);
    setExtraPhotoUrl('');
    reset({
      id: property.id,
      code: property.code || getPropertyDisplayCode(property),
      ownerId: property.ownerId || '',
      type: property.type,
      address: property.address,
      houseNumber: property.houseNumber || '',
      complement: property.complement || '',
      block: property.block || '',
      condoName: property.condoName || '',
      neighborhood: property.neighborhood,
      city: property.city,
      state: property.state,
      zipCode: property.zipCode || '',
      area: property.area || 0,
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
      mainPhotoUrl: property.mainPhotoUrl || initialPhotos[0] || '',
      observations: property.observations || '',
    });
    setIsModalOpen(true);
  };

  const openNewModal = () => {
    setEditingProperty(null);
    setGalleryPhotos([]);
    setExtraPhotoUrl('');
    reset({
      status: 'Disponível',
      purpose: 'Aluguel',
      isPublic: false,
      type: 'Casa',
      code: '',
      address: '',
      houseNumber: '',
      complement: '',
      block: '',
      condoName: '',
      neighborhood: '',
      city: '',
      state: '',
      zipCode: '',
      area: 0,
      bedrooms: 0,
      bathrooms: 0,
      parkingSpots: 0,
      rentValue: 0,
      adjustedRentValue: undefined,
      lastAdjustmentDate: '',
      iptuValue: 0,
      condoValue: 0,
      mainPhotoUrl: '',
      externalLink: '',
      videoLink: '',
      ownerId: '',
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    cepAbortRef.current?.abort();
    lastFetchedCepRef.current = '';
    setIsModalOpen(false);
    setEditingProperty(null);
    setGalleryPhotos([]);
    setExtraPhotoUrl('');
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
          type="button"
          onClick={openNewModal}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all"
        >
          <Plus size={18} /> Novo Imóvel
        </button>
      </div>

      <div className="flex flex-col lg:flex-row flex-wrap gap-3 items-center">
        <div className="flex-1 min-w-[240px] flex items-center gap-2 bg-surface border border-border rounded-xl px-4 py-2.5 w-full">
          <Search size={18} className="text-text-muted" />
          <input
            type="text"
            placeholder="Buscar por endereço, código ou nome do proprietário, bairro..."
            className="bg-transparent border-none text-sm w-full outline-none"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value as any)}
          aria-label="Ordenar imóveis"
          className="bg-surface border border-border rounded-xl px-4 py-2.5 text-sm font-semibold outline-none cursor-pointer w-full lg:w-auto text-text focus:border-primary"
        >
          <option value="owner_code_asc">Ordenar: Cód. Proprietário (001 → 999)</option>
          <option value="owner_code_desc">Ordenar: Cód. Proprietário (999 → 001)</option>
          <option value="owner_name_asc">Ordenar: Proprietário (A → Z)</option>
          <option value="address_asc">Ordenar: Endereço (A → Z)</option>
          <option value="price_asc">Ordenar: Menor Valor</option>
          <option value="price_desc">Ordenar: Maior Valor</option>
          <option value="default">Ordenar: Mais Recentes</option>
        </select>
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="bg-surface border border-border rounded-xl px-4 py-2.5 text-sm outline-none cursor-pointer w-full lg:w-auto text-text"
        >
          <option value="Todos">Todos os Status</option>
          <option value="Disponível">Disponível</option>
          <option value="Alugado">Alugado</option>
          <option value="Indisponível">Indisponível</option>
        </select>
        <select
          value={filterPurpose}
          onChange={e => setFilterPurpose(e.target.value)}
          className="bg-surface border border-border rounded-xl px-4 py-2.5 text-sm outline-none cursor-pointer w-full lg:w-auto text-text"
        >
          <option value="Todos">Todas as Finalidades</option>
          <option value="Aluguel">Aluguel</option>
          <option value="Venda">Venda</option>
          <option value="Aluguel e Venda">Aluguel e Venda</option>
        </select>
        <div className="flex bg-surface border border-border rounded-xl p-1 w-full lg:w-auto justify-center">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-label="Visualização em grade"
            className={`p-2 rounded-lg transition-all ${
              viewMode === 'grid'
                ? 'bg-surface2 text-primary shadow-sm'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <LayoutGrid size={18} />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-label="Visualização em lista"
            className={`p-2 rounded-lg transition-all ${
              viewMode === 'list'
                ? 'bg-surface2 text-primary shadow-sm'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <List size={18} />
          </button>
        </div>
      </div>

      {filteredProperties.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl py-16 px-6 text-center">
          <div className="flex flex-col items-center gap-2 text-text-muted">
            <Home size={32} className="opacity-30" />
            <p className="text-sm font-semibold">
              {searchTerm || filterStatus !== 'Todos' || filterPurpose !== 'Todos'
                ? 'Nenhum imóvel encontrado para os filtros aplicados'
                : 'Nenhum imóvel cadastrado'}
            </p>
            {!searchTerm && filterStatus === 'Todos' && filterPurpose === 'Todos' && (
              <button
                type="button"
                onClick={openNewModal}
                className="text-primary text-xs font-bold hover:underline mt-1"
              >
                Cadastrar primeiro imóvel →
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProperties.map(property => {
            const photoCount =
              (property.photos?.length || 0) || (property.mainPhotoUrl ? 1 : 0);
            const propOwner = ownerMap.get(property.ownerId);
            const propCode = getPropertyDisplayCode(property);
            return (
              <div
                key={property.id}
                className="bg-surface border border-border rounded-[24px] overflow-hidden group hover:border-primary/30 transition-all cursor-pointer"
                onClick={() => setViewingProperty(property)}
              >
                <div className="h-48 bg-surface2 relative overflow-hidden">
                  <SmartImage
                    src={property.mainPhotoUrl || property.photos?.[0]}
                    fallbackSrc={`https://picsum.photos/seed/${property.id}/600/400`}
                    alt={property.address}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute top-4 left-4 flex gap-2">
                    <StatusBadge status={property.status} />
                    {property.isPublic && (
                      <span className="px-2 py-1 bg-primary/20 text-primary border border-primary/30 rounded-full text-[0.6rem] font-bold uppercase tracking-wider backdrop-blur-md">
                        Público
                      </span>
                    )}
                  </div>
                  {photoCount > 1 && (
                    <div className="absolute top-4 right-4 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[0.65rem] font-bold">
                      {photoCount} fotos
                    </div>
                  )}
                  <div className="absolute bottom-4 left-4 right-4 flex justify-between items-end">
                    <div className="bg-black/50 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-xl text-white">
                      <div className="text-[0.6rem] uppercase font-bold opacity-70 leading-none mb-1">
                        {property.purpose}
                      </div>
                      <div className="text-lg font-black leading-none">
                        R${' '}
                        {property.purpose === 'Venda'
                          ? (property.saleValue || 0).toLocaleString('pt-BR')
                          : (property.adjustedRentValue || property.rentValue).toLocaleString(
                              'pt-BR'
                            )}
                        {property.purpose !== 'Venda' && (
                          <span className="text-xs font-normal opacity-70"> /mês</span>
                        )}
                        {property.adjustedRentValue && (
                          <TrendingUp size={14} className="inline ml-1 text-success-light" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="p-6">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="text-[0.7rem] font-bold text-primary uppercase tracking-widest">
                      {property.type}
                    </div>
                    {propCode && (
                      <span
                        title="Código interno do imóvel (não exibido no site público)"
                        className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/25 text-primary text-[0.65rem] font-mono font-bold"
                      >
                        Cód. {propCode}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold truncate mb-1">
                    {property.address}
                    {property.houseNumber ? `, ${property.houseNumber}` : ''}
                  </h3>
                  {formatPropertyExtraDetails(property) && (
                    <p className="text-xs font-semibold text-primary/90 truncate mb-1">
                      {formatPropertyExtraDetails(property)}
                    </p>
                  )}
                  <p className="text-xs text-text-muted mb-1.5">
                    {property.neighborhood}, {property.city}
                  </p>
                  {propOwner && (
                    <p className="text-[0.7rem] text-text-soft truncate mb-3 flex items-center gap-1.5">
                      <User size={12} className="text-primary shrink-0" />
                      <span className="truncate">
                        {propOwner.code ? `[${normalizeOwnerBaseCode(propOwner.code)}] ` : ''}
                        {propOwner.name}
                      </span>
                    </p>
                  )}

                  <div className="flex items-center justify-between py-4 border-y border-border mb-4">
                    <div className="flex flex-col items-center">
                      <Bed size={14} className="text-text-muted mb-1" />
                      <span className="text-[0.7rem] font-bold">{property.bedrooms}</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <Bath size={14} className="text-text-muted mb-1" />
                      <span className="text-[0.7rem] font-bold">{property.bathrooms}</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <Car size={14} className="text-text-muted mb-1" />
                      <span className="text-[0.7rem] font-bold">{property.parkingSpots}</span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        openEditModal(property);
                      }}
                      className="flex-1 py-2 bg-surface2 border border-border rounded-xl text-xs font-bold hover:border-primary transition-all flex items-center justify-center gap-1.5"
                    >
                      <Edit2 size={13} /> Editar
                    </button>
                    {property.purpose !== 'Venda' && (
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          setAdjustingProperty(property);
                        }}
                        title="Calculadora de Reajuste (%)"
                        className="p-2 bg-primary/10 border border-primary/25 rounded-xl text-primary hover:bg-primary/20 transition-all"
                      >
                        <Percent size={14} />
                      </button>
                    )}
                    {property.isPublic && (
                      <button
                        type="button"
                        onClick={e => handleCopyPublicLink(property.id, e)}
                        title="Copiar link público do imóvel"
                        className="p-2 bg-surface2 border border-border rounded-xl text-text-muted hover:text-primary hover:border-primary transition-all"
                      >
                        <Share2 size={14} />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          setShowConfirmDelete(property.id);
                        }}
                        className="p-2 bg-danger/10 border border-danger/20 rounded-xl text-danger hover:bg-danger/20 transition-all"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-surface2 border-b border-border">
                  <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                    <button
                      type="button"
                      onClick={() =>
                        setSortBy(prev =>
                          prev === 'owner_code_asc' ? 'owner_code_desc' : 'owner_code_asc'
                        )
                      }
                      className="inline-flex items-center gap-1 hover:text-primary transition-colors uppercase"
                    >
                      Cód. / Proprietário
                      {sortBy === 'owner_code_asc' ? (
                        <ArrowUp size={13} className="text-primary" />
                      ) : sortBy === 'owner_code_desc' ? (
                        <ArrowDown size={13} className="text-primary" />
                      ) : (
                        <ArrowUpDown size={13} className="opacity-50" />
                      )}
                    </button>
                  </th>
                  <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                    Imóvel
                  </th>
                  <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                    Tipo/Finalidade
                  </th>
                  <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                    Valores
                  </th>
                  <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                    Status
                  </th>
                  <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredProperties.map(property => {
                  const propOwner = ownerMap.get(property.ownerId);
                  const propCode = getPropertyDisplayCode(property);
                  return (
                  <tr
                    key={property.id}
                    className="hover:bg-surface2 transition-colors cursor-pointer"
                    onClick={() => setViewingProperty(property)}
                  >
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="inline-flex w-fit px-2 py-0.5 rounded-md bg-primary/10 border border-primary/25 text-primary text-xs font-mono font-bold">
                          {propCode || '-'}
                        </span>
                        <span className="text-xs font-semibold text-text truncate max-w-[190px]">
                          {propOwner?.code ? `[${normalizeOwnerBaseCode(propOwner.code)}] ` : ''}
                          {propOwner?.name || '-'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-semibold">
                        {property.address}
                        {property.houseNumber ? `, ${property.houseNumber}` : ''}
                      </div>
                      {formatPropertyExtraDetails(property) && (
                        <div className="text-[0.7rem] font-semibold text-primary">
                          {formatPropertyExtraDetails(property)}
                        </div>
                      )}
                      <div className="text-[0.7rem] text-text-muted">
                        {property.neighborhood}, {property.city}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-bold">{property.type}</div>
                      <div className="text-[0.65rem] text-primary uppercase tracking-wider">
                        {property.purpose}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-bold">
                        R${' '}
                        {(property.adjustedRentValue || property.rentValue).toLocaleString('pt-BR')}
                        {property.adjustedRentValue && (
                          <TrendingUp size={12} className="inline ml-1 text-success" />
                        )}
                      </div>
                      {property.saleValue && (
                        <div className="text-[0.65rem] text-text-muted">
                          Venda: R$ {property.saleValue.toLocaleString('pt-BR')}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={property.status} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            openEditModal(property);
                          }}
                          className="p-1.5 bg-surface2 border border-border rounded-lg text-text-muted hover:text-primary transition-all"
                        >
                          <Edit2 size={14} />
                        </button>
                        {property.purpose !== 'Venda' && (
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              setAdjustingProperty(property);
                            }}
                            title="Reajustar Aluguel (%)"
                            className="p-1.5 bg-primary/10 border border-primary/20 rounded-lg text-primary hover:bg-primary/20 transition-all"
                          >
                            <Percent size={14} />
                          </button>
                        )}
                        {property.isPublic && (
                          <button
                            type="button"
                            onClick={e => handleCopyPublicLink(property.id, e)}
                            title="Copiar Link Público"
                            className="p-1.5 bg-surface2 border border-border rounded-lg text-text-muted hover:text-primary transition-all"
                          >
                            <Share2 size={14} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              setShowConfirmDelete(property.id);
                            }}
                            className="p-1.5 bg-danger/10 border border-danger/20 rounded-lg text-danger hover:bg-danger/20 transition-all"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Calculadora Rápida de Reajuste Anual */}
      {adjustingProperty && (
        <Modal
          title="Calculadora de Reajuste de Aluguel"
          onClose={() => setAdjustingProperty(null)}
        >
          <div className="space-y-5">
            <div className="p-4 bg-surface2 border border-border rounded-xl">
              <div className="text-xs text-text-muted uppercase font-bold">Imóvel</div>
              <div className="text-sm font-bold">{adjustingProperty.address}</div>
              <div className="text-xs text-text-muted mt-1">
                Valor Atual:{' '}
                <strong className="text-text">
                  R${' '}
                  {(
                    adjustingProperty.adjustedRentValue || adjustingProperty.rentValue
                  ).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="Índice / Percentual de Reajuste (%)"
                placeholder="Ex: 4.5"
                value={adjustPercent}
                onChange={e => setAdjustPercent(e.target.value)}
              />
              <FormField
                label="Data de Vigência do Reajuste"
                type="date"
                value={adjustDate}
                onChange={e => setAdjustDate(e.target.value)}
              />
            </div>

            {(() => {
              const pct = Number(adjustPercent.replace(',', '.'));
              const base = adjustingProperty.adjustedRentValue || adjustingProperty.rentValue;
              const preview = !isNaN(pct) && pct > 0 ? base * (1 + pct / 100) : base;
              return (
                <div className="p-4 bg-primary/10 border border-primary/25 rounded-2xl flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold uppercase text-primary">
                      Novo Valor Reajustado
                    </div>
                    <div className="text-[0.7rem] text-text-muted">
                      Atualiza automaticamente contratos ativos e lançamentos pendentes
                    </div>
                  </div>
                  <div className="text-2xl font-black text-primary">
                    R$ {preview.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              );
            })()}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setAdjustingProperty(null)}
                className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-sm font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleApplyAdjustment}
                className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:opacity-90"
              >
                Aplicar Reajuste
              </button>
            </div>
          </div>
        </Modal>
      )}

      {showConfirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <p className="text-sm font-semibold mb-5 text-center">
              Tem certeza que deseja excluir este imóvel?
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setShowConfirmDelete(null)}
                className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-xs font-bold hover:border-primary transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleDelete(showConfirmDelete)}
                className="px-5 py-2.5 bg-danger text-white rounded-xl text-xs font-bold hover:opacity-90 transition-all"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <Modal
          title={editingProperty ? 'Editar Imóvel' : 'Novo Imóvel'}
          onClose={closeModal}
        >
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <FormField
                  label={isSearchingCep ? 'CEP (Buscando endereço...)' : 'CEP'}
                  placeholder="00000-000"
                  error={errors.zipCode?.message}
                  {...register('zipCode', { onChange: handleCepChange })}
                />
              </div>
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Tipo *
                </label>
                <select
                  {...register('type')}
                  className={`w-full p-3 bg-surface2 border rounded-xl text-text text-sm outline-none focus:border-primary ${
                    errors.type ? 'border-danger focus:ring-1 focus:ring-danger' : 'border-border'
                  }`}
                >
                  <option value="Casa">Casa</option>
                  <option value="Apartamento">Apartamento</option>
                  <option value="Kitnet">Kitnet</option>
                  <option value="JK">JK</option>
                  <option value="Terreno">Terreno</option>
                  <option value="Comercial">Comercial</option>
                </select>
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

              <div className="md:col-span-3">
                <FormField
                  label="Complemento"
                  placeholder={
                    watchedType === 'Apartamento'
                      ? 'Ex: Apto 301, Cobertura, Box 12'
                      : 'Ex: Casa B, Fundos, Sala 201'
                  }
                  error={errors.complement?.message}
                  {...register('complement')}
                />
              </div>

              {watchedType === 'Apartamento' && (
                <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-primary/5 border border-primary/20 rounded-2xl">
                  <div className="md:col-span-2 text-[0.68rem] font-black text-primary uppercase tracking-widest">
                    Dados do Condomínio / Apartamento
                  </div>
                  <FormField
                    label="Nome do Condomínio"
                    placeholder="Ex: Condomínio Residencial Parque São Pedro"
                    error={errors.condoName?.message}
                    {...register('condoName')}
                  />
                  <FormField
                    label="Bloco / Torre"
                    placeholder="Ex: Bloco A, Bloco 6B, Torre Sul"
                    error={errors.block?.message}
                    {...register('block')}
                  />
                </div>
              )}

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

              <FormField
                label="Quartos"
                type="number"
                error={errors.bedrooms?.message}
                {...register('bedrooms')}
              />
              <FormField
                label="Banheiros"
                type="number"
                error={errors.bathrooms?.message}
                {...register('bathrooms')}
              />
              <FormField
                label="Vagas"
                type="number"
                error={errors.parkingSpots?.message}
                {...register('parkingSpots')}
              />
              <FormField
                label="Área Útil (m²)"
                type="number"
                error={errors.area?.message}
                {...register('area')}
              />
              <FormField
                label="Valor Aluguel (Base) *"
                type="number"
                error={errors.rentValue?.message}
                {...register('rentValue')}
              />
              <FormField
                label="Aluguel Reajustado"
                type="number"
                error={errors.adjustedRentValue?.message}
                {...register('adjustedRentValue')}
              />
              <FormField
                label="Data do Reajuste"
                type="date"
                error={errors.lastAdjustmentDate?.message}
                {...register('lastAdjustmentDate')}
              />
              <FormField
                label="Valor Venda"
                type="number"
                error={errors.saleValue?.message}
                {...register('saleValue')}
              />
              <FormField
                label="IPTU"
                type="number"
                error={errors.iptuValue?.message}
                {...register('iptuValue')}
              />
              <FormField
                label="Condomínio"
                type="number"
                error={errors.condoValue?.message}
                {...register('condoValue')}
              />

              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Status
                </label>
                <select
                  {...register('status')}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
                >
                  <option value="Disponível">Disponível</option>
                  <option value="Alugado">Alugado</option>
                  <option value="Indisponível">Indisponível</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Finalidade
                </label>
                <select
                  {...register('purpose')}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
                >
                  <option value="Aluguel">Aluguel</option>
                  <option value="Venda">Venda</option>
                  <option value="Aluguel e Venda">Aluguel e Venda</option>
                </select>
              </div>

              <div className="md:col-span-2 space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Proprietário *
                </label>
                <select
                  {...register('ownerId')}
                  className={`w-full p-3 bg-surface2 border rounded-xl text-text text-sm outline-none focus:border-primary ${
                    errors.ownerId
                      ? 'border-danger focus:ring-1 focus:ring-danger'
                      : 'border-border'
                  }`}
                >
                  <option value="">Selecione um proprietário</option>
                  {owners
                    .filter(o => !o.isArchived || o.id === editingProperty?.ownerId)
                    .map(owner => (
                      <option key={owner.id} value={owner.id}>
                        {owner.code ? `[${normalizeOwnerBaseCode(owner.code)}] ` : ''}
                        {owner.name} {owner.isArchived ? '(Arquivado)' : ''}
                      </option>
                    ))}
                </select>
                {errors.ownerId && (
                  <p className="text-danger text-xs font-semibold ml-1">
                    {errors.ownerId.message}
                  </p>
                )}
              </div>

              <div>
                <FormField
                  label="Código Interno do Imóvel"
                  placeholder="Ex: 026.01 (automático)"
                  error={errors.code?.message}
                  {...register('code')}
                />
                <p className="text-[0.62rem] text-text-muted ml-1 mt-1">
                  Uso interno — não exibido no site público.
                </p>
              </div>

              <div className="md:col-span-3 flex items-center gap-3 p-4 bg-surface2 border border-border rounded-xl">
                <input
                  type="checkbox"
                  {...register('isPublic')}
                  className="w-5 h-5 accent-primary"
                />
                <div>
                  <div className="text-sm font-bold">Publicar no Site</div>
                  <div className="text-[0.7rem] text-text-muted">
                    Tornar este imóvel visível na vitrine pública e gerar link compartilhável
                  </div>
                </div>
              </div>

              {/* ── FOTOS E MÍDIA: Upload Múltiplo E/OU Links Externos (ambos opcionais) ── */}
              <div className="md:col-span-3 p-5 bg-surface2/70 border border-border rounded-2xl space-y-4">
                <div>
                  <div className="text-xs font-black uppercase tracking-widest text-primary">
                    Fotos e Mídia do Imóvel (Opcional — use upload, links ou ambos)
                  </div>
                  <p className="text-[0.7rem] text-text-muted mt-0.5">
                    Você pode enviar várias fotos direto do computador/celular, colar URLs de
                    imagens e/ou manter um link externo (Google Drive, etc.).
                  </p>
                </div>

                {/* Upload múltiplo */}
                <div
                  onDragOver={e => e.preventDefault()}
                  onDrop={e => {
                    e.preventDefault();
                    handlePhotoFilesUpload(e.dataTransfer.files);
                  }}
                  className="border-2 border-dashed border-border hover:border-primary/60 rounded-2xl p-5 text-center transition-all bg-surface/60"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={e => handlePhotoFilesUpload(e.target.files)}
                  />
                  <div className="flex flex-col items-center gap-2">
                    <Upload size={22} className="text-primary" />
                    <div className="text-xs font-bold">
                      {isUploadingPhotos
                        ? 'Comprimindo e enviando fotos...'
                        : 'Arraste várias fotos aqui ou selecione do dispositivo'}
                    </div>
                    <button
                      type="button"
                      disabled={isUploadingPhotos}
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-1 px-4 py-2 bg-primary/15 text-primary border border-primary/30 rounded-xl text-xs font-bold hover:bg-primary hover:text-white transition-all disabled:opacity-50"
                    >
                      {isUploadingPhotos ? 'Enviando...' : 'Selecionar Múltiplas Fotos'}
                    </button>
                  </div>
                </div>

                {/* Adicionar URL avulsa na galeria */}
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={extraPhotoUrl}
                    onChange={e => setExtraPhotoUrl(e.target.value)}
                    placeholder="Ou cole a URL de uma foto para adicionar à galeria (https://...)"
                    className="flex-1 px-3.5 py-2.5 bg-surface border border-border rounded-xl text-xs text-text focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={handleAddPhotoUrl}
                    className="px-4 py-2.5 bg-surface border border-border hover:border-primary rounded-xl text-xs font-bold shrink-0"
                  >
                    + Adicionar Foto
                  </button>
                </div>

                {/* Miniaturas da galeria */}
                {galleryPhotos.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[0.68rem] font-bold uppercase tracking-wider text-text-muted">
                      Galeria do Imóvel ({galleryPhotos.length} foto(s) — clique na estrela para
                      definir a capa)
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                      {galleryPhotos.map((photo, idx) => {
                        const isCover = watchedMainPhoto === photo || (!watchedMainPhoto && idx === 0);
                        return (
                          <div
                            key={`${photo.slice(0, 40)}-${idx}`}
                            className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 group ${
                              isCover ? 'border-primary' : 'border-border'
                            }`}
                          >
                            <SmartImage
                              src={photo}
                              alt={`Foto ${idx + 1}`}
                              fill
                              sizes="140px"
                              className="object-cover"
                            />
                            <div className="absolute inset-x-0 top-0 p-1.5 flex justify-between items-center bg-gradient-to-b from-black/70 to-transparent">
                              <button
                                type="button"
                                onClick={() => setValue('mainPhotoUrl', photo)}
                                title="Definir como foto de capa"
                                className={`px-1.5 py-0.5 rounded-md text-[0.6rem] font-bold flex items-center gap-1 ${
                                  isCover
                                    ? 'bg-primary text-white'
                                    : 'bg-black/60 text-white/80 hover:text-white'
                                }`}
                              >
                                <Star size={10} fill={isCover ? 'currentColor' : 'none'} />
                                {isCover ? 'Capa' : 'Usar Capa'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveGalleryPhoto(photo)}
                                title="Remover foto"
                                className="p-1 rounded-md bg-danger/80 text-white hover:bg-danger"
                              >
                                <X size={11} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Link de capa manual + Pasta externa opcional + Vídeo */}
                <div className="grid grid-cols-1 gap-3 pt-2 border-t border-border/60">
                  <FormField
                    label="URL da Foto Principal / Capa (Opcional)"
                    placeholder="https://..."
                    error={errors.mainPhotoUrl?.message}
                    {...register('mainPhotoUrl')}
                  />
                  <FormField
                    label="Link Externo com Pasta de Fotos / Docs (Opcional — Google Drive, Dropbox...)"
                    placeholder="https://drive.google.com/..."
                    error={errors.externalLink?.message}
                    {...register('externalLink')}
                  />
                  <FormField
                    label="Link do Vídeo / Tour Virtual (Opcional — YouTube ou Vimeo embutido)"
                    placeholder="https://youtube.com/watch?v=..."
                    error={errors.videoLink?.message}
                    {...register('videoLink')}
                  />
                </div>
              </div>

              <div className="md:col-span-3 space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Observações / Descrição Pública
                </label>
                <textarea
                  {...register('observations')}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm min-h-[80px] outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={closeModal}
                className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-text-soft font-bold text-sm hover:border-primary transition-all"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting || isUploadingPhotos}
                className="px-5 py-2.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all disabled:opacity-50"
              >
                {isSubmitting ? 'Salvando...' : isSearchingCep ? 'Buscando CEP...' : 'Salvar'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {viewingProperty && (
        <Modal title="Detalhes do Imóvel" onClose={() => setViewingProperty(null)}>
          <div className="space-y-6">
            <PropertyGallery
              propertyId={viewingProperty.id}
              title={viewingProperty.address}
              mainPhotoUrl={viewingProperty.mainPhotoUrl}
              photos={viewingProperty.photos}
              videoLink={viewingProperty.videoLink}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <StatusBadge status={viewingProperty.status} />
                    <div className="text-[0.65rem] font-bold text-primary uppercase tracking-widest">
                      {viewingProperty.type}
                    </div>
                    {getPropertyDisplayCode(viewingProperty) && (
                      <span className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/25 text-primary text-xs font-mono font-bold">
                        Cód. Interno: {getPropertyDisplayCode(viewingProperty)}
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl font-black tracking-tight">
                    {viewingProperty.address}
                    {viewingProperty.houseNumber ? `, ${viewingProperty.houseNumber}` : ''}
                  </h2>
                  {formatPropertyExtraDetails(viewingProperty) && (
                    <p className="text-sm font-bold text-primary mt-1">
                      {formatPropertyExtraDetails(viewingProperty)}
                    </p>
                  )}
                  <p className="text-text-muted">
                    {viewingProperty.neighborhood}, {viewingProperty.city} -{' '}
                    {viewingProperty.state}
                  </p>
                  {viewingProperty.zipCode && (
                    <p className="text-xs text-text-muted mt-1">CEP: {viewingProperty.zipCode}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">
                      Quartos
                    </div>
                    <div className="font-bold">{viewingProperty.bedrooms}</div>
                  </div>
                  <div className="p-3.5 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">
                      Banheiros
                    </div>
                    <div className="font-bold">{viewingProperty.bathrooms}</div>
                  </div>
                  <div className="p-3.5 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">
                      Vagas
                    </div>
                    <div className="font-bold">{viewingProperty.parkingSpots}</div>
                  </div>
                  <div className="p-3.5 bg-surface2 rounded-2xl">
                    <div className="text-[0.6rem] font-bold text-text-muted uppercase tracking-widest mb-1">
                      Área (m²)
                    </div>
                    <div className="font-bold">{viewingProperty.area || '-'}</div>
                  </div>
                </div>

                <div className="p-4 bg-surface2 border border-border rounded-2xl">
                  <div className="text-[0.65rem] font-bold text-text-muted uppercase tracking-widest mb-2">
                    Proprietário Vinculado
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
                      <User size={18} />
                    </div>
                    <div>
                      <div className="text-sm font-bold">
                        {ownerMap.get(viewingProperty.ownerId)?.name || 'Proprietário Desconhecido'}
                      </div>
                      <div className="text-xs text-text-muted">
                        {ownerMap.get(viewingProperty.ownerId)?.email || 'Sem e-mail'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-5">
                <div className="flex flex-col gap-2.5">
                  {viewingProperty.isPublic && (
                    <button
                      type="button"
                      onClick={() => handleCopyPublicLink(viewingProperty.id)}
                      className="w-full py-3 bg-primary/10 text-primary border border-primary/25 rounded-xl font-bold text-sm hover:bg-primary hover:text-white transition-all flex items-center justify-center gap-2.5"
                    >
                      <Link2 size={17} /> Copiar Link Compartilhável (/imovel)
                    </button>
                  )}
                  {viewingProperty.externalLink && (
                    <a
                      href={viewingProperty.externalLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 bg-surface2 border border-border rounded-xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-3"
                    >
                      <Folder size={18} /> Ver Pasta Externa de Fotos/Docs
                    </a>
                  )}
                  {viewingProperty.videoLink && (
                    <a
                      href={viewingProperty.videoLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 bg-danger/10 text-danger border border-danger/20 rounded-xl font-bold text-sm hover:bg-danger hover:text-white transition-all flex items-center justify-center gap-3"
                    >
                      <PlayCircle size={18} /> Abrir Vídeo / Tour em Nova Aba
                    </a>
                  )}
                </div>

                <div className="p-6 bg-primary/5 border border-primary/10 rounded-[24px]">
                  <div className="text-[0.65rem] font-bold text-primary uppercase tracking-widest mb-2">
                    Valores e Finalidade ({viewingProperty.purpose})
                  </div>
                  <div className="space-y-3">
                    {viewingProperty.purpose !== 'Venda' && (
                      <div className="space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-medium">Aluguel Base</span>
                          <span
                            className={`text-lg font-bold ${
                              viewingProperty.adjustedRentValue
                                ? 'text-text-muted line-through opacity-50'
                                : 'text-primary font-black'
                            }`}
                          >
                            R$ {viewingProperty.rentValue?.toLocaleString('pt-BR')}
                          </span>
                        </div>
                        {viewingProperty.adjustedRentValue && (
                          <div className="flex justify-between items-center p-2 bg-success/10 border border-success/20 rounded-xl">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-success">
                                Valor Reajustado
                              </span>
                              <div className="text-[0.6rem] bg-success/20 text-success px-2 py-0.5 rounded-full font-black uppercase">
                                Ativo
                              </div>
                            </div>
                            <span className="text-xl font-black text-success">
                              R$ {viewingProperty.adjustedRentValue.toLocaleString('pt-BR')}
                            </span>
                          </div>
                        )}
                        {viewingProperty.lastAdjustmentDate && (
                          <div className="text-[0.65rem] text-text-muted italic text-right mt-1">
                            Último reajuste em {formatDateBR(viewingProperty.lastAdjustmentDate)}
                          </div>
                        )}
                      </div>
                    )}
                    {viewingProperty.purpose !== 'Aluguel' && viewingProperty.saleValue && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Preço de Venda</span>
                        <span className="text-xl font-black text-primary">
                          R$ {viewingProperty.saleValue.toLocaleString('pt-BR')}
                        </span>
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
                    <div className="text-[0.65rem] font-bold text-text-muted uppercase tracking-widest mb-2">
                      Observações
                    </div>
                    <p className="text-sm text-text-soft leading-relaxed whitespace-pre-wrap">
                      {viewingProperty.observations}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-border gap-3">
              <button
                type="button"
                onClick={() => setViewingProperty(null)}
                className="px-6 py-2 bg-surface2 border border-border rounded-xl font-bold text-sm hover:opacity-80 transition-all"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewingProperty(null);
                  openEditModal(viewingProperty);
                }}
                className="px-6 py-2 bg-primary text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all flex items-center gap-2"
              >
                <Edit2 size={16} /> Editar Imóvel
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
