'use client';

import React, { useState, useMemo } from 'react';
import * as Lucide from 'lucide-react';
import { Payment, Contract, Tenant, Owner, Property, Receipt, AppSettings } from '@/lib/types';
import { Modal, FormField, StatusBadge } from './ui/Shared';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { repasseSchema } from '@/lib/validations/payment';

type StatusFilter = 'todos' | 'pendente' | 'pago';

interface RepasseFormData {
  receiptDate?: string;
  ownerPaymentDate: string;
  value: number;
  observations: string;
  generateReceipt: boolean;
}

export default function FinancialView({
  payments,
  contracts,
  tenants,
  owners,
  properties,
  receipts,
  settings,
  onPaymentUpdate,
  onAddReceipt,
  onDeleteReceipt
}: {
  payments: Payment[];
  contracts: Contract[];
  tenants: Tenant[];
  owners: Owner[];
  properties: Property[];
  receipts: Receipt[];
  settings: AppSettings;
  onPaymentUpdate: (payment: Payment) => void;
  onAddReceipt: (receipt: Receipt) => void;
  onDeleteReceipt: (id: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<'tenants' | 'owners'>('tenants');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterComp, setFilterComp] = useState(() => new Date().toISOString().slice(0, 7));
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');

  // ── Filtragem de Aluguéis Ativos por Competência ─────────────────────────
  const activeRentals = useMemo(() => {
    return tenants.filter(t => {
      if (t.status !== 'Ativo' || !t.propertyId) return false;

      const linked = contracts.filter(c => c.tenantId === t.id && c.propertyId === t.propertyId);
      const contract = linked.find(c => c.status === 'Ativo') ?? linked.find(c => c.status === 'Vencendo') ?? linked[0] ?? null;

      if (!contract) return false;

      const startComp = contract.startDate.slice(0, 7);
      return filterComp >= startComp;
    });
  }, [tenants, contracts, filterComp]);

  // Helper to get due date (Day 10 of Next Month)
  const getDueDateForCompetence = (comp: string) => {
    const [year, month] = comp.split('-').map(Number);
    let nextMonth = month + 1;
    let nextYear = year;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    return `${nextYear}-${String(nextMonth).padStart(2, '0')}-10`;
  };

  const calculateFinancials = (tenant: Tenant) => {
    const property = properties.find(p => p.id === tenant.propertyId);
    if (!property) return null;

    const owner = owners.find(o => o.id === property.ownerId);

    const getEffectiveRent = () => {
      if (!property.adjustedRentValue || !property.lastAdjustmentDate) return property.rentValue;
      const compMonth = filterComp.slice(0, 7);
      const adjMonth = property.lastAdjustmentDate.slice(0, 7);
      return compMonth >= adjMonth ? property.adjustedRentValue : property.rentValue;
    };

    const rent = getEffectiveRent();
    const adminFeeRate = (owner?.commission || 10) / 100;
    const monthlyAdminFee = rent * adminFeeRate; // Taxa de ADM sempre cobrada

    const contract = resolveContract(tenant);
    const contractFeeRate = (owner?.contractFee || 0) / 100;
    const totalContractFee = tenant.isFreeFromContractFee ? 0 : rent * contractFeeRate; // Taxa de contrato isentável

    let currentContractFee = 0;
    if (contract && contract.startDate) {
      const startComp = contract.startDate.slice(0, 7);
      const compDate = new Date(filterComp + '-01T12:00:00');
      const startDate = new Date(startComp + '-01T12:00:00');
      const diffMonths = (compDate.getFullYear() - startDate.getFullYear()) * 12 + (compDate.getMonth() - startDate.getMonth());
      const isSplit = owner?.splitContractFee === true;

      if (diffMonths === 0) {
        currentContractFee = isSplit ? totalContractFee / 2 : totalContractFee;
      } else if (diffMonths === 1 && isSplit) {
        currentContractFee = totalContractFee / 2;
      }
    }

    const totalAgencyFees = monthlyAdminFee + currentContractFee;
    const netRepasse = rent - totalAgencyFees;

    return {
      property,
      owner,
      rent,
      monthlyAdminFee,
      contractFeeCharged: currentContractFee,
      totalAgencyFees,
      netRepasse
    };
  };

  const resolveContract = (tenant: Tenant) => {
    const linked = contracts.filter(c => c.tenantId === tenant.id && c.propertyId === tenant.propertyId);
    return linked.find(c => c.status === 'Ativo') ?? linked.find(c => c.status === 'Vencendo') ?? linked[0] ?? null;
  };

  const getContractIdRef = (tenant: Tenant): string => {
    const contract = resolveContract(tenant);
    return contract?.id ?? tenant.propertyId!;
  };

  const getPaymentForCompetence = (tenant: Tenant): Payment | undefined => {
    const contractIdRef = getContractIdRef(tenant);
    return payments.find(p => p.contractId === contractIdRef && p.competence === filterComp);
  };

  const filteredRentals = useMemo(() => {
    return activeRentals.filter(tenant => {
      const matchesSearch = tenant.name.toLowerCase().includes(searchTerm.toLowerCase());
      if (!matchesSearch) return false;
      if (statusFilter === 'todos') return true;

      const payment = getPaymentForCompetence(tenant);
      if (activeTab === 'tenants') {
        const isPaid = payment?.status === 'Pago';
        return statusFilter === 'pago' ? isPaid : !isPaid;
      } else {
        const isRepassed = payment?.ownerPaymentStatus === 'Pago';
        return statusFilter === 'pago' ? isRepassed : !isRepassed;
      }
    });
  }, [activeRentals, statusFilter, filterComp, payments, contracts, activeTab, searchTerm]);

  const counts = useMemo(() => {
    let pagos = 0;
    let pendentes = 0;
    activeRentals.forEach(tenant => {
      const payment = getPaymentForCompetence(tenant);
      if (activeTab === 'tenants') {
        if (payment?.status === 'Pago') pagos++;
        else pendentes++;
      } else {
        if (payment?.ownerPaymentStatus === 'Pago') pagos++;
        else pendentes++;
      }
    });
    return { total: activeRentals.length, pagos, pendentes };
  }, [activeRentals, filterComp, payments, contracts, activeTab]);

  const competenciaFormatada = useMemo(() => {
    const [ano, mes] = filterComp.split('-');
    const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    return `${meses[parseInt(mes) - 1]} ${ano}`;
  }, [filterComp]);

  const [isRepasseModalOpen, setIsRepasseModalOpen] = useState(false);
  const [selectedTenantForRepasse, setSelectedTenantForRepasse] = useState<Tenant | null>(null);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<RepasseFormData>({
    resolver: zodResolver(repasseSchema) as any,
    defaultValues: { generateReceipt: false }
  });

  const openRepasseModal = (tenant: Tenant) => {
    setSelectedTenantForRepasse(tenant);
    const property = properties.find(p => p.id === tenant.propertyId);
    reset({
      receiptDate: new Date().toISOString().split('T')[0],
      ownerPaymentDate: new Date().toISOString().split('T')[0],
      value: property?.rentValue || 0,
      observations: '',
      generateReceipt: false,
    });
    setIsRepasseModalOpen(true);
  };

  const closeRepasseModal = () => {
    setIsRepasseModalOpen(false);
    setSelectedTenantForRepasse(null);
    reset();
  };

  const onRepasseSubmit = (data: RepasseFormData) => {
    const tenant = selectedTenantForRepasse;
    if (!tenant) return;
    const financials = calculateFinancials(tenant);
    if (!financials) return;

    const property = financials.property;
    const contract = resolveContract(tenant);
    const contractId = contract?.id ?? tenant.propertyId!;
    const existingPayment = payments.find(p => p.contractId === contractId && p.competence === filterComp);

    const ownerPaymentDate = data.ownerPaymentDate;
    const value = data.value;

    const paymentData: any = {
      id: existingPayment?.id,
      contractId,
      competence: filterComp,
      dueDate: existingPayment?.dueDate || getDueDateForCompetence(filterComp),
      value: existingPayment?.value || property.rentValue,
      status: existingPayment?.status || 'Pendente',
      ownerPaymentDate: ownerPaymentDate,
      ownerPaymentStatus: 'Pago',
      observations: (existingPayment?.observations ? existingPayment.observations + '\n' : '') + `Repasse registrado em ${new Date().toLocaleDateString('pt-BR')}`
    };

    if (data.observations) paymentData.observations += `\nObs: ${data.observations}`;
    onPaymentUpdate(paymentData);

    if (data.generateReceipt) {
      const parts = filterComp.split('-');
      const compFormatted = parts.length === 2 ? `${parts[1]}/${parts[0]}` : filterComp;
      const adminFee = financials.monthlyAdminFee;
      const contractFee = financials.contractFeeCharged;
      const netValue = value - adminFee - contractFee;

      const receiptData: Receipt = {
        id: Math.random().toString(36).substr(2, 9),
        type: 'Proprietário',
        number: `RECP-${Date.now().toString().slice(-6)}`,
        date: ownerPaymentDate,
        competence: compFormatted,
        payer: settings.name,
        receiver: financials.owner?.name || 'Proprietário',
        propertyAddress: `${property.type} - ${property.address}, ${property.houseNumber || 'S/N'}${property.city ? ` - ${property.city}` : ''}`,
        value: netValue,
        commission: adminFee + contractFee,
        netValue: netValue,
        status: 'Emitido',
        tenantName: tenant.name,
        description: `--- Detalhamento do Repasse ---\n[Competência ${compFormatted}] Vencimento: ${getDueDateForCompetence(filterComp)}\nBruto: R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n(-) Taxa de Adm: R$ ${adminFee.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n${contractFee > 0 ? `(-) Taxa de Contrato: R$ ${contractFee.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n` : ''}(=) Valor Líquido: R$ ${netValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n${data.observations ? `Obs: ${data.observations}` : ''}`
      };
      onAddReceipt(receiptData);
    }
    closeRepasseModal();
    alert(`Repasse para o proprietário de ${tenant.name} registrado com sucesso!`);
  };

  interface BaixaFormData {
    baseValue: number; luz?: number; agua?: number; condominio?: number; internet?: number; iptu?: number;
    iptuInstallment?: string; outros?: number; multa?: number; lateMonths?: number;
    applyPenalty?: boolean; observations?: string; paymentDate: string; generateReceipt: boolean;
  }

  const [isBaixaModalOpen, setIsBaixaModalOpen] = useState(false);
  const [selectedTenantForBaixa, setSelectedTenantForBaixa] = useState<Tenant | null>(null);

  const { register: registerBaixa, handleSubmit: handleBaixaSubmit, reset: resetBaixa, watch: watchBaixa, formState: { errors: errorsBaixa, isSubmitting: isSubmittingBaixa } } = useForm<BaixaFormData>({
    defaultValues: { generateReceipt: false }
  });

  const watchBaixaValues = watchBaixa();
  const computedMultaBaixa = watchBaixaValues.applyPenalty
    ? (Number(watchBaixaValues.baseValue || 0) * 0.10) + (Number(watchBaixaValues.baseValue || 0) * 0.01 * Number(watchBaixaValues.lateMonths || 0))
    : 0;

  const totalBaixa = (Number(watchBaixaValues.baseValue) || 0) + (Number(watchBaixaValues.luz) || 0) + (Number(watchBaixaValues.agua) || 0) + (Number(watchBaixaValues.condominio) || 0) + (Number(watchBaixaValues.internet) || 0) + (Number(watchBaixaValues.iptu) || 0) + (Number(watchBaixaValues.outros) || 0) + computedMultaBaixa;

  const openBaixaModal = (tenant: Tenant) => {
    setSelectedTenantForBaixa(tenant);
    const property = properties.find(p => p.id === tenant.propertyId);
    resetBaixa({
      baseValue: property?.rentValue || 0,
      luz: 0, agua: 0, condominio: 0, internet: 0, iptu: 0, iptuInstallment: '', outros: 0, multa: 0, lateMonths: 0, applyPenalty: false,
      observations: '', paymentDate: new Date().toISOString().split('T')[0], generateReceipt: false
    });
    setIsBaixaModalOpen(true);
  };

  const closeBaixaModal = () => { setIsBaixaModalOpen(false); setSelectedTenantForBaixa(null); resetBaixa(); };

  const onBaixaConfirm = (data: BaixaFormData) => {
    const tenant = selectedTenantForBaixa;
    if (!tenant) return;
    const property = properties.find(p => p.id === tenant.propertyId);
    if (!property) return;

    const contract = resolveContract(tenant);
    const contractId = contract?.id ?? tenant.propertyId!;
    const existingPayment = payments.find(p => p.contractId === contractId && p.competence === filterComp);
    const paymentDateUsed = data.paymentDate || new Date().toISOString().split('T')[0];

    let breakdownParts = [];
    if (data.baseValue) breakdownParts.push(`Base: R$ ${Number(data.baseValue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    if (data.luz && data.luz > 0) breakdownParts.push(`Luz: R$ ${Number(data.luz).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    if (data.agua && data.agua > 0) breakdownParts.push(`Água: R$ ${Number(data.agua).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    if (data.condominio && data.condominio > 0) breakdownParts.push(`Cond: R$ ${Number(data.condominio).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    if (data.internet && data.internet > 0) breakdownParts.push(`Int: R$ ${Number(data.internet).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    if (data.iptu && data.iptu > 0) breakdownParts.push(`IPTU: R$ ${Number(data.iptu).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}${data.iptuInstallment ? ` (Parc. ${data.iptuInstallment})` : ''}`);
    if (data.outros && data.outros > 0) breakdownParts.push(`Outros: R$ ${Number(data.outros).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    if (data.applyPenalty) {
      const computedMulta = (Number(data.baseValue || 0) * 0.10) + (Number(data.baseValue || 0) * 0.01 * Number(data.lateMonths || 0));
      breakdownParts.push(`Multa: R$ ${computedMulta.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    }
    const breakdown = breakdownParts.join(' | ');

    const newPayment: any = {
      id: existingPayment?.id,
      contractId,
      competence: filterComp,
      dueDate: existingPayment?.dueDate || getDueDateForCompetence(filterComp),
      value: data.baseValue,
      status: 'Pago',
      paymentDate: paymentDateUsed,
      paidValue: totalBaixa,
      observations: `Aluguel recebido com detalhamento:\n${breakdown}\n${data.observations ? `Obs: ${data.observations}` : ''}`
    };
    onPaymentUpdate(newPayment);

    if (data.generateReceipt) {
      const parts = filterComp.split('-');
      const compFormatted = parts.length === 2 ? `${parts[1]}/${parts[0]}` : filterComp;
      const receiptData: Receipt = {
        id: Math.random().toString(36).substr(2, 9),
        type: 'Inquilino',
        number: `REC-${Date.now().toString().slice(-6)}`,
        date: paymentDateUsed,
        competence: compFormatted,
        payer: tenant.name,
        receiver: settings.name,
        propertyAddress: `${property.type} - ${property.address}, ${property.houseNumber || 'S/N'}${property.city ? ` - ${property.city}` : ''}`,
        value: totalBaixa, status: 'Emitido', tenantName: tenant.name,
        ownerName: owners.find(o => o.id === property.ownerId)?.name || 'N/A',
        description: `--- Detalhamento ---\n[${compFormatted}] ${breakdown}\n${data.observations ? `Obs: ${data.observations}` : ''}`
      };
      onAddReceipt(receiptData);
    }
    alert(`Baixa do aluguel de ${tenant.name} processada com sucesso!`);
    closeBaixaModal();
  };

  const handleUndoBaixa = (tenant: Tenant) => {
    if (!confirm(`Tem certeza que deseja desfazer a baixa do aluguel de ${tenant.name}?`)) return;
    const payment = getPaymentForCompetence(tenant);
    if (payment) {
      const receiptToDelete = receipts.find(r => r.type === 'Inquilino' && r.payer === tenant.name && r.competence === (filterComp.split('-').reverse().join('/')));
      if (receiptToDelete) onDeleteReceipt(receiptToDelete.id);
      onPaymentUpdate({ ...payment, status: 'Pendente', paymentDate: undefined, paidValue: 0, observations: (payment.observations || '') + '\nBaixa desfeita' });
    }
  };

  const handleUndoRepasse = (tenant: Tenant) => {
    if (!confirm(`Tem certeza que deseja desfazer o repasse do proprietário de ${tenant.name}?`)) return;
    const payment = getPaymentForCompetence(tenant);
    if (payment) {
      const owner = owners.find(o => o.id === (properties.find(p => p.id === payment.contractId || p.id === tenant.propertyId)?.ownerId));
      const receiptToDelete = receipts.find(r => r.type === 'Proprietário' && r.receiver === (owner?.name || settings.name) && r.competence === (filterComp.split('-').reverse().join('/')));
      if (receiptToDelete) onDeleteReceipt(receiptToDelete.id);
      onPaymentUpdate({ ...payment, ownerPaymentStatus: 'Pendente', ownerPaymentDate: undefined, observations: (payment.observations || '') + '\nRepasse desfeito' });
      alert(`Repasse desfeito com sucesso! O recibo vinculado foi excluído.`);
    }
  };

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financeiro</h1>
          <p className="text-sm text-text-muted">Gestão de recebimentos e repasses</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 bg-surface border border-border rounded-xl p-3">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="flex gap-1 p-1 bg-surface2 border border-border rounded-xl w-fit">
            <button onClick={() => { setActiveTab('tenants'); setStatusFilter('todos'); }} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'tenants' ? 'bg-primary text-white' : 'text-text-muted'}`}>Recebimentos (Inquilinos)</button>
            <button onClick={() => { setActiveTab('owners'); setStatusFilter('todos'); }} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'owners' ? 'bg-primary text-white' : 'text-text-muted'}`}>Repasses (Proprietários)</button>
          </div>
          <div className="flex items-center gap-3">
            <input type="month" value={filterComp} onChange={e => setFilterComp(e.target.value)} className="bg-surface2 border border-border rounded-lg px-3 py-2 text-sm font-bold outline-none" />
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between border-t border-border pt-3">
          <div className="flex gap-2 flex-wrap text-sm">
            <button onClick={() => setStatusFilter('todos')} className={`px-4 py-2 rounded-lg border ${statusFilter === 'todos' ? 'bg-primary/10 text-primary border-primary/30' : 'bg-surface2 text-text-muted border-border'}`}>Todos ({counts.total})</button>
            <button onClick={() => setStatusFilter('pendente')} className={`px-4 py-2 rounded-lg border ${statusFilter === 'pendente' ? 'bg-warning/10 text-warning border-warning/30' : 'bg-surface2 text-text-muted border-border'}`}>{activeTab === 'tenants' ? 'Pendentes' : 'Não Repassados'} ({counts.pendentes})</button>
            <button onClick={() => setStatusFilter('pago')} className={`px-4 py-2 rounded-lg border ${statusFilter === 'pago' ? 'bg-success/10 text-success border-success/30' : 'bg-surface2 text-text-muted border-border'}`}>{activeTab === 'tenants' ? 'Baixados' : 'Repassados'} ({counts.pagos})</button>
          </div>
          <div className="text-xs font-semibold">{competenciaFormatada} — {filteredRentals.length} registros</div>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-separate border-spacing-0 min-w-[1000px]">
            <thead>
              <tr className="bg-surface2 border-b border-border">
                {activeTab === 'tenants' ? (
                  <>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">Inquilino / Imóvel</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">Valor Aluguel</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">Vencimento</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">Status</th>
                    <th className="sticky right-0 px-6 py-4 text-xs font-bold uppercase text-text-muted bg-surface2 z-20 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.1)]">Ações</th>
                  </>
                ) : (
                  <>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">Proprietário / Imóvel</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">Valor Total</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">Taxas Agência</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">Líquido Repasse</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">Data Pagto (Inq.)</th>
                    <th className="sticky right-0 px-6 py-4 text-xs font-bold uppercase text-text-muted bg-surface2 z-20 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.1)]">Status / Ações</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredRentals.map((tenant) => {
                const financials = calculateFinancials(tenant);
                if (!financials) return null;
                const currentPayment = getPaymentForCompetence(tenant);

                return (
                  <tr key={tenant.id} className="hover:bg-surface2 transition-colors group/row">
                    {activeTab === 'tenants' ? (() => {
                      const isPaid = currentPayment?.status === 'Pago';
                      return (
                        <>
                          <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                            <div className="text-sm font-semibold">{tenant.name}</div>
                            <div className="text-[0.7rem] text-text-muted">{financials.property.address}</div>
                          </td>
                          <td className="px-6 py-4 border-b border-border text-sm font-bold text-primary">R$ {financials.rent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                          <td className="px-6 py-4 border-b border-border text-xs">{new Date(getDueDateForCompetence(filterComp) + 'T12:00:00').toLocaleDateString('pt-BR')}</td>
                          <td className="px-6 py-4 border-b border-border">
                            <StatusBadge status={isPaid ? 'Pago' : 'Pendente'} />
                          </td>
                          <td className="sticky right-0 px-6 py-4 bg-surface z-10 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.05)] group-hover/row:bg-surface2 transition-colors">
                            <div className="flex items-center justify-end">
                              {isPaid ? (
                                <button onClick={() => handleUndoBaixa(tenant)} className="p-1.5 bg-danger/10 text-danger rounded-lg hover:bg-danger/20 transition-all" title="Desfazer Baixa"><Lucide.RotateCcw size={14} /></button>
                              ) : (
                                <button onClick={() => openBaixaModal(tenant)} className="flex items-center gap-2 px-3 py-1.5 bg-success/10 text-success rounded-lg font-bold text-[0.65rem] hover:bg-success/20 transition-all"><Lucide.CheckCircle size={14} /> Baixar</button>
                              )}
                            </div>
                          </td>
                        </>
                      );
                    })() : (() => {
                      const isRepassed = currentPayment?.ownerPaymentStatus === 'Pago';
                      const isPaidByTenant = currentPayment?.status === 'Pago';
                      return (
                        <>
                          <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                            <div className="text-sm font-semibold">{financials.owner?.name || 'N/A'}</div>
                            <div className="text-[0.7rem] text-text-muted">{financials.property.address}</div>
                          </td>
                          <td className="px-6 py-4 text-sm font-bold text-text-soft border-b border-border group-hover/row:bg-surface2 transition-colors">R$ {financials.rent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                          <td className="px-6 py-4 text-xs text-danger font-bold border-b border-border group-hover/row:bg-surface2 transition-colors">- R$ {financials.totalAgencyFees.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                          <td className="px-6 py-4 text-sm font-black text-success border-b border-border group-hover/row:bg-surface2 transition-colors">R$ {financials.netRepasse.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                          <td className="px-6 py-4 text-xs font-mono text-text-soft border-b border-border group-hover/row:bg-surface2 transition-colors">
                            {currentPayment?.paymentDate ? new Date(currentPayment.paymentDate + 'T12:00:00').toLocaleDateString('pt-BR') : '-'}
                          </td>
                          <td className="sticky right-0 px-6 py-4 bg-surface z-10 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.05)] group-hover/row:bg-surface2 transition-colors text-right">
                            <div className="flex items-center justify-end gap-2">
                              {isRepassed ? (
                                <>
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-success/10 text-success rounded-lg font-bold text-[0.65rem] border border-success/20"><Lucide.CheckCircle size={12} /> Repassado</span>
                                  <button onClick={() => handleUndoRepasse(tenant)} className="p-1.5 bg-danger/10 text-danger rounded-lg hover:bg-danger/20 transition-all" title="Desfazer Repasse"><Lucide.RotateCcw size={14} /></button>
                                </>
                              ) : (
                                <>
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-warning/10 text-warning rounded-lg font-bold text-[0.65rem] border border-warning/20"><Lucide.Clock size={12} /> Pendente</span>
                                  {isPaidByTenant && <button onClick={() => openRepasseModal(tenant)} className="flex items-center gap-2 px-3 py-1.5 bg-primary text-white rounded-lg font-bold text-[0.65rem] hover:opacity-90 transition-all"><Lucide.Plus size={14} /> Repassar</button>}
                                </>
                              )}
                            </div>
                          </td>
                        </>
                      );
                    })()}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {isRepasseModalOpen && selectedTenantForRepasse && (
        <Modal
          title="Registrar Repasse"
          onClose={closeRepasseModal}
          footer={
            <div className="flex justify-end gap-3">
              <button type="button" onClick={closeRepasseModal} className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-text-soft font-bold text-sm hover:border-primary/50 transition-all">Cancelar</button>
              <button onClick={handleSubmit(onRepasseSubmit)} disabled={isSubmitting} className="px-5 py-2.5 bg-primary text-white rounded-xl font-bold text-sm shadow-md shadow-primary/20 hover:shadow-primary/40 transition-all">Confirmar Repasse</button>
            </div>
          }
        >
          <form onSubmit={handleSubmit(onRepasseSubmit)}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 p-3 bg-surface2 border border-border rounded-xl">
                <div className="text-xs text-text-muted uppercase font-bold mb-1">Inquilino / Imóvel</div>
                <div className="text-sm font-bold">{selectedTenantForRepasse.name}</div>
                <div className="text-[0.7rem] text-text-muted">{properties.find(p => p.id === selectedTenantForRepasse.propertyId)?.address}</div>
              </div>
              <FormField label="Data do Pagamento *" type="date" error={errors.ownerPaymentDate?.message} {...register('ownerPaymentDate')} />
              <FormField label="Valor Bruto *" type="number" error={errors.value?.message} {...register('value')} />
              <div className="md:col-span-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider mb-2">Observações</label>
                <textarea {...register('observations')} className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm min-h-[80px]" />
              </div>
              <div className="md:col-span-2 flex items-center gap-3 p-4 bg-surface2 border border-border rounded-xl">
                <input type="checkbox" {...register('generateReceipt')} className="w-5 h-5 accent-primary" />
                <div>
                  <div className="text-sm font-bold">Gerar Recibo Automaticamente</div>
                  <div className="text-[0.7rem] text-text-muted">Cria um recibo oficial detalhado para o proprietário.</div>
                </div>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {isBaixaModalOpen && selectedTenantForBaixa && (
        <Modal
          title="Baixar Aluguel"
          onClose={closeBaixaModal}
          footer={
            <div className="p-4 bg-surface2 rounded-2xl flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="flex flex-col">
                <span className="text-[0.65rem] font-bold text-text-muted uppercase tracking-widest">Total a Receber</span>
                <span className="text-2xl font-black text-primary">R$ {totalBaixa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex gap-3 w-full sm:w-auto">
                <button type="button" onClick={closeBaixaModal} className="flex-1 sm:flex-none px-5 py-2.5 bg-surface2 border border-border rounded-xl font-bold text-sm hover:border-primary/50 transition-all">Cancelar</button>
                <button onClick={handleBaixaSubmit(onBaixaConfirm)} disabled={isSubmittingBaixa} className="flex-1 sm:flex-none px-6 py-2.5 bg-success text-white rounded-xl font-bold text-sm shadow-md shadow-success/20 hover:shadow-success/40 transition-all">Confirmar Pagamento</button>
              </div>
            </div>
          }
        >
          <form onSubmit={handleBaixaSubmit(onBaixaConfirm)}>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Valor Aluguel *" type="number" {...registerBaixa('baseValue')} />
              <FormField label="Data Pagamento *" type="date" {...registerBaixa('paymentDate')} />
              <FormField label="Luz" type="number" {...registerBaixa('luz')} />
              <FormField label="Água" type="number" {...registerBaixa('agua')} />
              <FormField label="Condomínio" type="number" {...registerBaixa('condominio')} />
              <div className="flex gap-2">
                <div className="flex-1">
                  <FormField label="IPTU" type="number" {...registerBaixa('iptu')} />
                </div>
                {(watchBaixaValues.iptu ?? 0) > 0 && (
                  <div className="w-24">
                    <FormField label="Parc." placeholder="1/10" {...registerBaixa('iptuInstallment')} />
                  </div>
                )}
              </div>
              <FormField label="Outras Receitas" type="number" {...registerBaixa('outros')} />
              <div className="col-span-2 space-y-4 pt-2">
                <label className="flex items-center gap-2 cursor-pointer p-3 bg-warning/5 border border-warning/10 rounded-xl">
                  <input type="checkbox" className="w-5 h-5 accent-warning" {...registerBaixa('applyPenalty')} />
                  <span className="text-xs font-bold text-warning-dark">Aplicar Multa (10% + 1% p/ mês)</span>
                </label>
                {watchBaixaValues.applyPenalty && <FormField label="Meses Vencidos" type="number" {...registerBaixa('lateMonths')} />}
                <textarea {...registerBaixa('observations')} placeholder="Observações adicionais..." className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm min-h-[80px] focus:border-primary transition-all outline-none" />
                <div className="flex items-center gap-3 p-4 bg-surface2 border border-border rounded-xl">
                  <input type="checkbox" {...registerBaixa('generateReceipt')} className="w-5 h-5 accent-primary" />
                  <div>
                    <div className="text-sm font-bold">Gerar Recibo Automaticamente</div>
                    <div className="text-[0.7rem] text-text-muted">Cria um comprovante oficial detalhado.</div>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
