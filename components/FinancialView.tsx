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
  OwnerRepassCharges,
  Property,
  Receipt,
  AppSettings,
  MaintenanceDeduction,
  BoletoDetails,
  TenantChargeSnapshot,
  OwnerChargeSnapshot,
} from '@/lib/types';
import { Modal, FormField, CurrencyField, StatusBadge } from './ui/Shared';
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
  getTenantDueDateForCompetence,
  DEFAULT_BROKER_PIX_KEY,
} from '@/lib/utils';

type StatusFilter = 'todos' | 'pendente' | 'atrasado' | 'pago';

type ChargeKey = keyof OwnerRepassCharges;

const EXTRA_CHARGE_DEFS: { key: ChargeKey; label: string }[] = [
  { key: 'condominio', label: 'Condomínio' },
  { key: 'iptu', label: 'IPTU' },
  { key: 'agua', label: 'Água' },
  { key: 'luz', label: 'Luz' },
  { key: 'internet', label: 'Internet' },
  { key: 'outros', label: 'Outros' },
];

function formatMoneyBR(val: number): string {
  return Number(val || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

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

  const defaultBrokerPix = settings.pixKey?.trim() || DEFAULT_BROKER_PIX_KEY;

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

  // ── Estado do Modal "Emitir Cobrança" (Inquilino) / "Emitir Pagamento" (Proprietário) ──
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
  const [ownerRepassFlags, setOwnerRepassFlags] = useState<OwnerRepassCharges>({});
  const [isSavingCobranca, setIsSavingCobranca] = useState(false);

  // Outros descontos / despesas do proprietário (ex: Fundo de Reserva, Manutenções)
  const [maintenanceItems, setMaintenanceItems] = useState<MaintenanceDeduction[]>([]);
  const [newMaintDesc, setNewMaintDesc] = useState('');
  const [newMaintVal, setNewMaintVal] = useState<number>(0);

  const propertyMap = useMemo(() => new Map(properties.map(p => [p.id, p])), [properties]);
  const ownerMap = useMemo(() => new Map(owners.map(o => [o.id, o])), [owners]);

  const getPropertyCode = useCallback((prop?: Property, owner?: Owner) => {
    if (prop?.code?.trim()) return prop.code.trim();
    const base = normalizeOwnerBaseCode(owner?.code);
    return base ? `${base}.01` : '';
  }, []);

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

  // Vencimento padrão dos inquilinos: 5º dia útil do mês subsequente à competência
  const getDueDateForCompetence = useCallback((comp: string) => {
    return getTenantDueDateForCompetence(comp);
  }, []);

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
      const tCharge = extractTenantCharge(payment);
      const dueStr = tCharge?.dueDate || getDueDateForCompetence(filterComp);
      const todayStr = new Date().toISOString().slice(0, 10);
      return todayStr > dueStr;
    },
    [extractTenantCharge, getDueDateForCompetence, filterComp]
  );

  // ── Cálculo completo tanto do Inquilino quanto do Pagamento ao Proprietário ──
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

      // Se a cobrança do inquilino foi salva mais recentemente que o pagamento do proprietário,
      // prioriza os valores cobrados do inquilino para manter ambos sincronizados.
      const preferTenantValues = Boolean(
        tCharge && (!oCharge || (tCharge.generatedAt || '') >= (oCharge.generatedAt || ''))
      );

      const rentForOwner = preferTenantValues
        ? tCharge?.baseValue ?? baseRent
        : oCharge?.baseValue ?? tCharge?.baseValue ?? existingPayment?.value ?? baseRent;

      const chargesChargedToTenant: Record<ChargeKey, number> = {
        condominio: preferTenantValues
          ? Number(tCharge?.condominio || 0)
          : Number(oCharge?.condominio ?? tCharge?.condominio ?? 0),
        iptu: preferTenantValues
          ? Number(tCharge?.iptu || 0)
          : Number(oCharge?.iptu ?? tCharge?.iptu ?? 0),
        agua: preferTenantValues
          ? Number(tCharge?.agua || 0)
          : Number(oCharge?.agua ?? tCharge?.agua ?? 0),
        luz: preferTenantValues
          ? Number(tCharge?.luz || 0)
          : Number(oCharge?.luz ?? tCharge?.luz ?? 0),
        internet: preferTenantValues
          ? Number(tCharge?.internet || 0)
          : Number(oCharge?.internet ?? tCharge?.internet ?? 0),
        outros: preferTenantValues
          ? Number(tCharge?.outros || 0)
          : Number(oCharge?.outros ?? tCharge?.outros ?? 0),
      };

      const iptuInstallment =
        (preferTenantValues ? tCharge?.iptuInstallment : oCharge?.iptuInstallment) ||
        tCharge?.iptuInstallment ||
        '';

      const effectiveRepassFlags: OwnerRepassCharges = {
        ...(owner?.repassCharges || {}),
        ...(oCharge?.repassCharges || {}),
      };

      const extraChargesTotal = EXTRA_CHARGE_DEFS.reduce(
        (acc, d) => acc + (chargesChargedToTenant[d.key] || 0),
        0
      );

      // Total cobrado do inquilino (Aluguel + Condomínio + IPTU + Água + Luz + Internet + Outros)
      const totalCollectedForOwner = rentForOwner + extraChargesTotal;

      // Encargos retidos pela Corretora (cobrados do inquilino, mas NÃO repassados ao proprietário)
      const retainedChargesList = EXTRA_CHARGE_DEFS.filter(
        d => chargesChargedToTenant[d.key] > 0 && !effectiveRepassFlags[d.key]
      ).map(d => ({
        key: d.key,
        label:
          d.key === 'iptu' && iptuInstallment
            ? `IPTU (Parc. ${iptuInstallment})`
            : d.label,
        value: chargesChargedToTenant[d.key],
      }));

      const repassedChargesList = EXTRA_CHARGE_DEFS.filter(
        d => chargesChargedToTenant[d.key] > 0 && Boolean(effectiveRepassFlags[d.key])
      ).map(d => ({
        key: d.key,
        label:
          d.key === 'iptu' && iptuInstallment
            ? `IPTU (Parc. ${iptuInstallment})`
            : d.label,
        value: chargesChargedToTenant[d.key],
      }));

      const allExtraChargesList = EXTRA_CHARGE_DEFS.filter(
        d => chargesChargedToTenant[d.key] > 0
      ).map(d => ({
        key: d.key,
        label:
          d.key === 'iptu' && iptuInstallment
            ? `IPTU (Parc. ${iptuInstallment})`
            : d.label,
        value: chargesChargedToTenant[d.key],
        repassedToOwner: Boolean(effectiveRepassFlags[d.key]),
      }));

      const retainedChargesTotal = retainedChargesList.reduce((s, i) => s + i.value, 0);

      // Taxa de administração calculada EXCLUSIVAMENTE sobre o valor do Aluguel
      const adminFeeRate = (owner?.commission ?? 10) / 100;
      const monthlyAdminFee = rentForOwner * adminFeeRate;

      const contract = resolveContract(tenant);
      const contractFeeRate = (owner?.contractFee || 0) / 100;
      const isExemptFromContractFee = Boolean(owner?.isFreeFromContractFee);
      const totalContractFee = isExemptFromContractFee ? 0 : rentForOwner * contractFeeRate;

      let currentContractFee = 0;
      if (contract && contract.startDate && totalContractFee > 0) {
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
      const netRepasse =
        totalCollectedForOwner - totalAgencyFees - retainedChargesTotal - savedMaint;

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
        rentForOwner,
        chargesChargedToTenant,
        iptuInstallment,
        effectiveRepassFlags,
        extraChargesTotal,
        allExtraChargesList,
        repassedChargesList,
        retainedChargesList,
        retainedChargesTotal,
        grossForOwner: totalCollectedForOwner,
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

  // Monta texto padronizado do Demonstrativo/Recibo do Proprietário com todos os créditos e descontos
  const buildOwnerBreakdownTextLines = useCallback(
    (params: {
      rentValue: number;
      commissionPct: number;
      adminFeeValue: number;
      contractFeeValue: number;
      iptuInstallment?: string;
      charges: Record<ChargeKey, number>;
      repassFlags: OwnerRepassCharges;
      extraDeductions: MaintenanceDeduction[];
      netValue: number;
    }) => {
      const lines: string[] = [];
      lines.push(`(+) Aluguel: R$ ${formatMoneyBR(params.rentValue)}`);

      for (const def of EXTRA_CHARGE_DEFS) {
        const amount = Number(params.charges[def.key] || 0);
        if (amount > 0) {
          const lbl =
            def.key === 'iptu' && params.iptuInstallment
              ? `IPTU (Parc. ${params.iptuInstallment})`
              : def.label;
          lines.push(`(+) ${lbl}: R$ ${formatMoneyBR(amount)}`);
        }
      }

      lines.push(
        `(-) Taxa de Administração (${params.commissionPct}% s/ aluguel): - R$ ${formatMoneyBR(
          params.adminFeeValue
        )}`
      );

      if (params.contractFeeValue > 0) {
        lines.push(`(-) Taxa de Contrato: - R$ ${formatMoneyBR(params.contractFeeValue)}`);
      }

      for (const def of EXTRA_CHARGE_DEFS) {
        const amount = Number(params.charges[def.key] || 0);
        if (amount > 0 && !params.repassFlags[def.key]) {
          const lbl =
            def.key === 'iptu' && params.iptuInstallment
              ? `IPTU (Parc. ${params.iptuInstallment})`
              : def.label;
          lines.push(`(-) ${lbl} (pago pela Corretora): - R$ ${formatMoneyBR(amount)}`);
        }
      }

      for (const item of params.extraDeductions) {
        if (item.value > 0) {
          lines.push(`(-) ${item.description}: - R$ ${formatMoneyBR(item.value)}`);
        }
      }

      lines.push(`(=) Valor Líquido: R$ ${formatMoneyBR(params.netValue)}`);
      return lines;
    },
    []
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

  const resolveValidContractId = async (
    tenant: Tenant,
    existingPayment?: Payment
  ): Promise<string | null> => {
    if (existingPayment?.contractId) return existingPayment.contractId;
    const existing = resolveContract(tenant);
    if (existing?.id) return existing.id;
    if (onEnsureContract) {
      return await onEnsureContract(tenant);
    }
    return tenant.propertyId || null;
  };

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
          const tCharge = extractTenantCharge(payment);
          const dueDate = tCharge?.dueDate || getDueDateForCompetence(filterComp);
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
        lines: [`Aluguel: R$ ${formatMoneyBR(fallbackRent)}`],
        total: fallbackRent,
      };
    }

    const lines: string[] = [];
    lines.push(`Aluguel: R$ ${formatMoneyBR(charge.baseValue || 0)}`);
    if (charge.condominio && charge.condominio > 0) {
      lines.push(`Condomínio: R$ ${formatMoneyBR(charge.condominio)}`);
    }
    if (charge.iptu && charge.iptu > 0) {
      lines.push(
        `IPTU${charge.iptuInstallment ? ` (Parc. ${charge.iptuInstallment})` : ''}: R$ ${formatMoneyBR(
          charge.iptu
        )}`
      );
    }
    if (charge.agua && charge.agua > 0) {
      lines.push(`Água: R$ ${formatMoneyBR(charge.agua)}`);
    }
    if (charge.luz && charge.luz > 0) {
      lines.push(`Luz: R$ ${formatMoneyBR(charge.luz)}`);
    }
    if (charge.internet && charge.internet > 0) {
      lines.push(`Internet: R$ ${formatMoneyBR(charge.internet)}`);
    }
    if (charge.outros && charge.outros > 0) {
      lines.push(`Outros: R$ ${formatMoneyBR(charge.outros)}`);
    }
    if (charge.multa && charge.multa > 0) {
      lines.push(`Multa/Encargos: R$ ${formatMoneyBR(charge.multa)}`);
    }
    return { lines, total: charge.totalValue };
  };

  // ── Mensagem de WhatsApp ("Enviar Informações") — Inquilino ──
  const buildTenantWhatsAppUrl = (
    tenant: Tenant,
    financials: NonNullable<ReturnType<typeof calculateFinancials>>,
    payment?: Payment
  ) => {
    const phone = formatWhatsAppNumber(tenant.phone, '');
    const tCharge = extractTenantCharge(payment);
    const dueStr = formatDateBR(tCharge?.dueDate || getDueDateForCompetence(filterComp));
    const compBR = filterComp.split('-').reverse().join('/');
    const isPaid = payment?.status === 'Pago';
    const overdue = isTenantOverdue(tenant, payment);
    const { lines, total } = buildTenantChargeLines(tCharge, financials.rent);
    const itemLines = lines.map(l => `• ${l}`).join('\n');
    const paymentCodeOrPix = tCharge?.barcodeOrPix?.trim() || defaultBrokerPix;

    let msg = '';
    if (isPaid) {
      msg = `Olá ${tenant.name}! Tudo bem?\nConfirmamos o recebimento referente a *${compBR}* do imóvel *${financials.property.address}*:\n\n${itemLines}\n• *Total Pago: R$ ${formatMoneyBR(
        payment?.paidValue || total
      )}*\n\nMuito obrigado! — *${settings.name}*`;
    } else {
      const headerLine = overdue
        ? `Identificamos em aberto a cobrança referente à competência *${compBR}* do imóvel *${financials.property.address}* (vencimento em *${dueStr}*):`
        : `Seguem as informações da cobrança referente à competência *${compBR}* do imóvel *${financials.property.address}*:`;

      msg = `Olá ${tenant.name}, tudo bem? Aqui é da *${settings.name}*.\n${headerLine}\n\n• *Vencimento: ${dueStr}*\n${itemLines}\n• *Valor Total: R$ ${formatMoneyBR(
        total
      )}*${
        paymentCodeOrPix ? `\n\n*Chave PIX para Pagamento:*\n${paymentCodeOrPix}` : ''
      }${tCharge?.notes ? `\n\n*Observações:* ${tCharge.notes}` : ''}\n\nQualquer dúvida estamos à disposição!`;
    }

    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  // ── Mensagem de WhatsApp ("Enviar Informações") — Proprietário ──
  const buildOwnerWhatsAppUrl = (
    tenant: Tenant,
    financials: NonNullable<ReturnType<typeof calculateFinancials>>,
    payment?: Payment
  ) => {
    const ownerPhone = formatWhatsAppNumber(financials.owner?.phone, '');
    const compBR = filterComp.split('-').reverse().join('/');
    const isRepassed = payment?.ownerPaymentStatus === 'Pago';
    const oCharge = extractOwnerCharge(payment);

    const breakdownLines = buildOwnerBreakdownTextLines({
      rentValue: financials.rentForOwner,
      commissionPct: financials.owner?.commission ?? 10,
      adminFeeValue: financials.monthlyAdminFee,
      contractFeeValue: financials.contractFeeCharged,
      iptuInstallment: financials.iptuInstallment,
      charges: financials.chargesChargedToTenant,
      repassFlags: financials.effectiveRepassFlags,
      extraDeductions: payment?.maintenanceDeductions || [],
      netValue: financials.netRepasse,
    });

    const formattedLines = breakdownLines
      .map(l => (l.startsWith('(=)') ? `• *${l}*` : `• ${l}`))
      .join('\n');

    const dueInfo = oCharge?.dueDate
      ? `\n• Data prevista: *${formatDateBR(oCharge.dueDate)}*`
      : '';
    const pixInfo = oCharge?.barcodeOrPix
      ? `\n• PIX / Conta: *${oCharge.barcodeOrPix}*`
      : '';
    const notesInfo = oCharge?.notes ? `\n\n*Observações:* ${oCharge.notes}` : '';

    const msg = `Olá ${financials.owner?.name || ''}! Tudo bem? Aqui é da *${settings.name}*.\nSeguem as informações do ${
      isRepassed ? 'pagamento realizado' : 'pagamento / demonstrativo'
    } referente a *${compBR}* (${financials.property.address} — Inq. ${tenant.name}):${dueInfo}\n\n${formattedLines}${pixInfo}${
      isRepassed && payment?.ownerPaymentDate
        ? `\n\nData do pagamento: ${formatDateBR(payment.ownerPaymentDate)}`
        : ''
    }${notesInfo}`;

    return `https://wa.me/${ownerPhone}?text=${encodeURIComponent(msg)}`;
  };

  // ── Preenche o formulário do Modal "Emitir Cobrança" / "Emitir Pagamento" ──
  const populateCobrancaFields = useCallback(
    (tenantId: string, targetType: 'Inquilino' | 'Proprietário') => {
      setCobrancaTenantId(tenantId);
      setCobrancaTargetType(targetType);
      const tenant =
        activeRentals.find(t => t.id === tenantId) || tenants.find(t => t.id === tenantId);
      if (!tenant) return;

      const financials = calculateFinancials(tenant);
      const existing = getPaymentForCompetence(tenant);
      const fifthBusinessDue = getDueDateForCompetence(filterComp);

      if (targetType === 'Inquilino') {
        const savedTenantCharge = extractTenantCharge(existing);
        const overdue = isTenantOverdue(tenant, existing);
        setCobrancaDueDate(savedTenantCharge?.dueDate || fifthBusinessDue);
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
        setCobrancaBarcodeOrPix(
          savedTenantCharge?.barcodeOrPix?.trim() || defaultBrokerPix
        );
        setCobrancaNotes(savedTenantCharge?.notes || '');
      } else {
        const savedOwnerCharge = extractOwnerCharge(existing);
        const savedTenantCharge = extractTenantCharge(existing);
        const preferTenant = Boolean(
          savedTenantCharge &&
            (!savedOwnerCharge ||
              (savedTenantCharge.generatedAt || '') >= (savedOwnerCharge.generatedAt || ''))
        );

        setCobrancaDueDate(savedOwnerCharge?.dueDate || new Date().toISOString().slice(0, 10));
        setCobrancaBaseValue(
          preferTenant
            ? savedTenantCharge?.baseValue ?? financials?.rent ?? 0
            : savedOwnerCharge?.baseValue ??
                savedTenantCharge?.baseValue ??
                existing?.value ??
                financials?.rent ??
                0
        );
        setCobrancaCondominio(
          preferTenant
            ? savedTenantCharge?.condominio ?? 0
            : savedOwnerCharge?.condominio ??
                savedTenantCharge?.condominio ??
                financials?.property.condoValue ??
                0
        );
        setCobrancaIptu(
          preferTenant
            ? savedTenantCharge?.iptu ?? 0
            : savedOwnerCharge?.iptu ??
                savedTenantCharge?.iptu ??
                financials?.property.iptuValue ??
                0
        );
        setCobrancaIptuInstallment(
          (preferTenant
            ? savedTenantCharge?.iptuInstallment
            : savedOwnerCharge?.iptuInstallment) ||
            savedTenantCharge?.iptuInstallment ||
            ''
        );
        setCobrancaAgua(
          preferTenant
            ? savedTenantCharge?.agua ?? 0
            : savedOwnerCharge?.agua ?? savedTenantCharge?.agua ?? 0
        );
        setCobrancaLuz(
          preferTenant
            ? savedTenantCharge?.luz ?? 0
            : savedOwnerCharge?.luz ?? savedTenantCharge?.luz ?? 0
        );
        setCobrancaInternet(
          preferTenant
            ? savedTenantCharge?.internet ?? 0
            : savedOwnerCharge?.internet ?? savedTenantCharge?.internet ?? 0
        );
        setCobrancaOutros(
          preferTenant
            ? savedTenantCharge?.outros ?? 0
            : savedOwnerCharge?.outros ?? savedTenantCharge?.outros ?? 0
        );
        setOwnerRepassFlags({
          ...(financials?.owner?.repassCharges || {}),
          ...(savedOwnerCharge?.repassCharges || {}),
        });
        setMaintenanceItems(existing?.maintenanceDeductions || []);
        setNewMaintDesc('');
        setNewMaintVal(0);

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
      defaultBrokerPix,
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

  // Considera também um desconto digitado no campo caso a usuária salve direto sem clicar em "+ Adicionar"
  const effectiveModalMaintItems = useMemo(() => {
    if (cobrancaTargetType !== 'Proprietário' || !newMaintVal || newMaintVal <= 0) {
      return maintenanceItems;
    }
    return [
      ...maintenanceItems,
      {
        description: newMaintDesc.trim() || 'Outros',
        value: Number(newMaintVal),
      },
    ];
  }, [cobrancaTargetType, maintenanceItems, newMaintDesc, newMaintVal]);

  const modalMaintTotal = useMemo(
    () => effectiveModalMaintItems.reduce((sum, i) => sum + (Number(i.value) || 0), 0),
    [effectiveModalMaintItems]
  );

  const modalChargesMap: Record<ChargeKey, number> = useMemo(
    () => ({
      condominio: Number(cobrancaCondominio || 0),
      iptu: Number(cobrancaIptu || 0),
      agua: Number(cobrancaAgua || 0),
      luz: Number(cobrancaLuz || 0),
      internet: Number(cobrancaInternet || 0),
      outros: Number(cobrancaOutros || 0),
    }),
    [
      cobrancaCondominio,
      cobrancaIptu,
      cobrancaAgua,
      cobrancaLuz,
      cobrancaInternet,
      cobrancaOutros,
    ]
  );

  const computedTenantCobrancaTotal =
    Number(cobrancaBaseValue || 0) +
    modalChargesMap.condominio +
    modalChargesMap.iptu +
    modalChargesMap.agua +
    modalChargesMap.luz +
    modalChargesMap.internet +
    modalChargesMap.outros +
    computedMultaCobranca;

  // Cálculos ao vivo no modal "Emitir Pagamento" (Proprietário)
  const modalOwnerCalc = useMemo(() => {
    const rentVal = Number(cobrancaBaseValue || 0);
    const owner = selectedCobrancaFinancials?.owner;
    const commissionPct = owner?.commission ?? 10;
    const adminFee = (rentVal * commissionPct) / 100;

    let contractFee = 0;
    if (
      selectedCobrancaFinancials &&
      selectedCobrancaFinancials.rentForOwner > 0 &&
      selectedCobrancaFinancials.contractFeeCharged > 0
    ) {
      const ratio =
        selectedCobrancaFinancials.contractFeeCharged /
        selectedCobrancaFinancials.rentForOwner;
      contractFee = rentVal * ratio;
    }

    const totalAgencyFees = adminFee + contractFee;
    const extraTotal = EXTRA_CHARGE_DEFS.reduce(
      (s, d) => s + (modalChargesMap[d.key] || 0),
      0
    );
    const grossCollected = rentVal + extraTotal;

    const retainedTotal = EXTRA_CHARGE_DEFS.reduce((s, d) => {
      const amt = modalChargesMap[d.key] || 0;
      if (amt > 0 && !ownerRepassFlags[d.key]) return s + amt;
      return s;
    }, 0);

    const netToOwner = grossCollected - totalAgencyFees - retainedTotal - modalMaintTotal;

    return {
      rentVal,
      commissionPct,
      adminFee,
      contractFee,
      totalAgencyFees,
      extraTotal,
      grossCollected,
      retainedTotal,
      netToOwner,
    };
  }, [
    cobrancaBaseValue,
    selectedCobrancaFinancials,
    modalChargesMap,
    ownerRepassFlags,
    modalMaintTotal,
  ]);

  const handleAddMaintenanceItem = () => {
    const val = Number(newMaintVal || 0);
    if (isNaN(val) || val <= 0) {
      toast.warning('Informe um valor em reais maior que zero para o desconto.');
      return;
    }
    const desc = newMaintDesc.trim() || 'Outros';
    setMaintenanceItems(prev => [...prev, { description: desc, value: val }]);
    setNewMaintDesc('');
    setNewMaintVal(0);
  };

  // ── Imprime o Aviso de Cobrança (Inquilino) ou Demonstrativo de Pagamento (Proprietário) ──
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
      : 'DEMONSTRATIVO DE PAGAMENTO AO PROPRIETÁRIO';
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
    const totalFormatted = escapeHtml(formatMoneyBR(activeTotal));

    const ownerChargesForDoc: Record<ChargeKey, number> = {
      condominio: Number(ownerCharge?.condominio || 0),
      iptu: Number(ownerCharge?.iptu || 0),
      agua: Number(ownerCharge?.agua || 0),
      luz: Number(ownerCharge?.luz || 0),
      internet: Number(ownerCharge?.internet || 0),
      outros: Number(ownerCharge?.outros || 0),
    };
    const ownerFlagsForDoc: OwnerRepassCharges =
      ownerCharge?.repassCharges || financials.effectiveRepassFlags;
    const ownerRentForDoc = Number(ownerCharge?.baseValue || 0);
    const ownerCommPct = financials.owner?.commission ?? 10;
    const ownerAdminFeeForDoc = (ownerRentForDoc * ownerCommPct) / 100;

    const rowsHtml =
      isTenantDoc && tenantCharge
        ? [
            ['Aluguel Base', `R$ ${formatMoneyBR(tenantCharge.baseValue || 0)}`],
            ...(tenantCharge.condominio
              ? [['Condomínio', `R$ ${formatMoneyBR(tenantCharge.condominio)}`]]
              : []),
            ...(tenantCharge.iptu
              ? [
                  [
                    `IPTU${
                      tenantCharge.iptuInstallment
                        ? ` (Parcela ${escapeHtml(tenantCharge.iptuInstallment)})`
                        : ''
                    }`,
                    `R$ ${formatMoneyBR(tenantCharge.iptu)}`,
                  ],
                ]
              : []),
            ...(tenantCharge.agua
              ? [['Água', `R$ ${formatMoneyBR(tenantCharge.agua)}`]]
              : []),
            ...(tenantCharge.luz ? [['Luz', `R$ ${formatMoneyBR(tenantCharge.luz)}`]] : []),
            ...(tenantCharge.internet
              ? [['Internet', `R$ ${formatMoneyBR(tenantCharge.internet)}`]]
              : []),
            ...(tenantCharge.outros
              ? [['Outros Encargos', `R$ ${formatMoneyBR(tenantCharge.outros)}`]]
              : []),
            ...(tenantCharge.multa
              ? [['Multa / Juros de Atraso', `R$ ${formatMoneyBR(tenantCharge.multa)}`]]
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
              `(+) Aluguel (Inq. ${escapeHtml(tenant.name)})`,
              `R$ ${formatMoneyBR(ownerRentForDoc)}`,
            ],
            ...EXTRA_CHARGE_DEFS.filter(d => ownerChargesForDoc[d.key] > 0).map(d => [
              `(+) ${
                d.key === 'iptu' && ownerCharge?.iptuInstallment
                  ? `IPTU (Parc. ${escapeHtml(ownerCharge.iptuInstallment)})`
                  : d.label
              } (cobrado do inquilino)`,
              `R$ ${formatMoneyBR(ownerChargesForDoc[d.key])}`,
            ]),
            [
              `(-) Taxa de Administração (${ownerCommPct}% s/ aluguel)`,
              `- R$ ${formatMoneyBR(ownerAdminFeeForDoc)}`,
            ],
            ...(modalOwnerCalc.contractFee > 0
              ? [['(-) Taxa de Contrato', `- R$ ${formatMoneyBR(modalOwnerCalc.contractFee)}`]]
              : []),
            ...EXTRA_CHARGE_DEFS.filter(
              d => ownerChargesForDoc[d.key] > 0 && !ownerFlagsForDoc[d.key]
            ).map(d => [
              `(-) ${
                d.key === 'iptu' && ownerCharge?.iptuInstallment
                  ? `IPTU (Parc. ${escapeHtml(ownerCharge.iptuInstallment)})`
                  : d.label
              } (pago pela Corretora)`,
              `- R$ ${formatMoneyBR(ownerChargesForDoc[d.key])}`,
            ]),
            ...maintList
              .filter(m => m.value > 0)
              .map(m => [
                `(-) ${escapeHtml(m.description)}`,
                `- R$ ${formatMoneyBR(m.value)}`,
              ]),
          ]
            .map(
              ([label, val]) =>
                `<tr><td>${label}</td><td style="text-align:right;font-weight:700;${
                  val.startsWith('-') ? 'color:#b91c1c;' : ''
                }">${escapeHtml(val)}</td></tr>`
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
                ? 'Dados para Pagamento (Chave PIX)'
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
        isTenantDoc ? 'Valor Total da Cobrança' : 'Valor Líquido a Pagar'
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
    const safeValue = escapeHtml(formatMoneyBR(receipt.value));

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
        safeType === 'Inquilino'
          ? 'Recebimento de Locação (Inquilino)'
          : 'Pagamento de Locação (Proprietário)'
      }</span></div>
      ${safePropertyAddress ? `<div class="details-row"><span style="color:#64748b;font-weight:700;">IMÓVEL</span><span style="font-weight:700;">${safePropertyAddress}</span></div>` : ''}
      ${safeCompetence ? `<div class="details-row"><span style="color:#64748b;font-weight:700;">COMPETÊNCIA</span><span style="font-weight:700;">${safeCompetence}</span></div>` : ''}
      ${safeTenantName ? `<div class="details-row"><span style="color:#64748b;font-weight:700;">INQUILINO</span><span style="font-weight:700;">${safeTenantName}</span></div>` : ''}
      ${safeOwnerName ? `<div class="details-row"><span style="color:#64748b;font-weight:700;">PROPRIETÁRIO</span><span style="font-weight:700;">${safeOwnerName}</span></div>` : ''}
    </div>

    ${safeDescription ? `<div class="description-box">${safeDescription}</div>` : ''}

    <div style="display:flex;justify-content:flex-end;margin-top:28px;">
      <div class="total-box">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.2px;opacity:0.85;">${
          safeType === 'Inquilino' ? 'Valor Total Pago' : 'Valor Líquido Pago'
        }</div>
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

  // ── Salva os dados da Cobrança (Inquilino) ou Pagamento (Proprietário) ──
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

      const dueUsed = cobrancaDueDate || getDueDateForCompetence(filterComp);
      const prevTenantCharge = extractTenantCharge(existingPayment);
      const prevOwnerCharge = extractOwnerCharge(existingPayment);
      const nowIso = new Date().toISOString();

      const finalMaintItems = effectiveModalMaintItems;
      const finalMaintTotal = Number(modalMaintTotal.toFixed(2));

      const nextTenantCharge: TenantChargeSnapshot | undefined =
        cobrancaTargetType === 'Inquilino'
          ? {
              generatedAt: nowIso,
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
              barcodeOrPix: cobrancaBarcodeOrPix.trim() || defaultBrokerPix,
              notes: cobrancaNotes.trim(),
              totalValue: Number(computedTenantCobrancaTotal.toFixed(2)),
            }
          : prevTenantCharge;

      const nextOwnerCharge: OwnerChargeSnapshot | undefined =
        cobrancaTargetType === 'Proprietário'
          ? {
              generatedAt: nowIso,
              dueDate: dueUsed,
              baseValue: Number(cobrancaBaseValue || 0),
              condominio: Number(cobrancaCondominio || 0),
              iptu: Number(cobrancaIptu || 0),
              iptuInstallment: cobrancaIptuInstallment.trim(),
              agua: Number(cobrancaAgua || 0),
              luz: Number(cobrancaLuz || 0),
              internet: Number(cobrancaInternet || 0),
              outros: Number(cobrancaOutros || 0),
              repassCharges: ownerRepassFlags,
              barcodeOrPix: cobrancaBarcodeOrPix.trim(),
              notes: cobrancaNotes.trim(),
              totalValue: Number(modalOwnerCalc.netToOwner.toFixed(2)),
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
              generatedAt: nextOwnerCharge?.generatedAt || nowIso,
              targetType: 'Proprietário',
              dueDate: nextOwnerCharge?.dueDate || dueUsed,
              baseValue: nextOwnerCharge?.baseValue ?? Number(cobrancaBaseValue || 0),
              condominio: nextOwnerCharge?.condominio,
              iptu: nextOwnerCharge?.iptu,
              iptuInstallment: nextOwnerCharge?.iptuInstallment,
              agua: nextOwnerCharge?.agua,
              luz: nextOwnerCharge?.luz,
              internet: nextOwnerCharge?.internet,
              outros: nextOwnerCharge?.outros,
              barcodeOrPix: nextOwnerCharge?.barcodeOrPix,
              notes: nextOwnerCharge?.notes,
              totalValue:
                nextOwnerCharge?.totalValue ?? Number(modalOwnerCalc.netToOwner.toFixed(2)),
              tenantCharge: nextTenantCharge,
              ownerCharge: nextOwnerCharge,
            };

      const paymentPayload: Omit<Payment, 'id'> & { id?: string } = {
        id: existingPayment?.id,
        contractId,
        competence: filterComp,
        dueDate:
          cobrancaTargetType === 'Inquilino'
            ? dueUsed
            : nextTenantCharge?.dueDate || getDueDateForCompetence(filterComp),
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
            ? finalMaintItems
            : existingPayment?.maintenanceDeductions,
        maintenanceTotal:
          cobrancaTargetType === 'Proprietário'
            ? finalMaintTotal
            : existingPayment?.maintenanceTotal,
        boletoDetails: combinedDetails,
        observations: existingPayment?.observations || '',
      };

      const ok = await onPaymentUpdate(paymentPayload);
      if (ok === false) return;

      // Sincroniza recibos já gerados caso os valores sejam editados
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
            const ownerLines = buildOwnerBreakdownTextLines({
              rentValue: modalOwnerCalc.rentVal,
              commissionPct: modalOwnerCalc.commissionPct,
              adminFeeValue: modalOwnerCalc.adminFee,
              contractFeeValue: modalOwnerCalc.contractFee,
              iptuInstallment: cobrancaIptuInstallment.trim(),
              charges: modalChargesMap,
              repassFlags: ownerRepassFlags,
              extraDeductions: finalMaintItems,
              netValue: nextOwnerCharge.totalValue,
            });
            await onUpdateReceipt({
              ...existingOwnerRec,
              value: nextOwnerCharge.totalValue,
              netValue: nextOwnerCharge.totalValue,
              commission: modalOwnerCalc.totalAgencyFees,
              description: `Demonstrativo do Pagamento (${compFormatted}) — Inquilino: ${
                selectedCobrancaTenant.name
              }\n• ${ownerLines.join('\n• ')}${
                nextOwnerCharge.notes ? `\n\nObservações: ${nextOwnerCharge.notes}` : ''
              }`,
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
          finalMaintItems
        );
      }

      setIsCobrancaModalOpen(false);
      toast.success(
        cobrancaTargetType === 'Inquilino'
          ? `Cobrança de ${selectedCobrancaTenant.name} salva com sucesso!`
          : `Pagamento de ${selectedCobrancaFinancials.owner?.name || 'Proprietário'} salvo com sucesso!`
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
        dueDate: tCharge?.dueDate || getDueDateForCompetence(filterComp),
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

  // ── DAR BAIXA / EMITIR RECIBO DE PAGAMENTO (PROPRIETÁRIO) ──
  const handleOwnerBaixaAndReceipt = async (tenant: Tenant, openReceiptPreviewAfter = false) => {
    const financials = calculateFinancials(tenant);
    if (!financials) return;

    setProcessingId(`owner-${tenant.id}`);
    try {
      const existingPayment = getPaymentForCompetence(tenant);
      const contractId = await resolveValidContractId(tenant, existingPayment);
      if (!contractId) {
        toast.error('Não foi possível vincular o contrato para registrar a baixa do pagamento.');
        return;
      }

      const todayStr = new Date().toISOString().slice(0, 10);
      const maintList = existingPayment?.maintenanceDeductions || [];
      const maintTotal = financials.maintenanceTotal;
      const netValue = Number(financials.netRepasse.toFixed(2));
      const oCharge = extractOwnerCharge(existingPayment);
      const tCharge = extractTenantCharge(existingPayment);

      const updatedPayment: Omit<Payment, 'id'> & { id?: string } = {
        id: existingPayment?.id,
        contractId,
        competence: filterComp,
        dueDate: tCharge?.dueDate || getDueDateForCompetence(filterComp),
        value: financials.rentForOwner,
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
          `Pagamento ao proprietário baixado em ${formatDateBR(todayStr)}`,
      };

      const ok = await onPaymentUpdate(updatedPayment);
      if (ok === false) return;

      const compFormatted = filterComp.split('-').reverse().join('/');
      const ownerReceiverName = financials.owner?.name || 'Proprietário';
      let targetReceipt = findOwnerReceiptForCompetence(tenant, ownerReceiverName);

      if (!targetReceipt) {
        const property = financials.property;
        const ownerLines = buildOwnerBreakdownTextLines({
          rentValue: financials.rentForOwner,
          commissionPct: financials.owner?.commission ?? 10,
          adminFeeValue: financials.monthlyAdminFee,
          contractFeeValue: financials.contractFeeCharged,
          iptuInstallment: financials.iptuInstallment,
          charges: financials.chargesChargedToTenant,
          repassFlags: financials.effectiveRepassFlags,
          extraDeductions: maintList,
          netValue,
        });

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
          description: `Demonstrativo do Pagamento (${compFormatted}) — Inquilino: ${
            tenant.name
          }\n• ${ownerLines.join('\n• ')}${
            oCharge?.notes ? `\n\nObservações: ${oCharge.notes}` : ''
          }`,
        };
        const saved = await onAddReceipt(receiptPayload);
        targetReceipt = saved || receiptPayload;
      }

      if (openReceiptPreviewAfter && targetReceipt) {
        setViewingReceipt(targetReceipt);
      }

      toast.success(`Pagamento para ${ownerReceiverName} baixado e Recibo gerado!`);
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
      `Tem certeza que deseja desfazer a baixa do pagamento do proprietário de ${tenant.name}? O recibo gerado será removido.`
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
      if (ok !== false) toast.info('Baixa de pagamento desfeita com sucesso.');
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
    }\n• *Valor Pago: R$ ${formatMoneyBR(receipt.value)}*${
      receipt.description ? `\n\n${receipt.description}` : ''
    }`;

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financeiro</h1>
          <p className="text-sm text-text-muted">
            Emissão de cobranças e pagamentos, envio de informações, baixa e recibos gerados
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
            <FileText size={16} />{' '}
            {activeTab === 'tenants' ? 'Emitir Cobrança' : 'Emitir Pagamento'}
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
          <table className="w-full text-left border-separate border-spacing-0 min-w-[1250px]">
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
                      Vencimento (5º Dia Útil)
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
                      Cobrado (Bruto)
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Descontos / Retenções
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase text-text-muted border-b border-border">
                      Líquido Pagamento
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
                          savedTenantCharge?.dueDate || getDueDateForCompetence(filterComp);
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
                                R$ {formatMoneyBR(financials.tenantChargeTotal)}
                              </div>
                              {hasTenantCharge &&
                                financials.tenantChargeTotal !== financials.rent && (
                                  <div className="text-[0.65rem] text-text-muted">
                                    Aluguel base: R$ {formatMoneyBR(financials.rent)}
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
                                  title="Enviar informações da cobrança pelo WhatsApp"
                                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-success/10 border border-success/25 text-success rounded-lg hover:bg-success hover:text-white font-bold text-[0.65rem] transition-all"
                                >
                                  <Send size={13} />
                                  Enviar Informações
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
                                    Pagamento Salvo
                                  </span>
                                )}
                              </div>
                              <div className="text-[0.7rem] text-text-muted mt-0.5">
                                {financials.property.address} · Inq. {tenant.name}
                              </div>
                            </td>
                            <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                              <div className="text-sm font-bold text-text-soft">
                                R$ {formatMoneyBR(financials.grossForOwner)}
                              </div>
                              {financials.extraChargesTotal > 0 && (
                                <div className="text-[0.64rem] text-text-muted mt-0.5">
                                  Aluguel R$ {formatMoneyBR(financials.rentForOwner)} + Encargos R${' '}
                                  {formatMoneyBR(financials.extraChargesTotal)}
                                </div>
                              )}
                            </td>
                            <td className="px-6 py-4 text-xs text-danger font-bold border-b border-border group-hover/row:bg-surface2 transition-colors space-y-0.5">
                              <div>
                                - R$ {formatMoneyBR(financials.totalAgencyFees)}{' '}
                                <span className="text-[0.6rem] text-text-muted font-normal">
                                  (taxa adm.)
                                </span>
                              </div>
                              {financials.retainedChargesTotal > 0 && (
                                <div className="text-danger/90 text-[0.68rem]">
                                  - R$ {formatMoneyBR(financials.retainedChargesTotal)}{' '}
                                  <span className="text-[0.6rem] text-text-muted font-normal">
                                    (encargos retidos)
                                  </span>
                                </div>
                              )}
                              {financials.maintenanceTotal > 0 && (
                                <div className="text-warning text-[0.68rem]">
                                  - R$ {formatMoneyBR(financials.maintenanceTotal)}{' '}
                                  <span className="text-[0.6rem] text-text-muted font-normal">
                                    (outros/desp.)
                                  </span>
                                </div>
                              )}
                            </td>
                            <td className="px-6 py-4 text-sm font-black text-success border-b border-border group-hover/row:bg-surface2 transition-colors">
                              R$ {formatMoneyBR(financials.netRepasse)}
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
                                  title="Configurar encargos, descontos e imprimir demonstrativo de pagamento"
                                  className={`flex items-center gap-1.5 px-2.5 py-1.5 border rounded-lg font-bold text-[0.65rem] transition-all ${
                                    hasOwnerCharge
                                      ? 'bg-primary/10 border-primary/35 text-primary hover:bg-primary hover:text-white'
                                      : 'bg-surface2 border-border hover:border-primary text-text-soft hover:text-primary'
                                  }`}
                                >
                                  <FileText size={13} />
                                  {hasOwnerCharge ? 'Editar Pagamento' : 'Emitir Pagamento'}
                                </button>

                                <a
                                  href={buildOwnerWhatsAppUrl(tenant, financials, currentPayment)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Enviar informações do pagamento ao proprietário no WhatsApp"
                                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-success/10 border border-success/25 text-success rounded-lg hover:bg-success hover:text-white font-bold text-[0.65rem] transition-all"
                                >
                                  <MessageCircle size={13} />
                                  Enviar Informações
                                </a>

                                {existingOwnerReceipt ? (
                                  <button
                                    type="button"
                                    onClick={() => setViewingReceipt(existingOwnerReceipt)}
                                    title="Clique para visualizar e imprimir o recibo de pagamento gerado"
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
                                    title="Dá baixa no pagamento e exibe o recibo gerado"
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
                                    title="Desfazer Baixa do Pagamento"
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

      {/* ── MODAL: VISUALIZAÇÃO DO RECIBO GERADO ── */}
      {viewingReceipt && (
        <Modal
          title={`Recibo Gerado — Nº ${viewingReceipt.number}`}
          onClose={() => setViewingReceipt(null)}
          footer={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted">
                  {viewingReceipt.type === 'Inquilino'
                    ? 'Valor Total Pago'
                    : 'Valor Líquido Pago'}
                </div>
                <div className="text-2xl font-black text-success">
                  R$ {formatMoneyBR(viewingReceipt.value)}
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
                  <MessageCircle size={15} /> Enviar Informações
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

      {/* ── MODAL UNIFICADO: EMITIR COBRANÇA (INQUILINO) / EMITIR PAGAMENTO (PROPRIETÁRIO) ── */}
      {isCobrancaModalOpen && (
        <Modal
          title={
            cobrancaTargetType === 'Inquilino'
              ? 'Emitir Cobrança do Mês'
              : 'Emitir Pagamento ao Proprietário'
          }
          onClose={() => setIsCobrancaModalOpen(false)}
          footer={
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted">
                  {cobrancaTargetType === 'Inquilino'
                    ? 'Valor Total da Cobrança'
                    : 'Valor Líquido a Pagar'}
                </div>
                <div className="text-2xl font-black text-primary">
                  R${' '}
                  {formatMoneyBR(
                    cobrancaTargetType === 'Inquilino'
                      ? computedTenantCobrancaTotal
                      : modalOwnerCalc.netToOwner
                  )}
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
                  {isSavingCobranca
                    ? 'Salvando...'
                    : cobrancaTargetType === 'Inquilino'
                    ? 'Salvar Cobrança'
                    : 'Salvar Pagamento'}
                </button>
                <button
                  type="button"
                  disabled={isSavingCobranca || !selectedCobrancaTenant}
                  onClick={() => handleSaveCobranca(true)}
                  className="px-5 py-2.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-xs sm:text-sm shadow-md shadow-primary/20 hover:opacity-95 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <Printer size={15} />
                  {isSavingCobranca
                    ? 'Gerando...'
                    : cobrancaTargetType === 'Inquilino'
                    ? 'Salvar e Imprimir Cobrança'
                    : 'Salvar e Imprimir Pagamento'}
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
                    : 'Pagamento para Proprietário'}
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
                    <CurrencyField
                      label="Valor do Aluguel *"
                      value={cobrancaBaseValue}
                      onValueChange={setCobrancaBaseValue}
                    />
                    <FormField
                      label="Data de Vencimento (5º Dia Útil) *"
                      type="date"
                      value={cobrancaDueDate}
                      onChange={e => setCobrancaDueDate(e.target.value)}
                    />
                    <CurrencyField
                      label="Condomínio"
                      value={cobrancaCondominio}
                      onValueChange={setCobrancaCondominio}
                    />
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <CurrencyField
                          label="IPTU"
                          value={cobrancaIptu}
                          onValueChange={setCobrancaIptu}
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
                    <CurrencyField
                      label="Água"
                      value={cobrancaAgua}
                      onValueChange={setCobrancaAgua}
                    />
                    <CurrencyField
                      label="Luz"
                      value={cobrancaLuz}
                      onValueChange={setCobrancaLuz}
                    />
                    <CurrencyField
                      label="Internet"
                      value={cobrancaInternet}
                      onValueChange={setCobrancaInternet}
                    />
                    <CurrencyField
                      label="Outros"
                      value={cobrancaOutros}
                      onValueChange={setCobrancaOutros}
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
                          value={cobrancaLateMonths || ''}
                          placeholder="1"
                          onChange={e => setCobrancaLateMonths(Number(e.target.value || 0))}
                        />
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <CurrencyField
                        label="Valor do Aluguel Cobrado *"
                        value={cobrancaBaseValue}
                        onValueChange={setCobrancaBaseValue}
                      />
                      <FormField
                        label="Data Prevista do Pagamento *"
                        type="date"
                        value={cobrancaDueDate}
                        onChange={e => setCobrancaDueDate(e.target.value)}
                      />
                    </div>

                    {/* Encargos puxados automaticamente da cobrança do inquilino + opção de repassar ou reter */}
                    <div className="p-4 bg-surface2 border border-border rounded-2xl space-y-3">
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-primary">
                          Encargos Cobrados do Inquilino (Repasse x Retenção pela Corretora)
                        </div>
                        <p className="text-[0.68rem] text-text-muted mt-0.5 leading-relaxed">
                          Valores puxados automaticamente da cobrança do inquilino. Marque{' '}
                          <strong>Repassar ao Proprietário</strong> quando o proprietário recebe o valor; deixe desmarcado quando a corretora retém o valor para pagar a conta/administradora.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(
                          [
                            ['condominio', 'Condomínio', cobrancaCondominio, setCobrancaCondominio],
                            ['iptu', 'IPTU', cobrancaIptu, setCobrancaIptu],
                            ['agua', 'Água', cobrancaAgua, setCobrancaAgua],
                            ['luz', 'Luz', cobrancaLuz, setCobrancaLuz],
                            ['internet', 'Internet', cobrancaInternet, setCobrancaInternet],
                            ['outros', 'Outros', cobrancaOutros, setCobrancaOutros],
                          ] as const
                        ).map(([key, lbl, val, setter]) => {
                          const isRepassed = Boolean(ownerRepassFlags[key]);
                          return (
                            <div
                              key={key}
                              className="p-3 bg-surface border border-border rounded-xl space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[0.7rem] font-bold uppercase text-text-muted">
                                  {lbl}
                                </span>
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={isRepassed}
                                    onChange={e =>
                                      setOwnerRepassFlags(prev => ({
                                        ...prev,
                                        [key]: e.target.checked,
                                      }))
                                    }
                                    className="w-3.5 h-3.5 accent-primary cursor-pointer"
                                  />
                                  <span
                                    className={`text-[0.65rem] font-bold ${
                                      isRepassed ? 'text-success' : 'text-text-muted'
                                    }`}
                                  >
                                    {isRepassed
                                      ? 'Repassar ao Proprietário'
                                      : 'Retido pela Corretora'}
                                  </span>
                                </label>
                              </div>
                              <CurrencyField value={val} onValueChange={setter} />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Outros descontos específicos do proprietário (ex: Fundo de Reserva, Manutenções) */}
                    <div className="p-4 bg-surface2 border border-border rounded-2xl space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold uppercase tracking-wider text-warning flex items-center gap-1.5">
                          <Wrench size={14} /> Outros Descontos do Proprietário (Ex: Fundo de Reserva, Manutenção)
                        </div>
                        {modalMaintTotal > 0 && (
                          <span className="text-xs font-black text-danger">
                            - R$ {formatMoneyBR(modalMaintTotal)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                        <input
                          type="text"
                          value={newMaintDesc}
                          onChange={e => setNewMaintDesc(e.target.value)}
                          placeholder="Descrição (ex: Outros - Fundo de Reserva, Reparo...)"
                          className="flex-1 px-3 py-3 bg-surface border border-border rounded-xl text-xs outline-none focus:border-primary"
                        />
                        <div className="w-full sm:w-40">
                          <CurrencyField value={newMaintVal} onValueChange={setNewMaintVal} />
                        </div>
                        <button
                          type="button"
                          onClick={handleAddMaintenanceItem}
                          className="px-3.5 py-3 bg-surface border border-border hover:border-primary rounded-xl text-xs font-bold shrink-0 transition-all"
                        >
                          + Descontar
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
                                  - R$ {formatMoneyBR(item.value)}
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

                    {/* Resumo ao vivo da composição do pagamento do proprietário */}
                    <div className="p-4 bg-surface2 border border-primary/25 rounded-2xl space-y-1.5 text-xs">
                      <div className="text-[0.68rem] font-black uppercase tracking-wider text-primary mb-2">
                        Resumo do Demonstrativo / Recibo de Pagamento
                      </div>
                      <div className="flex justify-between">
                        <span>(+) Aluguel cobrado do inquilino</span>
                        <span className="font-bold">R$ {formatMoneyBR(modalOwnerCalc.rentVal)}</span>
                      </div>
                      {EXTRA_CHARGE_DEFS.filter(d => modalChargesMap[d.key] > 0).map(d => (
                        <div key={`add-${d.key}`} className="flex justify-between">
                          <span>(+) {d.label} cobrado do inquilino</span>
                          <span className="font-bold">
                            R$ {formatMoneyBR(modalChargesMap[d.key])}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between text-danger">
                        <span>
                          (-) Taxa de Administração ({modalOwnerCalc.commissionPct}% s/ aluguel)
                        </span>
                        <span className="font-bold">
                          - R$ {formatMoneyBR(modalOwnerCalc.adminFee)}
                        </span>
                      </div>
                      {modalOwnerCalc.contractFee > 0 && (
                        <div className="flex justify-between text-danger">
                          <span>(-) Taxa de Contrato</span>
                          <span className="font-bold">
                            - R$ {formatMoneyBR(modalOwnerCalc.contractFee)}
                          </span>
                        </div>
                      )}
                      {EXTRA_CHARGE_DEFS.filter(
                        d => modalChargesMap[d.key] > 0 && !ownerRepassFlags[d.key]
                      ).map(d => (
                        <div key={`ret-${d.key}`} className="flex justify-between text-danger">
                          <span>(-) {d.label} (pago pela Corretora)</span>
                          <span className="font-bold">
                            - R$ {formatMoneyBR(modalChargesMap[d.key])}
                          </span>
                        </div>
                      ))}
                      {effectiveModalMaintItems.map((m, idx) => (
                        <div key={`maint-${idx}`} className="flex justify-between text-danger">
                          <span>(-) {m.description}</span>
                          <span className="font-bold">- R$ {formatMoneyBR(m.value)}</span>
                        </div>
                      ))}
                      <div className="border-t border-border pt-2 mt-2 flex justify-between text-sm font-black text-success">
                        <span>(=) Valor Líquido a Pagar</span>
                        <span>R$ {formatMoneyBR(modalOwnerCalc.netToOwner)}</span>
                      </div>
                    </div>
                  </div>
                )}

                <FormField
                  label={
                    cobrancaTargetType === 'Inquilino'
                      ? 'Chave PIX para Pagamento'
                      : 'Chave PIX / Conta Bancária do Proprietário'
                  }
                  placeholder={
                    cobrancaTargetType === 'Inquilino'
                      ? DEFAULT_BROKER_PIX_KEY
                      : 'Ex: PIX ou banco/agência/conta do proprietário'
                  }
                  value={cobrancaBarcodeOrPix}
                  onChange={e => setCobrancaBarcodeOrPix(e.target.value)}
                />

                <div className="space-y-2">
                  <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                    Observações (enviadas em Enviar Informações e incluídas no Recibo)
                  </label>
                  <textarea
                    value={cobrancaNotes}
                    onChange={e => setCobrancaNotes(e.target.value)}
                    placeholder="Ex: Referente aluguel + encargos do mês; enviar comprovante após pagamento..."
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
