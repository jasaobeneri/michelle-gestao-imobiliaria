'use client';

import React, { useState, useMemo, useCallback } from 'react';
import {
  Search,
  RotateCcw,
  CheckCircle,
  DollarSign,
  MessageCircle,
  Trash2,
  Wrench,
  AlertTriangle,
  FileText,
  Printer,
  Send,
  FileCheck2,
  Receipt as ReceiptIcon,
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
  BoletoDetails,
  TenantChargeSnapshot,
  OwnerChargeSnapshot,
} from '@/lib/types';
import { Modal, FormField, StatusBadge } from './ui/Shared';
import { useToast } from './ui/Toast';
import {
  formatDateBR,
  formatWhatsAppNumber,
  createTempId,
  escapeHtml,
  formatPhone,
  formatCPF,
  compareCodes,
  normalizeOwnerBaseCode,
} from '@/lib/utils';

type StatusFilter = 'todos' | 'pendente' | 'atrasado' | 'pago';

function getInitialCompetence(): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = sessionStorage.getItem('michelle_finance_comp');
      if (saved && /^\d{4}-\d{2}$/.test(saved)) return saved;
    } catch {
      // ignore storage access errors
    }
  }
  return new Date().toISOString().slice(0, 7);
}

function getInitialTab(): 'tenants' | 'owners' {
  if (typeof window !== 'undefined') {
    try {
      const saved = sessionStorage.getItem('michelle_finance_tab');
      if (saved === 'tenants' || saved === 'owners') return saved;
    } catch {
      // ignore
    }
  }
  return 'tenants';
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
  onEnsureContract,
  onAddReceipt,
  onUpdateReceipt,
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
  onEnsureContract?: (tenant: Tenant) => Promise<string | null>;
  onAddReceipt: (receipt: Receipt) => Promise<Receipt | null> | void;
  onUpdateReceipt?: (receipt: Receipt) => Promise<void> | void;
  onDeleteReceipt: (id: string) => void;
}) {
  const { toast, confirm } = useToast();
  const [activeTab, setActiveTabState] = useState<'tenants' | 'owners'>(getInitialTab);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterComp, setFilterCompState] = useState<string>(getInitialCompetence);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [isSyncingOverdue, setIsSyncingOverdue] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Modal de Visualização do Recibo Gerado
  const [viewingReceipt, setViewingReceipt] = useState<Receipt | null>(null);

  const setFilterComp = (nextComp: string) => {
    setFilterCompState(nextComp);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('michelle_finance_comp', nextComp);
      } catch {
        // ignore
      }
    }
  };

  const setActiveTab = (nextTab: 'tenants' | 'owners') => {
    setActiveTabState(nextTab);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('michelle_finance_tab', nextTab);
      } catch {
        // ignore
      }
    }
  };

  // ── Estado do Modal "Emitir Cobrança" (Inquilino ou Proprietário) ──
  const [isCobrancaModalOpen, setIsCobrancaModalOpen] = useState(false);
  const [cobrancaTargetType, setCobrancaTargetType] = useState<'Inquilino' | 'Proprietário'>(
    'Inquilino'
  );
  const [cobrancaTenantId, setCobrancaTenantId] = useState('');
  const [cobrancaDueDate, setCobrancaDueDate] = useState('');
  const [cobrancaBaseValue, setCobrancaBaseValue] = useState<number>(0);
  const [cobrancaCondominio, setCobrancaCondominio] = useState<number>(0);
  const [cobrancaIptu, setCobrancaIptu] = useState<number>(0);
  const [cobrancaIptuInstallment, setCobrancaIptuInstallment] = useState('');
  const [cobrancaAgua, setCobrancaAgua] = useState<number>(0);
  const [cobrancaLuz, setCobrancaLuz] = useState<number>(0);
  const [cobrancaInternet, setCobrancaInternet] = useState<number>(0);
  const [cobrancaOutros, setCobrancaOutros] = useState<number>(0);
  const [cobrancaApplyPenalty, setCobrancaApplyPenalty] = useState(false);
  const [cobrancaLateMonths, setCobrancaLateMonths] = useState<number>(0);
  const [cobrancaBarcodeOrPix, setCobrancaBarcodeOrPix] = useState('');
  const [cobrancaNotes, setCobrancaNotes] = useState('');
  const [isSavingCobranca, setIsSavingCobranca] = useState(false);

  // Despesas/Manutenções para Demonstrativo/Cobrança de Proprietário
  const [maintenanceItems, setMaintenanceItems] = useState<MaintenanceDeduction[]>([]);
  const [newMaintDesc, setNewMaintDesc] = useState('');
  const [newMaintVal, setNewMaintVal] = useState('');

  const propertyMap = useMemo(() => new Map(properties.map(p => [p.id, p])), [properties]);
  const ownerMap = useMemo(() => new Map(owners.map(o => [o.id, o])), [owners]);

  const getPropertyCode = useCallback((prop?: Property, owner?: Owner) => {
    if (prop?.code?.trim()) return prop.code.trim();
    const base = normalizeOwnerBaseCode(owner?.code);
    return base ? `${base}.01` : '';
  }, []);

  // Helpers compatíveis com dados novos (tenantCharge/ownerCharge) e legados (targetType)
  const extractTenantCharge = useCallback(
    (payment?: Payment): TenantChargeSnapshot | undefined => {
      const details = payment?.boletoDetails;
      if (!details) return undefined;
      if (details.tenantCharge) return details.tenantCharge;
      if (details.targetType === 'Inquilino') {
        return {
          generatedAt: details.generatedAt,
          dueDate: details.dueDate,
          baseValue: details.baseValue,
          condominio: details.condominio,
          iptu: details.iptu,
          iptuInstallment: details.iptuInstallment,
          agua: details.agua,
          luz: details.luz,
          internet: details.internet,
          outros: details.outros,
          multa: details.multa,
          lateMonths: details.lateMonths,
          applyPenalty: details.applyPenalty,
          barcodeOrPix: details.barcodeOrPix,
          notes: details.notes,
          totalValue: details.totalValue,
        };
      }
      return undefined;
    },
    []
  );

  const extractOwnerCharge = useCallback(
    (payment?: Payment): OwnerChargeSnapshot | undefined => {
      const details = payment?.boletoDetails;
      if (!details) return undefined;
      if (details.ownerCharge) return details.ownerCharge;
      if (details.targetType === 'Proprietário') {
        return {
          generatedAt: details.generatedAt,
          dueDate: details.dueDate,
          baseValue: details.baseValue,
          barcodeOrPix: details.barcodeOrPix,
          notes: details.notes,
          totalValue: details.totalValue,
        };
      }
      return undefined;
    },
    []
  );

  const resolveContract = useCallback(
    (tenant: Tenant): Contract | null => {
      const linked = contracts.filter(
        c =>
          c.tenantId === tenant.id &&
          (!tenant.propertyId || c.propertyId === tenant.propertyId)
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
    const list = tenants.filter(t => {
      if (t.status !== 'Ativo' || !t.propertyId) return false;
      const contract = resolveContract(t);
      const startRef = contract?.startDate || t.startDate;
      if (!startRef) return true;
      const startComp = startRef.slice(0, 7);
      return filterComp >= startComp;
    });

    return [...list].sort((a, b) => {
      const propA = a.propertyId ? propertyMap.get(a.propertyId) : undefined;
      const propB = b.propertyId ? propertyMap.get(b.propertyId) : undefined;
      const ownerA = propA ? ownerMap.get(propA.ownerId) : undefined;
      const ownerB = propB ? ownerMap.get(propB.ownerId) : undefined;
      const cmp = compareCodes(
        getPropertyCode(propA, ownerA),
        getPropertyCode(propB, ownerB),
        'asc'
      );
      if (cmp !== 0) return cmp;
      return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
    });
  }, [tenants, resolveContract, filterComp, propertyMap, ownerMap, getPropertyCode]);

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

  // Prioriza sempre o lançamento mais completo (com cobrança salva ou pago) caso haja mais de um
  const paymentByContractComp = useMemo(() => {
    const map = new Map<string, Payment>();
    const scorePayment = (p: Payment) =>
      (p.boletoDetails ? 4 : 0) +
      (p.status === 'Pago' ? 2 : 0) +
      (p.ownerPaymentStatus === 'Pago' ? 1 : 0);

    for (const p of payments) {
      const key = `${p.contractId}:${p.competence}`;
      const existing = map.get(key);
      if (!existing || scorePayment(p) > scorePayment(existing)) {
        map.set(key, p);
      }
    }
    return map;
  }, [payments]);

  const getPaymentForCompetence = useCallback(
    (tenant: Tenant): Payment | undefined => {
      const linkedContracts = contracts.filter(
        c =>
          c.tenantId === tenant.id &&
          (!tenant.propertyId || c.propertyId === tenant.propertyId)
      );
      for (const c of linkedContracts) {
        const found = paymentByContractComp.get(`${c.id}:${filterComp}`);
        if (found) return found;
      }
      if (tenant.propertyId) {
        return paymentByContractComp.get(`${tenant.propertyId}:${filterComp}`);
      }
      return undefined;
    },
    [contracts, paymentByContractComp, filterComp]
  );

  // Localiza o recibo gerado desta competência para o Inquilino ou Proprietário
  const findTenantReceiptForCompetence = useCallback(
    (tenant: Tenant): Receipt | undefined => {
      const compBR = filterComp.split('-').reverse().join('/');
      return receipts.find(
        r =>
          r.type === 'Inquilino' &&
          r.status !== 'Pendente' &&
          (r.payer === tenant.name || r.tenantName === tenant.name) &&
          r.competence === compBR
      );
    },
    [receipts, filterComp]
  );

  const findOwnerReceiptForCompetence = useCallback(
    (tenant: Tenant, ownerName?: string): Receipt | undefined => {
      const compBR = filterComp.split('-').reverse().join('/');
      const targetOwner = ownerName || 'Proprietário';
      return receipts.find(
        r =>
          r.type === 'Proprietário' &&
          r.status !== 'Pendente' &&
          r.receiver === targetOwner &&
          (!r.tenantName || r.tenantName === tenant.name) &&
          r.competence === compBR
      );
    },
    [receipts, filterComp]
  );

  const isTenantOverdue = useCallback(
    (tenant: Tenant, payment?: Payment): boolean => {
      if (payment?.status === 'Pago' || payment?.status === 'Cancelado') return false;
      if (payment?.status === 'Atrasado') return true;
      const contract = resolveContract(tenant);
      const tCharge = extractTenantCharge(payment);
      const dueStr =
        tCharge?.dueDate ||
        payment?.dueDate ||
        getDueDateForCompetence(filterComp, contract?.dueDay);
      const todayStr = new Date().toISOString().slice(0, 10);
      return todayStr > dueStr;
    },
    [resolveContract, extractTenantCharge, getDueDateForCompetence, filterComp]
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

      const existingPayment = getPaymentForCompetence(tenant);
      const tCharge = extractTenantCharge(existingPayment);
      const oCharge = extractOwnerCharge(existingPayment);
      const baseRent = getEffectiveRent();

      const grossForOwner = oCharge?.baseValue ?? tCharge?.baseValue ?? existingPayment?.value ?? baseRent;

      const adminFeeRate = (owner?.commission ?? 10) / 100;
      const monthlyAdminFee = grossForOwner * adminFeeRate;

      const contract = resolveContract(tenant);
      const contractFeeRate = (owner?.contractFee || 0) / 100;
      const totalContractFee = tenant.isFreeFromContractFee ? 0 : grossForOwner * contractFeeRate;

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

      const savedMaint =
        existingPayment?.maintenanceTotal ??
        (existingPayment?.maintenanceDeductions?.reduce((s, i) => s + (i.value || 0), 0) || 0);

      const totalAgencyFees = monthlyAdminFee + currentContractFee;
      const netRepasse = grossForOwner - totalAgencyFees - savedMaint;

      const tenantChargeTotal = tCharge
        ? tCharge.totalValue
        : existingPayment?.paidValue && existingPayment.status === 'Pago'
        ? existingPayment.paidValue
        : baseRent;

      return {
        property,
        owner,
        contract,
        rent: baseRent,
        grossForOwner,
        tenantChargeTotal,
        monthlyAdminFee,
        contractFeeCharged: currentContractFee,
        totalAgencyFees,
        maintenanceTotal: savedMaint,
        netRepasse,
      };
    },
    [
      propertyMap,
      ownerMap,
      filterComp,
      resolveContract,
      getPaymentForCompetence,
      extractTenantCharge,
      extractOwnerCharge,
    ]
  );

  const filteredRentals = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return activeRentals.filter(tenant => {
      if (term) {
        const prop = tenant.propertyId ? propertyMap.get(tenant.propertyId) : undefined;
        const owner = prop ? ownerMap.get(prop.ownerId) : undefined;
        const code = getPropertyCode(prop, owner).toLowerCase();
        const ownerBase = normalizeOwnerBaseCode(owner?.code).toLowerCase();
        const matchesSearch =
          tenant.name.toLowerCase().includes(term) ||
          code.includes(term) ||
          ownerBase.includes(term) ||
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
    getPropertyCode,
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

  const resolveValidContractId = async (tenant: Tenant, existingPayment?: Payment): Promise<string | null> => {
    if (existingPayment?.contractId) return existingPayment.contractId;
    const existing = resolveContract(tenant);
    if (existing?.id) return existing.id;
    if (onEnsureContract) {
      return await onEnsureContract(tenant);
    }
    return tenant.propertyId || null;
  };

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
          const contractId = await resolveValidContractId(tenant, payment);
          if (!contractId) continue;
          const dueDate =
            payment?.dueDate ||
            getDueDateForCompetence(filterComp, financials.contract?.dueDay);
          await onPaymentUpdate({
            ...payment,
            id: payment?.id,
            contractId,
            competence: filterComp,
            dueDate,
            value: payment?.value ?? financials.rent,
            status: 'Atrasado',
            boletoDetails: payment?.boletoDetails,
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

  // ── Monta linhas de itens de uma Cobrança de Inquilino ──
  const buildTenantChargeLines = (
    charge: TenantChargeSnapshot | undefined,
    fallbackRent: number
  ): { lines: string[]; total: number } => {
    if (!charge) {
      return {
        lines: [
          `Aluguel: R$ ${fallbackRent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
        ],
        total: fallbackRent,
      };
    }

    const lines: string[] = [];
    lines.push(
      `Aluguel: R$ ${Number(charge.baseValue || 0).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
      })}`
    );
    if (charge.condominio && charge.condominio > 0) {
      lines.push(
        `Condomínio: R$ ${charge.condominio.toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
        })}`
      );
    }
    if (charge.iptu && charge.iptu > 0) {
      lines.push(
        `IPTU${charge.iptuInstallment ? ` (Parc. ${charge.iptuInstallment})` : ''}: R$ ${charge.iptu.toLocaleString(
          'pt-BR',
          { minimumFractionDigits: 2 }
        )}`
      );
    }
    if (charge.agua && charge.agua > 0) {
      lines.push(
        `Água: R$ ${charge.agua.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    }
    if (charge.luz && charge.luz > 0) {
      lines.push(
        `Luz: R$ ${charge.luz.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    }
    if (charge.internet && charge.internet > 0) {
      lines.push(
        `Internet: R$ ${charge.internet.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    }
    if (charge.outros && charge.outros > 0) {
      lines.push(
        `Outros: R$ ${charge.outros.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    }
    if (charge.multa && charge.multa > 0) {
      lines.push(
        `Multa/Encargos: R$ ${charge.multa.toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
        })}`
      );
    }
    return { lines, total: charge.totalValue };
  };

  // ── Mensagem de WhatsApp ("Enviar Lembrete") com TODAS as informações da Cobrança ──
  const buildTenantWhatsAppUrl = (
    tenant: Tenant,
    financials: NonNullable<ReturnType<typeof calculateFinancials>>,
    payment?: Payment
  ) => {
    const phone = formatWhatsAppNumber(tenant.phone, '');
    const tCharge = extractTenantCharge(payment);
    const dueStr = formatDateBR(
      tCharge?.dueDate ||
        payment?.dueDate ||
        getDueDateForCompetence(filterComp, financials.contract?.dueDay)
    );
    const compBR = filterComp.split('-').reverse().join('/');
    const isPaid = payment?.status === 'Pago';
    const overdue = isTenantOverdue(tenant, payment);
    const { lines, total } = buildTenantChargeLines(tCharge, financials.rent);
    const itemLines = lines.map(l => `• ${l}`).join('\n');
    const paymentCodeOrPix = tCharge?.barcodeOrPix?.trim() || settings.pixKey?.trim() || '';

    let msg = '';
    if (isPaid) {
      msg = `Olá ${tenant.name}! Tudo bem?\nConfirmamos o recebimento referente a *${compBR}* do imóvel *${financials.property.address}*:\n\n${itemLines}\n• *Total Pago: R$ ${(
        payment?.paidValue || total
      ).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}*\n\nMuito obrigado! — *${
        settings.name
      }*`;
    } else {
      const headerLine = overdue
        ? `Identificamos em aberto a cobrança referente à competência *${compBR}* do imóvel *${financials.property.address}* (vencimento em *${dueStr}*):`
        : `Segue o lembrete e detalhamento da cobrança referente à competência *${compBR}* do imóvel *${financials.property.address}*:`;

      msg = `Olá ${tenant.name}, tudo bem? Aqui é da *${settings.name}*.\n${headerLine}\n\n• *Vencimento: ${dueStr}*\n${itemLines}\n• *Valor Total: R$ ${total.toLocaleString(
        'pt-BR',
        { minimumFractionDigits: 2 }
      )}*${
        paymentCodeOrPix ? `\n\n*Dados para Pagamento (PIX):*\n${paymentCodeOrPix}` : ''
      }${tCharge?.notes ? `\n\n*Observações:* ${tCharge.notes}` : ''}\n\nQualquer dúvida estamos à disposição!`;
    }

    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  // ── Mensagem de WhatsApp para Proprietário com informações do Demonstrativo/Repasse ──
  const buildOwnerWhatsAppUrl = (
    tenant: Tenant,
    financials: NonNullable<ReturnType<typeof calculateFinancials>>,
    payment?: Payment
  ) => {
    const ownerPhone = formatWhatsAppNumber(financials.owner?.phone, '');
    const compBR = filterComp.split('-').reverse().join('/');
    const isRepassed = payment?.ownerPaymentStatus === 'Pago';
    const oCharge = extractOwnerCharge(payment);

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

    const dueInfo = oCharge?.dueDate
      ? `\n• Data prevista: *${formatDateBR(oCharge.dueDate)}*`
      : '';
    const pixInfo = oCharge?.barcodeOrPix
      ? `\n• PIX / Conta: *${oCharge.barcodeOrPix}*`
      : '';
    const notesInfo = oCharge?.notes ? `\n\n*Observações:* ${oCharge.notes}` : '';

    const msg = `Olá ${financials.owner?.name || ''}! Tudo bem? Aqui é da *${settings.name}*.\nSegue o demonstrativo de ${
      isRepassed ? 'repasse realizado' : 'repasse / fechamento'
    } referente a *${compBR}* (${financials.property.address} — Inq. ${tenant.name}):${dueInfo}\n\n• Aluguel Bruto: R$ ${financials.grossForOwner.toLocaleString(
      'pt-BR',
      { minimumFractionDigits: 2 }
    )}\n• (-) Taxas da Corretora: R$ ${financials.totalAgencyFees.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
    })}\n${maintLines}• *(=) Valor Líquido: R$ ${financials.netRepasse.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
    })}*${pixInfo}${
      isRepassed && payment?.ownerPaymentDate
        ? `\n\nData da baixa do repasse: ${formatDateBR(payment.ownerPaymentDate)}`
        : ''
    }${notesInfo}`;

    return `https://wa.me/${ownerPhone}?text=${encodeURIComponent(msg)}`;
  };

  // ── Preenche o formulário do Modal "Emitir Cobrança" com TODOS os dados salvos ──
  const populateCobrancaFields = useCallback(
    (tenantId: string, targetType: 'Inquilino' | 'Proprietário') => {
      setCobrancaTenantId(tenantId);
      setCobrancaTargetType(targetType);
      const tenant =
        activeRentals.find(t => t.id === tenantId) || tenants.find(t => t.id === tenantId);
      if (!tenant) return;

      const financials = calculateFinancials(tenant);
      const existing = getPaymentForCompetence(tenant);
      const defaultDue =
        existing?.dueDate ||
        getDueDateForCompetence(filterComp, financials?.contract?.dueDay);

      if (targetType === 'Inquilino') {
        const savedTenantCharge = extractTenantCharge(existing);
        const overdue = isTenantOverdue(tenant, existing);
        setCobrancaDueDate(savedTenantCharge?.dueDate || defaultDue);
        setCobrancaBaseValue(savedTenantCharge?.baseValue ?? financials?.rent ?? 0);
        setCobrancaCondominio(
          savedTenantCharge?.condominio ?? financials?.property.condoValue ?? 0
        );
        setCobrancaIptu(savedTenantCharge?.iptu ?? financials?.property.iptuValue ?? 0);
        setCobrancaIptuInstallment(savedTenantCharge?.iptuInstallment || '');
        setCobrancaAgua(savedTenantCharge?.agua ?? 0);
        setCobrancaLuz(savedTenantCharge?.luz ?? 0);
        setCobrancaInternet(savedTenantCharge?.internet ?? 0);
        setCobrancaOutros(savedTenantCharge?.outros ?? 0);
        setCobrancaApplyPenalty(savedTenantCharge?.applyPenalty ?? overdue);
        setCobrancaLateMonths(savedTenantCharge?.lateMonths ?? (overdue ? 1 : 0));
        setCobrancaBarcodeOrPix(savedTenantCharge?.barcodeOrPix ?? settings.pixKey ?? '');
        setCobrancaNotes(savedTenantCharge?.notes || '');
      } else {
        const savedOwnerCharge = extractOwnerCharge(existing);
        const savedTenantCharge = extractTenantCharge(existing);
        setCobrancaDueDate(savedOwnerCharge?.dueDate || new Date().toISOString().slice(0, 10));
        setCobrancaBaseValue(
          savedOwnerCharge?.baseValue ??
            savedTenantCharge?.baseValue ??
            existing?.value ??
            financials?.rent ??
            0
        );
        setMaintenanceItems(existing?.maintenanceDeductions || []);
        setNewMaintDesc('');
        setNewMaintVal('');
        const ownerPixOrBank =
          financials?.owner?.pix ||
          [financials?.owner?.bank, financials?.owner?.account].filter(Boolean).join(' - ') ||
          '';
        setCobrancaBarcodeOrPix(savedOwnerCharge?.barcodeOrPix ?? ownerPixOrBank);
        setCobrancaNotes(savedOwnerCharge?.notes || '');
      }
    },
    [
      activeRentals,
      tenants,
      calculateFinancials,
      getPaymentForCompetence,
      getDueDateForCompetence,
      filterComp,
      extractTenantCharge,
      extractOwnerCharge,
      isTenantOverdue,
      settings.pixKey,
    ]
  );

  const openCobrancaModal = (
    targetType: 'Inquilino' | 'Proprietário',
    preselectedTenant?: Tenant
  ) => {
    const firstTenant = preselectedTenant || filteredRentals[0] || activeRentals[0];
    setIsCobrancaModalOpen(true);
    if (firstTenant) {
      populateCobrancaFields(firstTenant.id, targetType);
    } else {
      setCobrancaTargetType(targetType);
      setCobrancaTenantId('');
    }
  };

  const selectedCobrancaTenant = useMemo(
    () => tenants.find(t => t.id === cobrancaTenantId) || null,
    [tenants, cobrancaTenantId]
  );

  const selectedCobrancaFinancials = useMemo(
    () => (selectedCobrancaTenant ? calculateFinancials(selectedCobrancaTenant) : null),
    [selectedCobrancaTenant, calculateFinancials]
  );

  const computedMultaCobranca = cobrancaApplyPenalty
    ? Number(cobrancaBaseValue || 0) * 0.1 +
      Number(cobrancaBaseValue || 0) * 0.01 * Number(cobrancaLateMonths || 0)
    : 0;

  const modalMaintTotal = useMemo(
    () => maintenanceItems.reduce((sum, i) => sum + (Number(i.value) || 0), 0),
    [maintenanceItems]
  );

  const computedTenantCobrancaTotal =
    Number(cobrancaBaseValue || 0) +
    Number(cobrancaCondominio || 0) +
    Number(cobrancaIptu || 0) +
    Number(cobrancaAgua || 0) +
    Number(cobrancaLuz || 0) +
    Number(cobrancaInternet || 0) +
    Number(cobrancaOutros || 0) +
    computedMultaCobranca;

  const computedOwnerAgencyFees = useMemo(() => {
    if (!selectedCobrancaFinancials || !selectedCobrancaTenant) return 0;
    const owner = selectedCobrancaFinancials.owner;
    const adminFee = (Number(cobrancaBaseValue || 0) * (owner?.commission ?? 10)) / 100;
    const ratio =
      selectedCobrancaFinancials.grossForOwner > 0
        ? selectedCobrancaFinancials.contractFeeCharged / selectedCobrancaFinancials.grossForOwner
        : 0;
    return adminFee + Number(cobrancaBaseValue || 0) * ratio;
  }, [selectedCobrancaFinancials, selectedCobrancaTenant, cobrancaBaseValue]);

  const computedOwnerNetCobranca =
    Number(cobrancaBaseValue || 0) - computedOwnerAgencyFees - modalMaintTotal;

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

  // ── Imprime o Aviso de Cobrança / Demonstrativo formatado em nova janela segura ──
  const printCobrancaDocument = (
    tenant: Tenant,
    financials: NonNullable<ReturnType<typeof calculateFinancials>>,
    targetType: 'Inquilino' | 'Proprietário',
    tenantCharge: TenantChargeSnapshot | undefined,
    ownerCharge: OwnerChargeSnapshot | undefined,
    maintList: MaintenanceDeduction[]
  ) => {
    const compBR = filterComp.split('-').reverse().join('/');
    const safeLogo =
      settings.logo && /^https?:\/\//i.test(settings.logo) ? escapeHtml(settings.logo) : '';
    const safeAgency = escapeHtml(settings.name);
    const safeCreci = escapeHtml(settings.creci);
    const safeCpf = escapeHtml(formatCPF(settings.cnpj || ''));
    const safeAgencyPhone = escapeHtml(formatPhone(settings.phone));

    const isTenantDoc = targetType === 'Inquilino';
    const docTitle = isTenantDoc
      ? 'AVISO DE COBRANÇA DE LOCAÇÃO'
      : 'DEMONSTRATIVO DE REPASSE AO PROPRIETÁRIO';
    const partyLabel = isTenantDoc ? 'Locatário / Inquilino' : 'Locador / Proprietário';
    const partyName = escapeHtml(
      isTenantDoc ? tenant.name : financials.owner?.name || 'Proprietário'
    );
    const propAddress = escapeHtml(financials.property.address);
    const activeDue = isTenantDoc ? tenantCharge?.dueDate : ownerCharge?.dueDate;
    const activeTotal = isTenantDoc
      ? tenantCharge?.totalValue || 0
      : ownerCharge?.totalValue || 0;
    const activePix = isTenantDoc ? tenantCharge?.barcodeOrPix : ownerCharge?.barcodeOrPix;
    const activeNotes = isTenantDoc ? tenantCharge?.notes : ownerCharge?.notes;

    const dueFormatted = escapeHtml(formatDateBR(activeDue));
    const totalFormatted = escapeHtml(
      activeTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })
    );

    const rowsHtml =
      isTenantDoc && tenantCharge
        ? [
            [
              'Aluguel Base',
              `R$ ${Number(tenantCharge.baseValue || 0).toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
              })}`,
            ],
            ...(tenantCharge.condominio
              ? [
                  [
                    'Condomínio',
                    `R$ ${tenantCharge.condominio.toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                    })}`,
                  ],
                ]
              : []),
            ...(tenantCharge.iptu
              ? [
                  [
                    `IPTU${
                      tenantCharge.iptuInstallment
                        ? ` (Parcela ${escapeHtml(tenantCharge.iptuInstallment)})`
                        : ''
                    }`,
                    `R$ ${tenantCharge.iptu.toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                    })}`,
                  ],
                ]
              : []),
            ...(tenantCharge.agua
              ? [
                  [
                    'Água',
                    `R$ ${tenantCharge.agua.toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                    })}`,
                  ],
                ]
              : []),
            ...(tenantCharge.luz
              ? [
                  [
                    'Luz',
                    `R$ ${tenantCharge.luz.toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                    })}`,
                  ],
                ]
              : []),
            ...(tenantCharge.internet
              ? [
                  [
                    'Internet',
                    `R$ ${tenantCharge.internet.toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                    })}`,
                  ],
                ]
              : []),
            ...(tenantCharge.outros
              ? [
                  [
                    'Outros Encargos',
                    `R$ ${tenantCharge.outros.toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                    })}`,
                  ],
                ]
              : []),
            ...(tenantCharge.multa
              ? [
                  [
                    'Multa / Juros de Atraso',
                    `R$ ${tenantCharge.multa.toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                    })}`,
                  ],
                ]
              : []),
          ]
            .map(
              ([label, val]) =>
                `<tr><td>${label}</td><td style="text-align:right;font-weight:700;">${escapeHtml(
                  val
                )}</td></tr>`
            )
            .join('')
        : [
            [
              `Aluguel Bruto (Inq. ${escapeHtml(tenant.name)})`,
              `R$ ${Number(ownerCharge?.baseValue || 0).toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
              })}`,
            ],
            [
              '(-) Taxas da Corretora',
              `- R$ ${computedOwnerAgencyFees.toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
              })}`,
            ],
            ...maintList.map(m => [
              `(-) Despesa / Manutenção: ${escapeHtml(m.description)}`,
              `- R$ ${m.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            ]),
          ]
            .map(
              ([label, val]) =>
                `<tr><td>${label}</td><td style="text-align:right;font-weight:700;">${escapeHtml(
                  val
                )}</td></tr>`
            )
            .join('');

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>${docTitle} - ${escapeHtml(compBR)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1e293b; background: #f1f5f9; padding: 32px 16px; margin: 0; }
    .sheet { max-width: 780px; margin: 0 auto; background: #fff; border-radius: 16px; padding: 40px; border: 1px solid #cbd5e1; box-shadow: 0 12px 30px rgba(0,0,0,0.08); }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 24px; }
    .title { font-size: 20px; font-weight: 900; color: #0f172a; margin: 0; }
    .badge { display: inline-block; padding: 5px 12px; border-radius: 999px; background: #fef3c7; color: #92400e; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; }
    .box-label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.08em; margin-bottom: 4px; }
    .box-val { font-size: 15px; font-weight: 800; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    th, td { padding: 12px 14px; border-bottom: 1px dashed #cbd5e1; font-size: 14px; text-align: left; }
    th { background: #f8fafc; font-size: 11px; text-transform: uppercase; color: #64748b; letter-spacing: 0.08em; border-bottom: 1px solid #cbd5e1; }
    .pay-box { background: #fffbeb; border: 1.5px dashed #d97706; border-radius: 12px; padding: 18px; margin-bottom: 20px; }
    .total-bar { display: flex; justify-content: space-between; align-items: center; background: #0f172a; color: #fff; padding: 20px 26px; border-radius: 14px; }
    .print-btn { position: fixed; right: 28px; bottom: 28px; background: #b8965a; color: #fff; border: none; padding: 14px 26px; border-radius: 999px; font-weight: 800; cursor: pointer; box-shadow: 0 10px 25px rgba(0,0,0,0.2); }
    @media print { body { background: #fff; padding: 0; } .sheet { box-shadow: none; border: 1px solid #94a3b8; } .print-btn { display: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        ${safeLogo ? `<img src="${safeLogo}" alt="${safeAgency}" style="max-height:54px;max-width:170px;object-fit:contain;margin-bottom:8px;" />` : ''}
        <h1 class="title">${safeAgency}</h1>
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:#64748b;margin-top:2px;">Corretora de Imóveis</div>
        <div style="font-size:12.5px;color:#64748b;margin-top:6px;">
          ${safeCreci ? `<span style="display:inline-block;padding:2px 10px;border-radius:999px;background:#fef3c7;color:#92400e;font-weight:800;margin-right:6px;">CRECI ${safeCreci}</span>` : ''}${safeCpf ? `CPF: <strong>${safeCpf}</strong> ` : ''}${safeAgencyPhone ? `· Tel: ${safeAgencyPhone}` : ''}
        </div>
      </div>
      <div style="text-align:right;">
        <div class="badge">${docTitle}</div>
        <div style="font-size:13px;color:#475569;margin-top:8px;">Competência: <strong>${escapeHtml(compBR)}</strong></div>
        <div style="font-size:14px;color:#dc2626;margin-top:4px;">${
          isTenantDoc ? 'Vencimento' : 'Data Prevista'
        }: <strong>${dueFormatted}</strong></div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <div class="box-label">${partyLabel}</div>
        <div class="box-val">${partyName}</div>
      </div>
      <div class="box">
        <div class="box-label">Imóvel</div>
        <div class="box-val">${propAddress}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Descrição da Composição</th>
          <th style="text-align:right;">Valor</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    ${
      activePix
        ? `<div class="pay-box">
            <div class="box-label" style="color:#92400e;">${
              isTenantDoc
                ? 'Dados para Pagamento (Chave PIX / Instrução)'
                : 'Chave PIX / Conta Bancária do Proprietário'
            }</div>
            <div style="font-family:monospace;font-size:15px;font-weight:800;word-break:break-all;margin-top:4px;">${escapeHtml(
              activePix
            )}</div>
          </div>`
        : ''
    }

    ${
      activeNotes
        ? `<div class="box" style="margin-bottom:20px;">
            <div class="box-label">Observações</div>
            <div style="font-size:13.5px;white-space:pre-wrap;">${escapeHtml(activeNotes)}</div>
          </div>`
        : ''
    }

    <div class="total-bar">
      <span style="font-size:13px;text-transform:uppercase;letter-spacing:0.1em;">${
        isTenantDoc ? 'Valor Total da Cobrança' : 'Valor Líquido a Repassar'
      }</span>
      <span style="font-size:28px;font-weight:900;">R$ ${totalFormatted}</span>
    </div>
  </div>
  <button class="print-btn" onclick="window.print()">Imprimir / Salvar PDF</button>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (win) {
      win.opener = null;
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  // ── Imprime o Recibo Oficial de Pagamento em nova janela segura ──
  const printReceiptDocument = (receipt: Receipt) => {
    const safeLogo =
      settings.logo && /^https?:\/\//i.test(settings.logo) ? escapeHtml(settings.logo) : '';
    const safeCompanyName = escapeHtml(settings.name);
    const safeCpf = escapeHtml(formatCPF(settings.cnpj || ''));
    const safeCreci = escapeHtml(settings.creci);
    const safePhone = escapeHtml(formatPhone(settings.phone));
    const safeNumber = escapeHtml(receipt.number);
    const safeDate = escapeHtml(formatDateBR(receipt.date));
    const safePayer = escapeHtml(receipt.payer);
    const safeReceiver = escapeHtml(receipt.receiver);
    const safeType = escapeHtml(receipt.type);
    const safeTenantName = escapeHtml(receipt.tenantName);
    const safeOwnerName = escapeHtml(receipt.ownerName);
    const safePropertyAddress = escapeHtml(receipt.propertyAddress);
    const safeCompetence = escapeHtml(receipt.competence);
    const safeDescription = escapeHtml(receipt.description);
    const safeValue = escapeHtml(
      receipt.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })
    );

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <title>Recibo #${safeNumber}</title>
  <style>
    body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #1e293b; background: #f1f5f9; margin: 0; padding: 36px 18px; line-height: 1.6; }
    .receipt-container { background: #ffffff; max-width: 780px; margin: 0 auto; border-radius: 16px; padding: 44px; box-shadow: 0 20px 40px rgba(0,0,0,0.08); }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 24px; margin-bottom: 30px; }
    .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 28px; }
    .party-box { background: #f8fafc; padding: 18px; border-radius: 12px; border: 1px solid #e2e8f0; }
    .party-box h4 { margin: 0 0 6px 0; color: #64748b; font-size: 11px; text-transform: uppercase; letter-spacing: 1.2px; }
    .party-box p { margin: 0; font-size: 16px; font-weight: 800; color: #0f172a; }
    .details-row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px dashed #e2e8f0; font-size: 14px; }
    .description-box { background: #f8fafc; border-radius: 12px; padding: 20px; margin: 20px 0; font-size: 14px; white-space: pre-wrap; color: #334155; border-left: 4px solid #b8965a; }
    .total-box { background: #0f172a; color: white; padding: 20px 36px; border-radius: 14px; text-align: right; display: inline-block; }
    .print-btn { position: fixed; bottom: 32px; right: 32px; background: #b8965a; color: white; border: none; padding: 14px 28px; border-radius: 40px; font-size: 15px; font-weight: bold; cursor: pointer; box-shadow: 0 10px 25px rgba(0,0,0,0.25); }
    @media print { body { padding: 0; background: white; } .receipt-container { box-shadow: none; padding: 20px; } .print-btn { display: none !important; } .total-box { background: white !important; color: #0f172a !important; border: 2px solid #0f172a; } }
  </style>
</head>
<body>
  <div class="receipt-container">
    <div class="header">
      <div>
        ${safeLogo ? `<img src="${safeLogo}" alt="${safeCompanyName}" style="max-height:56px;max-width:170px;object-fit:contain;margin-bottom:8px;" />` : ''}
        <h1 style="margin:0;font-size:24px;font-weight:900;">${safeCompanyName}</h1>
        <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:#64748b;margin-top:2px;">Corretora de Imóveis</div>
        <div style="margin-top:8px;font-size:13px;color:#64748b;">
          ${safeCreci ? `<span style="display:inline-block;padding:2px 10px;border-radius:999px;background:#fef3c7;color:#92400e;font-weight:800;margin-right:6px;">CRECI ${safeCreci}</span>` : ''}${safeCpf ? `CPF: <strong>${safeCpf}</strong> · ` : ''}${safePhone ? `Tel: <strong>${safePhone}</strong>` : ''}
        </div>
      </div>
      <div style="text-align:right;">
        <h2 style="margin:0;color:#b8965a;font-size:26px;font-weight:900;">RECIBO DE PAGAMENTO</h2>
        <div style="font-size:13px;font-weight:800;margin-top:4px;">Nº ${safeNumber}</div>
        <div style="font-size:12.5px;color:#64748b;margin-top:4px;">Data: <strong>${safeDate}</strong></div>
      </div>
    </div>

    <div class="parties">
      <div class="party-box">
        <h4>Recebemos de (Pagador)</h4>
        <p>${safePayer}</p>
      </div>
      <div class="party-box">
        <h4>Em favor de (Recebedor)</h4>
        <p>${safeReceiver}</p>
      </div>
    </div>

    <div>
      <div class="details-row"><span style="color:#64748b;font-weight:700;">TIPO</span><span style="font-weight:700;">${
        safeType === 'Inquilino' ? 'Recebimento de Aluguel (Inquilino)' : 'Repasse de Locação (Proprietário)'
      }</span></div>
      ${safePropertyAddress ? `<div class="details-row"><span style="color:#64748b;font-weight:700;">IMÓVEL</span><span style="font-weight:700;">${safePropertyAddress}</span></div>` : ''}
      ${safeCompetence ? `<div class="details-row"><span style="color:#64748b;font-weight:700;">COMPETÊNCIA</span><span style="font-weight:700;">${safeCompetence}</span></div>` : ''}
      ${safeTenantName ? `<div class="details-row"><span style="color:#64748b;font-weight:700;">INQUILINO</span><span style="font-weight:700;">${safeTenantName}</span></div>` : ''}
      ${safeOwnerName ? `<div class="details-row"><span style="color:#64748b;font-weight:700;">PROPRIETÁRIO</span><span style="font-weight:700;">${safeOwnerName}</span></div>` : ''}
    </div>

    ${safeDescription ? `<div class="description-box">${safeDescription}</div>` : ''}

    <div style="display:flex;justify-content:flex-end;margin-top:28px;">
      <div class="total-box">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.2px;opacity:0.85;">Valor Total Pago</div>
        <div style="font-size:32px;font-weight:900;">R$ ${safeValue}</div>
      </div>
    </div>

    <div style="margin-top:56px;text-align:center;">
      <div style="width:280px;border-top:1px solid #94a3b8;margin:0 auto 6px auto;"></div>
      <div style="font-size:13.5px;font-weight:800;">${safeCompanyName} — Corretora de Imóveis</div>
      ${safeCreci ? `<div style="font-size:12.5px;font-weight:800;color:#92400e;margin-top:2px;">CRECI ${safeCreci}</div>` : ''}
    </div>
  </div>
  <button class="print-btn" onclick="window.print()">Imprimir / Salvar PDF</button>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (win) {
      win.opener = null;
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  // ── Salva os dados da Cobrança / Demonstrativo sem sobrescrever a outra parte ──
  const handleSaveCobranca = async (shouldPrint: boolean) => {
    if (!selectedCobrancaTenant || !selectedCobrancaFinancials) {
      toast.warning('Selecione um inquilino/proprietário válido.');
      return;
    }

    setIsSavingCobranca(true);
    try {
      const existingPayment = getPaymentForCompetence(selectedCobrancaTenant);
      const contractId = await resolveValidContractId(selectedCobrancaTenant, existingPayment);
      if (!contractId) {
        toast.error('Não foi possível localizar ou criar o contrato deste imóvel.');
        return;
      }

      const dueUsed =
        cobrancaDueDate ||
        existingPayment?.dueDate ||
        getDueDateForCompetence(filterComp, selectedCobrancaFinancials.contract?.dueDay);

      const prevTenantCharge = extractTenantCharge(existingPayment);
      const prevOwnerCharge = extractOwnerCharge(existingPayment);

      const nextTenantCharge: TenantChargeSnapshot | undefined =
        cobrancaTargetType === 'Inquilino'
          ? {
              generatedAt: new Date().toISOString(),
              dueDate: dueUsed,
              baseValue: Number(cobrancaBaseValue || 0),
              condominio: Number(cobrancaCondominio || 0),
              iptu: Number(cobrancaIptu || 0),
              iptuInstallment: cobrancaIptuInstallment.trim(),
              agua: Number(cobrancaAgua || 0),
              luz: Number(cobrancaLuz || 0),
              internet: Number(cobrancaInternet || 0),
              outros: Number(cobrancaOutros || 0),
              multa: Number(computedMultaCobranca.toFixed(2)),
              lateMonths: Number(cobrancaLateMonths || 0),
              applyPenalty: cobrancaApplyPenalty,
              barcodeOrPix: cobrancaBarcodeOrPix.trim(),
              notes: cobrancaNotes.trim(),
              totalValue: Number(computedTenantCobrancaTotal.toFixed(2)),
            }
          : prevTenantCharge;

      const nextOwnerCharge: OwnerChargeSnapshot | undefined =
        cobrancaTargetType === 'Proprietário'
          ? {
              generatedAt: new Date().toISOString(),
              dueDate: dueUsed,
              baseValue: Number(cobrancaBaseValue || 0),
              barcodeOrPix: cobrancaBarcodeOrPix.trim(),
              notes: cobrancaNotes.trim(),
              totalValue: Number(computedOwnerNetCobranca.toFixed(2)),
            }
          : prevOwnerCharge;

      const combinedDetails: BoletoDetails =
        cobrancaTargetType === 'Inquilino' && nextTenantCharge
          ? {
              ...nextTenantCharge,
              targetType: 'Inquilino',
              tenantCharge: nextTenantCharge,
              ownerCharge: nextOwnerCharge,
            }
          : {
              generatedAt: nextOwnerCharge?.generatedAt || new Date().toISOString(),
              targetType: 'Proprietário',
              dueDate: nextOwnerCharge?.dueDate || dueUsed,
              baseValue: nextOwnerCharge?.baseValue ?? Number(cobrancaBaseValue || 0),
              barcodeOrPix: nextOwnerCharge?.barcodeOrPix,
              notes: nextOwnerCharge?.notes,
              totalValue: nextOwnerCharge?.totalValue ?? Number(computedOwnerNetCobranca.toFixed(2)),
              tenantCharge: nextTenantCharge,
              ownerCharge: nextOwnerCharge,
            };

      const paymentPayload: Omit<Payment, 'id'> & { id?: string } = {
        id: existingPayment?.id,
        contractId,
        competence: filterComp,
        dueDate:
          cobrancaTargetType === 'Inquilino' ? dueUsed : existingPayment?.dueDate || dueUsed,
        value: Number(cobrancaBaseValue || 0),
        status: existingPayment?.status || 'Pendente',
        paymentDate: existingPayment?.paymentDate,
        paidValue:
          cobrancaTargetType === 'Inquilino' &&
          existingPayment?.status === 'Pago' &&
          nextTenantCharge
            ? nextTenantCharge.totalValue
            : existingPayment?.paidValue,
        ownerPaymentStatus: existingPayment?.ownerPaymentStatus || 'Pendente',
        ownerPaymentDate: existingPayment?.ownerPaymentDate,
        maintenanceDeductions:
          cobrancaTargetType === 'Proprietário'
            ? maintenanceItems
            : existingPayment?.maintenanceDeductions,
        maintenanceTotal:
          cobrancaTargetType === 'Proprietário'
            ? modalMaintTotal
            : existingPayment?.maintenanceTotal,
        boletoDetails: combinedDetails,
        observations: existingPayment?.observations || '',
      };

      const ok = await onPaymentUpdate(paymentPayload);
      if (ok === false) return;

      // Se já existia um Recibo Gerado para esta competência, sincroniza os novos valores nele também
      if (onUpdateReceipt) {
        const compFormatted = filterComp.split('-').reverse().join('/');
        if (cobrancaTargetType === 'Inquilino' && nextTenantCharge) {
          const existingTenantRec = findTenantReceiptForCompetence(selectedCobrancaTenant);
          if (existingTenantRec) {
            const { lines, total } = buildTenantChargeLines(
              nextTenantCharge,
              selectedCobrancaFinancials.rent
            );
            await onUpdateReceipt({
              ...existingTenantRec,
              value: total,
              description: `Composição do Pagamento (${compFormatted}):\n• ${lines.join('\n• ')}${
                nextTenantCharge.notes ? `\n\nObservações: ${nextTenantCharge.notes}` : ''
              }`,
            });
          }
        } else if (cobrancaTargetType === 'Proprietário' && nextOwnerCharge) {
          const ownerReceiverName = selectedCobrancaFinancials.owner?.name || 'Proprietário';
          const existingOwnerRec = findOwnerReceiptForCompetence(
            selectedCobrancaTenant,
            ownerReceiverName
          );
          if (existingOwnerRec) {
            const maintReceiptLines =
              maintenanceItems.length > 0
                ? maintenanceItems
                    .map(
                      m =>
                        `• (-) Despesa (${m.description}): R$ ${m.value.toLocaleString('pt-BR', {
                          minimumFractionDigits: 2,
                        })}`
                    )
                    .join('\n') + '\n'
                : '';
            await onUpdateReceipt({
              ...existingOwnerRec,
              value: nextOwnerCharge.totalValue,
              netValue: nextOwnerCharge.totalValue,
              commission: computedOwnerAgencyFees,
              description: `Demonstrativo do Repasse (${compFormatted}) — Inquilino: ${
                selectedCobrancaTenant.name
              }\n• Aluguel Bruto: R$ ${Number(cobrancaBaseValue || 0).toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
              })}\n• (-) Taxas da Corretora: R$ ${computedOwnerAgencyFees.toLocaleString(
                'pt-BR',
                { minimumFractionDigits: 2 }
              )}\n${maintReceiptLines}• (=) Valor Líquido Repassado: R$ ${nextOwnerCharge.totalValue.toLocaleString(
                'pt-BR',
                { minimumFractionDigits: 2 }
              )}${nextOwnerCharge.notes ? `\n\nObservações: ${nextOwnerCharge.notes}` : ''}`,
            });
          }
        }
      }

      if (shouldPrint) {
        printCobrancaDocument(
          selectedCobrancaTenant,
          selectedCobrancaFinancials,
          cobrancaTargetType,
          nextTenantCharge,
          nextOwnerCharge,
          maintenanceItems
        );
      }

      setIsCobrancaModalOpen(false);
      toast.success(
        `Cobrança de ${
          cobrancaTargetType === 'Inquilino'
            ? selectedCobrancaTenant.name
            : selectedCobrancaFinancials.owner?.name || 'Proprietário'
        } salva com sucesso!`
      );
    } finally {
      setIsSavingCobranca(false);
    }
  };

  // ── DAR BAIXA / EMITIR RECIBO DE PAGAMENTO (INQUILINO) ──
  const handleTenantBaixaAndReceipt = async (tenant: Tenant, openReceiptPreviewAfter = false) => {
    const financials = calculateFinancials(tenant);
    if (!financials) return;

    setProcessingId(`tenant-${tenant.id}`);
    try {
      const existingPayment = getPaymentForCompetence(tenant);
      const contractId = await resolveValidContractId(tenant, existingPayment);
      if (!contractId) {
        toast.error('Não foi possível vincular o contrato para registrar a baixa.');
        return;
      }

      const tCharge = extractTenantCharge(existingPayment);
      const { lines, total } = buildTenantChargeLines(tCharge, financials.rent);
      const todayStr = new Date().toISOString().slice(0, 10);
      const breakdown = lines.join('\n• ');

      const updatedPayment: Omit<Payment, 'id'> & { id?: string } = {
        id: existingPayment?.id,
        contractId,
        competence: filterComp,
        dueDate:
          tCharge?.dueDate ||
          existingPayment?.dueDate ||
          getDueDateForCompetence(filterComp, financials.contract?.dueDay),
        value: tCharge?.baseValue ?? financials.rent,
        status: 'Pago',
        paymentDate: existingPayment?.paymentDate || todayStr,
        paidValue: total,
        ownerPaymentStatus: existingPayment?.ownerPaymentStatus || 'Pendente',
        ownerPaymentDate: existingPayment?.ownerPaymentDate,
        maintenanceDeductions: existingPayment?.maintenanceDeductions,
        maintenanceTotal: existingPayment?.maintenanceTotal,
        boletoDetails: existingPayment?.boletoDetails,
        observations: `Pagamento baixado em ${formatDateBR(todayStr)}`,
      };

      const ok = await onPaymentUpdate(updatedPayment);
      if (ok === false) return;

      const compFormatted = filterComp.split('-').reverse().join('/');
      let targetReceipt = findTenantReceiptForCompetence(tenant);

      if (!targetReceipt) {
        const property = financials.property;
        const receiptPayload: Receipt = {
          id: createTempId(),
          type: 'Inquilino',
          number: `REC-${Date.now().toString().slice(-6)}`,
          date: updatedPayment.paymentDate || todayStr,
          competence: compFormatted,
          payer: tenant.name,
          receiver: settings.name,
          propertyAddress: `${property.type} - ${property.address}${
            property.houseNumber ? `, ${property.houseNumber}` : ''
          }${property.city ? ` - ${property.city}` : ''}`,
          value: total,
          status: 'Emitido',
          tenantName: tenant.name,
          ownerName: financials.owner?.name || 'Proprietário',
          description: `Composição do Pagamento (${compFormatted}):\n• ${breakdown}${
            tCharge?.notes ? `\n\nObservações: ${tCharge.notes}` : ''
          }`,
        };
        const saved = await onAddReceipt(receiptPayload);
        targetReceipt = saved || receiptPayload;
      }

      if (openReceiptPreviewAfter && targetReceipt) {
        setViewingReceipt(targetReceipt);
      }

      toast.success(`Pagamento de ${tenant.name} baixado e Recibo de Pagamento gerado!`);
    } finally {
      setProcessingId(null);
    }
  };

  // ── DAR BAIXA / EMITIR RECIBO DE REPASSE (PROPRIETÁRIO) ──
  const handleOwnerBaixaAndReceipt = async (tenant: Tenant, openReceiptPreviewAfter = false) => {
    const financials = calculateFinancials(tenant);
    if (!financials) return;

    setProcessingId(`owner-${tenant.id}`);
    try {
      const existingPayment = getPaymentForCompetence(tenant);
      const contractId = await resolveValidContractId(tenant, existingPayment);
      if (!contractId) {
        toast.error('Não foi possível vincular o contrato para registrar a baixa do repasse.');
        return;
      }

      const todayStr = new Date().toISOString().slice(0, 10);
      const maintList = existingPayment?.maintenanceDeductions || [];
      const maintTotal = financials.maintenanceTotal;
      const grossValue = financials.grossForOwner;
      const netValue = financials.netRepasse;
      const oCharge = extractOwnerCharge(existingPayment);

      const updatedPayment: Omit<Payment, 'id'> & { id?: string } = {
        id: existingPayment?.id,
        contractId,
        competence: filterComp,
        dueDate:
          existingPayment?.dueDate ||
          getDueDateForCompetence(filterComp, financials.contract?.dueDay),
        value: grossValue,
        status: existingPayment?.status || 'Pendente',
        paymentDate: existingPayment?.paymentDate,
        paidValue: existingPayment?.paidValue,
        ownerPaymentDate: existingPayment?.ownerPaymentDate || todayStr,
        ownerPaymentStatus: 'Pago',
        maintenanceDeductions: maintList,
        maintenanceTotal: maintTotal,
        boletoDetails: existingPayment?.boletoDetails,
        observations:
          (existingPayment?.observations ? `${existingPayment.observations}\n` : '') +
          `Repasse baixado em ${formatDateBR(todayStr)}`,
      };

      const ok = await onPaymentUpdate(updatedPayment);
      if (ok === false) return;

      const compFormatted = filterComp.split('-').reverse().join('/');
      const ownerReceiverName = financials.owner?.name || 'Proprietário';
      let targetReceipt = findOwnerReceiptForCompetence(tenant, ownerReceiverName);

      if (!targetReceipt) {
        const property = financials.property;
        const maintReceiptLines =
          maintList.length > 0
            ? maintList
                .map(
                  m =>
                    `• (-) Despesa (${m.description}): R$ ${m.value.toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                    })}`
                )
                .join('\n') + '\n'
            : '';

        const receiptPayload: Receipt = {
          id: createTempId(),
          type: 'Proprietário',
          number: `RECP-${Date.now().toString().slice(-6)}`,
          date: updatedPayment.ownerPaymentDate || todayStr,
          competence: compFormatted,
          payer: settings.name,
          receiver: ownerReceiverName,
          propertyAddress: `${property.type} - ${property.address}${
            property.houseNumber ? `, ${property.houseNumber}` : ''
          }${property.city ? ` - ${property.city}` : ''}`,
          value: netValue,
          commission: financials.totalAgencyFees,
          netValue,
          status: 'Emitido',
          tenantName: tenant.name,
          ownerName: ownerReceiverName,
          description: `Demonstrativo do Repasse (${compFormatted}) — Inquilino: ${
            tenant.name
          }\n• Aluguel Bruto: R$ ${grossValue.toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
          })}\n• (-) Taxa de Administração: R$ ${financials.monthlyAdminFee.toLocaleString(
            'pt-BR',
            { minimumFractionDigits: 2 }
          )}\n${
            financials.contractFeeCharged > 0
              ? `• (-) Taxa de Contrato: R$ ${financials.contractFeeCharged.toLocaleString(
                  'pt-BR',
                  { minimumFractionDigits: 2 }
                )}\n`
              : ''
          }${maintReceiptLines}• (=) Valor Líquido Repassado: R$ ${netValue.toLocaleString(
            'pt-BR',
            { minimumFractionDigits: 2 }
          )}${oCharge?.notes ? `\n\nObservações: ${oCharge.notes}` : ''}`,
        };
        const saved = await onAddReceipt(receiptPayload);
        targetReceipt = saved || receiptPayload;
      }

      if (openReceiptPreviewAfter && targetReceipt) {
        setViewingReceipt(targetReceipt);
      }

      toast.success(`Repasse para ${ownerReceiverName} baixado e Recibo gerado!`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleUndoBaixa = async (tenant: Tenant) => {
    const confirmed = await confirm(
      `Tem certeza que deseja desfazer a baixa do aluguel de ${tenant.name}? O recibo gerado será removido, mas os valores salvos na cobrança serão mantidos.`
    );
    if (!confirmed) return;

    const payment = getPaymentForCompetence(tenant);
    if (payment) {
      const compBR = filterComp.split('-').reverse().join('/');
      const matchingReceipts = receipts.filter(
        r =>
          r.type === 'Inquilino' &&
          (r.payer === tenant.name || r.tenantName === tenant.name) &&
          r.competence === compBR
      );
      for (const r of matchingReceipts) {
        onDeleteReceipt(r.id);
      }
      const ok = await onPaymentUpdate({
        ...payment,
        status: 'Pendente',
        paymentDate: undefined,
        paidValue: 0,
        boletoDetails: payment.boletoDetails,
      });
      if (ok !== false) toast.info('Baixa de aluguel desfeita (dados da cobrança preservados).');
    }
  };

  const handleUndoRepasse = async (tenant: Tenant) => {
    const confirmed = await confirm(
      `Tem certeza que deseja desfazer a baixa do repasse do proprietário de ${tenant.name}? O recibo gerado será removido.`
    );
    if (!confirmed) return;

    const payment = getPaymentForCompetence(tenant);
    if (payment) {
      const prop = tenant.propertyId ? propertyMap.get(tenant.propertyId) : undefined;
      const owner = prop ? ownerMap.get(prop.ownerId) : undefined;
      const compBR = filterComp.split('-').reverse().join('/');
      const matchingReceipts = receipts.filter(
        r =>
          r.type === 'Proprietário' &&
          r.receiver === (owner?.name || 'Proprietário') &&
          (!r.tenantName || r.tenantName === tenant.name) &&
          r.competence === compBR
      );
      for (const r of matchingReceipts) {
        onDeleteReceipt(r.id);
      }
      const ok = await onPaymentUpdate({
        ...payment,
        ownerPaymentStatus: 'Pendente',
        ownerPaymentDate: undefined,
        boletoDetails: payment.boletoDetails,
      });
      if (ok !== false) toast.info('Baixa de repasse desfeita com sucesso.');
    }
  };

  const buildViewingReceiptWhatsAppUrl = (receipt: Receipt) => {
    const contactPhone =
      receipt.type === 'Inquilino'
        ? tenants.find(t => t.name === receipt.payer || t.name === receipt.tenantName)?.phone
        : owners.find(o => o.name === receipt.receiver)?.phone;

    const cleanPhone = contactPhone ? formatWhatsAppNumber(contactPhone, '') : '';
    const msg = `Olá! Segue o comprovante do *Recibo Nº ${receipt.number}* emitido por *${
      settings.name
    }*:\n\n• Data: ${formatDateBR(receipt.date)}\n• Competência: ${
      receipt.competence || '-'
    }\n• Pagador: ${receipt.payer}\n• Recebedor: ${receipt.receiver}${
      receipt.propertyAddress ? `\n• Imóvel: ${receipt.propertyAddress}` : ''
    }\n• *Valor Total Pago: R$ ${receipt.value.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
    })}*${receipt.description ? `\n\n${receipt.description}` : ''}`;

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financeiro</h1>
          <p className="text-sm text-text-muted">
            Emissão de cobranças, envio de lembretes, baixa de pagamentos e recibos gerados
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'tenants' && counts.atrasados > 0 && (
            <button
              type="button"
              disabled={isSyncingOverdue}
              onClick={handleSyncOverdueToDb}
              className="px-4 py-2 bg-danger/10 text-danger border border-danger/30 rounded-xl text-xs font-bold hover:bg-danger hover:text-white transition-all flex items-center gap-2"
            >
              <AlertTriangle size={15} />
              {isSyncingOverdue
                ? 'Sincronizando...'
                : `Sincronizar ${counts.atrasados} Atrasado(s)`}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              openCobrancaModal(activeTab === 'tenants' ? 'Inquilino' : 'Proprietário')
            }
            className="px-4 py-2.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl text-xs sm:text-sm font-bold hover:opacity-95 transition-all flex items-center gap-2 shadow-md shadow-primary/20"
          >
            <FileText size={16} /> Emitir Cobrança
          </button>
        </div>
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
                placeholder="Buscar por código, inquilino, proprietário ou imóvel..."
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
              {activeTab === 'tenants' ? 'Em Aberto' : 'Não Baixados'} ({counts.pendentes})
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
              Baixados ({counts.pagos})
            </button>
          </div>
          <div className="text-xs font-semibold text-text-soft">
            {competenciaFormatada} — {filteredRentals.length} registros
          </div>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-separate border-spacing-0 min-w-[1220px]">
            <thead>
              <tr className="bg-surface2 border-b border-border">
                {activeTab === 'tenants' ? (
                  <>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Cód. / Inquilino / Imóvel
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Valor Cobrança
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Vencimento
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Status
                    </th>
                    <th className="sticky right-0 px-6 py-4 text-xs font-bold uppercase text-text-muted bg-surface2 z-20 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.1)] text-right">
                      Ações
                    </th>
                  </>
                ) : (
                  <>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Cód. / Proprietário / Imóvel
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
                    <th className="sticky right-0 px-6 py-4 text-xs font-bold uppercase text-text-muted bg-surface2 z-20 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.1)] text-right">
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
                const internalCode = getPropertyCode(financials.property, financials.owner);

                return (
                  <tr key={tenant.id} className="hover:bg-surface2 transition-colors group/row">
                    {activeTab === 'tenants' ? (
                      (() => {
                        const isPaid = currentPayment?.status === 'Pago';
                        const overdue = isTenantOverdue(tenant, currentPayment);
                        const savedTenantCharge = extractTenantCharge(currentPayment);
                        const hasTenantCharge = Boolean(savedTenantCharge);
                        const existingReceipt = findTenantReceiptForCompetence(tenant);
                        const dueDate =
                          savedTenantCharge?.dueDate ||
                          currentPayment?.dueDate ||
                          getDueDateForCompetence(filterComp, financials.contract?.dueDay);
                        const isProcessing = processingId === `tenant-${tenant.id}`;

                        return (
                          <>
                            <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                              <div className="flex items-center gap-2 flex-wrap">
                                {internalCode && (
                                  <span className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/25 text-primary text-[0.65rem] font-mono font-bold">
                                    {internalCode}
                                  </span>
                                )}
                                <span className="text-sm font-semibold">{tenant.name}</span>
                                {hasTenantCharge && (
                                  <span className="px-2 py-0.5 rounded-full bg-info/15 border border-info/30 text-info text-[0.58rem] font-black uppercase">
                                    Cobrança Salva
                                  </span>
                                )}
                              </div>
                              <div className="text-[0.7rem] text-text-muted mt-0.5">
                                {financials.property.address}
                              </div>
                            </td>
                            <td className="px-6 py-4 border-b border-border">
                              <div className="text-sm font-bold text-primary">
                                R${' '}
                                {financials.tenantChargeTotal.toLocaleString('pt-BR', {
                                  minimumFractionDigits: 2,
                                })}
                              </div>
                              {hasTenantCharge &&
                                financials.tenantChargeTotal !== financials.rent && (
                                  <div className="text-[0.65rem] text-text-muted">
                                    Aluguel base: R${' '}
                                    {financials.rent.toLocaleString('pt-BR', {
                                      minimumFractionDigits: 2,
                                    })}
                                  </div>
                                )}
                            </td>
                            <td className="px-6 py-4 border-b border-border text-xs">
                              {formatDateBR(dueDate)}
                              {isPaid && currentPayment?.paymentDate && (
                                <div className="text-[0.62rem] text-success font-semibold">
                                  Pago em {formatDateBR(currentPayment.paymentDate)}
                                </div>
                              )}
                            </td>
                            <td className="px-6 py-4 border-b border-border">
                              <StatusBadge
                                status={isPaid ? 'Pago' : overdue ? 'Atrasado' : 'Pendente'}
                              />
                            </td>
                            <td className="sticky right-0 px-6 py-4 bg-surface z-10 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.05)] group-hover/row:bg-surface2 transition-colors">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => openCobrancaModal('Inquilino', tenant)}
                                  title="Lançar, editar ou imprimir a cobrança do mês"
                                  className={`flex items-center gap-1.5 px-2.5 py-1.5 border rounded-lg font-bold text-[0.65rem] transition-all ${
                                    hasTenantCharge
                                      ? 'bg-primary/10 border-primary/35 text-primary hover:bg-primary hover:text-white'
                                      : 'bg-surface2 border-border hover:border-primary text-text-soft hover:text-primary'
                                  }`}
                                >
                                  <FileText size={13} />
                                  {hasTenantCharge ? 'Editar Cobrança' : 'Emitir Cobrança'}
                                </button>

                                <a
                                  href={buildTenantWhatsAppUrl(tenant, financials, currentPayment)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={
                                    isPaid
                                      ? 'Enviar confirmação pelo WhatsApp'
                                      : 'Enviar lembrete com os dados da cobrança pelo WhatsApp'
                                  }
                                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-success/10 border border-success/25 text-success rounded-lg hover:bg-success hover:text-white font-bold text-[0.65rem] transition-all"
                                >
                                  <Send size={13} />
                                  {isPaid ? 'Comprovante' : 'Enviar Lembrete'}
                                </a>

                                {existingReceipt ? (
                                  <button
                                    type="button"
                                    onClick={() => setViewingReceipt(existingReceipt)}
                                    title="Clique para visualizar e imprimir o recibo gerado"
                                    className="flex items-center gap-1.5 px-2.5 py-1.5 bg-success/15 border border-success/35 text-success rounded-lg font-bold text-[0.65rem] hover:bg-success hover:text-white transition-all"
                                  >
                                    <FileCheck2 size={13} />
                                    Recibo Gerado
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => handleTenantBaixaAndReceipt(tenant, true)}
                                    title="Dá baixa no pagamento com os valores da cobrança e exibe o recibo gerado"
                                    className="flex items-center gap-1.5 px-2.5 py-1.5 bg-primary/15 border border-primary/35 text-primary rounded-lg font-bold text-[0.65rem] hover:bg-primary hover:text-white transition-all disabled:opacity-60"
                                  >
                                    <ReceiptIcon size={13} />
                                    {isProcessing ? 'Gerando...' : 'Emitir Recibo de Pagamento'}
                                  </button>
                                )}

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
                                    disabled={isProcessing}
                                    onClick={() => handleTenantBaixaAndReceipt(tenant, false)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-success text-white rounded-lg font-bold text-[0.65rem] hover:opacity-90 transition-all disabled:opacity-60 shadow-sm"
                                  >
                                    <CheckCircle size={13} />
                                    {isProcessing ? 'Baixando...' : 'Dar Baixa'}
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
                        const savedOwnerCharge = extractOwnerCharge(currentPayment);
                        const hasOwnerCharge =
                          Boolean(savedOwnerCharge) ||
                          Boolean(currentPayment?.maintenanceDeductions?.length);
                        const existingOwnerReceipt = findOwnerReceiptForCompetence(
                          tenant,
                          financials.owner?.name
                        );
                        const isProcessing = processingId === `owner-${tenant.id}`;

                        return (
                          <>
                            <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                              <div className="flex items-center gap-2 flex-wrap">
                                {internalCode && (
                                  <span className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/25 text-primary text-[0.65rem] font-mono font-bold">
                                    {internalCode}
                                  </span>
                                )}
                                <span className="text-sm font-semibold">
                                  {financials.owner?.name || 'N/A'}
                                </span>
                                {hasOwnerCharge && (
                                  <span className="px-2 py-0.5 rounded-full bg-info/15 border border-info/30 text-info text-[0.58rem] font-black uppercase">
                                    Cobrança/Repasse Salvo
                                  </span>
                                )}
                              </div>
                              <div className="text-[0.7rem] text-text-muted mt-0.5">
                                {financials.property.address} · Inq. {tenant.name}
                              </div>
                            </td>
                            <td className="px-6 py-4 text-sm font-bold text-text-soft border-b border-border group-hover/row:bg-surface2 transition-colors">
                              R${' '}
                              {financials.grossForOwner.toLocaleString('pt-BR', {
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
                            <td className="px-6 py-4 text-xs border-b border-border group-hover/row:bg-surface2 transition-colors">
                              {isPaidByTenant ? (
                                <span className="text-success font-bold">
                                  Pago ({formatDateBR(currentPayment?.paymentDate)})
                                </span>
                              ) : (
                                <span className="text-text-muted">Em aberto</span>
                              )}
                            </td>
                            <td className="sticky right-0 px-6 py-4 bg-surface z-10 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.05)] group-hover/row:bg-surface2 transition-colors text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => openCobrancaModal('Proprietário', tenant)}
                                  title="Lançar manutenções ou imprimir demonstrativo de repasse"
                                  className={`flex items-center gap-1.5 px-2.5 py-1.5 border rounded-lg font-bold text-[0.65rem] transition-all ${
                                    hasOwnerCharge
                                      ? 'bg-primary/10 border-primary/35 text-primary hover:bg-primary hover:text-white'
                                      : 'bg-surface2 border-border hover:border-primary text-text-soft hover:text-primary'
                                  }`}
                                >
                                  <FileText size={13} />
                                  {hasOwnerCharge ? 'Editar Repasse' : 'Emitir Cobrança'}
                                </button>

                                <a
                                  href={buildOwnerWhatsAppUrl(tenant, financials, currentPayment)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Enviar lembrete / demonstrativo ao proprietário no WhatsApp"
                                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-success/10 border border-success/25 text-success rounded-lg hover:bg-success hover:text-white font-bold text-[0.65rem] transition-all"
                                >
                                  <MessageCircle size={13} />
                                  Enviar Lembrete
                                </a>

                                {existingOwnerReceipt ? (
                                  <button
                                    type="button"
                                    onClick={() => setViewingReceipt(existingOwnerReceipt)}
                                    title="Clique para visualizar e imprimir o recibo de repasse gerado"
                                    className="flex items-center gap-1.5 px-2.5 py-1.5 bg-success/15 border border-success/35 text-success rounded-lg font-bold text-[0.65rem] hover:bg-success hover:text-white transition-all"
                                  >
                                    <FileCheck2 size={13} />
                                    Recibo Gerado
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => handleOwnerBaixaAndReceipt(tenant, true)}
                                    title="Dá baixa no repasse e exibe o recibo gerado"
                                    className="flex items-center gap-1.5 px-2.5 py-1.5 bg-primary/15 border border-primary/35 text-primary rounded-lg font-bold text-[0.65rem] hover:bg-primary hover:text-white transition-all disabled:opacity-60"
                                  >
                                    <ReceiptIcon size={13} />
                                    {isProcessing ? 'Gerando...' : 'Emitir Recibo de Pagamento'}
                                  </button>
                                )}

                                {isRepassed ? (
                                  <button
                                    type="button"
                                    onClick={() => handleUndoRepasse(tenant)}
                                    className="p-1.5 bg-danger/10 text-danger rounded-lg hover:bg-danger/20 transition-all"
                                    title="Desfazer Baixa do Repasse"
                                  >
                                    <RotateCcw size={14} />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => handleOwnerBaixaAndReceipt(tenant, false)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-lg font-bold text-[0.65rem] hover:opacity-90 transition-all disabled:opacity-60 shadow-sm"
                                  >
                                    <CheckCircle size={13} />
                                    {isProcessing ? 'Baixando...' : 'Dar Baixa'}
                                  </button>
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

      {/* ── MODAL: VISUALIZAÇÃO DO RECIBO GERADO (AO CLICAR EM "RECIBO GERADO") ── */}
      {viewingReceipt && (
        <Modal
          title={`Recibo Gerado — Nº ${viewingReceipt.number}`}
          onClose={() => setViewingReceipt(null)}
          footer={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted">
                  Valor Total Pago
                </div>
                <div className="text-2xl font-black text-success">
                  R$ {viewingReceipt.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setViewingReceipt(null)}
                  className="px-4 py-2.5 bg-surface border border-border rounded-xl text-xs sm:text-sm font-bold text-text-soft hover:border-primary/50"
                >
                  Fechar
                </button>
                <a
                  href={buildViewingReceiptWhatsAppUrl(viewingReceipt)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 bg-success/15 border border-success/35 text-success rounded-xl text-xs sm:text-sm font-bold hover:bg-success hover:text-white transition-all flex items-center gap-2"
                >
                  <MessageCircle size={15} /> Enviar no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => printReceiptDocument(viewingReceipt)}
                  className="px-5 py-2.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl text-xs sm:text-sm font-bold shadow-md shadow-primary/20 hover:opacity-95 transition-all flex items-center gap-2"
                >
                  <Printer size={15} /> Imprimir / Salvar PDF
                </button>
              </div>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-success/10 border border-success/25 rounded-2xl">
              <div className="flex items-center gap-2.5">
                <FileCheck2 size={20} className="text-success shrink-0" />
                <div>
                  <div className="text-sm font-black text-text">
                    Recibo de {viewingReceipt.type} Emitido e Baixado
                  </div>
                  <div className="text-xs text-text-muted">
                    Data da Baixa: {formatDateBR(viewingReceipt.date)} · Competência:{' '}
                    {viewingReceipt.competence || '-'}
                  </div>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-surface border border-border text-xs font-mono font-bold">
                #{viewingReceipt.number}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 bg-surface2 border border-border rounded-xl">
                <div className="text-[0.65rem] font-bold uppercase text-text-muted">Pagador</div>
                <div className="text-sm font-bold mt-0.5">{viewingReceipt.payer}</div>
              </div>
              <div className="p-3.5 bg-surface2 border border-border rounded-xl">
                <div className="text-[0.65rem] font-bold uppercase text-text-muted">Recebedor</div>
                <div className="text-sm font-bold mt-0.5">{viewingReceipt.receiver}</div>
              </div>
            </div>

            {viewingReceipt.propertyAddress && (
              <div className="p-3.5 bg-surface2 border border-border rounded-xl">
                <div className="text-[0.65rem] font-bold uppercase text-text-muted">Imóvel</div>
                <div className="text-sm font-semibold mt-0.5">{viewingReceipt.propertyAddress}</div>
              </div>
            )}

            {viewingReceipt.description && (
              <div className="p-4 bg-surface2 border border-border rounded-2xl">
                <div className="text-[0.65rem] font-bold uppercase text-primary mb-2">
                  Detalhamento Salvo no Recibo
                </div>
                <pre className="text-xs sm:text-sm text-text-soft whitespace-pre-wrap font-sans leading-relaxed">
                  {viewingReceipt.description}
                </pre>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* ── MODAL UNIFICADO: EMITIR COBRANÇA (INQUILINO OU PROPRIETÁRIO) ── */}
      {isCobrancaModalOpen && (
        <Modal
          title="Emitir Cobrança do Mês"
          onClose={() => setIsCobrancaModalOpen(false)}
          footer={
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted">
                  {cobrancaTargetType === 'Inquilino'
                    ? 'Valor Total da Cobrança'
                    : 'Valor Líquido do Repasse'}
                </div>
                <div className="text-2xl font-black text-primary">
                  R${' '}
                  {(cobrancaTargetType === 'Inquilino'
                    ? computedTenantCobrancaTotal
                    : computedOwnerNetCobranca
                  ).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCobrancaModalOpen(false)}
                  className="px-4 py-2.5 bg-surface border border-border rounded-xl text-text-soft font-bold text-xs sm:text-sm hover:border-primary/50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isSavingCobranca || !selectedCobrancaTenant}
                  onClick={() => handleSaveCobranca(false)}
                  className="px-4 py-2.5 bg-surface2 border border-primary/40 text-primary rounded-xl font-bold text-xs sm:text-sm hover:bg-primary/10 transition-all disabled:opacity-50"
                >
                  {isSavingCobranca ? 'Salvando...' : 'Salvar Cobrança'}
                </button>
                <button
                  type="button"
                  disabled={isSavingCobranca || !selectedCobrancaTenant}
                  onClick={() => handleSaveCobranca(true)}
                  className="px-5 py-2.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-xs sm:text-sm shadow-md shadow-primary/20 hover:opacity-95 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <Printer size={15} />
                  {isSavingCobranca ? 'Gerando...' : 'Salvar e Imprimir Cobrança'}
                </button>
              </div>
            </div>
          }
        >
          <div className="space-y-5">
            {/* Escolha de Tipo: Inquilino ou Proprietário */}
            <div className="flex bg-surface2 border border-border rounded-xl p-1">
              {(['Inquilino', 'Proprietário'] as const).map(tType => (
                <button
                  key={tType}
                  type="button"
                  onClick={() => {
                    if (cobrancaTenantId) {
                      populateCobrancaFields(cobrancaTenantId, tType);
                    } else {
                      setCobrancaTargetType(tType);
                    }
                  }}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                    cobrancaTargetType === tType
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  {tType === 'Inquilino'
                    ? 'Cobrança para Inquilino'
                    : 'Demonstrativo para Proprietário'}
                </button>
              ))}
            </div>

            {/* Seletor de Inquilino ou Proprietário */}
            <div className="space-y-2">
              <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                {cobrancaTargetType === 'Inquilino'
                  ? 'Escolher Inquilino *'
                  : 'Escolher Proprietário / Locação *'}
              </label>
              <select
                value={cobrancaTenantId}
                onChange={e => populateCobrancaFields(e.target.value, cobrancaTargetType)}
                className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
              >
                <option value="">Selecione...</option>
                {activeRentals.map(t => {
                  const prop = t.propertyId ? propertyMap.get(t.propertyId) : undefined;
                  const owner = prop ? ownerMap.get(prop.ownerId) : undefined;
                  const code = getPropertyCode(prop, owner);
                  return (
                    <option key={t.id} value={t.id}>
                      {code ? `[${code}] ` : ''}
                      {cobrancaTargetType === 'Inquilino'
                        ? `${t.name} — ${prop?.address || ''}`
                        : `${owner?.name || 'Proprietário'} — ${prop?.address || ''} (Inq. ${t.name})`}
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedCobrancaTenant && selectedCobrancaFinancials && (
              <>
                {cobrancaTargetType === 'Inquilino' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      label="Valor do Aluguel Base (R$) *"
                      type="number"
                      value={cobrancaBaseValue}
                      onChange={e => setCobrancaBaseValue(Number(e.target.value || 0))}
                    />
                    <FormField
                      label="Data de Vencimento *"
                      type="date"
                      value={cobrancaDueDate}
                      onChange={e => setCobrancaDueDate(e.target.value)}
                    />
                    <FormField
                      label="Condomínio (R$)"
                      type="number"
                      value={cobrancaCondominio}
                      onChange={e => setCobrancaCondominio(Number(e.target.value || 0))}
                    />
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <FormField
                          label="IPTU (R$)"
                          type="number"
                          value={cobrancaIptu}
                          onChange={e => setCobrancaIptu(Number(e.target.value || 0))}
                        />
                      </div>
                      <div className="w-24">
                        <FormField
                          label="Parcela"
                          placeholder="1/10"
                          value={cobrancaIptuInstallment}
                          onChange={e => setCobrancaIptuInstallment(e.target.value)}
                        />
                      </div>
                    </div>
                    <FormField
                      label="Água (R$)"
                      type="number"
                      value={cobrancaAgua}
                      onChange={e => setCobrancaAgua(Number(e.target.value || 0))}
                    />
                    <FormField
                      label="Luz (R$)"
                      type="number"
                      value={cobrancaLuz}
                      onChange={e => setCobrancaLuz(Number(e.target.value || 0))}
                    />
                    <FormField
                      label="Internet (R$)"
                      type="number"
                      value={cobrancaInternet}
                      onChange={e => setCobrancaInternet(Number(e.target.value || 0))}
                    />
                    <FormField
                      label="Outros Encargos (R$)"
                      type="number"
                      value={cobrancaOutros}
                      onChange={e => setCobrancaOutros(Number(e.target.value || 0))}
                    />

                    <div className="sm:col-span-2 space-y-3">
                      <label className="flex items-center gap-2 cursor-pointer p-3 bg-warning/5 border border-warning/20 rounded-xl">
                        <input
                          type="checkbox"
                          checked={cobrancaApplyPenalty}
                          onChange={e => setCobrancaApplyPenalty(e.target.checked)}
                          className="w-5 h-5 accent-warning"
                        />
                        <span className="text-xs font-bold text-warning">
                          Aplicar Multa / Juros de Atraso (10% + 1% ao mês)
                        </span>
                      </label>
                      {cobrancaApplyPenalty && (
                        <FormField
                          label="Meses em Atraso"
                          type="number"
                          value={cobrancaLateMonths}
                          onChange={e => setCobrancaLateMonths(Number(e.target.value || 0))}
                        />
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField
                        label="Aluguel Bruto Base (R$) *"
                        type="number"
                        value={cobrancaBaseValue}
                        onChange={e => setCobrancaBaseValue(Number(e.target.value || 0))}
                      />
                      <FormField
                        label="Data Prevista do Repasse *"
                        type="date"
                        value={cobrancaDueDate}
                        onChange={e => setCobrancaDueDate(e.target.value)}
                      />
                    </div>

                    <div className="p-3.5 bg-surface2 border border-border rounded-xl flex justify-between items-center text-xs">
                      <span className="text-text-muted font-bold uppercase">
                        (-) Taxas da Corretora ({selectedCobrancaFinancials.owner?.commission ?? 10}
                        %)
                      </span>
                      <span className="font-black text-danger">
                        - R${' '}
                        {computedOwnerAgencyFees.toLocaleString('pt-BR', {
                          minimumFractionDigits: 2,
                        })}
                      </span>
                    </div>

                    <div className="p-4 bg-surface2 border border-border rounded-2xl space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold uppercase tracking-wider text-warning flex items-center gap-1.5">
                          <Wrench size={14} /> Despesas / Manutenções do Imóvel (Opcional)
                        </div>
                        {modalMaintTotal > 0 && (
                          <span className="text-xs font-black text-danger">
                            - R${' '}
                            {modalMaintTotal.toLocaleString('pt-BR', {
                              minimumFractionDigits: 2,
                            })}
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
                          step="any"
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
                                  - R${' '}
                                  {item.value.toLocaleString('pt-BR', {
                                    minimumFractionDigits: 2,
                                  })}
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
                  </div>
                )}

                <FormField
                  label={
                    cobrancaTargetType === 'Inquilino'
                      ? 'Chave PIX ou Instrução para Pagamento'
                      : 'Chave PIX / Conta Bancária do Proprietário'
                  }
                  placeholder={
                    cobrancaTargetType === 'Inquilino'
                      ? 'Ex: Chave PIX da corretora ou instrução para pagamento'
                      : 'Ex: PIX ou banco/agência/conta do proprietário'
                  }
                  value={cobrancaBarcodeOrPix}
                  onChange={e => setCobrancaBarcodeOrPix(e.target.value)}
                />

                <div className="space-y-2">
                  <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                    Observações da Cobrança (enviadas no Lembrete e incluídas no Recibo)
                  </label>
                  <textarea
                    value={cobrancaNotes}
                    onChange={e => setCobrancaNotes(e.target.value)}
                    placeholder="Ex: Referente aluguel + rateio de água; enviar comprovante após pagamento..."
                    className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm min-h-[75px] outline-none focus:border-primary"
                  />
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
