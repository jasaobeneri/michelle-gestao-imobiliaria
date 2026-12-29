'use client';

import React, { useState, useMemo, useCallback } from 'react';
import {
  Search,
  RotateCcw,
  CheckCircle,
  Clock,
  Plus,
  DollarSign,
  MessageCircle,
  Trash2,
  Wrench,
  AlertTriangle,
} from 'lucide-react';
import {
  Payment,
  Contract,
  Tenant,
  Owner,
  Property,
  Receipt,
  AppSettings,
  MaintenanceDeduction,
} from '@/lib/types';
import { Modal, FormField, StatusBadge } from './ui/Shared';
import { useToast } from './ui/Toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { repasseSchema } from '@/lib/validations/payment';
import { formatDateBR, formatWhatsAppNumber, createTempId } from '@/lib/utils';

type StatusFilter = 'todos' | 'pendente' | 'atrasado' | 'pago';

interface RepasseFormData {
  receiptDate?: string;
  ownerPaymentDate: string;
  value: number;
  observations: string;
  generateReceipt: boolean;
}

interface BaixaFormData {
  baseValue: number;
  luz?: number;
  agua?: number;
  condominio?: number;
  internet?: number;
  iptu?: number;
  iptuInstallment?: string;
  outros?: number;
  multa?: number;
  lateMonths?: number;
  applyPenalty?: boolean;
  observations?: string;
  paymentDate: string;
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
  onDeleteReceipt,
}: {
  payments: Payment[];
  contracts: Contract[];
  tenants: Tenant[];
  owners: Owner[];
  properties: Property[];
  receipts: Receipt[];
  settings: AppSettings;
  onPaymentUpdate: (payment: Omit<Payment, 'id'> & { id?: string }) => Promise<boolean> | void;
  onAddReceipt: (receipt: Receipt) => void;
  onDeleteReceipt: (id: string) => void;
}) {
  const { toast, confirm } = useToast();
  const [activeTab, setActiveTab] = useState<'tenants' | 'owners'>('tenants');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterComp, setFilterComp] = useState(() => new Date().toISOString().slice(0, 7));
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [isSyncingOverdue, setIsSyncingOverdue] = useState(false);

  // Despesas/Manutenções adicionadas no modal de repasse
  const [maintenanceItems, setMaintenanceItems] = useState<MaintenanceDeduction[]>([]);
  const [newMaintDesc, setNewMaintDesc] = useState('');
  const [newMaintVal, setNewMaintVal] = useState('');

  const propertyMap = useMemo(() => new Map(properties.map(p => [p.id, p])), [properties]);
  const ownerMap = useMemo(() => new Map(owners.map(o => [o.id, o])), [owners]);

  const resolveContract = useCallback(
    (tenant: Tenant) => {
      const linked = contracts.filter(
        c => c.tenantId === tenant.id && c.propertyId === tenant.propertyId
      );
      return (
        linked.find(c => c.status === 'Ativo') ??
        linked.find(c => c.status === 'Vencendo') ??
        linked[0] ??
        null
      );
    },
    [contracts]
  );

  const activeRentals = useMemo(() => {
    return tenants.filter(t => {
      if (t.status !== 'Ativo' || !t.propertyId) return false;
      const contract = resolveContract(t);
      if (!contract) return false;
      const startComp = contract.startDate.slice(0, 7);
      return filterComp >= startComp;
    });
  }, [tenants, resolveContract, filterComp]);

  const getDueDateForCompetence = useCallback((comp: string, dueDay = 10) => {
    const [year, month] = comp.split('-').map(Number);
    let nextMonth = month + 1;
    let nextYear = year;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    const maxDays = new Date(nextYear, nextMonth, 0).getDate();
    const safeDay = Math.min(Math.max(dueDay || 10, 1), maxDays);
    return `${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
  }, []);

  const getContractIdRef = useCallback(
    (tenant: Tenant): string => {
      const contract = resolveContract(tenant);
      return contract?.id ?? tenant.propertyId!;
    },
    [resolveContract]
  );

  const paymentByContractComp = useMemo(() => {
    const map = new Map<string, Payment>();
    for (const p of payments) {
      map.set(`${p.contractId}:${p.competence}`, p);
    }
    return map;
  }, [payments]);

  const getPaymentForCompetence = useCallback(
    (tenant: Tenant): Payment | undefined => {
      const contractIdRef = getContractIdRef(tenant);
      return paymentByContractComp.get(`${contractIdRef}:${filterComp}`);
    },
    [getContractIdRef, paymentByContractComp, filterComp]
  );

  const isTenantOverdue = useCallback(
    (tenant: Tenant, payment?: Payment): boolean => {
      if (payment?.status === 'Pago' || payment?.status === 'Cancelado') return false;
      if (payment?.status === 'Atrasado') return true;
      const contract = resolveContract(tenant);
      const dueStr = payment?.dueDate || getDueDateForCompetence(filterComp, contract?.dueDay);
      const todayStr = new Date().toISOString().slice(0, 10);
      return todayStr > dueStr;
    },
    [resolveContract, getDueDateForCompetence, filterComp]
  );

  const calculateFinancials = useCallback(
    (tenant: Tenant) => {
      const property = tenant.propertyId ? propertyMap.get(tenant.propertyId) : undefined;
      if (!property) return null;

      const owner = ownerMap.get(property.ownerId);

      const getEffectiveRent = () => {
        if (!property.adjustedRentValue || !property.lastAdjustmentDate) {
          return property.rentValue;
        }
        const compMonth = filterComp.slice(0, 7);
        const adjMonth = property.lastAdjustmentDate.slice(0, 7);
        return compMonth >= adjMonth ? property.adjustedRentValue : property.rentValue;
      };

      const rent = getEffectiveRent();
      const adminFeeRate = (owner?.commission ?? 10) / 100;
      const monthlyAdminFee = rent * adminFeeRate;

      const contract = resolveContract(tenant);
      const contractFeeRate = (owner?.contractFee || 0) / 100;
      const totalContractFee = tenant.isFreeFromContractFee ? 0 : rent * contractFeeRate;

      let currentContractFee = 0;
      if (contract && contract.startDate) {
        const startComp = contract.startDate.slice(0, 7);
        const compDate = new Date(filterComp + '-01T12:00:00');
        const startDate = new Date(startComp + '-01T12:00:00');
        const diffMonths =
          (compDate.getFullYear() - startDate.getFullYear()) * 12 +
          (compDate.getMonth() - startDate.getMonth());
        const isSplit = owner?.splitContractFee === true;

        if (diffMonths === 0) {
          currentContractFee = isSplit ? totalContractFee / 2 : totalContractFee;
        } else if (diffMonths === 1 && isSplit) {
          currentContractFee = totalContractFee / 2;
        }
      }

      const existingPayment = getPaymentForCompetence(tenant);
      const savedMaint =
        existingPayment?.maintenanceTotal ??
        (existingPayment?.maintenanceDeductions?.reduce((s, i) => s + (i.value || 0), 0) || 0);

      const totalAgencyFees = monthlyAdminFee + currentContractFee;
      const netRepasse = rent - totalAgencyFees - savedMaint;

      return {
        property,
        owner,
        contract,
        rent,
        monthlyAdminFee,
        contractFeeCharged: currentContractFee,
        totalAgencyFees,
        maintenanceTotal: savedMaint,
        netRepasse,
      };
    },
    [propertyMap, ownerMap, filterComp, resolveContract, getPaymentForCompetence]
  );

  const filteredRentals = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return activeRentals.filter(tenant => {
      if (term) {
        const prop = tenant.propertyId ? propertyMap.get(tenant.propertyId) : undefined;
        const owner = prop ? ownerMap.get(prop.ownerId) : undefined;
        const matchesSearch =
          tenant.name.toLowerCase().includes(term) ||
          (prop && prop.address.toLowerCase().includes(term)) ||
          (owner && owner.name.toLowerCase().includes(term));
        if (!matchesSearch) return false;
      }

      if (statusFilter === 'todos') return true;

      const payment = getPaymentForCompetence(tenant);
      if (activeTab === 'tenants') {
        const isPaid = payment?.status === 'Pago';
        const overdue = isTenantOverdue(tenant, payment);
        if (statusFilter === 'pago') return isPaid;
        if (statusFilter === 'atrasado') return overdue;
        return !isPaid;
      } else {
        const isRepassed = payment?.ownerPaymentStatus === 'Pago';
        return statusFilter === 'pago' ? isRepassed : !isRepassed;
      }
    });
  }, [
    activeRentals,
    statusFilter,
    activeTab,
    searchTerm,
    propertyMap,
    ownerMap,
    getPaymentForCompetence,
    isTenantOverdue,
  ]);

  const counts = useMemo(() => {
    let pagos = 0;
    let pendentes = 0;
    let atrasados = 0;
    activeRentals.forEach(tenant => {
      const payment = getPaymentForCompetence(tenant);
      if (activeTab === 'tenants') {
        if (payment?.status === 'Pago') pagos++;
        else {
          pendentes++;
          if (isTenantOverdue(tenant, payment)) atrasados++;
        }
      } else {
        if (payment?.ownerPaymentStatus === 'Pago') pagos++;
        else pendentes++;
      }
    });
    return { total: activeRentals.length, pagos, pendentes, atrasados };
  }, [activeRentals, activeTab, getPaymentForCompetence, isTenantOverdue]);

  const competenciaFormatada = useMemo(() => {
    const [ano, mes] = filterComp.split('-');
    const meses = [
      'Janeiro',
      'Fevereiro',
      'Março',
      'Abril',
      'Maio',
      'Junho',
      'Julho',
      'Agosto',
      'Setembro',
      'Outubro',
      'Novembro',
      'Dezembro',
    ];
    return `${meses[parseInt(mes, 10) - 1] || mes} ${ano}`;
  }, [filterComp]);

  // Sincroniza no banco os pagamentos vencidos como "Atrasado"
  const handleSyncOverdueToDb = async () => {
    setIsSyncingOverdue(true);
    let updatedCount = 0;
    try {
      for (const tenant of activeRentals) {
        const payment = getPaymentForCompetence(tenant);
        if (isTenantOverdue(tenant, payment) && payment?.status !== 'Atrasado') {
          const financials = calculateFinancials(tenant);
          if (!financials) continue;
          const dueDate =
            payment?.dueDate ||
            getDueDateForCompetence(filterComp, financials.contract?.dueDay);
          await onPaymentUpdate({
            id: payment?.id,
            contractId: getContractIdRef(tenant),
            competence: filterComp,
            dueDate,
            value: payment?.value ?? financials.rent,
            status: 'Atrasado',
            observations: payment?.observations || 'Marcado como atrasado automaticamente',
          });
          updatedCount++;
        }
      }
      if (updatedCount > 0) {
        toast.success(`${updatedCount} lançamento(s) marcado(s) como Atrasado no banco!`);
      } else {
        toast.info('Todos os lançamentos em atraso desta competência já estão sincronizados.');
      }
    } finally {
      setIsSyncingOverdue(false);
    }
  };

  // Mensagem de WhatsApp 1-clique para Inquilino (Cobrança c/ PIX ou Comprovante)
  const buildTenantWhatsAppUrl = (
    tenant: Tenant,
    financials: NonNullable<ReturnType<typeof calculateFinancials>>,
    payment?: Payment
  ) => {
    const phone = formatWhatsAppNumber(tenant.phone, '');
    const dueStr = formatDateBR(
      payment?.dueDate || getDueDateForCompetence(filterComp, financials.contract?.dueDay)
    );
    const compBR = filterComp.split('-').reverse().join('/');
    const isPaid = payment?.status === 'Pago';
    const overdue = isTenantOverdue(tenant, payment);

    let msg = '';
    if (isPaid) {
      msg = `Olá ${tenant.name}! Tudo bem?\nConfirmamos o recebimento do aluguel referente a *${compBR}* do imóvel *${financials.property.address}* no valor de *R$ ${(
        payment?.paidValue || financials.rent
      ).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}*.\nMuito obrigado! — *${settings.name}*`;
    } else if (overdue) {
      msg = `Olá ${tenant.name}, tudo bem? Aqui é da *${settings.name}*.\nIdentificamos em aberto o aluguel referente à competência *${compBR}* do imóvel *${financials.property.address}*, com vencimento em *${dueStr}* (Valor base: *R$ ${financials.rent.toLocaleString(
        'pt-BR',
        { minimumFractionDigits: 2 }
      )}*).${
        settings.pixKey ? `\n\nChave PIX para pagamento: *${settings.pixKey}*` : ''
      }\n\nCaso já tenha efetuado o pagamento, por gentileza nos envie o comprovante por aqui!`;
    } else {
      msg = `Olá ${tenant.name}, tudo bem? Aqui é da *${settings.name}*.\nPassando para lembrar do vencimento do aluguel referente a *${compBR}* do imóvel *${financials.property.address}*:\n• Vencimento: *${dueStr}*\n• Valor do Aluguel: *R$ ${financials.rent.toLocaleString(
        'pt-BR',
        { minimumFractionDigits: 2 }
      )}*${
        settings.pixKey ? `\n• Chave PIX: *${settings.pixKey}*` : ''
      }\n\nQualquer dúvida estamos à disposição!`;
    }

    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  // Mensagem de WhatsApp 1-clique para Proprietário (Demonstrativo de Repasse)
  const buildOwnerWhatsAppUrl = (
    tenant: Tenant,
    financials: NonNullable<ReturnType<typeof calculateFinancials>>,
    payment?: Payment
  ) => {
    const ownerPhone = formatWhatsAppNumber(financials.owner?.phone, '');
    const compBR = filterComp.split('-').reverse().join('/');
    const isRepassed = payment?.ownerPaymentStatus === 'Pago';

    const maintLines =
      payment?.maintenanceDeductions && payment.maintenanceDeductions.length > 0
        ? payment.maintenanceDeductions
            .map(
              m =>
                `• (-) ${m.description}: R$ ${m.value.toLocaleString('pt-BR', {
                  minimumFractionDigits: 2,
                })}`
            )
            .join('\n') + '\n'
        : financials.maintenanceTotal > 0
        ? `• (-) Manutenções/Despesas: R$ ${financials.maintenanceTotal.toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
          })}\n`
        : '';

    const msg = `Olá ${financials.owner?.name || ''}! Tudo bem? Aqui é da *${settings.name}*.\nSegue o demonstrativo de ${
      isRepassed ? 'repasse realizado' : 'repasse previsto'
    } referente a *${compBR}* (${financials.property.address} — Inq. ${tenant.name}):\n\n• Aluguel Bruto: R$ ${financials.rent.toLocaleString(
      'pt-BR',
      { minimumFractionDigits: 2 }
    )}\n• (-) Taxas Imobiliária: R$ ${financials.totalAgencyFees.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
    })}\n${maintLines}• *(=) Valor Líquido: R$ ${financials.netRepasse.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
    })}*${
      isRepassed && payment?.ownerPaymentDate
        ? `\n\nData do repasse: ${formatDateBR(payment.ownerPaymentDate)}`
        : ''
    }`;

    return `https://wa.me/${ownerPhone}?text=${encodeURIComponent(msg)}`;
  };

  const [isRepasseModalOpen, setIsRepasseModalOpen] = useState(false);
  const [selectedTenantForRepasse, setSelectedTenantForRepasse] = useState<Tenant | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch: watchRepasse,
    formState: { errors, isSubmitting },
  } = useForm<RepasseFormData>({
    resolver: zodResolver(repasseSchema) as any,
    defaultValues: { generateReceipt: true },
  });

  const watchedRepasseGross = Number(watchRepasse('value') || 0);
  const modalMaintTotal = useMemo(
    () => maintenanceItems.reduce((sum, i) => sum + (Number(i.value) || 0), 0),
    [maintenanceItems]
  );

  const openRepasseModal = (tenant: Tenant) => {
    setSelectedTenantForRepasse(tenant);
    const financials = calculateFinancials(tenant);
    const existingPayment = getPaymentForCompetence(tenant);
    setMaintenanceItems(existingPayment?.maintenanceDeductions || []);
    setNewMaintDesc('');
    setNewMaintVal('');
    reset({
      receiptDate: new Date().toISOString().split('T')[0],
      ownerPaymentDate: new Date().toISOString().split('T')[0],
      value: existingPayment?.value ?? financials?.rent ?? 0,
      observations: '',
      generateReceipt: true,
    });
    setIsRepasseModalOpen(true);
  };

  const closeRepasseModal = () => {
    setIsRepasseModalOpen(false);
    setSelectedTenantForRepasse(null);
    setMaintenanceItems([]);
    setNewMaintDesc('');
    setNewMaintVal('');
    reset();
  };

  const handleAddMaintenanceItem = () => {
    const desc = newMaintDesc.trim();
    const val = Number(newMaintVal);
    if (!desc || isNaN(val) || val <= 0) {
      toast.warning('Informe a descrição e o valor da despesa/manutenção.');
      return;
    }
    setMaintenanceItems(prev => [...prev, { description: desc, value: val }]);
    setNewMaintDesc('');
    setNewMaintVal('');
  };

  const onRepasseSubmit = async (data: RepasseFormData) => {
    const tenant = selectedTenantForRepasse;
    if (!tenant) return;
    const financials = calculateFinancials(tenant);
    if (!financials) return;

    const property = financials.property;
    const contractId = getContractIdRef(tenant);
    const existingPayment = getPaymentForCompetence(tenant);

    const ownerPaymentDate = data.ownerPaymentDate;
    const value = Number(data.value);
    const maintSummaryText =
      maintenanceItems.length > 0
        ? `\nDespesas descontadas: ${maintenanceItems
            .map(m => `${m.description} (R$ ${m.value.toFixed(2)})`)
            .join(', ')}`
        : '';

    const paymentData: Omit<Payment, 'id'> & { id?: string } = {
      id: existingPayment?.id,
      contractId,
      competence: filterComp,
      dueDate:
        existingPayment?.dueDate ||
        getDueDateForCompetence(filterComp, financials.contract?.dueDay),
      value: existingPayment?.value ?? financials.rent,
      status: existingPayment?.status || 'Pendente',
      ownerPaymentDate,
      ownerPaymentStatus: 'Pago',
      maintenanceDeductions: maintenanceItems,
      maintenanceTotal: modalMaintTotal,
      observations:
        (existingPayment?.observations ? existingPayment.observations + '\n' : '') +
        `Repasse registrado em ${new Date().toLocaleDateString('pt-BR')}` +
        maintSummaryText +
        (data.observations ? `\nObs: ${data.observations}` : ''),
    };

    const ok = await onPaymentUpdate(paymentData);
    if (ok === false) return;

    if (data.generateReceipt) {
      const parts = filterComp.split('-');
      const compFormatted = parts.length === 2 ? `${parts[1]}/${parts[0]}` : filterComp;
      const adminFee = financials.monthlyAdminFee;
      const contractFee = financials.contractFeeCharged;
      const netValue = value - adminFee - contractFee - modalMaintTotal;

      const maintReceiptLines =
        maintenanceItems.length > 0
          ? maintenanceItems
              .map(
                m =>
                  `(-) Despesa (${m.description}): R$ ${m.value.toLocaleString('pt-BR', {
                    minimumFractionDigits: 2,
                  })}`
              )
              .join('\n') + '\n'
          : '';

      const receiptData: Receipt = {
        id: createTempId(),
        type: 'Proprietário',
        number: `RECP-${Date.now().toString().slice(-6)}`,
        date: ownerPaymentDate,
        competence: compFormatted,
        payer: settings.name,
        receiver: financials.owner?.name || 'Proprietário',
        propertyAddress: `${property.type} - ${property.address}, ${
          property.houseNumber || 'S/N'
        }${property.city ? ` - ${property.city}` : ''}`,
        value: netValue,
        commission: adminFee + contractFee,
        netValue,
        status: 'Emitido',
        tenantName: tenant.name,
        description: `--- Detalhamento do Repasse ---\n[Competência ${compFormatted}] Vencimento: ${formatDateBR(
          getDueDateForCompetence(filterComp, financials.contract?.dueDay)
        )}\nBruto: R$ ${value.toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
        })}\n(-) Taxa de Adm: R$ ${adminFee.toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
        })}\n${
          contractFee > 0
            ? `(-) Taxa de Contrato: R$ ${contractFee.toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
              })}\n`
            : ''
        }${maintReceiptLines}(=) Valor Líquido: R$ ${netValue.toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
        })}\n${data.observations ? `Obs: ${data.observations}` : ''}`,
      };
      onAddReceipt(receiptData);
    }

    closeRepasseModal();
    toast.success(`Repasse para o proprietário de ${tenant.name} registrado!`);
  };

  const [isBaixaModalOpen, setIsBaixaModalOpen] = useState(false);
  const [selectedTenantForBaixa, setSelectedTenantForBaixa] = useState<Tenant | null>(null);

  const {
    register: registerBaixa,
    handleSubmit: handleBaixaSubmit,
    reset: resetBaixa,
    watch: watchBaixa,
    formState: { isSubmitting: isSubmittingBaixa },
  } = useForm<BaixaFormData>({
    defaultValues: { generateReceipt: true },
  });

  const watchBaixaValues = watchBaixa();
  const computedMultaBaixa = watchBaixaValues.applyPenalty
    ? Number(watchBaixaValues.baseValue || 0) * 0.1 +
      Number(watchBaixaValues.baseValue || 0) * 0.01 * Number(watchBaixaValues.lateMonths || 0)
    : 0;

  const totalBaixa =
    (Number(watchBaixaValues.baseValue) || 0) +
    (Number(watchBaixaValues.luz) || 0) +
    (Number(watchBaixaValues.agua) || 0) +
    (Number(watchBaixaValues.condominio) || 0) +
    (Number(watchBaixaValues.internet) || 0) +
    (Number(watchBaixaValues.iptu) || 0) +
    (Number(watchBaixaValues.outros) || 0) +
    computedMultaBaixa;

  const openBaixaModal = (tenant: Tenant) => {
    setSelectedTenantForBaixa(tenant);
    const financials = calculateFinancials(tenant);
    const payment = getPaymentForCompetence(tenant);
    const overdue = isTenantOverdue(tenant, payment);
    resetBaixa({
      baseValue: financials?.rent ?? 0,
      luz: 0,
      agua: financials?.property.condoValue ? 0 : 0,
      condominio: financials?.property.condoValue || 0,
      internet: 0,
      iptu: financials?.property.iptuValue || 0,
      iptuInstallment: '',
      outros: 0,
      multa: 0,
      lateMonths: overdue ? 1 : 0,
      applyPenalty: overdue,
      observations: '',
      paymentDate: new Date().toISOString().split('T')[0],
      generateReceipt: true,
    });
    setIsBaixaModalOpen(true);
  };

  const closeBaixaModal = () => {
    setIsBaixaModalOpen(false);
    setSelectedTenantForBaixa(null);
    resetBaixa();
  };

  const onBaixaConfirm = async (data: BaixaFormData) => {
    const tenant = selectedTenantForBaixa;
    if (!tenant) return;
    const financials = calculateFinancials(tenant);
    if (!financials) return;
    const property = financials.property;

    const contractId = getContractIdRef(tenant);
    const existingPayment = getPaymentForCompetence(tenant);
    const paymentDateUsed = data.paymentDate || new Date().toISOString().split('T')[0];

    const breakdownParts: string[] = [];
    if (data.baseValue)
      breakdownParts.push(
        `Base: R$ ${Number(data.baseValue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    if (data.luz && Number(data.luz) > 0)
      breakdownParts.push(
        `Luz: R$ ${Number(data.luz).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    if (data.agua && Number(data.agua) > 0)
      breakdownParts.push(
        `Água: R$ ${Number(data.agua).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    if (data.condominio && Number(data.condominio) > 0)
      breakdownParts.push(
        `Cond: R$ ${Number(data.condominio).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    if (data.internet && Number(data.internet) > 0)
      breakdownParts.push(
        `Int: R$ ${Number(data.internet).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    if (data.iptu && Number(data.iptu) > 0)
      breakdownParts.push(
        `IPTU: R$ ${Number(data.iptu).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}${
          data.iptuInstallment ? ` (Parc. ${data.iptuInstallment})` : ''
        }`
      );
    if (data.outros && Number(data.outros) > 0)
      breakdownParts.push(
        `Outros: R$ ${Number(data.outros).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    if (data.applyPenalty) {
      const computedMulta =
        Number(data.baseValue || 0) * 0.1 +
        Number(data.baseValue || 0) * 0.01 * Number(data.lateMonths || 0);
      breakdownParts.push(
        `Multa: R$ ${computedMulta.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    }
    const breakdown = breakdownParts.join(' | ');

    const newPayment: Omit<Payment, 'id'> & { id?: string } = {
      id: existingPayment?.id,
      contractId,
      competence: filterComp,
      dueDate:
        existingPayment?.dueDate ||
        getDueDateForCompetence(filterComp, financials.contract?.dueDay),
      value: Number(data.baseValue),
      status: 'Pago',
      paymentDate: paymentDateUsed,
      paidValue: totalBaixa,
      ownerPaymentStatus: existingPayment?.ownerPaymentStatus,
      ownerPaymentDate: existingPayment?.ownerPaymentDate,
      maintenanceDeductions: existingPayment?.maintenanceDeductions,
      maintenanceTotal: existingPayment?.maintenanceTotal,
      observations: `Aluguel recebido com detalhamento:\n${breakdown}\n${
        data.observations ? `Obs: ${data.observations}` : ''
      }`,
    };

    const ok = await onPaymentUpdate(newPayment);
    if (ok === false) return;

    if (data.generateReceipt) {
      const parts = filterComp.split('-');
      const compFormatted = parts.length === 2 ? `${parts[1]}/${parts[0]}` : filterComp;
      const receiptData: Receipt = {
        id: createTempId(),
        type: 'Inquilino',
        number: `REC-${Date.now().toString().slice(-6)}`,
        date: paymentDateUsed,
        competence: compFormatted,
        payer: tenant.name,
        receiver: settings.name,
        propertyAddress: `${property.type} - ${property.address}, ${
          property.houseNumber || 'S/N'
        }${property.city ? ` - ${property.city}` : ''}`,
        value: totalBaixa,
        status: 'Emitido',
        tenantName: tenant.name,
        ownerName: ownerMap.get(property.ownerId)?.name || 'N/A',
        description: `--- Detalhamento ---\n[${compFormatted}] ${breakdown}\n${
          data.observations ? `Obs: ${data.observations}` : ''
        }`,
      };
      onAddReceipt(receiptData);
    }

    closeBaixaModal();
    toast.success(`Baixa do aluguel de ${tenant.name} processada com sucesso!`);
  };

  const handleUndoBaixa = async (tenant: Tenant) => {
    const confirmed = await confirm(
      `Tem certeza que deseja desfazer a baixa do aluguel de ${tenant.name}?`
    );
    if (!confirmed) return;

    const payment = getPaymentForCompetence(tenant);
    if (payment) {
      const compBR = filterComp.split('-').reverse().join('/');
      const receiptToDelete = receipts.find(
        r => r.type === 'Inquilino' && r.payer === tenant.name && r.competence === compBR
      );
      if (receiptToDelete) onDeleteReceipt(receiptToDelete.id);
      const ok = await onPaymentUpdate({
        ...payment,
        status: 'Pendente',
        paymentDate: undefined,
        paidValue: 0,
        observations: (payment.observations || '') + '\nBaixa desfeita',
      });
      if (ok !== false) toast.info('Baixa de aluguel desfeita.');
    }
  };

  const handleUndoRepasse = async (tenant: Tenant) => {
    const confirmed = await confirm(
      `Tem certeza que deseja desfazer o repasse do proprietário de ${tenant.name}?`
    );
    if (!confirmed) return;

    const payment = getPaymentForCompetence(tenant);
    if (payment) {
      const prop = tenant.propertyId ? propertyMap.get(tenant.propertyId) : undefined;
      const owner = prop ? ownerMap.get(prop.ownerId) : undefined;
      const compBR = filterComp.split('-').reverse().join('/');
      const receiptToDelete = receipts.find(
        r =>
          r.type === 'Proprietário' &&
          r.receiver === (owner?.name || settings.name) &&
          r.competence === compBR
      );
      if (receiptToDelete) onDeleteReceipt(receiptToDelete.id);
      const ok = await onPaymentUpdate({
        ...payment,
        ownerPaymentStatus: 'Pendente',
        ownerPaymentDate: undefined,
        maintenanceDeductions: [],
        maintenanceTotal: 0,
        observations: (payment.observations || '') + '\nRepasse desfeito',
      });
      if (ok !== false) toast.info('Repasse desfeito com sucesso.');
    }
  };

  const selectedRepasseFinancials = selectedTenantForRepasse
    ? calculateFinancials(selectedTenantForRepasse)
    : null;
  const previewNetRepasse = selectedRepasseFinancials
    ? watchedRepasseGross - selectedRepasseFinancials.totalAgencyFees - modalMaintTotal
    : 0;

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financeiro</h1>
          <p className="text-sm text-text-muted">
            Recebimentos, cobrança automática por WhatsApp, despesas e repasses
          </p>
        </div>
        {activeTab === 'tenants' && counts.atrasados > 0 && (
          <button
            type="button"
            disabled={isSyncingOverdue}
            onClick={handleSyncOverdueToDb}
            className="px-4 py-2 bg-danger/10 text-danger border border-danger/30 rounded-xl text-xs font-bold hover:bg-danger hover:text-white transition-all flex items-center gap-2 w-fit"
          >
            <AlertTriangle size={15} />
            {isSyncingOverdue
              ? 'Sincronizando...'
              : `Sincronizar ${counts.atrasados} Atrasado(s)`}
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3 bg-surface border border-border rounded-xl p-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex gap-1 p-1 bg-surface2 border border-border rounded-xl w-fit">
            <button
              type="button"
              onClick={() => {
                setActiveTab('tenants');
                setStatusFilter('todos');
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'tenants' ? 'bg-primary text-white' : 'text-text-muted'
              }`}
            >
              Recebimentos (Inquilinos)
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('owners');
                setStatusFilter('todos');
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'owners' ? 'bg-primary text-white' : 'text-text-muted'
              }`}
            >
              Repasses (Proprietários)
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 lg:max-w-md">
            <div className="flex-1 flex items-center gap-2 bg-surface2 border border-border rounded-lg px-3 py-2">
              <Search size={16} className="text-text-muted shrink-0" />
              <input
                type="text"
                placeholder="Buscar inquilino, proprietário ou imóvel..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="bg-transparent border-none text-sm w-full outline-none"
              />
            </div>
            <input
              type="month"
              value={filterComp}
              onChange={e => setFilterComp(e.target.value)}
              className="bg-surface2 border border-border rounded-lg px-3 py-2 text-sm font-bold outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between border-t border-border pt-3">
          <div className="flex gap-2 flex-wrap text-sm">
            <button
              type="button"
              onClick={() => setStatusFilter('todos')}
              className={`px-4 py-2 rounded-lg border text-xs font-bold ${
                statusFilter === 'todos'
                  ? 'bg-primary/10 text-primary border-primary/30'
                  : 'bg-surface2 text-text-muted border-border'
              }`}
            >
              Todos ({counts.total})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('pendente')}
              className={`px-4 py-2 rounded-lg border text-xs font-bold ${
                statusFilter === 'pendente'
                  ? 'bg-warning/10 text-warning border-warning/30'
                  : 'bg-surface2 text-text-muted border-border'
              }`}
            >
              {activeTab === 'tenants' ? 'Em Aberto' : 'Não Repassados'} ({counts.pendentes})
            </button>
            {activeTab === 'tenants' && (
              <button
                type="button"
                onClick={() => setStatusFilter('atrasado')}
                className={`px-4 py-2 rounded-lg border text-xs font-bold ${
                  statusFilter === 'atrasado'
                    ? 'bg-danger/15 text-danger border-danger/40'
                    : 'bg-surface2 text-text-muted border-border'
                }`}
              >
                Atrasados ({counts.atrasados})
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatusFilter('pago')}
              className={`px-4 py-2 rounded-lg border text-xs font-bold ${
                statusFilter === 'pago'
                  ? 'bg-success/10 text-success border-success/30'
                  : 'bg-surface2 text-text-muted border-border'
              }`}
            >
              {activeTab === 'tenants' ? 'Baixados' : 'Repassados'} ({counts.pagos})
            </button>
          </div>
          <div className="text-xs font-semibold text-text-soft">
            {competenciaFormatada} — {filteredRentals.length} registros
          </div>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-separate border-spacing-0 min-w-[1050px]">
            <thead>
              <tr className="bg-surface2 border-b border-border">
                {activeTab === 'tenants' ? (
                  <>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Inquilino / Imóvel
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Valor Aluguel
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Vencimento
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Status
                    </th>
                    <th className="sticky right-0 px-6 py-4 text-xs font-bold uppercase text-text-muted bg-surface2 z-20 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.1)]">
                      Ações
                    </th>
                  </>
                ) : (
                  <>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Proprietário / Imóvel
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Bruto
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Taxas / Manut.
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Líquido Repasse
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Pagto Inq.
                    </th>
                    <th className="sticky right-0 px-6 py-4 text-xs font-bold uppercase text-text-muted bg-surface2 z-20 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.1)]">
                      Status / Ações
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredRentals.length === 0 && (
                <tr>
                  <td colSpan={activeTab === 'tenants' ? 5 : 6} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-text-muted">
                      <DollarSign size={32} className="opacity-30" />
                      <p className="text-sm font-semibold">
                        Nenhum lançamento encontrado para esta competência
                      </p>
                    </div>
                  </td>
                </tr>
              )}
              {filteredRentals.map(tenant => {
                const financials = calculateFinancials(tenant);
                if (!financials) return null;
                const currentPayment = getPaymentForCompetence(tenant);

                return (
                  <tr key={tenant.id} className="hover:bg-surface2 transition-colors group/row">
                    {activeTab === 'tenants' ? (
                      (() => {
                        const isPaid = currentPayment?.status === 'Pago';
                        const overdue = isTenantOverdue(tenant, currentPayment);
                        const dueDate =
                          currentPayment?.dueDate ||
                          getDueDateForCompetence(filterComp, financials.contract?.dueDay);
                        return (
                          <>
                            <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                              <div className="text-sm font-semibold">{tenant.name}</div>
                              <div className="text-[0.7rem] text-text-muted">
                                {financials.property.address}
                              </div>
                            </td>
                            <td className="px-6 py-4 border-b border-border text-sm font-bold text-primary">
                              R${' '}
                              {financials.rent.toLocaleString('pt-BR', {
                                minimumFractionDigits: 2,
                              })}
                            </td>
                            <td className="px-6 py-4 border-b border-border text-xs">
                              {formatDateBR(dueDate)}
                            </td>
                            <td className="px-6 py-4 border-b border-border">
                              <StatusBadge
                                status={isPaid ? 'Pago' : overdue ? 'Atrasado' : 'Pendente'}
                              />
                            </td>
                            <td className="sticky right-0 px-6 py-4 bg-surface z-10 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.05)] group-hover/row:bg-surface2 transition-colors">
                              <div className="flex items-center justify-end gap-2">
                                <a
                                  href={buildTenantWhatsAppUrl(tenant, financials, currentPayment)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={
                                    isPaid
                                      ? 'Enviar confirmação pelo WhatsApp'
                                      : 'Enviar lembrete/cobrança com PIX pelo WhatsApp'
                                  }
                                  className="p-1.5 bg-success/10 border border-success/25 text-success rounded-lg hover:bg-success hover:text-white transition-all"
                                >
                                  <MessageCircle size={14} />
                                </a>
                                {isPaid ? (
                                  <button
                                    type="button"
                                    onClick={() => handleUndoBaixa(tenant)}
                                    className="p-1.5 bg-danger/10 text-danger rounded-lg hover:bg-danger/20 transition-all"
                                    title="Desfazer Baixa"
                                  >
                                    <RotateCcw size={14} />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openBaixaModal(tenant)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-success/10 text-success rounded-lg font-bold text-[0.65rem] hover:bg-success/20 transition-all"
                                  >
                                    <CheckCircle size={14} /> Baixar
                                  </button>
                                )}
                              </div>
                            </td>
                          </>
                        );
                      })()
                    ) : (
                      (() => {
                        const isRepassed = currentPayment?.ownerPaymentStatus === 'Pago';
                        const isPaidByTenant = currentPayment?.status === 'Pago';
                        return (
                          <>
                            <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                              <div className="text-sm font-semibold">
                                {financials.owner?.name || 'N/A'}
                              </div>
                              <div className="text-[0.7rem] text-text-muted">
                                {financials.property.address}
                              </div>
                            </td>
                            <td className="px-6 py-4 text-sm font-bold text-text-soft border-b border-border group-hover/row:bg-surface2 transition-colors">
                              R${' '}
                              {financials.rent.toLocaleString('pt-BR', {
                                minimumFractionDigits: 2,
                              })}
                            </td>
                            <td className="px-6 py-4 text-xs text-danger font-bold border-b border-border group-hover/row:bg-surface2 transition-colors">
                              <div>
                                - R${' '}
                                {financials.totalAgencyFees.toLocaleString('pt-BR', {
                                  minimumFractionDigits: 2,
                                })}{' '}
                                <span className="text-[0.6rem] text-text-muted font-normal">
                                  (taxas)
                                </span>
                              </div>
                              {financials.maintenanceTotal > 0 && (
                                <div className="text-warning text-[0.68rem]">
                                  - R${' '}
                                  {financials.maintenanceTotal.toLocaleString('pt-BR', {
                                    minimumFractionDigits: 2,
                                  })}{' '}
                                  (manut.)
                                </div>
                              )}
                            </td>
                            <td className="px-6 py-4 text-sm font-black text-success border-b border-border group-hover/row:bg-surface2 transition-colors">
                              R${' '}
                              {financials.netRepasse.toLocaleString('pt-BR', {
                                minimumFractionDigits: 2,
                              })}
                            </td>
                            <td className="px-6 py-4 text-xs font-mono text-text-soft border-b border-border group-hover/row:bg-surface2 transition-colors">
                              {formatDateBR(currentPayment?.paymentDate)}
                            </td>
                            <td className="sticky right-0 px-6 py-4 bg-surface z-10 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.05)] group-hover/row:bg-surface2 transition-colors text-right">
                              <div className="flex items-center justify-end gap-2">
                                {financials.owner?.phone && (
                                  <a
                                    href={buildOwnerWhatsAppUrl(tenant, financials, currentPayment)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Enviar demonstrativo ao proprietário no WhatsApp"
                                    className="p-1.5 bg-success/10 border border-success/25 text-success rounded-lg hover:bg-success hover:text-white transition-all"
                                  >
                                    <MessageCircle size={14} />
                                  </a>
                                )}
                                {isRepassed ? (
                                  <>
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-success/10 text-success rounded-lg font-bold text-[0.65rem] border border-success/20">
                                      <CheckCircle size={12} /> Repassado
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleUndoRepasse(tenant)}
                                      className="p-1.5 bg-danger/10 text-danger rounded-lg hover:bg-danger/20 transition-all"
                                      title="Desfazer Repasse"
                                    >
                                      <RotateCcw size={14} />
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-warning/10 text-warning rounded-lg font-bold text-[0.65rem] border border-warning/20">
                                      <Clock size={12} /> Pendente
                                    </span>
                                    {isPaidByTenant && (
                                      <button
                                        type="button"
                                        onClick={() => openRepasseModal(tenant)}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-lg font-bold text-[0.65rem] hover:opacity-90 transition-all"
                                      >
                                        <Plus size={14} /> Repassar
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>
                          </>
                        );
                      })()
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Registrar Repasse c/ Abatimento de Despesas/Manutenções */}
      {isRepasseModalOpen && selectedTenantForRepasse && selectedRepasseFinancials && (
        <Modal
          title="Registrar Repasse ao Proprietário"
          onClose={closeRepasseModal}
          footer={
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted">
                  Valor Líquido a Repassar
                </div>
                <div className="text-2xl font-black text-success">
                  R$ {previewNetRepasse.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeRepasseModal}
                  className="px-5 py-2.5 bg-surface border border-border rounded-xl text-text-soft font-bold text-sm hover:border-primary/50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSubmit(onRepasseSubmit)}
                  disabled={isSubmitting}
                  className="px-5 py-2.5 bg-primary text-white rounded-xl font-bold text-sm shadow-md shadow-primary/20 hover:shadow-primary/40 transition-all"
                >
                  Confirmar Repasse
                </button>
              </div>
            </div>
          }
        >
          <form onSubmit={handleSubmit(onRepasseSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 p-3.5 bg-surface2 border border-border rounded-xl flex justify-between items-center">
                <div>
                  <div className="text-[0.65rem] text-text-muted uppercase font-bold">
                    Proprietário / Imóvel
                  </div>
                  <div className="text-sm font-bold">
                    {selectedRepasseFinancials.owner?.name || 'Proprietário'}
                  </div>
                  <div className="text-xs text-text-muted">
                    {selectedRepasseFinancials.property.address} (Inq.{' '}
                    {selectedTenantForRepasse.name})
                  </div>
                </div>
                {selectedRepasseFinancials.owner?.pix && (
                  <div className="text-right">
                    <div className="text-[0.6rem] uppercase font-bold text-primary">
                      PIX do Proprietário
                    </div>
                    <div className="text-xs font-mono font-bold">
                      {selectedRepasseFinancials.owner.pix}
                    </div>
                  </div>
                )}
              </div>

              <FormField
                label="Data do Repasse *"
                type="date"
                error={errors.ownerPaymentDate?.message}
                {...register('ownerPaymentDate')}
              />
              <FormField
                label="Aluguel Bruto Base *"
                type="number"
                error={errors.value?.message}
                {...register('value')}
              />
            </div>

            {/* Despesas / Manutenções do mês */}
            <div className="p-4 bg-surface2 border border-border rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-warning flex items-center gap-1.5">
                  <Wrench size={14} /> Despesas / Manutenções do Imóvel (Opcional)
                </div>
                {modalMaintTotal > 0 && (
                  <span className="text-xs font-black text-danger">
                    - R$ {modalMaintTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newMaintDesc}
                  onChange={e => setNewMaintDesc(e.target.value)}
                  placeholder="Descrição (ex: Reparo hidráulico, pintura...)"
                  className="flex-1 px-3 py-2 bg-surface border border-border rounded-xl text-xs"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={newMaintVal}
                  onChange={e => setNewMaintVal(e.target.value)}
                  placeholder="Valor R$"
                  className="w-full sm:w-28 px-3 py-2 bg-surface border border-border rounded-xl text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddMaintenanceItem}
                  className="px-3.5 py-2 bg-surface border border-border hover:border-primary rounded-xl text-xs font-bold shrink-0"
                >
                  + Abater
                </button>
              </div>

              {maintenanceItems.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {maintenanceItems.map((item, idx) => (
                    <div
                      key={`${item.description}-${idx}`}
                      className="flex items-center justify-between px-3 py-2 bg-surface rounded-xl text-xs border border-border"
                    >
                      <span className="font-semibold">{item.description}</span>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-danger">
                          - R$ {item.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setMaintenanceItems(prev => prev.filter((_, i) => i !== idx))
                          }
                          className="text-text-muted hover:text-danger"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider mb-2">
                Observações
              </label>
              <textarea
                {...register('observations')}
                className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm min-h-[70px]"
              />
            </div>

            <div className="flex items-center gap-3 p-4 bg-surface2 border border-border rounded-xl">
              <input
                type="checkbox"
                {...register('generateReceipt')}
                className="w-5 h-5 accent-primary"
              />
              <div>
                <div className="text-sm font-bold">Gerar Recibo de Repasse Automaticamente</div>
                <div className="text-[0.7rem] text-text-muted">
                  Inclui taxas da imobiliária e eventuais manutenções abatidas.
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
                <span className="text-[0.65rem] font-bold text-text-muted uppercase tracking-widest">
                  Total a Receber
                </span>
                <span className="text-2xl font-black text-primary">
                  R$ {totalBaixa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={closeBaixaModal}
                  className="flex-1 sm:flex-none px-5 py-2.5 bg-surface2 border border-border rounded-xl font-bold text-sm hover:border-primary/50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleBaixaSubmit(onBaixaConfirm)}
                  disabled={isSubmittingBaixa}
                  className="flex-1 sm:flex-none px-6 py-2.5 bg-success text-white rounded-xl font-bold text-sm shadow-md shadow-success/20 hover:shadow-success/40 transition-all"
                >
                  Confirmar Pagamento
                </button>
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
              <FormField label="Internet" type="number" {...registerBaixa('internet')} />
              <div className="flex gap-2">
                <div className="flex-1">
                  <FormField label="IPTU" type="number" {...registerBaixa('iptu')} />
                </div>
                {Number(watchBaixaValues.iptu || 0) > 0 && (
                  <div className="w-24">
                    <FormField
                      label="Parc."
                      placeholder="1/10"
                      {...registerBaixa('iptuInstallment')}
                    />
                  </div>
                )}
              </div>
              <FormField label="Outras Receitas" type="number" {...registerBaixa('outros')} />
              <div className="col-span-2 space-y-4 pt-2">
                <label className="flex items-center gap-2 cursor-pointer p-3 bg-warning/5 border border-warning/10 rounded-xl">
                  <input
                    type="checkbox"
                    className="w-5 h-5 accent-warning"
                    {...registerBaixa('applyPenalty')}
                  />
                  <span className="text-xs font-bold text-warning-dark">
                    Aplicar Multa (10% + 1% p/ mês)
                  </span>
                </label>
                {watchBaixaValues.applyPenalty && (
                  <FormField
                    label="Meses Vencidos"
                    type="number"
                    {...registerBaixa('lateMonths')}
                  />
                )}
                <textarea
                  {...registerBaixa('observations')}
                  placeholder="Observações adicionais..."
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm min-h-[80px] focus:border-primary transition-all outline-none"
                />
                <div className="flex items-center gap-3 p-4 bg-surface2 border border-border rounded-xl">
                  <input
                    type="checkbox"
                    {...registerBaixa('generateReceipt')}
                    className="w-5 h-5 accent-primary"
                  />
                  <div>
                    <div className="text-sm font-bold">Gerar Recibo Automaticamente</div>
                    <div className="text-[0.7rem] text-text-muted">
                      Cria um comprovante oficial detalhado.
                    </div>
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
