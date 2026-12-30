'use client';

import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Archive,
  ArchiveRestore,
  ExternalLink,
  Eye,
  Edit2,
  Trash2,
  UserCircle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { Owner } from '@/lib/types';
import { Modal, FormField } from './ui/Shared';
import {
  formatCpfCnpj,
  maskCpfCnpj,
  formatPhone,
  maskPhone,
  createTempId,
  compareCodes,
  normalizeOwnerBaseCode,
  getNextOwnerCode,
} from '@/lib/utils';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ownerSchema, OwnerFormData } from '@/lib/validations/owner';

export default function OwnersView({
  owners,
  onAdd,
  onUpdate,
  onDelete,
}: {
  owners: Owner[];
  onAdd: (owner: Owner) => void;
  onUpdate: (owner: Owner) => void;
  onDelete: (id: string) => void;
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOwner, setEditingOwner] = useState<Owner | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'code_asc' | 'code_desc' | 'name_asc' | 'name_desc'>(
    'code_asc'
  );
  const [showArchived, setShowArchived] = useState(false);
  const [viewingOwner, setViewingOwner] = useState<Owner | null>(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<OwnerFormData>({
    resolver: zodResolver(ownerSchema) as any,
    defaultValues: {
      commission: 10,
      isArchived: false,
      splitContractFee: false,
      isFreeFromContractFee: false,
      repassCharges: {
        condominio: false,
        iptu: false,
        agua: false,
        luz: false,
        internet: false,
        outros: false,
      },
    },
  });

  const filteredOwners = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const digits = searchTerm.replace(/\D/g, '');
    const list = owners.filter(o => {
      const matchesArchive = showArchived ? Boolean(o.isArchived) : !o.isArchived;
      if (!matchesArchive) return false;
      if (!term) return true;
      return (
        o.name.toLowerCase().includes(term) ||
        (o.code && o.code.toLowerCase().includes(term)) ||
        (o.cpfCnpj && (o.cpfCnpj.includes(term) || (digits && o.cpfCnpj.replace(/\D/g, '').includes(digits))))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'code_asc' || sortBy === 'code_desc') {
        const dir = sortBy === 'code_asc' ? 'asc' : 'desc';
        const cmp = compareCodes(a.code, b.code, dir);
        if (cmp !== 0) return cmp;
        return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
      }
      const nameCmp = a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
      return sortBy === 'name_asc' ? nameCmp : -nameCmp;
    });
  }, [owners, searchTerm, showArchived, sortBy]);

  const toggleColumnSort = (col: 'code' | 'name') => {
    setSortBy(prev => {
      if (col === 'code') return prev === 'code_asc' ? 'code_desc' : 'code_asc';
      return prev === 'name_asc' ? 'name_desc' : 'name_asc';
    });
  };

  const onSubmit = (data: OwnerFormData) => {
    const code = normalizeOwnerBaseCode(data.code) || getNextOwnerCode(owners);

    const ownerData: Owner = {
      ...data,
      email: data.email || '',
      id: editingOwner?.id || createTempId(),
      code,
    };

    if (editingOwner) {
      onUpdate(ownerData);
    } else {
      onAdd(ownerData);
    }
    closeModal();
  };

  const handleDelete = (id: string) => {
    onDelete(id);
    setShowConfirmDelete(null);
  };

  const openEditModal = (owner: Owner) => {
    setEditingOwner(owner);
    reset({
      id: owner.id,
      code: owner.code || '',
      name: owner.name,
      cpfCnpj: formatCpfCnpj(owner.cpfCnpj),
      phone: formatPhone(owner.phone),
      email: owner.email || '',
      commission: owner.commission,
      contractFee: owner.contractFee,
      bank: owner.bank || '',
      account: owner.account || '',
      pix: owner.pix || '',
      observations: owner.observations || '',
      externalLink: owner.externalLink || '',
      isArchived: owner.isArchived || false,
      splitContractFee: owner.splitContractFee || false,
      isFreeFromContractFee: owner.isFreeFromContractFee || false,
      repassCharges: {
        condominio: Boolean(owner.repassCharges?.condominio),
        iptu: Boolean(owner.repassCharges?.iptu),
        agua: Boolean(owner.repassCharges?.agua),
        luz: Boolean(owner.repassCharges?.luz),
        internet: Boolean(owner.repassCharges?.internet),
        outros: Boolean(owner.repassCharges?.outros),
      },
    });
    setIsModalOpen(true);
  };

  const openNewModal = () => {
    setEditingOwner(null);
    reset({
      code: getNextOwnerCode(owners),
      commission: 10,
      isArchived: false,
      splitContractFee: false,
      isFreeFromContractFee: false,
      repassCharges: {
        condominio: false,
        iptu: false,
        agua: false,
        luz: false,
        internet: false,
        outros: false,
      },
      pix: '',
      bank: '',
      account: '',
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingOwner(null);
    reset();
  };

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Proprietários</h1>
          <p className="text-sm text-text-muted">Cadastro e gestão de donos de imóveis</p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all"
        >
          <Plus size={18} /> Novo Proprietário
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-center">
        <div className="flex-1 flex items-center gap-2 bg-surface border border-border rounded-xl px-4 py-2.5 w-full">
          <Search size={18} className="text-text-muted" />
          <input
            type="text"
            placeholder="Buscar por nome, código ou CPF/CNPJ..."
            className="bg-transparent border-none text-sm w-full outline-none"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value as any)}
          aria-label="Ordenar proprietários"
          className="bg-surface border border-border rounded-xl px-4 py-2.5 text-xs font-bold outline-none cursor-pointer w-full sm:w-auto text-text focus:border-primary"
        >
          <option value="code_asc">Ordenar: Código (001 → 999)</option>
          <option value="code_desc">Ordenar: Código (999 → 001)</option>
          <option value="name_asc">Ordenar: Nome (A → Z)</option>
          <option value="name_desc">Ordenar: Nome (Z → A)</option>
        </select>
        <button
          type="button"
          onClick={() => setShowArchived(!showArchived)}
          className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all border w-full sm:w-auto ${
            showArchived
              ? 'bg-primary/10 border-primary text-primary'
              : 'bg-surface border-border text-text-muted hover:border-primary'
          }`}
        >
          <Archive size={16} /> {showArchived ? 'Ver Ativos' : 'Ver Arquivados'}
        </button>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar pt-1">
          <table className="w-full text-left border-separate border-spacing-0 min-w-[1000px]">
            <thead>
              <tr className="bg-surface2">
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  <button
                    type="button"
                    onClick={() => toggleColumnSort('code')}
                    className="inline-flex items-center gap-1 hover:text-primary transition-colors uppercase"
                  >
                    Cód.
                    {sortBy === 'code_asc' ? (
                      <ArrowUp size={13} className="text-primary" />
                    ) : sortBy === 'code_desc' ? (
                      <ArrowDown size={13} className="text-primary" />
                    ) : (
                      <ArrowUpDown size={13} className="opacity-50" />
                    )}
                  </button>
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  <button
                    type="button"
                    onClick={() => toggleColumnSort('name')}
                    className="inline-flex items-center gap-1 hover:text-primary transition-colors uppercase"
                  >
                    Nome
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
                  Contato
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Comissão
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Taxa Contrato
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Links
                </th>
                <th className="sticky right-0 px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted bg-surface2 z-20 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.1)]">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredOwners.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-text-muted">
                      <UserCircle size={32} className="opacity-30" />
                      <p className="text-sm font-semibold">
                        {searchTerm
                          ? 'Nenhum proprietário encontrado'
                          : showArchived
                          ? 'Nenhum proprietário arquivado'
                          : 'Nenhum proprietário cadastrado'}
                      </p>
                      {!searchTerm && !showArchived && (
                        <button
                          type="button"
                          onClick={openNewModal}
                          className="text-primary text-xs font-bold hover:underline mt-1"
                        >
                          Adicionar primeiro proprietário →
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              {filteredOwners.map(owner => (
                <tr key={owner.id} className="hover:bg-surface2 transition-colors group/row">
                  <td className="px-6 py-4 text-xs font-bold text-primary border-b border-border group-hover/row:bg-surface2 transition-colors">
                    {owner.code || '-'}
                  </td>
                  <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                    <div className="text-sm font-semibold">{owner.name}</div>
                    <div className="text-[0.7rem] text-text-muted">{owner.email}</div>
                  </td>
                  <td className="px-6 py-4 text-xs font-mono text-text-soft border-b border-border group-hover/row:bg-surface2 transition-colors">
                    {formatCpfCnpj(owner.cpfCnpj)}
                  </td>
                  <td className="px-6 py-4 text-sm border-b border-border group-hover/row:bg-surface2 transition-colors">
                    {formatPhone(owner.phone)}
                  </td>
                  <td className="px-6 py-4 text-xs font-mono text-primary font-bold border-b border-border group-hover/row:bg-surface2 transition-colors">
                    {owner.commission}%
                  </td>
                  <td className="px-6 py-4 text-xs font-mono text-text-soft border-b border-border group-hover/row:bg-surface2 transition-colors">
                    {owner.isFreeFromContractFee
                      ? 'Isento'
                      : owner.contractFee
                      ? `${owner.contractFee}%`
                      : '-'}
                  </td>
                  <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                    {owner.externalLink && (
                      <a
                        href={owner.externalLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-primary hover:underline text-xs"
                      >
                        <ExternalLink size={14} /> Documentos
                      </a>
                    )}
                  </td>
                  <td className="sticky right-0 px-6 py-4 bg-surface z-10 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.05)] group-hover/row:bg-surface2 transition-colors">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingOwner(owner)}
                        className="p-1.5 bg-surface2 border border-border rounded-lg text-text-muted hover:text-primary hover:border-primary transition-all"
                        title="Visualizar"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(owner)}
                        className="p-1.5 bg-surface2 border border-border rounded-lg text-text-muted hover:text-primary hover:border-primary transition-all"
                        title="Editar"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdate({ ...owner, isArchived: !owner.isArchived })}
                        className={`p-1.5 border rounded-lg transition-all ${
                          owner.isArchived
                            ? 'bg-success/10 border-success/20 text-success hover:bg-success/20'
                            : 'bg-warning/10 border-warning/20 text-warning hover:bg-warning/20'
                        }`}
                        title={owner.isArchived ? 'Desarquivar' : 'Arquivar'}
                      >
                        {owner.isArchived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowConfirmDelete(owner.id)}
                        className="p-1.5 bg-danger/10 border border-danger/20 rounded-lg text-danger hover:bg-danger/20 transition-all"
                        title="Excluir"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showConfirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <p className="text-sm font-semibold mb-5 text-center">
              Tem certeza que deseja excluir este proprietário?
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
          title={editingOwner ? 'Editar Proprietário' : 'Novo Proprietário'}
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
                type="submit"
                form="owner-form"
                disabled={isSubmitting}
                className="px-8 py-2.5 bg-primary text-white rounded-xl font-bold text-sm shadow-md shadow-primary/20 hover:shadow-primary/40 transition-all"
              >
                {isSubmitting ? 'Salvando...' : 'Salvar Proprietário'}
              </button>
            </div>
          }
        >
          <form id="owner-form" onSubmit={handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                label="Código (Opcional)"
                placeholder="EX: PROP-001"
                error={errors.code?.message}
                {...register('code')}
              />
              <FormField
                label="Nome Completo *"
                placeholder="Ex: Maria Silva"
                error={errors.name?.message}
                {...register('name')}
              />
              <FormField
                label="CPF / CNPJ *"
                placeholder="000.000.000-00 ou 00.000.000/0000-00"
                error={errors.cpfCnpj?.message}
                {...register('cpfCnpj', { onChange: maskCpfCnpj })}
              />
              <FormField
                label="Telefone *"
                placeholder="(00) 00000-0000"
                error={errors.phone?.message}
                {...register('phone', { onChange: maskPhone })}
              />
              <FormField
                label="E-mail"
                type="email"
                error={errors.email?.message}
                {...register('email')}
              />
              <FormField
                label="Chave PIX"
                placeholder="CPF, E-mail, Telefone ou Aleatória"
                error={errors.pix?.message}
                {...register('pix')}
              />
              <FormField
                label="Comissão (%) *"
                type="number"
                error={errors.commission?.message}
                {...register('commission')}
              />
              <FormField
                label="Taxa de Contrato (%)"
                type="number"
                error={errors.contractFee?.message}
                {...register('contractFee')}
              />
              <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center gap-3 p-4 bg-surface2 border border-border rounded-xl cursor-pointer hover:border-primary/40 transition-all">
                  <input
                    type="checkbox"
                    {...register('isFreeFromContractFee')}
                    className="w-5 h-5 accent-primary cursor-pointer"
                  />
                  <div className="text-sm font-bold">Isento de Taxa de Contrato</div>
                </label>
                <label className="flex items-center gap-3 p-4 bg-surface2 border border-border rounded-xl cursor-pointer hover:border-primary/40 transition-all">
                  <input
                    type="checkbox"
                    {...register('splitContractFee')}
                    className="w-5 h-5 accent-primary cursor-pointer"
                  />
                  <div className="text-sm font-bold">Parcelar Taxa de Contrato (2x)</div>
                </label>
              </div>

              <div className="md:col-span-2 p-4 bg-surface2 border border-border rounded-2xl space-y-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-primary">
                    Encargos Recebidos pelo Proprietário no Pagamento
                  </div>
                  <p className="text-[0.7rem] text-text-muted mt-0.5 leading-relaxed">
                    Marque os encargos que este proprietário recebe diretamente no repasse quando cobrados do inquilino. Os encargos não marcados serão retidos/descontados pela corretora para pagamento das contas correspondentes.
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      ['condominio', 'Condomínio'],
                      ['iptu', 'IPTU'],
                      ['agua', 'Água'],
                      ['luz', 'Luz'],
                      ['internet', 'Internet'],
                      ['outros', 'Outros'],
                    ] as const
                  ).map(([fieldKey, fieldLabel]) => (
                    <label
                      key={fieldKey}
                      className="flex items-center gap-2.5 px-3 py-2.5 bg-surface border border-border rounded-xl cursor-pointer hover:border-primary/50 transition-all"
                    >
                      <input
                        type="checkbox"
                        {...register(`repassCharges.${fieldKey}`)}
                        className="w-4 h-4 accent-primary cursor-pointer"
                      />
                      <span className="text-xs font-bold text-text">{fieldLabel}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="md:col-span-2">
                <FormField
                  label="Link Externo (Pasta Docs)"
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
          </form>
        </Modal>
      )}

      {viewingOwner && (
        <Modal title="Detalhes do Proprietário" onClose={() => setViewingOwner(null)}>
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-primary/10 text-primary rounded-xl flex items-center justify-center font-bold text-xl uppercase shadow-inner border border-primary/20">
                {viewingOwner.name.charAt(0)}
              </div>
              <div>
                <h3 className="text-lg font-bold text-text">{viewingOwner.name}</h3>
                <p className="text-xs text-text-muted">
                  {viewingOwner.code || 'Sem Código'} •{' '}
                  {viewingOwner.isArchived ? 'Arquivado' : 'Ativo'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-surface2 border border-border rounded-xl space-y-3">
                <div className="text-xs font-bold text-text-muted uppercase tracking-wider border-b border-border/50 pb-2 mb-2">
                  Contato e Documentos
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">CPF/CNPJ:</span>{' '}
                  <span className="font-mono">{formatCpfCnpj(viewingOwner.cpfCnpj)}</span>
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">E-mail:</span> {viewingOwner.email || '-'}
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">Telefone:</span>{' '}
                  {formatPhone(viewingOwner.phone)}
                </div>
              </div>

              <div className="p-4 bg-surface2 border border-border rounded-xl space-y-3">
                <div className="text-xs font-bold text-text-muted uppercase tracking-wider border-b border-border/50 pb-2 mb-2">
                  Comissões e Bancário
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">Comissão Mensal:</span>{' '}
                  <strong className="text-primary">{viewingOwner.commission}%</strong>
                </div>
                <div className="text-sm">
                  <span className="text-text-muted">Taxa de Contrato:</span>{' '}
                  <strong className="text-primary">
                    {viewingOwner.isFreeFromContractFee || !viewingOwner.contractFee
                      ? 'Isento'
                      : `${viewingOwner.contractFee}%`}
                  </strong>
                </div>
                {!viewingOwner.isFreeFromContractFee && viewingOwner.splitContractFee && (
                  <div className="text-[0.65rem] text-primary/80 italic font-bold">
                    - Parcelamento em 2x ativado
                  </div>
                )}
                <div className="text-sm">
                  <span className="text-text-muted">PIX:</span> {viewingOwner.pix || '-'}
                </div>
                <div className="pt-2 border-t border-border/50">
                  <div className="text-[0.68rem] font-bold uppercase text-text-muted mb-1.5">
                    Encargos Repassados ao Proprietário:
                  </div>
                  {viewingOwner.repassCharges &&
                  Object.values(viewingOwner.repassCharges).some(Boolean) ? (
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['condominio', 'Condomínio'],
                          ['iptu', 'IPTU'],
                          ['agua', 'Água'],
                          ['luz', 'Luz'],
                          ['internet', 'Internet'],
                          ['outros', 'Outros'],
                        ] as const
                      )
                        .filter(([k]) => viewingOwner.repassCharges?.[k])
                        .map(([k, lbl]) => (
                          <span
                            key={k}
                            className="px-2 py-0.5 rounded-full bg-primary/15 border border-primary/30 text-primary text-[0.65rem] font-bold"
                          >
                            {lbl}
                          </span>
                        ))}
                    </div>
                  ) : (
                    <span className="text-xs text-text-muted">
                      Apenas aluguel (encargos retidos pela corretora)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {viewingOwner.observations && (
              <div className="p-4 bg-surface2 border border-border rounded-xl">
                <div className="text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
                  Observações
                </div>
                <p className="text-sm text-text-soft whitespace-pre-wrap">
                  {viewingOwner.observations}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-border">
              {viewingOwner.externalLink && (
                <a
                  href={viewingOwner.externalLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-primary font-bold text-sm hover:border-primary transition-all flex items-center gap-2"
                >
                  <ExternalLink size={16} /> Abrir Pasta
                </a>
              )}
              <button
                type="button"
                onClick={() => setViewingOwner(null)}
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
