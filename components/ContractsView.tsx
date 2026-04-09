'use client';

import React, { useState } from 'react';
import { Plus, Search, Edit2, Trash2, FileText } from 'lucide-react';
import { addMonths, format, parseISO } from 'date-fns';
import { Contract, Property, Tenant, Owner } from '@/lib/types';
import { Modal, FormField, StatusBadge } from './ui/Shared';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { contractSchema, ContractFormData } from '@/lib/validations/contract';

export default function ContractsView({
  contracts,
  owners,
  tenants,
  properties,
  onAdd,
  onUpdate,
  onDelete,
  onEndContract,
}: {
  contracts: Contract[];
  owners: Owner[];
  tenants: Tenant[];
  properties: Property[];
  onAdd: (contract: Contract) => void;
  onUpdate: (contract: Contract) => void;
  onDelete: (id: string) => void;
  onEndContract: (contractId: string, endDate: string, reason: string) => void;
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showConfirmDelete, setShowConfirmDelete] = useState<string | null>(null);

  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = useForm<ContractFormData>({
    resolver: zodResolver(contractSchema) as any,
    defaultValues: {
      status: 'Ativo',
      monthlyValue: 0,
      dueDay: 10,
    }
  });

  const formStartDate = watch('startDate');
  const formEndDate = watch('endDate');

  // Cálculo automático de 30 meses para o fim do contrato sempre que estiver em branco
  React.useEffect(() => {
    if (formStartDate && !formEndDate) {
      const start = parseISO(formStartDate);
      if (!isNaN(start.getTime())) {
        const end = addMonths(start, 30);
        setValue('endDate', format(end, 'yyyy-MM-dd'));
      }
    }
  }, [formStartDate, formEndDate, setValue]);

  // BUG FIX: busca por nome do inquilino e endereço do imóvel (não por UUID)
  const filteredContracts = contracts.filter(c => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const tenant = tenants.find(t => t.id === c.tenantId);
    const property = properties.find(p => p.id === c.propertyId);
    return (
      tenant?.name.toLowerCase().includes(term) ||
      property?.address.toLowerCase().includes(term) ||
      c.status.toLowerCase().includes(term)
    );
  });

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingContract(null);
    reset();
  };

  const openEditModal = (contract: Contract) => {
    setEditingContract(contract);
    reset({
      ...contract,
    });
    setIsModalOpen(true);
  };

  const openNewModal = () => {
    setEditingContract(null);
    reset({
      status: 'Ativo',
      monthlyValue: 0,
      dueDay: 10,
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (data: ContractFormData) => {
    const contractData: any = {
      ...data,
      id: editingContract?.id || Math.random().toString(36).substr(2, 9),
    };
    if (editingContract) {
      onUpdate(contractData);
    } else {
      onAdd(contractData);
    }
    closeModal();
  };

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Contratos</h1>
          <p className="text-sm text-text-muted">Gestão de locações e termos jurídicos</p>
        </div>
        <button
          onClick={openNewModal}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all"
        >
          <Plus size={18} /> Novo Contrato
        </button>
      </div>

      <div className="flex gap-3 items-center">
        <div className="flex-1 flex items-center gap-2 bg-surface border border-border rounded-xl px-4 py-2.5">
          <Search size={18} className="text-text-muted" />
          {/* BUG FIX: placeholder reflete o que realmente é pesquisado */}
          <input
            type="text"
            placeholder="Buscar por nome do inquilino ou endereço..."
            className="bg-transparent border-none text-sm w-full outline-none"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface2 border-b border-border">
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">Inquilino</th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">Imóvel</th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">Vigência</th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">Valor / Dia</th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">Garantia</th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">Status</th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredContracts.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-text-muted">
                      <FileText size={32} className="opacity-30" />
                      <p className="text-sm font-semibold">
                        {searchTerm ? 'Nenhum contrato encontrado para esta busca' : 'Nenhum contrato cadastrado'}
                      </p>
                      {!searchTerm && (
                        <button onClick={openNewModal} className="text-primary text-xs font-bold hover:underline mt-1">
                          Criar primeiro contrato →
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              {filteredContracts.map(contract => {
                // BUG FIX: exibe nomes reais em vez de UUIDs
                const tenant = tenants.find(t => t.id === contract.tenantId);
                const property = properties.find(p => p.id === contract.propertyId);
                return (
                  <tr key={contract.id} className="hover:bg-surface2 transition-colors">
                    <td className="px-6 py-4">
                      <div className="text-sm font-semibold">{tenant?.name ?? '—'}</div>
                      <div className="text-[0.7rem] text-text-muted">{tenant?.email}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-bold truncate max-w-[180px]">{property?.address ?? '—'}</div>
                      <div className="text-[0.65rem] text-text-muted">{property?.neighborhood}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-bold">{new Date(contract.startDate + 'T12:00:00').toLocaleDateString('pt-BR')}</div>
                      <div className="text-[0.65rem] text-text-muted">até {new Date(contract.endDate + 'T12:00:00').toLocaleDateString('pt-BR')}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-bold text-primary">R$ {contract.monthlyValue.toLocaleString('pt-BR')}</div>
                      <div className="text-[0.65rem] text-text-muted">Vence dia {contract.dueDay}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-bold">{contract.guaranteeType}</div>
                      <div className="text-[0.65rem] text-text-muted">Reajuste: {contract.adjustmentIndex}</div>
                    </td>
                    <td className="px-6 py-4"><StatusBadge status={contract.status} /></td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <button onClick={() => openEditModal(contract)} className="p-1.5 bg-surface2 border border-border rounded-lg text-text-muted hover:text-primary transition-all"><Edit2 size={14} /></button>
                        <button onClick={() => setShowConfirmDelete(contract.id)} className="p-1.5 bg-danger/10 border border-danger/20 rounded-lg text-danger hover:bg-danger/20 transition-all"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de confirmação de exclusão (substitui confirm()) */}
      {showConfirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <p className="text-sm font-semibold mb-5">Tem certeza que deseja excluir este contrato?</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowConfirmDelete(null)} className="px-4 py-2 bg-surface2 border border-border rounded-xl text-sm font-bold hover:border-primary transition-all">Cancelar</button>
              <button onClick={() => { onDelete(showConfirmDelete); setShowConfirmDelete(null); }} className="px-4 py-2 bg-danger text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all">Excluir</button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <Modal title={editingContract ? 'Editar Contrato' : 'Novo Contrato'} onClose={closeModal}>
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">Imóvel *</label>
                <select {...register('propertyId')} className={`w-full p-3 bg-surface2 border rounded-xl text-text text-sm outline-none focus:border-primary ${errors.propertyId ? 'border-danger focus:ring-1 focus:ring-danger' : 'border-border'}`}>
                  <option value="">Selecione um imóvel</option>
                  {properties
                    .filter(p => (p.purpose === 'Aluguel' || p.purpose === 'Aluguel e Venda') && (p.status !== 'Indisponível' || p.id === editingContract?.propertyId))
                    .map(p => (
                      <option key={p.id} value={p.id}>{p.address}{p.houseNumber ? `, ${p.houseNumber}` : ''}</option>
                    ))}
                </select>
                {errors.propertyId && <p className="text-danger text-xs font-semibold ml-1">{errors.propertyId.message}</p>}
              </div>

              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">Inquilino *</label>
                <select {...register('tenantId')} className={`w-full p-3 bg-surface2 border rounded-xl text-text text-sm outline-none focus:border-primary ${errors.tenantId ? 'border-danger focus:ring-1 focus:ring-danger' : 'border-border'}`}>
                  <option value="">Selecione um inquilino</option>
                  {tenants.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
                {errors.tenantId && <p className="text-danger text-xs font-semibold ml-1">{errors.tenantId.message}</p>}
              </div>

              <FormField label="Data Início *" type="date" error={errors.startDate?.message} {...register('startDate')} />
              <FormField label="Data Fim *" type="date" error={errors.endDate?.message} {...register('endDate')} />
              
              <FormField label="Valor Mensal *" type="number" error={errors.monthlyValue?.message} {...register('monthlyValue')} />
              <FormField label="Dia de Vencimento *" type="number" error={errors.dueDay?.message} {...register('dueDay')} />
              
              <FormField label="Índice de Reajuste" placeholder="Ex: IGP-M, IPCA" error={errors.adjustmentIndex?.message} {...register('adjustmentIndex')} />
              <FormField label="Tipo de Garantia" placeholder="Ex: Seguro Fiança, Caução" error={errors.guaranteeType?.message} {...register('guaranteeType')} />
              
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">Status</label>
                <select {...register('status')} className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary">
                  <option value="Ativo">Ativo</option>
                  <option value="Vencendo">Vencendo</option>
                  <option value="Encerrado">Encerrado</option>
                  <option value="Rescindido">Rescindido</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider mb-2">Observações</label>
                <textarea {...register('observations')} className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm min-h-[80px] outline-none focus:border-primary" />
              </div>
            </div>
            
            <div className="flex justify-end gap-3 mt-6">
              <button type="button" onClick={closeModal} className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-text-soft font-bold text-sm hover:border-primary transition-all">Cancelar</button>
              <button type="submit" disabled={isSubmitting} className="px-5 py-2.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all disabled:opacity-50 flex items-center gap-2">
                {isSubmitting && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {isSubmitting ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
