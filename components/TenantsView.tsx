'use client';

import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Users,
  Eye,
  Edit2,
  Trash2,
  XCircle,
  ExternalLink,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { addMonths, format, parseISO } from 'date-fns';
import { Tenant, Property, Owner } from '@/lib/types';
import { Modal, FormField } from './ui/Shared';
import { calculateFinancials } from '@/lib/financialUtils';
import {
  formatCpfCnpj,
  maskCpfCnpj,
  formatPhone,
  maskPhone,
  formatDateBR,
  compareCodes,
  extractPortfolioCode,
  normalizeOwnerBaseCode,
} from '@/lib/utils';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { tenantSchema, TenantFormData } from '@/lib/validations/tenant';

export default function TenantsView({
  tenants,
  properties,
  owners,
  onAdd,
  onUpdate,
  onDelete,
}: {
  tenants: Tenant[];
  properties: Property[];
  owners: Owner[];
  onAdd: (tenant: Tenant) => void;
  onUpdate: (tenant: Tenant) => void;
  onDelete: (id: string) => void;
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | 'Ativo' | 'Inativo'>('Todos');
  const [sortBy, setSortBy] = useState<
    'owner_code_asc' | 'owner_code_desc' | 'name_asc' | 'name_desc'
  >('owner_code_asc');
  const [showFinancials, setShowFinancials] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState<string | null>(null);
  const [viewingTenant, setViewingTenant] = useState<Tenant | null>(null);

  const defaultValues = {
    status: 'Ativo' as 'Ativo' | 'Inativo',
    maritalStatus: '',
    guaranteeType: '' as 'Fiador' | 'Caução' | 'Seguro Fiança' | '',
    guarantorName: '',
    guarantorPhone: '',
    guaranteeValue: 0,
  };

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TenantFormData>({
    resolver: zodResolver(tenantSchema) as any,
    defaultValues,
  });

  const watchGuaranteeType = watch('guaranteeType');
  const formStartDate = watch('startDate');
  const formEndDate = watch('endDate');

  React.useEffect(() => {
    if (formStartDate && !formEndDate) {
      const start = parseISO(formStartDate);
      if (!isNaN(start.getTime())) {
        const end = addMonths(start, 30);
        setValue('endDate', format(end, 'yyyy-MM-dd'));
      }
    }
  }, [formStartDate, formEndDate, setValue]);

  const propertyMap = useMemo(() => new Map(properties.map(p => [p.id, p])), [properties]);
  const ownerMap = useMemo(() => new Map(owners.map(o => [o.id, o])), [owners]);

  const getTenantOwnerInfo = (t: Tenant) => {
    const prop = t.propertyId ? propertyMap.get(t.propertyId) : undefined;
    const owner = prop ? ownerMap.get(prop.ownerId) : undefined;
    const propCode = prop?.code?.trim() || extractPortfolioCode(prop?.observations);
    const ownerBaseCode = normalizeOwnerBaseCode(owner?.code);
    const displayCode = propCode || ownerBaseCode;
    return { prop, owner, ownerCode: displayCode, ownerBaseCode, propCode };
  };

  const filteredTenants = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const digits = searchTerm.replace(/\D/g, '');
    const list = tenants.filter(t => {
      const matchesStatus = statusFilter === 'Todos' || t.status === statusFilter;
      if (!matchesStatus) return false;
      if (!term) return true;
      const prop = t.propertyId ? propertyMap.get(t.propertyId) : undefined;
      const owner = prop ? ownerMap.get(prop.ownerId) : undefined;
      const ownerCode = (owner?.code || '').toLowerCase();
      const propCode = (
        prop?.code?.trim() ||
        extractPortfolioCode(prop?.observations) ||
        ''
      ).toLowerCase();
      const ownerName = (owner?.name || '').toLowerCase();
      return (
        t.name.toLowerCase().includes(term) ||
        t.cpf.includes(term) ||
        (digits && t.cpf.replace(/\D/g, '').includes(digits)) ||
        (prop && prop.address.toLowerCase().includes(term)) ||
        ownerCode.includes(term) ||
        propCode.includes(term) ||
        ownerName.includes(term)
      );
    });

    return [...list].sort((a, b) => {
      const propA = a.propertyId ? propertyMap.get(a.propertyId) : undefined;
      const propB = b.propertyId ? propertyMap.get(b.propertyId) : undefined;
      const ownerA = propA ? ownerMap.get(propA.ownerId) : undefined;
      const ownerB = propB ? ownerMap.get(propB.ownerId) : undefined;
      const codeA =
        propA?.code?.trim() ||
        extractPortfolioCode(propA?.observations) ||
        normalizeOwnerBaseCode(ownerA?.code);
      const codeB =
        propB?.code?.trim() ||
        extractPortfolioCode(propB?.observations) ||
        normalizeOwnerBaseCode(ownerB?.code);

      if (sortBy === 'owner_code_asc' || sortBy === 'owner_code_desc') {
        const dir = sortBy === 'owner_code_asc' ? 'asc' : 'desc';
        const cmp = compareCodes(codeA, codeB, dir);
        if (cmp !== 0) return cmp;
        return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
      }
      const nameCmp = a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
      return sortBy === 'name_asc' ? nameCmp : -nameCmp;
    });
  }, [tenants, searchTerm, statusFilter, sortBy, propertyMap, ownerMap]);

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingTenant(null);
    reset();
  };

  const openEditModal = (tenant: Tenant) => {
    setEditingTenant(tenant);
    reset({
      id: tenant.id,
      name: tenant.name,
      cpf: formatCpfCnpj(tenant.cpf),
      rg: tenant.rg || '',
      phone: formatPhone(tenant.phone),
      email: tenant.email || '',
      profession: tenant.profession || '',
      income: tenant.income || 0,
      maritalStatus: tenant.maritalStatus || '',
      externalLink: tenant.externalLink || '',
      observations: tenant.observations || '',
      propertyId: tenant.propertyId || '',
      status: tenant.status,
      startDate: tenant.startDate || '',
      endDate: tenant.endDate || '',
      guaranteeType: tenant.guaranteeType || '',
      guarantorName: tenant.guarantorName || '',
      guarantorPhone: formatPhone(tenant.guarantorPhone || ''),
      guaranteeValue: tenant.guaranteeValue || 0,
      isFreeFromContractFee: tenant.isFreeFromContractFee || false,
    });
    setIsModalOpen(true);
  };

  const openNewModal = () => {
    setEditingTenant(null);
    reset({
      ...defaultValues,
      income: 0,
      isFreeFromContractFee: false,
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (data: TenantFormData) => {
    const tenantData: any = {
      ...data,
      email: data.email || '',
      id: editingTenant?.id || Math.random().toString(36).slice(2, 11),
      propertyId: data.propertyId || null,
      startDate: data.startDate || null,
      endDate: data.endDate || null,
      guaranteeType: data.guaranteeType || null,
    };

    if (editingTenant) {
      onUpdate(tenantData);
    } else {
      onAdd(tenantData);
    }
    closeModal();
  };

  const getFinancialSummary = (tenant: Tenant) => {
    if (!tenant.startDate) return null;
    return calculateFinancials(tenant, properties, owners);
  };

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inquilinos</h1>
          <p className="text-sm text-text-muted">Cadastro e gestão de locatários</p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all"
        >
          <Plus size={18} /> Novo Inquilino
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-3 items-center">
        <div className="flex-1 flex items-center gap-2 bg-surface border border-border rounded-xl px-4 py-2.5 w-full">
          <Search size={18} className="text-text-muted" />
          <input
            type="text"
            placeholder="Buscar por inquilino, código/nome do proprietário, CPF ou imóvel..."
            className="bg-transparent border-none text-sm w-full outline-none"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value as any)}
          aria-label="Ordenar inquilinos"
          className="bg-surface border border-border rounded-xl px-4 py-2.5 text-xs font-bold outline-none cursor-pointer w-full lg:w-auto text-text focus:border-primary"
        >
          <option value="owner_code_asc">Ordenar: Cód. Proprietário (001 → 999)</option>
          <option value="owner_code_desc">Ordenar: Cód. Proprietário (999 → 001)</option>
          <option value="name_asc">Ordenar: Nome do Inquilino (A → Z)</option>
          <option value="name_desc">Ordenar: Nome do Inquilino (Z → A)</option>
        </select>
        <div className="flex bg-surface2 border border-border rounded-xl p-1 w-full lg:w-auto justify-center">
          {(['Todos', 'Ativo', 'Inativo'] as const).map(status => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                statusFilter === status
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-separate border-spacing-0 min-w-[1080px]">
            <thead>
              <tr className="bg-surface2 border-b border-border">
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  <button
                    type="button"
                    onClick={() =>
                      setSortBy(prev =>
                        prev === 'owner_code_asc' ? 'owner_code_desc' : 'owner_code_asc'
                      )
                    }
                    className="inline-flex items-center gap-1 hover:text-primary transition-colors uppercase"
                  >
                    Cód. Prop.
                    {sortBy === 'owner_code_asc' ? (
                      <ArrowUp size={13} className="text-primary" />
                    ) : sortBy === 'owner_code_desc' ? (
                      <ArrowDown size={13} className="text-primary" />
                    ) : (
                      <ArrowUpDown size={13} className="opacity-50" />
                    )}
                  </button>
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  <button
                    type="button"
                    onClick={() =>
                      setSortBy(prev => (prev === 'name_asc' ? 'name_desc' : 'name_asc'))
                    }
                    className="inline-flex items-center gap-1 hover:text-primary transition-colors uppercase"
                  >
                    Nome do Inquilino
                    {sortBy === 'name_asc' ? (
                      <ArrowUp size={13} className="text-primary" />
                    ) : sortBy === 'name_desc' ? (
                      <ArrowDown size={13} className="text-primary" />
                    ) : (
                      <ArrowUpDown size={13} className="opacity-50" />
                    )}
                  </button>
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  CPF/CNPJ
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Imóvel
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Início Contrato
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Contato
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Status
                </th>
                <th className="sticky right-0 px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted bg-surface2 z-20 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.1)]">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredTenants.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-text-muted">
                      <Users size={32} className="opacity-30" />
                      <p className="text-sm font-semibold">
                        {searchTerm
                          ? 'Nenhum inquilino encontrado'
                          : 'Nenhum inquilino cadastrado'}
                      </p>
                      {!searchTerm && (
                        <button
                          type="button"
                          onClick={openNewModal}
                          className="text-primary text-xs font-bold hover:underline mt-1"
                        >
                          Adicionar primeiro inquilino →
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              {filteredTenants.map(tenant => {
                const { prop, owner, ownerCode, ownerBaseCode } = getTenantOwnerInfo(tenant);
                return (
                  <tr key={tenant.id} className="hover:bg-surface2 transition-colors group/row">
                    <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                      <div className="flex flex-col gap-0.5">
                        <span className="inline-flex w-fit px-2 py-0.5 rounded-md bg-primary/10 border border-primary/25 text-primary text-xs font-mono font-bold">
                          {ownerCode || '-'}
                        </span>
                        {owner && (
                          <span
                            className="text-[0.65rem] text-text-muted truncate max-w-[155px]"
                            title={owner.name}
                          >
                            {ownerBaseCode ? `[${ownerBaseCode}] ` : ''}
                            {owner.name}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                      <div className="text-sm font-semibold">{tenant.name}</div>
                      <div className="text-[0.7rem] text-text-muted">{tenant.email}</div>
                    </td>
                    <td className="px-6 py-4 text-xs font-mono text-text-soft border-b border-border group-hover/row:bg-surface2 transition-colors">
                      {formatCpfCnpj(tenant.cpf)}
                    </td>
                    <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                      <div className="text-xs font-bold truncate max-w-[160px]">
                        {prop?.address || '-'}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs font-mono border-b border-border group-hover/row:bg-surface2 transition-colors">
                      {formatDateBR(tenant.startDate)}
                    </td>
                    <td className="px-6 py-4 text-sm border-b border-border group-hover/row:bg-surface2 transition-colors">
                      {formatPhone(tenant.phone)}
                    </td>
                    <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                      <span
                        className={`px-2 py-1 rounded-full text-[0.6rem] font-bold uppercase tracking-wider ${
                          tenant.status === 'Ativo'
                            ? 'bg-success/20 text-success border border-success/30'
                            : 'bg-text-muted/20 text-text-muted border border-text-muted/30'
                        }`}
                      >
                        {tenant.status}
                      </span>
                    </td>
                    <td className="sticky right-0 px-6 py-4 bg-surface z-10 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.05)] group-hover/row:bg-surface2 transition-colors">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setViewingTenant(tenant)}
                          className="p-1.5 bg-surface2 border border-border rounded-lg text-text-muted hover:text-primary hover:border-primary transition-all"
                          title="Visualizar"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(tenant)}
                          className="p-1.5 bg-surface2 border border-border rounded-lg text-text-muted hover:text-primary hover:border-primary transition-all"
                          title="Editar"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowConfirmDelete(tenant.id)}
                          className="p-1.5 bg-danger/10 border border-danger/20 rounded-lg text-danger hover:bg-danger/20 transition-all"
                          title="Excluir"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showConfirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <p className="text-sm font-semibold mb-5">Deseja realmente excluir este inquilino?</p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setShowConfirmDelete(null)}
                className="px-4 py-2 bg-surface2 border border-border rounded-xl text-sm font-bold hover:border-primary transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(showConfirmDelete);
                  setShowConfirmDelete(null);
                }}
                className="px-4 py-2 bg-danger text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <Modal
          title={editingTenant ? 'Editar Inquilino' : 'Novo Inquilino'}
          onClose={closeModal}
          footer={
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={closeModal}
                className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-text-soft font-bold text-sm hover:border-primary/50 transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSubmit(onSubmit)}
                disabled={isSubmitting}
                className="px-8 py-2.5 bg-primary text-white rounded-xl font-bold text-sm shadow-md shadow-primary/20 hover:shadow-primary/40 transition-all"
              >
                {isSubmitting ? 'Salvando...' : 'Salvar Inquilino'}
              </button>
            </div>
          }
        >
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                label="Nome Completo *"
                placeholder="Ex: Carlos Santos"
                error={errors.name?.message}
                {...register('name')}
              />
              <FormField
                label="CPF / CNPJ *"
                placeholder="000.000.000-00 ou 00.000.000/0000-00"
                error={errors.cpf?.message}
                {...register('cpf', { onChange: maskCpfCnpj })}
              />
              <FormField label="RG" error={errors.rg?.message} {...register('rg')} />
              <FormField
                label="Telefone *"
                placeholder="(53) 99999-9999"
                error={errors.phone?.message}
                {...register('phone', { onChange: maskPhone })}
              />
              <FormField
                label="E-mail"
                type="email"
                placeholder="carlos@email.com"
                error={errors.email?.message}
                {...register('email')}
              />
              <FormField
                label="Profissão"
                error={errors.profession?.message}
                {...register('profession')}
              />
              <FormField
                label="Renda Mensal"
                type="number"
                error={errors.income?.message}
                {...register('income')}
              />

              <div className="flex flex-col gap-1.5 h-full">
                <label className="text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Estado Civil
                </label>
                <select
                  className="w-full h-[46px] p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary transition-all appearance-none"
                  {...register('maritalStatus')}
                >
                  <option value="">Selecione...</option>
                  <option value="Solteiro(a)">Solteiro(a)</option>
                  <option value="Casado(a)">Casado(a)</option>
                  <option value="Divorciado(a)">Divorciado(a)</option>
                  <option value="Viúvo(a)">Viúvo(a)</option>
                  <option value="Separado(a)">Separado(a)</option>
                  <option value="União Estável">União Estável</option>
                </select>
                {errors.maritalStatus?.message && (
                  <span className="text-[0.65rem] text-danger ml-1">
                    {errors.maritalStatus.message}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Forma de Garantia
                </label>
                <select
                  className="w-full h-[46px] p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary transition-all appearance-none"
                  {...register('guaranteeType')}
                >
                  <option value="">Nenhuma</option>
                  <option value="Fiador">Fiador</option>
                  <option value="Caução">Caução</option>
                  <option value="Seguro Fiança">Seguro Fiança</option>
                </select>
              </div>

              {watchGuaranteeType === 'Fiador' && (
                <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-primary/5 border border-primary/10 rounded-2xl">
                  <div className="md:col-span-2 text-[0.65rem] font-black text-primary uppercase tracking-widest mb-1">
                    Dados do Fiador
                  </div>
                  <FormField
                    label="Nome do Fiador"
                    placeholder="Ex: João da Silva"
                    error={errors.guarantorName?.message}
                    {...register('guarantorName')}
                  />
                  <FormField
                    label="Telefone do Fiador"
                    placeholder="(00) 00000-0000"
                    error={errors.guarantorPhone?.message}
                    {...register('guarantorPhone', { onChange: maskPhone })}
                  />
                </div>
              )}

              {watchGuaranteeType === 'Caução' && (
                <div className="md:col-span-2 p-4 bg-primary/5 border border-primary/10 rounded-2xl">
                  <div className="text-[0.65rem] font-black text-primary uppercase tracking-widest mb-2">
                    Detalhes da Caução
                  </div>
                  <FormField
                    label="Valor da Caução (R$)"
                    type="number"
                    error={errors.guaranteeValue?.message}
                    {...register('guaranteeValue')}
                  />
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Imóvel Vinculado
                </label>
                <select
                  {...register('propertyId')}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
                >
                  <option value="">Nenhum imóvel</option>
                  {properties
                    .filter(
                      p =>
                        (p.purpose === 'Aluguel' || p.purpose === 'Aluguel e Venda') &&
                        (p.status === 'Disponível' || p.id === editingTenant?.propertyId)
                    )
                    .map(p => (
                      <option key={p.id} value={p.id}>
                        {p.address}
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Status
                </label>
                <select
                  {...register('status')}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
                >
                  <option value="Ativo">Ativo</option>
                  <option value="Inativo">Inativo</option>
                </select>
              </div>

              <FormField
                label="Início do Contrato"
                type="date"
                error={errors.startDate?.message}
                {...register('startDate')}
              />
              <FormField
                label="Fim do Contrato"
                type="date"
                error={errors.endDate?.message}
                {...register('endDate')}
              />

              <div className="md:col-span-2 flex items-center gap-2 px-1 py-1">
                <input
                  type="checkbox"
                  id="isFreeFromContractFee"
                  {...register('isFreeFromContractFee')}
                  className="w-4 h-4 rounded border-border accent-primary cursor-pointer"
                />
                <label
                  htmlFor="isFreeFromContractFee"
                  className="text-[0.72rem] font-bold text-text-soft uppercase tracking-wider cursor-pointer"
                >
                  Isento de Taxa de Contrato
                </label>
              </div>

              <div className="md:col-span-2">
                <FormField
                  label="Link Externo (Drive, Doc, etc.)"
                  placeholder="https://..."
                  error={errors.externalLink?.message}
                  {...register('externalLink')}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider mb-2">
                  Observações
                </label>
                <textarea
                  {...register('observations')}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm min-h-[80px] outline-none focus:border-primary"
                />
              </div>
            </div>

            {editingTenant?.startDate && (
              <div className="mt-6 p-4 bg-surface2 border border-border rounded-xl">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-bold uppercase tracking-wider">
                    Resumo Financeiro do Contrato
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowFinancials(!showFinancials)}
                    className="text-xs text-primary font-bold hover:underline"
                  >
                    {showFinancials ? 'Ocultar' : 'Ver Detalhes'}
                  </button>
                </div>
                {showFinancials &&
                  (() => {
                    const summary = getFinancialSummary(editingTenant);
                    if (!summary)
                      return (
                        <p className="text-xs text-text-muted">
                          Dados insuficientes para cálculo.
                        </p>
                      );
                    return (
                      <div className="space-y-3 text-xs">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="p-3 bg-surface border border-border rounded-lg">
                            <div className="text-text-muted mb-1">
                              Aluguel Proporcional (1º Mês)
                            </div>
                            <div className="font-bold text-primary">
                              R${' '}
                              {summary.propRent.toLocaleString('pt-BR', {
                                minimumFractionDigits: 2,
                              })}
                            </div>
                          </div>
                          <div className="p-3 bg-surface border border-border rounded-lg">
                            <div className="text-text-muted mb-1">Taxa de Contrato</div>
                            <div className="font-bold text-danger">
                              R${' '}
                              {summary.contractFeeTotal.toLocaleString('pt-BR', {
                                minimumFractionDigits: 2,
                              })}
                            </div>
                          </div>
                        </div>
                        <div className="border-t border-border pt-3 space-y-1">
                          <div className="text-[0.65rem] font-bold uppercase text-text-muted">
                            1º Mês
                          </div>
                          <div className="flex justify-between">
                            <span>Repasse Proprietário:</span>
                            <span className="font-bold">
                              R${' '}
                              {summary.firstMonthOwner.toLocaleString('pt-BR', {
                                minimumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Taxa Agência:</span>
                            <span className="font-bold">
                              R${' '}
                              {summary.firstMonthAgency.toLocaleString('pt-BR', {
                                minimumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
              </div>
            )}

            {editingTenant?.status === 'Ativo' && (
              <div className="flex justify-start items-center mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setValue('status', 'Inativo');
                    setValue('endDate', new Date().toISOString().split('T')[0]);
                  }}
                  className="px-4 py-2 bg-danger/10 text-danger border border-danger/20 rounded-xl font-bold text-xs hover:bg-danger/20 transition-all flex items-center gap-2"
                >
                  <XCircle size={14} /> Finalizar Contrato
                </button>
              </div>
            )}
          </form>
        </Modal>
      )}

      {viewingTenant && (
        <Modal title="Detalhes do Inquilino" onClose={() => setViewingTenant(null)}>
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-primary/10 text-primary rounded-xl flex items-center justify-center font-bold text-xl uppercase shadow-inner border border-primary/20">
                {viewingTenant.name.charAt(0)}
              </div>
              <div>
                <h3 className="text-lg font-bold text-text">{viewingTenant.name}</h3>
                <p className="text-xs text-text-muted">
                  <span
                    className={`inline-block w-2 h-2 rounded-full mr-1.5 ${
                      viewingTenant.status === 'Ativo' ? 'bg-success' : 'bg-text-muted'
                    }`}
                  />
                  {viewingTenant.status}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-surface2 border border-border rounded-xl space-y-3">
                <div className="text-xs font-bold text-text-muted uppercase tracking-wider border-b border-border/50 pb-2 mb-2">
                  Contato e Pessoais
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">CPF/CNPJ:</span>{' '}
                  <span className="font-mono">{formatCpfCnpj(viewingTenant.cpf)}</span>
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">RG:</span>{' '}
                  <span className="font-mono">{viewingTenant.rg || '-'}</span>
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">E-mail:</span> {viewingTenant.email || '-'}
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">Telefone:</span>{' '}
                  {formatPhone(viewingTenant.phone)}
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">Profissão:</span>{' '}
                  {viewingTenant.profession || '-'}
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">Renda Mensal:</span>{' '}
                  {viewingTenant.income
                    ? `R$ ${Number(viewingTenant.income).toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                      })}`
                    : '-'}
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">Estado Civil:</span>{' '}
                  {viewingTenant.maritalStatus || '-'}
                </div>
              </div>

              <div className="p-4 bg-surface2 border border-border rounded-xl space-y-3">
                <div className="text-xs font-bold text-text-muted uppercase tracking-wider border-b border-border/50 pb-2 mb-2">
                  Garantia e Status
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">Forma de Garantia:</span>{' '}
                  <span className="font-bold text-primary">
                    {viewingTenant.guaranteeType || 'Nenhuma'}
                  </span>
                </div>

                {viewingTenant.guaranteeType === 'Fiador' && (
                  <div className="p-2 bg-primary/5 rounded-lg border border-primary/10 space-y-1">
                    <div className="text-[0.65rem] font-bold text-primary uppercase">
                      Dados do Fiador
                    </div>
                    <div className="text-sm font-semibold">
                      {viewingTenant.guarantorName || 'N/A'}
                    </div>
                    <div className="text-xs text-text-muted">
                      {formatPhone(viewingTenant.guarantorPhone || '')}
                    </div>
                  </div>
                )}

                {viewingTenant.guaranteeType === 'Caução' && (
                  <div className="p-2 bg-primary/5 rounded-lg border border-primary/10">
                    <div className="text-[0.65rem] font-bold text-primary uppercase">
                      Valor da Caução
                    </div>
                    <div className="text-md font-black text-primary">
                      R${' '}
                      {Number(viewingTenant.guaranteeValue || 0).toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                      })}
                    </div>
                  </div>
                )}

                <div className="text-sm flex items-center gap-2">
                  <span className="text-text-muted">Situação:</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[0.6rem] font-bold uppercase ${
                      viewingTenant.status === 'Ativo'
                        ? 'bg-success/20 text-success'
                        : 'bg-text-muted/20 text-text-muted'
                    }`}
                  >
                    {viewingTenant.status}
                  </span>
                </div>
                <div className="text-sm mt-3">
                  <span className="text-text-muted">Imóvel:</span>{' '}
                  {(viewingTenant.propertyId &&
                    propertyMap.get(viewingTenant.propertyId)?.address) ||
                    '-'}
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">Início:</span>{' '}
                  {formatDateBR(viewingTenant.startDate)}
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">Fim:</span>{' '}
                  {formatDateBR(viewingTenant.endDate)}
                </div>
                {viewingTenant.isFreeFromContractFee && (
                  <div className="text-[0.65rem] font-bold text-danger bg-danger/10 border border-danger/20 px-2 py-1 rounded-md inline-block mt-2 uppercase tracking-wider">
                    Isento de Taxa de Contrato
                  </div>
                )}
              </div>
            </div>

            {viewingTenant.observations && (
              <div className="p-4 bg-surface2 border border-border rounded-xl">
                <div className="text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
                  Observações
                </div>
                <p className="text-sm text-text-soft whitespace-pre-wrap">
                  {viewingTenant.observations}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-border">
              {viewingTenant.externalLink && (
                <a
                  href={viewingTenant.externalLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-primary font-bold text-sm hover:border-primary transition-all flex items-center gap-2"
                >
                  <ExternalLink size={16} /> Abrir Pasta
                </a>
              )}
              <button
                type="button"
                onClick={() => setViewingTenant(null)}
                className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-text-soft font-bold text-sm hover:border-primary transition-all"
              >
                Fechar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
