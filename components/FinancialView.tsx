'use client';

import React, { useState, useMemo, useCallback } from 'react';
import {
  Search,
  RotateCcw,
  CheckCircle,
  Clock,
  DollarSign,
  MessageCircle,
  Trash2,
  Wrench,
  AlertTriangle,
  FileText,
  Printer,
  Send,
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
} from '@/lib/types';
import { Modal, FormField, StatusBadge } from './ui/Shared';
import { useToast } from './ui/Toast';
import {
  formatDateBR,
  formatWhatsAppNumber,
  createTempId,
  escapeHtml,
  formatPhone,
  compareCodes,
  normalizeOwnerBaseCode,
} from '@/lib/utils';

type StatusFilter = 'todos' | 'pendente' | 'atrasado' | 'pago';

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
  onDeleteReceipt: (id: string) => void;
}) {
  const { toast, confirm } = useToast();
  const [activeTab, setActiveTab] = useState<'tenants' | 'owners'>('tenants');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterComp, setFilterComp] = useState(() => new Date().toISOString().slice(0, 7));
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [isSyncingOverdue, setIsSyncingOverdue] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // ── Estado do Modal "Emitir Boleto" (Inquilino ou Proprietário) ──
  const [isBoletoModalOpen, setIsBoletoModalOpen] = useState(false);
  const [boletoTargetType, setBoletoTargetType] = useState<'Inquilino' | 'Proprietário'>(
    'Inquilino'
  );
  const [boletoTenantId, setBoletoTenantId] = useState('');
  const [boletoDueDate, setBoletoDueDate] = useState('');
  const [boletoBaseValue, setBoletoBaseValue] = useState<number>(0);
  const [boletoCondominio, setBoletoCondominio] = useState<number>(0);
  const [boletoIptu, setBoletoIptu] = useState<number>(0);
  const [boletoIptuInstallment, setBoletoIptuInstallment] = useState('');
  const [boletoAgua, setBoletoAgua] = useState<number>(0);
  const [boletoLuz, setBoletoLuz] = useState<number>(0);
  const [boletoInternet, setBoletoInternet] = useState<number>(0);
  const [boletoOutros, setBoletoOutros] = useState<number>(0);
  const [boletoApplyPenalty, setBoletoApplyPenalty] = useState(false);
  const [boletoLateMonths, setBoletoLateMonths] = useState<number>(0);
  const [boletoBarcodeOrPix, setBoletoBarcodeOrPix] = useState('');
  const [boletoNotes, setBoletoNotes] = useState('');
  const [isSavingBoleto, setIsSavingBoleto] = useState(false);

  // Despesas/Manutenções para Boleto/Demonstrativo de Proprietário
  const [maintenanceItems, setMaintenanceItems] = useState<MaintenanceDeduction[]>([]);
  const [newMaintDesc, setNewMaintDesc] = useState('');
  const [newMaintVal, setNewMaintVal] = useState('');

  const propertyMap = useMemo(() => new Map(properties.map(p => [p.id, p])), [properties]);
  const ownerMap = useMemo(() => new Map(owners.map(o => [o.id, o])), [owners]);

  const getPropertyCode = useCallback(
    (prop?: Property, owner?: Owner) => {
      if (prop?.code?.trim()) return prop.code.trim();
      const base = normalizeOwnerBaseCode(owner?.code);
      return base ? `${base}.01` : '';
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
      const contract = resolveContract(tenant);
      if (contract?.id) {
        const found = paymentByContractComp.get(`${contract.id}:${filterComp}`);
        if (found) return found;
      }
      if (tenant.propertyId) {
        return paymentByContractComp.get(`${tenant.propertyId}:${filterComp}`);
      }
      return undefined;
    },
    [resolveContract, paymentByContractComp, filterComp]
  );

  const isTenantOverdue = useCallback(
    (tenant: Tenant, payment?: Payment): boolean => {
      if (payment?.status === 'Pago' || payment?.status === 'Cancelado') return false;
      if (payment?.status === 'Atrasado') return true;
      const contract = resolveContract(tenant);
      const dueStr =
        payment?.boletoDetails?.dueDate ||
        payment?.dueDate ||
        getDueDateForCompetence(filterComp, contract?.dueDay);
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

      const existingPayment = getPaymentForCompetence(tenant);
      const baseRent = getEffectiveRent();
      const grossForOwner =
        existingPayment?.boletoDetails?.targetType === 'Proprietário'
          ? existingPayment.boletoDetails.baseValue
          : existingPayment?.value || baseRent;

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

      const tenantChargeTotal =
        existingPayment?.boletoDetails?.targetType === 'Inquilino'
          ? existingPayment.boletoDetails.totalValue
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
    [propertyMap, ownerMap, filterComp, resolveContract, getPaymentForCompetence]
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

  const resolveValidContractId = async (tenant: Tenant): Promise<string | null> => {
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
          const contractId = await resolveValidContractId(tenant);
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

  // ── Monta linhas de itens de um Boleto de Inquilino ──
  const buildTenantBoletoLines = (
    boleto: BoletoDetails | undefined,
    fallbackRent: number
  ): { lines: string[]; total: number } => {
    if (!boleto || boleto.targetType !== 'Inquilino') {
      return {
        lines: [
          `Aluguel: R$ ${fallbackRent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
        ],
        total: fallbackRent,
      };
    }

    const lines: string[] = [];
    lines.push(
      `Aluguel: R$ ${Number(boleto.baseValue || 0).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
      })}`
    );
    if (boleto.condominio && boleto.condominio > 0) {
      lines.push(
        `Condomínio: R$ ${boleto.condominio.toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
        })}`
      );
    }
    if (boleto.iptu && boleto.iptu > 0) {
      lines.push(
        `IPTU${boleto.iptuInstallment ? ` (Parc. ${boleto.iptuInstallment})` : ''}: R$ ${boleto.iptu.toLocaleString(
          'pt-BR',
          { minimumFractionDigits: 2 }
        )}`
      );
    }
    if (boleto.agua && boleto.agua > 0) {
      lines.push(
        `Água: R$ ${boleto.agua.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    }
    if (boleto.luz && boleto.luz > 0) {
      lines.push(
        `Luz: R$ ${boleto.luz.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    }
    if (boleto.internet && boleto.internet > 0) {
      lines.push(
        `Internet: R$ ${boleto.internet.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    }
    if (boleto.outros && boleto.outros > 0) {
      lines.push(
        `Outros: R$ ${boleto.outros.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    }
    if (boleto.multa && boleto.multa > 0) {
      lines.push(
        `Multa/Encargos: R$ ${boleto.multa.toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
        })}`
      );
    }
    return { lines, total: boleto.totalValue };
  };

  // ── Mensagem de WhatsApp ("Enviar Lembrete") com TODAS as informações do Boleto ──
  const buildTenantWhatsAppUrl = (
    tenant: Tenant,
    financials: NonNullable<ReturnType<typeof calculateFinancials>>,
    payment?: Payment
  ) => {
    const phone = formatWhatsAppNumber(tenant.phone, '');
    const boleto =
      payment?.boletoDetails?.targetType === 'Inquilino' ? payment.boletoDetails : undefined;
    const dueStr = formatDateBR(
      boleto?.dueDate ||
        payment?.dueDate ||
        getDueDateForCompetence(filterComp, financials.contract?.dueDay)
    );
    const compBR = filterComp.split('-').reverse().join('/');
    const isPaid = payment?.status === 'Pago';
    const overdue = isTenantOverdue(tenant, payment);
    const { lines, total } = buildTenantBoletoLines(boleto, financials.rent);
    const itemLines = lines.map(l => `• ${l}`).join('\n');
    const paymentCodeOrPix = boleto?.barcodeOrPix?.trim() || settings.pixKey?.trim() || '';

    let msg = '';
    if (isPaid) {
      msg = `Olá ${tenant.name}! Tudo bem?\nConfirmamos o recebimento referente a *${compBR}* do imóvel *${financials.property.address}*:\n\n${itemLines}\n• *Total Pago: R$ ${(
        payment?.paidValue || total
      ).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}*\n\nMuito obrigado! — *${
        settings.name
      }*`;
    } else {
      const headerLine = overdue
        ? `Identificamos em aberto o boleto/aluguel referente à competência *${compBR}* do imóvel *${financials.property.address}* (vencimento em *${dueStr}*):`
        : `Segue o lembrete e detalhamento do boleto referente à competência *${compBR}* do imóvel *${financials.property.address}*:`;

      msg = `Olá ${tenant.name}, tudo bem? Aqui é da *${settings.name}*.\n${headerLine}\n\n• *Vencimento: ${dueStr}*\n${itemLines}\n• *Valor Total: R$ ${total.toLocaleString(
        'pt-BR',
        { minimumFractionDigits: 2 }
      )}*${
        paymentCodeOrPix ? `\n\n*Pagamento (PIX / Linha Digitável):*\n${paymentCodeOrPix}` : ''
      }${boleto?.notes ? `\n\n*Observações:* ${boleto.notes}` : ''}\n\nQualquer dúvida estamos à disposição!`;
    }

    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  // ── Mensagem de WhatsApp para Proprietário com informações do Boleto / Demonstrativo ──
  const buildOwnerWhatsAppUrl = (
    tenant: Tenant,
    financials: NonNullable<ReturnType<typeof calculateFinancials>>,
    payment?: Payment
  ) => {
    const ownerPhone = formatWhatsAppNumber(financials.owner?.phone, '');
    const compBR = filterComp.split('-').reverse().join('/');
    const isRepassed = payment?.ownerPaymentStatus === 'Pago';
    const ownerBoleto =
      payment?.boletoDetails?.targetType === 'Proprietário' ? payment.boletoDetails : undefined;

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

    const dueInfo = ownerBoleto?.dueDate
      ? `\n• Data prevista: *${formatDateBR(ownerBoleto.dueDate)}*`
      : '';
    const pixInfo = ownerBoleto?.barcodeOrPix
      ? `\n• PIX / Conta: *${ownerBoleto.barcodeOrPix}*`
      : '';
    const notesInfo = ownerBoleto?.notes ? `\n\n*Observações:* ${ownerBoleto.notes}` : '';

    const msg = `Olá ${financials.owner?.name || ''}! Tudo bem? Aqui é da *${settings.name}*.\nSegue o demonstrativo de ${
      isRepassed ? 'repasse realizado' : 'repasse / fechamento'
    } referente a *${compBR}* (${financials.property.address} — Inq. ${tenant.name}):${dueInfo}\n\n• Aluguel Bruto: R$ ${financials.grossForOwner.toLocaleString(
      'pt-BR',
      { minimumFractionDigits: 2 }
    )}\n• (-) Taxas Imobiliária: R$ ${financials.totalAgencyFees.toLocaleString('pt-BR', {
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

  // ── Preenche o formulário do Modal "Emitir Boleto" ao escolher Inquilino ou Proprietário ──
  const populateBoletoFields = useCallback(
    (tenantId: string, targetType: 'Inquilino' | 'Proprietário') => {
      setBoletoTenantId(tenantId);
      setBoletoTargetType(targetType);
      const tenant = activeRentals.find(t => t.id === tenantId) || tenants.find(t => t.id === tenantId);
      if (!tenant) return;

      const financials = calculateFinancials(tenant);
      const existing = getPaymentForCompetence(tenant);
      const savedBoleto =
        existing?.boletoDetails?.targetType === targetType ? existing.boletoDetails : undefined;

      const defaultDue =
        existing?.dueDate ||
        getDueDateForCompetence(filterComp, financials?.contract?.dueDay);

      if (targetType === 'Inquilino') {
        const overdue = isTenantOverdue(tenant, existing);
        setBoletoDueDate(savedBoleto?.dueDate || defaultDue);
        setBoletoBaseValue(savedBoleto?.baseValue ?? financials?.rent ?? 0);
        setBoletoCondominio(savedBoleto?.condominio ?? financials?.property.condoValue ?? 0);
        setBoletoIptu(savedBoleto?.iptu ?? financials?.property.iptuValue ?? 0);
        setBoletoIptuInstallment(savedBoleto?.iptuInstallment || '');
        setBoletoAgua(savedBoleto?.agua ?? 0);
        setBoletoLuz(savedBoleto?.luz ?? 0);
        setBoletoInternet(savedBoleto?.internet ?? 0);
        setBoletoOutros(savedBoleto?.outros ?? 0);
        setBoletoApplyPenalty(savedBoleto?.applyPenalty ?? overdue);
        setBoletoLateMonths(savedBoleto?.lateMonths ?? (overdue ? 1 : 0));
        setBoletoBarcodeOrPix(savedBoleto?.barcodeOrPix ?? settings.pixKey ?? '');
        setBoletoNotes(savedBoleto?.notes || '');
      } else {
        setBoletoDueDate(savedBoleto?.dueDate || new Date().toISOString().slice(0, 10));
        setBoletoBaseValue(savedBoleto?.baseValue ?? existing?.value ?? financials?.rent ?? 0);
        setMaintenanceItems(existing?.maintenanceDeductions || []);
        setNewMaintDesc('');
        setNewMaintVal('');
        const ownerPixOrBank =
          financials?.owner?.pix ||
          [financials?.owner?.bank, financials?.owner?.account].filter(Boolean).join(' - ') ||
          '';
        setBoletoBarcodeOrPix(savedBoleto?.barcodeOrPix ?? ownerPixOrBank);
        setBoletoNotes(savedBoleto?.notes || '');
      }
    },
    [
      activeRentals,
      tenants,
      calculateFinancials,
      getPaymentForCompetence,
      getDueDateForCompetence,
      filterComp,
      isTenantOverdue,
      settings.pixKey,
    ]
  );

  const openBoletoModal = (
    targetType: 'Inquilino' | 'Proprietário',
    preselectedTenant?: Tenant
  ) => {
    const firstTenant = preselectedTenant || filteredRentals[0] || activeRentals[0];
    setIsBoletoModalOpen(true);
    if (firstTenant) {
      populateBoletoFields(firstTenant.id, targetType);
    } else {
      setBoletoTargetType(targetType);
      setBoletoTenantId('');
    }
  };

  const selectedBoletoTenant = useMemo(
    () => tenants.find(t => t.id === boletoTenantId) || null,
    [tenants, boletoTenantId]
  );

  const selectedBoletoFinancials = useMemo(
    () => (selectedBoletoTenant ? calculateFinancials(selectedBoletoTenant) : null),
    [selectedBoletoTenant, calculateFinancials]
  );

  const computedMultaBoleto = boletoApplyPenalty
    ? Number(boletoBaseValue || 0) * 0.1 +
      Number(boletoBaseValue || 0) * 0.01 * Number(boletoLateMonths || 0)
    : 0;

  const modalMaintTotal = useMemo(
    () => maintenanceItems.reduce((sum, i) => sum + (Number(i.value) || 0), 0),
    [maintenanceItems]
  );

  const computedTenantBoletoTotal =
    Number(boletoBaseValue || 0) +
    Number(boletoCondominio || 0) +
    Number(boletoIptu || 0) +
    Number(boletoAgua || 0) +
    Number(boletoLuz || 0) +
    Number(boletoInternet || 0) +
    Number(boletoOutros || 0) +
    computedMultaBoleto;

  const computedOwnerAgencyFees = useMemo(() => {
    if (!selectedBoletoFinancials || !selectedBoletoTenant) return 0;
    const owner = selectedBoletoFinancials.owner;
    const adminFee = (Number(boletoBaseValue || 0) * (owner?.commission ?? 10)) / 100;
    const ratio =
      selectedBoletoFinancials.grossForOwner > 0
        ? selectedBoletoFinancials.contractFeeCharged / selectedBoletoFinancials.grossForOwner
        : 0;
    return adminFee + Number(boletoBaseValue || 0) * ratio;
  }, [selectedBoletoFinancials, selectedBoletoTenant, boletoBaseValue]);

  const computedOwnerNetBoleto =
    Number(boletoBaseValue || 0) - computedOwnerAgencyFees - modalMaintTotal;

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

  // ── Imprime o Boleto / Fatura formatado em nova janela segura ──
  const printBoletoDocument = (
    tenant: Tenant,
    financials: NonNullable<ReturnType<typeof calculateFinancials>>,
    boleto: BoletoDetails,
    maintList: MaintenanceDeduction[]
  ) => {
    const compBR = filterComp.split('-').reverse().join('/');
    const safeLogo =
      settings.logo && /^https?:\/\//i.test(settings.logo) ? escapeHtml(settings.logo) : '';
    const safeAgency = escapeHtml(settings.name);
    const safeCreci = escapeHtml(settings.creci);
    const safeCnpj = escapeHtml(settings.cnpj);
    const safeAgencyPhone = escapeHtml(formatPhone(settings.phone));

    const isTenantDoc = boleto.targetType === 'Inquilino';
    const docTitle = isTenantDoc ? 'BOLETO / FATURA DE LOCAÇÃO' : 'BOLETO / DEMONSTRATIVO DE REPASSE';
    const partyLabel = isTenantDoc ? 'Sacado / Inquilino' : 'Favorecido / Proprietário';
    const partyName = escapeHtml(
      isTenantDoc ? tenant.name : financials.owner?.name || 'Proprietário'
    );
    const propAddress = escapeHtml(financials.property.address);
    const dueFormatted = escapeHtml(formatDateBR(boleto.dueDate));
    const totalFormatted = escapeHtml(
      boleto.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })
    );

    const rowsHtml = isTenantDoc
      ? [
          [
            'Aluguel Base',
            `R$ ${Number(boleto.baseValue || 0).toLocaleString('pt-BR', {
              minimumFractionDigits: 2,
            })}`,
          ],
          ...(boleto.condominio
            ? [
                [
                  'Condomínio',
                  `R$ ${boleto.condominio.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
                ],
              ]
            : []),
          ...(boleto.iptu
            ? [
                [
                  `IPTU${boleto.iptuInstallment ? ` (Parcela ${escapeHtml(boleto.iptuInstallment)})` : ''}`,
                  `R$ ${boleto.iptu.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
                ],
              ]
            : []),
          ...(boleto.agua
            ? [['Água', `R$ ${boleto.agua.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`]]
            : []),
          ...(boleto.luz
            ? [['Luz', `R$ ${boleto.luz.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`]]
            : []),
          ...(boleto.internet
            ? [
                [
                  'Internet',
                  `R$ ${boleto.internet.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
                ],
              ]
            : []),
          ...(boleto.outros
            ? [
                [
                  'Outros Encargos',
                  `R$ ${boleto.outros.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
                ],
              ]
            : []),
          ...(boleto.multa
            ? [
                [
                  'Multa / Juros de Atraso',
                  `R$ ${boleto.multa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
                ],
              ]
            : []),
        ]
          .map(
            ([label, val]) =>
              `<tr><td>${label}</td><td style="text-align:right;font-weight:700;">${escapeHtml(val)}</td></tr>`
          )
          .join('')
      : [
          [
            `Aluguel Bruto (Inq. ${escapeHtml(tenant.name)})`,
            `R$ ${Number(boleto.baseValue || 0).toLocaleString('pt-BR', {
              minimumFractionDigits: 2,
            })}`,
          ],
          [
            '(-) Taxas da Imobiliária',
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
              `<tr><td>${label}</td><td style="text-align:right;font-weight:700;">${escapeHtml(val)}</td></tr>`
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
        <div style="font-size:12.5px;color:#64748b;margin-top:4px;">
          ${safeCreci ? `CRECI: ${safeCreci} ` : ''}${safeCnpj ? `· CNPJ: ${safeCnpj} ` : ''}${safeAgencyPhone ? `· Tel: ${safeAgencyPhone}` : ''}
        </div>
      </div>
      <div style="text-align:right;">
        <div class="badge">${docTitle}</div>
        <div style="font-size:13px;color:#475569;margin-top:8px;">Competência: <strong>${escapeHtml(compBR)}</strong></div>
        <div style="font-size:14px;color:#dc2626;margin-top:4px;">Vencimento: <strong>${dueFormatted}</strong></div>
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
      boleto.barcodeOrPix
        ? `<div class="pay-box">
            <div class="box-label" style="color:#92400e;">Dados para Pagamento (PIX / Linha Digitável / Boleto)</div>
            <div style="font-family:monospace;font-size:15px;font-weight:800;word-break:break-all;margin-top:4px;">${escapeHtml(
              boleto.barcodeOrPix
            )}</div>
          </div>`
        : ''
    }

    ${
      boleto.notes
        ? `<div class="box" style="margin-bottom:20px;">
            <div class="box-label">Instruções / Observações</div>
            <div style="font-size:13.5px;white-space:pre-wrap;">${escapeHtml(boleto.notes)}</div>
          </div>`
        : ''
    }

    <div class="total-bar">
      <span style="font-size:13px;text-transform:uppercase;letter-spacing:0.1em;">${
        isTenantDoc ? 'Valor Total do Boleto' : 'Valor Líquido a Repassar'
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

  // ── Salva os dados do Boleto no lançamento da competência (sem dar baixa!) ──
  const handleSaveBoleto = async (shouldPrint: boolean) => {
    if (!selectedBoletoTenant || !selectedBoletoFinancials) {
      toast.warning('Selecione um inquilino/proprietário válido.');
      return;
    }

    setIsSavingBoleto(true);
    try {
      const contractId = await resolveValidContractId(selectedBoletoTenant);
      if (!contractId) {
        toast.error('Não foi possível localizar ou criar o contrato deste imóvel.');
        return;
      }

      const existingPayment = getPaymentForCompetence(selectedBoletoTenant);
      const dueUsed =
        boletoDueDate ||
        existingPayment?.dueDate ||
        getDueDateForCompetence(filterComp, selectedBoletoFinancials.contract?.dueDay);

      const boletoObj: BoletoDetails =
        boletoTargetType === 'Inquilino'
          ? {
              generatedAt: new Date().toISOString(),
              targetType: 'Inquilino',
              dueDate: dueUsed,
              baseValue: Number(boletoBaseValue || 0),
              condominio: Number(boletoCondominio || 0),
              iptu: Number(boletoIptu || 0),
              iptuInstallment: boletoIptuInstallment.trim(),
              agua: Number(boletoAgua || 0),
              luz: Number(boletoLuz || 0),
              internet: Number(boletoInternet || 0),
              outros: Number(boletoOutros || 0),
              multa: Number(computedMultaBoleto.toFixed(2)),
              lateMonths: Number(boletoLateMonths || 0),
              applyPenalty: boletoApplyPenalty,
              barcodeOrPix: boletoBarcodeOrPix.trim(),
              notes: boletoNotes.trim(),
              totalValue: Number(computedTenantBoletoTotal.toFixed(2)),
            }
          : {
              generatedAt: new Date().toISOString(),
              targetType: 'Proprietário',
              dueDate: dueUsed,
              baseValue: Number(boletoBaseValue || 0),
              barcodeOrPix: boletoBarcodeOrPix.trim(),
              notes: boletoNotes.trim(),
              totalValue: Number(computedOwnerNetBoleto.toFixed(2)),
            };

      const paymentPayload: Omit<Payment, 'id'> & { id?: string } = {
        id: existingPayment?.id,
        contractId,
        competence: filterComp,
        dueDate: boletoTargetType === 'Inquilino' ? dueUsed : existingPayment?.dueDate || dueUsed,
        value: Number(boletoBaseValue || 0),
        status: existingPayment?.status || 'Pendente',
        paymentDate: existingPayment?.paymentDate,
        paidValue: existingPayment?.paidValue,
        ownerPaymentStatus: existingPayment?.ownerPaymentStatus || 'Pendente',
        ownerPaymentDate: existingPayment?.ownerPaymentDate,
        maintenanceDeductions:
          boletoTargetType === 'Proprietário'
            ? maintenanceItems
            : existingPayment?.maintenanceDeductions,
        maintenanceTotal:
          boletoTargetType === 'Proprietário'
            ? modalMaintTotal
            : existingPayment?.maintenanceTotal,
        boletoDetails: boletoObj,
        observations: existingPayment?.observations || '',
      };

      const ok = await onPaymentUpdate(paymentPayload);
      if (ok === false) return;

      if (shouldPrint) {
        printBoletoDocument(
          selectedBoletoTenant,
          selectedBoletoFinancials,
          boletoObj,
          maintenanceItems
        );
      }

      setIsBoletoModalOpen(false);
      toast.success(
        `Boleto de ${
          boletoTargetType === 'Inquilino'
            ? selectedBoletoTenant.name
            : selectedBoletoFinancials.owner?.name || 'Proprietário'
        } salvo! Os dados já estão prontos no botão Enviar Lembrete.`
      );
    } finally {
      setIsSavingBoleto(false);
    }
  };

  // ── DAR BAIXA DIRETO (1 clique = pagamento efetuado + recibo gerado na aba Recibos) ──
  const handleDirectTenantBaixa = async (tenant: Tenant) => {
    const financials = calculateFinancials(tenant);
    if (!financials) return;

    setProcessingId(`tenant-${tenant.id}`);
    try {
      const contractId = await resolveValidContractId(tenant);
      if (!contractId) {
        toast.error('Não foi possível vincular o contrato para registrar a baixa.');
        return;
      }

      const existingPayment = getPaymentForCompetence(tenant);
      const boleto =
        existingPayment?.boletoDetails?.targetType === 'Inquilino'
          ? existingPayment.boletoDetails
          : undefined;
      const { lines, total } = buildTenantBoletoLines(boleto, financials.rent);
      const todayStr = new Date().toISOString().slice(0, 10);
      const breakdown = lines.join(' | ');

      const updatedPayment: Omit<Payment, 'id'> & { id?: string } = {
        id: existingPayment?.id,
        contractId,
        competence: filterComp,
        dueDate:
          boleto?.dueDate ||
          existingPayment?.dueDate ||
          getDueDateForCompetence(filterComp, financials.contract?.dueDay),
        value: boleto?.baseValue ?? financials.rent,
        status: 'Pago',
        paymentDate: todayStr,
        paidValue: total,
        ownerPaymentStatus: existingPayment?.ownerPaymentStatus || 'Pendente',
        ownerPaymentDate: existingPayment?.ownerPaymentDate,
        maintenanceDeductions: existingPayment?.maintenanceDeductions,
        maintenanceTotal: existingPayment?.maintenanceTotal,
        boletoDetails: existingPayment?.boletoDetails,
        observations: `Pagamento baixado em ${formatDateBR(todayStr)}: ${breakdown}${
          boleto?.notes ? ` | Obs: ${boleto.notes}` : ''
        }`,
      };

      const ok = await onPaymentUpdate(updatedPayment);
      if (ok === false) return;

      const compFormatted = filterComp.split('-').reverse().join('/');
      const alreadyHasReceipt = receipts.some(
        r => r.type === 'Inquilino' && r.payer === tenant.name && r.competence === compFormatted
      );

      if (!alreadyHasReceipt) {
        const property = financials.property;
        const receiptData: Receipt = {
          id: createTempId(),
          type: 'Inquilino',
          number: `REC-${Date.now().toString().slice(-6)}`,
          date: todayStr,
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
          description: `--- Detalhamento do Pagamento Baixado ---\n[Competência ${compFormatted}] ${breakdown}${
            boleto?.notes ? `\nObs: ${boleto.notes}` : ''
          }`,
        };
        await onAddReceipt(receiptData);
      }

      toast.success(
        `Pagamento de ${tenant.name} baixado como efetuado e recibo enviado para a aba Recibos!`
      );
    } finally {
      setProcessingId(null);
    }
  };

  // ── DAR BAIXA DIRETO NO REPASSE DO PROPRIETÁRIO + RECIBO NA ABA RECIBOS ──
  const handleDirectOwnerBaixa = async (tenant: Tenant) => {
    const financials = calculateFinancials(tenant);
    if (!financials) return;

    setProcessingId(`owner-${tenant.id}`);
    try {
      const contractId = await resolveValidContractId(tenant);
      if (!contractId) {
        toast.error('Não foi possível vincular o contrato para registrar a baixa do repasse.');
        return;
      }

      const existingPayment = getPaymentForCompetence(tenant);
      const todayStr = new Date().toISOString().slice(0, 10);
      const maintList = existingPayment?.maintenanceDeductions || [];
      const maintTotal = financials.maintenanceTotal;
      const grossValue = financials.grossForOwner;
      const netValue = financials.netRepasse;
      const ownerBoleto =
        existingPayment?.boletoDetails?.targetType === 'Proprietário'
          ? existingPayment.boletoDetails
          : undefined;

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
        ownerPaymentDate: todayStr,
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
      const alreadyHasReceipt = receipts.some(
        r =>
          r.type === 'Proprietário' &&
          r.receiver === ownerReceiverName &&
          r.tenantName === tenant.name &&
          r.competence === compFormatted
      );

      if (!alreadyHasReceipt) {
        const property = financials.property;
        const maintReceiptLines =
          maintList.length > 0
            ? maintList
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
          date: todayStr,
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
          description: `--- Detalhamento do Repasse Baixado ---\n[Competência ${compFormatted}] Inquilino: ${
            tenant.name
          }\nBruto: R$ ${grossValue.toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
          })}\n(-) Taxa de Adm: R$ ${financials.monthlyAdminFee.toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
          })}\n${
            financials.contractFeeCharged > 0
              ? `(-) Taxa de Contrato: R$ ${financials.contractFeeCharged.toLocaleString('pt-BR', {
                  minimumFractionDigits: 2,
                })}\n`
              : ''
          }${maintReceiptLines}(=) Valor Líquido Repassado: R$ ${netValue.toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
          })}${ownerBoleto?.notes ? `\nObs: ${ownerBoleto.notes}` : ''}`,
        };
        await onAddReceipt(receiptData);
      }

      toast.success(
        `Repasse para ${ownerReceiverName} baixado como efetuado e recibo salvo na aba Recibos!`
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleUndoBaixa = async (tenant: Tenant) => {
    const confirmed = await confirm(
      `Tem certeza que deseja desfazer a baixa do aluguel de ${tenant.name}? O recibo correspondente também será removido da aba Recibos.`
    );
    if (!confirmed) return;

    const payment = getPaymentForCompetence(tenant);
    if (payment) {
      const compBR = filterComp.split('-').reverse().join('/');
      const matchingReceipts = receipts.filter(
        r => r.type === 'Inquilino' && r.payer === tenant.name && r.competence === compBR
      );
      for (const r of matchingReceipts) {
        onDeleteReceipt(r.id);
      }
      const ok = await onPaymentUpdate({
        ...payment,
        status: 'Pendente',
        paymentDate: undefined,
        paidValue: 0,
      });
      if (ok !== false) toast.info('Baixa de aluguel desfeita.');
    }
  };

  const handleUndoRepasse = async (tenant: Tenant) => {
    const confirmed = await confirm(
      `Tem certeza que deseja desfazer a baixa do repasse do proprietário de ${tenant.name}? O recibo correspondente também será removido da aba Recibos.`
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
      });
      if (ok !== false) toast.info('Baixa de repasse desfeita com sucesso.');
    }
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financeiro</h1>
          <p className="text-sm text-text-muted">
            Emissão de boletos, envio de lembretes, baixa direta de pagamentos e geração automática
            de recibos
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
              openBoletoModal(activeTab === 'tenants' ? 'Inquilino' : 'Proprietário')
            }
            className="px-4 py-2.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl text-xs sm:text-sm font-bold hover:opacity-95 transition-all flex items-center gap-2 shadow-md shadow-primary/20"
          >
            <FileText size={16} /> Emitir Boleto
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
          <table className="w-full text-left border-separate border-spacing-0 min-w-[1140px]">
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
                        const hasTenantBoleto =
                          currentPayment?.boletoDetails?.targetType === 'Inquilino';
                        const dueDate =
                          (hasTenantBoleto ? currentPayment?.boletoDetails?.dueDate : undefined) ||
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
                                {hasTenantBoleto && (
                                  <span className="px-2 py-0.5 rounded-full bg-info/15 border border-info/30 text-info text-[0.58rem] font-black uppercase">
                                    Boleto Gerado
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
                              {hasTenantBoleto &&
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
                                  onClick={() => openBoletoModal('Inquilino', tenant)}
                                  title="Emitir ou editar boleto deste inquilino"
                                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-surface2 border border-border hover:border-primary text-text-soft hover:text-primary rounded-lg font-bold text-[0.65rem] transition-all"
                                >
                                  <FileText size={13} />
                                  {hasTenantBoleto ? 'Boleto' : 'Emitir Boleto'}
                                </button>

                                <a
                                  href={buildTenantWhatsAppUrl(tenant, financials, currentPayment)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={
                                    isPaid
                                      ? 'Enviar confirmação pelo WhatsApp'
                                      : 'Enviar lembrete com os dados do boleto pelo WhatsApp'
                                  }
                                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-success/10 border border-success/25 text-success rounded-lg hover:bg-success hover:text-white font-bold text-[0.65rem] transition-all"
                                >
                                  <Send size={13} />
                                  {isPaid ? 'Comprovante' : 'Enviar Lembrete'}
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
                                    disabled={isProcessing}
                                    onClick={() => handleDirectTenantBaixa(tenant)}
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
                        const hasOwnerBoleto =
                          currentPayment?.boletoDetails?.targetType === 'Proprietário';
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
                                {hasOwnerBoleto && (
                                  <span className="px-2 py-0.5 rounded-full bg-info/15 border border-info/30 text-info text-[0.58rem] font-black uppercase">
                                    Boleto Gerado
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
                                  onClick={() => openBoletoModal('Proprietário', tenant)}
                                  title="Emitir boleto / demonstrativo de repasse deste proprietário"
                                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-surface2 border border-border hover:border-primary text-text-soft hover:text-primary rounded-lg font-bold text-[0.65rem] transition-all"
                                >
                                  <FileText size={13} />
                                  {hasOwnerBoleto ? 'Boleto' : 'Emitir Boleto'}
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

                                {isRepassed ? (
                                  <>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-success/10 text-success rounded-lg font-bold text-[0.65rem] border border-success/20">
                                      <CheckCircle size={12} /> Baixado
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleUndoRepasse(tenant)}
                                      className="p-1.5 bg-danger/10 text-danger rounded-lg hover:bg-danger/20 transition-all"
                                      title="Desfazer Baixa do Repasse"
                                    >
                                      <RotateCcw size={14} />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => handleDirectOwnerBaixa(tenant)}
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

      {/* ── MODAL UNIFICADO: EMITIR BOLETO (INQUILINO OU PROPRIETÁRIO) ── */}
      {isBoletoModalOpen && (
        <Modal
          title="Emitir Boleto / Fatura do Mês"
          onClose={() => setIsBoletoModalOpen(false)}
          footer={
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted">
                  {boletoTargetType === 'Inquilino'
                    ? 'Valor Total do Boleto'
                    : 'Valor Líquido do Repasse'}
                </div>
                <div className="text-2xl font-black text-primary">
                  R${' '}
                  {(boletoTargetType === 'Inquilino'
                    ? computedTenantBoletoTotal
                    : computedOwnerNetBoleto
                  ).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsBoletoModalOpen(false)}
                  className="px-4 py-2.5 bg-surface border border-border rounded-xl text-text-soft font-bold text-xs sm:text-sm hover:border-primary/50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isSavingBoleto || !selectedBoletoTenant}
                  onClick={() => handleSaveBoleto(false)}
                  className="px-4 py-2.5 bg-surface2 border border-primary/40 text-primary rounded-xl font-bold text-xs sm:text-sm hover:bg-primary/10 transition-all disabled:opacity-50"
                >
                  {isSavingBoleto ? 'Salvando...' : 'Salvar Dados'}
                </button>
                <button
                  type="button"
                  disabled={isSavingBoleto || !selectedBoletoTenant}
                  onClick={() => handleSaveBoleto(true)}
                  className="px-5 py-2.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-xs sm:text-sm shadow-md shadow-primary/20 hover:opacity-95 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <Printer size={15} />
                  {isSavingBoleto ? 'Gerando...' : 'Salvar e Imprimir Boleto'}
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
                    if (boletoTenantId) {
                      populateBoletoFields(boletoTenantId, tType);
                    } else {
                      setBoletoTargetType(tType);
                    }
                  }}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                    boletoTargetType === tType
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  {tType === 'Inquilino'
                    ? 'Boleto para Inquilino (Cobrança)'
                    : 'Boleto para Proprietário (Repasse)'}
                </button>
              ))}
            </div>

            {/* Seletor de Inquilino ou Proprietário */}
            <div className="space-y-2">
              <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                {boletoTargetType === 'Inquilino'
                  ? 'Escolher Inquilino *'
                  : 'Escolher Proprietário / Locação *'}
              </label>
              <select
                value={boletoTenantId}
                onChange={e => populateBoletoFields(e.target.value, boletoTargetType)}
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
                      {boletoTargetType === 'Inquilino'
                        ? `${t.name} — ${prop?.address || ''}`
                        : `${owner?.name || 'Proprietário'} — ${prop?.address || ''} (Inq. ${t.name})`}
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedBoletoTenant && selectedBoletoFinancials && (
              <>
                {boletoTargetType === 'Inquilino' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      label="Valor do Aluguel Base (R$) *"
                      type="number"
                      value={boletoBaseValue}
                      onChange={e => setBoletoBaseValue(Number(e.target.value || 0))}
                    />
                    <FormField
                      label="Data de Vencimento *"
                      type="date"
                      value={boletoDueDate}
                      onChange={e => setBoletoDueDate(e.target.value)}
                    />
                    <FormField
                      label="Condomínio (R$)"
                      type="number"
                      value={boletoCondominio}
                      onChange={e => setBoletoCondominio(Number(e.target.value || 0))}
                    />
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <FormField
                          label="IPTU (R$)"
                          type="number"
                          value={boletoIptu}
                          onChange={e => setBoletoIptu(Number(e.target.value || 0))}
                        />
                      </div>
                      <div className="w-24">
                        <FormField
                          label="Parcela"
                          placeholder="1/10"
                          value={boletoIptuInstallment}
                          onChange={e => setBoletoIptuInstallment(e.target.value)}
                        />
                      </div>
                    </div>
                    <FormField
                      label="Água (R$)"
                      type="number"
                      value={boletoAgua}
                      onChange={e => setBoletoAgua(Number(e.target.value || 0))}
                    />
                    <FormField
                      label="Luz (R$)"
                      type="number"
                      value={boletoLuz}
                      onChange={e => setBoletoLuz(Number(e.target.value || 0))}
                    />
                    <FormField
                      label="Internet (R$)"
                      type="number"
                      value={boletoInternet}
                      onChange={e => setBoletoInternet(Number(e.target.value || 0))}
                    />
                    <FormField
                      label="Outros Encargos (R$)"
                      type="number"
                      value={boletoOutros}
                      onChange={e => setBoletoOutros(Number(e.target.value || 0))}
                    />

                    <div className="sm:col-span-2 space-y-3">
                      <label className="flex items-center gap-2 cursor-pointer p-3 bg-warning/5 border border-warning/20 rounded-xl">
                        <input
                          type="checkbox"
                          checked={boletoApplyPenalty}
                          onChange={e => setBoletoApplyPenalty(e.target.checked)}
                          className="w-5 h-5 accent-warning"
                        />
                        <span className="text-xs font-bold text-warning">
                          Aplicar Multa / Juros de Atraso (10% + 1% ao mês)
                        </span>
                      </label>
                      {boletoApplyPenalty && (
                        <FormField
                          label="Meses em Atraso"
                          type="number"
                          value={boletoLateMonths}
                          onChange={e => setBoletoLateMonths(Number(e.target.value || 0))}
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
                        value={boletoBaseValue}
                        onChange={e => setBoletoBaseValue(Number(e.target.value || 0))}
                      />
                      <FormField
                        label="Data Prevista do Repasse *"
                        type="date"
                        value={boletoDueDate}
                        onChange={e => setBoletoDueDate(e.target.value)}
                      />
                    </div>

                    <div className="p-3.5 bg-surface2 border border-border rounded-xl flex justify-between items-center text-xs">
                      <span className="text-text-muted font-bold uppercase">
                        (-) Taxas da Imobiliária ({selectedBoletoFinancials.owner?.commission ?? 10}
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
                    boletoTargetType === 'Inquilino'
                      ? 'Linha Digitável / Link do Boleto ou Chave PIX'
                      : 'Chave PIX / Conta Bancária do Proprietário'
                  }
                  placeholder={
                    boletoTargetType === 'Inquilino'
                      ? 'Ex: Código de barras do boleto ou chave PIX para pagamento'
                      : 'Ex: PIX ou banco/agência/conta do proprietário'
                  }
                  value={boletoBarcodeOrPix}
                  onChange={e => setBoletoBarcodeOrPix(e.target.value)}
                />

                <div className="space-y-2">
                  <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                    Observações do Boleto (serão enviadas também no Lembrete)
                  </label>
                  <textarea
                    value={boletoNotes}
                    onChange={e => setBoletoNotes(e.target.value)}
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
