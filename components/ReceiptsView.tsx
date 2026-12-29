'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, Printer, Trash2, FileText, CheckCircle, X, MessageCircle } from 'lucide-react';
import { Receipt, Tenant, Owner, Property, AppSettings } from '@/lib/types';
import { Modal, FormField } from './ui/Shared';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { receiptSchema, ReceiptFormData } from '@/lib/validations/receipt';
import { formatPhone, escapeHtml, formatDateBR, formatWhatsAppNumber } from '@/lib/utils';

export default function ReceiptsView({
  receipts,
  tenants,
  owners,
  properties,
  settings,
  onAdd,
  onUpdate,
  onDelete,
}: {
  receipts: Receipt[];
  tenants: Tenant[];
  owners: Owner[];
  properties: Property[];
  settings: AppSettings;
  onAdd: (receipt: Receipt) => void;
  onUpdate: (receipt: Receipt) => void;
  onDelete: (id: string) => void;
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReceipt, setEditingReceipt] = useState<Receipt | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('Todos');
  const [filterStatus, setFilterStatus] = useState('Todos');
  const [filterComp, setFilterComp] = useState('');
  const [showConfirmDelete, setShowConfirmDelete] = useState<string | null>(null);
  const [selectedProps, setSelectedProps] = useState<string[]>([]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ReceiptFormData>({
    resolver: zodResolver(receiptSchema) as any,
    defaultValues: {
      type: 'Inquilino',
      items: [{ competenceDate: '' }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const watchAll = watch();
  const selectedType = watchAll.type;
  const selectedPayer = watchAll.payer;
  const selectedReceiver = watchAll.receiver;

  const itemsV = watchAll.items || [];
  const commV = watchAll.commission || 0;
  const contractOpt = watchAll.contractFeeOption;

  const selectedOwner = useMemo(
    () => owners.find(o => o.name === selectedReceiver),
    [owners, selectedReceiver]
  );
  const ownerProperties = useMemo(
    () => (selectedOwner ? properties.filter(p => p.ownerId === selectedOwner.id) : []),
    [selectedOwner, properties]
  );

  useEffect(() => {
    if (selectedType === 'Inquilino') {
      setValue('receiver', settings.name);
      setValue('contractFeeValue', 0);
      setValue('contractFeeOption', '');
      if (selectedPayer && tenants.length > 0) {
        const selectedTenant = tenants.find(t => t.name === selectedPayer);
        if (selectedTenant && selectedTenant.propertyId) {
          const prop = properties.find(p => p.id === selectedTenant.propertyId);
          if (prop && !editingReceipt) {
            setValue(
              'propertyAddress',
              `${prop.type} - ${prop.address}, ${prop.houseNumber || 'S/N'}${
                prop.city ? ` - ${prop.city}` : ''
              }`
            );
            setValue('ownerName', owners.find(o => o.id === prop.ownerId)?.name);
            const effectiveRent = prop.adjustedRentValue || prop.rentValue;
            itemsV.forEach((_, idx) => setValue(`items.${idx}.baseValue`, effectiveRent));
          }
        }
      }
    } else if (selectedType === 'Proprietário') {
      setValue('payer', settings.name);
      if (selectedReceiver && owners.length > 0) {
        const owner = owners.find(o => o.name === selectedReceiver);
        if (owner && !editingReceipt) {
          const prop = properties.find(p => p.ownerId === owner.id && p.status === 'Alugado');
          if (prop) {
            const tenant = tenants.find(t => t.propertyId === prop.id);
            if (tenant) setValue('tenantName', tenant.name);
          }
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedType,
    selectedPayer,
    selectedReceiver,
    tenants,
    properties,
    owners,
    settings.name,
    setValue,
    editingReceipt,
  ]);

  const itemsJson = JSON.stringify(itemsV);

  useEffect(() => {
    let sum = 0;
    let sumBase = 0;
    itemsV.forEach(item => {
      const b = Number(item.baseValue || 0);
      sumBase += b;
      let computedMulta = 0;
      if (item.applyPenalty) {
        const m = Number(item.lateMonths || 0);
        computedMulta = b * 0.1 + b * 0.01 * m;
      }
      sum +=
        b +
        Number(item.luz || 0) +
        Number(item.agua || 0) +
        Number(item.condominio || 0) +
        Number(item.internet || 0) +
        Number(item.iptu || 0) +
        Number(item.outros || 0) +
        computedMulta;
    });

    let calculatedContractFee = 0;
    if (selectedType === 'Proprietário' && selectedOwner) {
      if (!editingReceipt) {
        const commCalc = (sumBase * (selectedOwner.commission || 0)) / 100;
        setValue('commission', Number(commCalc.toFixed(2)));
      }
      // Correção: contractFee do proprietário é percentual sobre o aluguel base
      const feePercent = selectedOwner.contractFee || 0;
      const fullFeeValue = (sumBase * feePercent) / 100;
      if (contractOpt === 'Integral') calculatedContractFee = fullFeeValue;
      else if (contractOpt === 'Parcela 1/2' || contractOpt === 'Parcela 2/2')
        calculatedContractFee = fullFeeValue / 2;
      setValue('contractFeeValue', Number(calculatedContractFee.toFixed(2)));
    } else {
      setValue('contractFeeValue', 0);
    }

    const deductions = Number(commV || 0) + calculatedContractFee;
    const total = sum - deductions;
    if (!editingReceipt || total > 0) {
      setValue('value', total >= 0 ? Number(total.toFixed(2)) : 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsJson, commV, contractOpt, selectedOwner, selectedType, editingReceipt, setValue]);

  const handlePropCheck = (addr: string) => {
    const updated = selectedProps.includes(addr)
      ? selectedProps.filter(a => a !== addr)
      : [...selectedProps, addr];
    setSelectedProps(updated);
    setValue('propertyAddress', updated.join(' | '));

    if (!editingReceipt) {
      const propsIn = updated
        .map(a =>
          properties.find(p => `Ref: ${p.type} - ${p.address}, ${p.houseNumber || 'S/N'}` === a)
        )
        .filter(Boolean);
      const sum = propsIn.reduce(
        (acc, p) => acc + ((p?.adjustedRentValue || p?.rentValue) ?? 0),
        0
      );
      itemsV.forEach((_, idx) => setValue(`items.${idx}.baseValue`, sum));
    }
  };

  const filteredReceipts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const formattedFilterComp = filterComp ? filterComp.split('-').reverse().join('/') : '';
    return receipts.filter(r => {
      const rStatus = r.status || 'Pendente';
      const matchSearch =
        !term ||
        r.payer.toLowerCase().includes(term) ||
        r.receiver.toLowerCase().includes(term) ||
        r.number.toLowerCase().includes(term);
      const matchType = filterType === 'Todos' || r.type === filterType;
      const matchStatus = filterStatus === 'Todos' || rStatus === filterStatus;
      const matchComp =
        !formattedFilterComp || (r.competence && r.competence.includes(formattedFilterComp));

      return matchSearch && matchType && matchComp && matchStatus;
    });
  }, [receipts, searchTerm, filterType, filterStatus, filterComp]);

  const handleMarkAsIssued = (receipt: Receipt) => {
    onUpdate({ ...receipt, status: 'Emitido' });
  };

  const buildReceiptWhatsAppUrl = (receipt: Receipt) => {
    const contactPhone =
      receipt.type === 'Inquilino'
        ? tenants.find(t => t.name === receipt.payer)?.phone
        : owners.find(o => o.name === receipt.receiver)?.phone;

    const cleanPhone = contactPhone ? formatWhatsAppNumber(contactPhone, '') : '';
    const msg = `Olá! Segue o resumo do *Recibo Nº ${receipt.number}* emitido por *${
      settings.name
    }*:\n\n• Data: ${formatDateBR(receipt.date)}\n• Tipo: ${receipt.type}\n• Pagador: ${
      receipt.payer
    }\n• Recebedor: ${receipt.receiver}${
      receipt.propertyAddress ? `\n• Imóvel: ${receipt.propertyAddress}` : ''
    }${
      receipt.competence ? `\n• Competência: ${receipt.competence}` : ''
    }\n• *Valor Total: R$ ${receipt.value.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
    })}*${receipt.description ? `\n\n${receipt.description}` : ''}`;

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingReceipt(null);
    reset();
  };

  const openNewModal = () => {
    setEditingReceipt(null);
    setSelectedProps([]);
    reset({
      type: 'Inquilino',
      number: `REC-${Date.now().toString().slice(-6)}`,
      date: new Date().toISOString().split('T')[0],
      value: undefined,
      receiver: settings.name,
      items: [{ competenceDate: '' }],
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (data: ReceiptFormData) => {
    const { items, contractFeeOption, contractFeeValue, ...safeData } = data;

    const finalDesc = safeData.description
      ? safeData.description.split('\n--- Detalhamento ---')[0].trim()
      : '';

    const comps = items
      ?.map(i => {
        const parts = i.competenceDate.split('-');
        return parts.length === 2 ? `${parts[1]}/${parts[0]}` : i.competenceDate;
      })
      .filter(Boolean)
      .join(', ');

    let breakText = `\n--- Detalhamento ---`;
    items?.forEach(i => {
      const cName = i.competenceDate.split('-').reverse().join('/');
      const bd: string[] = [];
      if (i.baseValue) bd.push(`Base: R$ ${i.baseValue}`);
      if (i.luz) bd.push(`Luz: R$ ${i.luz}`);
      if (i.agua) bd.push(`Água: R$ ${i.agua}`);
      if (i.condominio) bd.push(`Cond: R$ ${i.condominio}`);
      if (i.internet) bd.push(`Int: R$ ${i.internet}`);
      if (i.iptu)
        bd.push(`IPTU: R$ ${i.iptu}${i.iptuInstallment ? ` (Parc. ${i.iptuInstallment})` : ''}`);
      if (i.outros) bd.push(`Outros: R$ ${i.outros}`);
      if (i.applyPenalty) {
        const m = Number(i.lateMonths || 0);
        const computedMulta = Number(i.baseValue || 0) * 0.1 + Number(i.baseValue || 0) * 0.01 * m;
        bd.push(`Multa: R$ ${computedMulta.toFixed(2)}`);
      }
      if (bd.length > 0) breakText += `\n[${cName}] ` + bd.join(' | ');
    });

    const deductions: string[] = [];
    if (safeData.commission)
      deductions.push(
        `Comissão: R$ ${safeData.commission.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      );
    if (contractFeeValue)
      deductions.push(
        `Taxa Contrato (${contractFeeOption}): R$ ${contractFeeValue.toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
        })}`
      );

    if (deductions.length) breakText += `\n[Deduções] ` + deductions.join(' | ');

    const receiptData: any = {
      ...safeData,
      status: 'Pendente',
      competence: comps,
      description: (finalDesc + (breakText.includes('[') ? breakText : '')).trim(),
      id: Math.random().toString(36).slice(2, 11),
    };
    onAdd(receiptData);
    closeModal();
  };

  // Impressão segura com sanitização HTML completa contra XSS
  const printReceipt = (receipt: Receipt) => {
    const safeLogo = settings.logo && /^https?:\/\//i.test(settings.logo) ? escapeHtml(settings.logo) : '';
    const safeCompanyName = escapeHtml(settings.name);
    const safeCnpj = escapeHtml(settings.cnpj);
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
    :root {
      --primary: #2C3E50;
      --secondary: #34495E;
      --accent: #3498DB;
      --light: #F8FAFC;
      --border: #E2E8F0;
      --text: #1E293B;
      --muted: #64748B;
    }
    body {
      font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
      color: var(--text);
      background-color: #f1f5f9;
      margin: 0;
      padding: 40px 20px;
      line-height: 1.6;
    }
    .receipt-container {
      background: #ffffff;
      max-width: 800px;
      margin: 0 auto;
      border-radius: 16px;
      padding: 50px;
      box-shadow: 0 20px 40px rgba(0,0,0,0.08);
      position: relative;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid var(--border);
      padding-bottom: 30px;
      margin-bottom: 40px;
    }
    .company-details h1 {
      margin: 0;
      color: var(--primary);
      font-size: 26px;
      font-weight: 800;
      letter-spacing: -0.5px;
    }
    .receipt-meta { text-align: right; }
    .receipt-meta h2 {
      margin: 0;
      color: var(--accent);
      font-size: 32px;
      font-weight: 800;
      letter-spacing: -1px;
    }
    .meta-badge {
      display: inline-block;
      margin-top: 10px;
      padding: 6px 16px;
      background: var(--light);
      border-radius: 30px;
      font-size: 13px;
      font-weight: 700;
      color: var(--secondary);
      text-transform: uppercase;
      letter-spacing: 1px;
      border: 1px solid var(--border);
    }
    .parties {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 30px;
      margin-bottom: 40px;
    }
    .party-box {
      background: var(--light);
      padding: 24px;
      border-radius: 12px;
      border: 1px solid var(--border);
    }
    .party-box h4 {
      margin: 0 0 8px 0;
      color: var(--muted);
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 1.5px;
    }
    .party-box p {
      margin: 0;
      font-size: 18px;
      font-weight: 700;
      color: var(--primary);
    }
    .details { margin-bottom: 40px; }
    .details-row {
      display: flex;
      justify-content: space-between;
      padding: 16px 0;
      border-bottom: 1px dashed var(--border);
      font-size: 15px;
      page-break-inside: avoid;
    }
    .details-row:first-child { border-top: 1px dashed var(--border); }
    .details-label {
      color: var(--muted);
      font-weight: 600;
      text-transform: uppercase;
      font-size: 13px;
      letter-spacing: 0.5px;
    }
    .details-value {
      font-weight: 600;
      text-align: right;
      max-width: 65%;
      color: var(--text);
    }
    .description-box {
      background: #F1F5F9;
      border-radius: 12px;
      padding: 25px;
      margin: 20px 0;
      font-size: 14.5px;
      white-space: pre-wrap;
      color: var(--secondary);
      line-height: 1.8;
      border-left: 4px solid var(--accent);
    }
    .total-section {
      display: flex;
      justify-content: flex-end;
      margin-top: 40px;
    }
    .total-box {
      background: linear-gradient(135deg, var(--primary), var(--secondary));
      color: white;
      padding: 25px 50px;
      border-radius: 16px;
      text-align: right;
      box-shadow: 0 10px 25px rgba(44, 62, 80, 0.2);
    }
    .total-label {
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      opacity: 0.9;
      margin-bottom: 8px;
    }
    .total-value {
      font-size: 38px;
      font-weight: 800;
      letter-spacing: -1.5px;
    }
    .print-btn {
      position: fixed;
      bottom: 40px;
      right: 40px;
      background: var(--accent);
      color: white;
      border: none;
      padding: 16px 32px;
      border-radius: 40px;
      font-size: 16px;
      font-weight: bold;
      cursor: pointer;
      box-shadow: 0 10px 25px rgba(52, 152, 219, 0.4);
    }
    .watermark {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-45deg);
      font-size: 120px;
      font-weight: 900;
      color: rgba(0,0,0,0.02);
      pointer-events: none;
      white-space: nowrap;
      z-index: 0;
    }
    .content-wrapper { position: relative; z-index: 1; }
    @media print {
      body { padding: 0; background: white; margin: 0; }
      .receipt-container { box-shadow: none; border: none; padding: 20px; max-width: 100%; border-radius: 0; }
      .print-btn { display: none !important; }
      .total-box { background: white !important; color: var(--primary) !important; border: 3px solid var(--primary); box-shadow: none; border-radius: 8px; }
      .party-box { background: white !important; border: 1px solid #cbd5e1; }
      .description-box { background: white !important; border: 1px solid #cbd5e1; border-left: 4px solid var(--primary); }
      .watermark { display: none; }
    }
  </style>
</head>
<body>
  <div class="receipt-container">
    <div class="watermark">RECIBO</div>
    <div class="content-wrapper">
      <div class="header">
        <div class="company-details">
          ${safeLogo ? `<img src="${safeLogo}" alt="${safeCompanyName}" style="max-height: 60px; max-width: 180px; object-fit: contain; margin-bottom: 10px;" />` : ''}
          <h1>${safeCompanyName}</h1>
          <div style="margin-top: 8px; font-size: 14px; color: var(--muted); line-height: 1.7;">
            ${safeCnpj ? `CNPJ: <strong>${safeCnpj}</strong> <br>` : ''}
            ${safeCreci ? `CRECI: <strong>${safeCreci}</strong> <br>` : ''}
            ${safePhone ? `Telefone: <strong>${safePhone}</strong>` : ''}
          </div>
        </div>
        <div class="receipt-meta">
          <h2>RECIBO</h2>
          <div class="meta-badge">Nº ${safeNumber}</div><br>
          <div style="margin-top: 12px; font-size: 14px; color: var(--muted);">
            Data de Emissão<br>
            <strong style="color: var(--text); font-size: 16px;">${safeDate}</strong>
          </div>
        </div>
      </div>

      <div class="parties">
        <div class="party-box">
          <h4>Pagador</h4>
          <p>${safePayer}</p>
        </div>
        <div class="party-box">
          <h4>Recebedor</h4>
          <p>${safeReceiver}</p>
        </div>
      </div>

      <div class="details">
        <div class="details-row">
          <span class="details-label">Referência</span>
          <span class="details-value">${safeType}</span>
        </div>
        ${receipt.type === 'Proprietário' && safeTenantName ? `<div class="details-row"><span class="details-label">Inquilino</span><span class="details-value">${safeTenantName}</span></div>` : ''}
        ${receipt.type === 'Inquilino' && safeOwnerName ? `<div class="details-row"><span class="details-label">Proprietário</span><span class="details-value">${safeOwnerName}</span></div>` : ''}
        ${safePropertyAddress ? `<div class="details-row"><span class="details-label">Imóvel</span><span class="details-value">${safePropertyAddress}</span></div>` : ''}
        ${safeCompetence ? `<div class="details-row"><span class="details-label">Competência</span><span class="details-value">${safeCompetence}</span></div>` : ''}
      </div>

      ${safeDescription ? `<div style="margin-bottom: 12px;"><span class="details-label" style="color: var(--primary);">Detalhamento / Histórico</span></div><div class="description-box">${safeDescription}</div>` : ''}

      <div class="total-section">
        <div class="total-box">
          <div class="total-label">Valor Total do Recibo</div>
          <div class="total-value">R$ ${safeValue}</div>
        </div>
      </div>
    </div>
  </div>
  <button class="print-btn" onclick="window.print()">Imprimir Recibo</button>
</body>
</html>`;
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (win) {
      win.document.write(html);
      win.document.close();
    } else {
      // Fallback caso o navegador bloqueie noopener com document.write
      const fallbackWin = window.open('', '_blank');
      if (fallbackWin) {
        fallbackWin.opener = null;
        fallbackWin.document.write(html);
        fallbackWin.document.close();
      }
    }
  };

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Recibos</h1>
          <p className="text-sm text-text-muted">Emissão e histórico de comprovantes</p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all"
        >
          <Plus size={18} /> Novo Recibo
        </button>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-3 bg-surface border border-border rounded-xl px-4 py-3">
        <div className="flex-1 flex items-center gap-2 bg-surface2 rounded-lg px-3 py-2 w-full">
          <Search size={16} className="text-text-muted" />
          <input
            type="text"
            placeholder="Buscar por número ou nome..."
            className="bg-transparent border-none text-sm w-full outline-none"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value)}
          className="bg-surface2 border-none rounded-lg px-3 py-2.5 text-sm font-bold text-text outline-none cursor-pointer w-full md:w-auto"
        >
          <option value="Todos">Todos os Tipos</option>
          <option value="Inquilino">Recibos: Inquilino</option>
          <option value="Proprietário">Recibos: Proprietário</option>
        </select>
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="bg-surface2 border-none rounded-lg px-3 py-2.5 text-sm font-bold text-text outline-none cursor-pointer w-full md:w-auto"
        >
          <option value="Todos">Todos os Status</option>
          <option value="Pendente">Pendentes</option>
          <option value="Emitido">Emitidos</option>
        </select>
        <div className="relative w-full md:w-48">
          <input
            type="month"
            value={filterComp}
            onChange={e => setFilterComp(e.target.value)}
            className={`bg-surface2 border-none rounded-lg px-3 py-2.5 text-sm outline-none w-full text-center cursor-pointer text-text-muted ${
              filterComp ? 'pr-8' : ''
            }`}
          />
          {filterComp && (
            <button
              type="button"
              onClick={() => setFilterComp('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 bg-surface rounded-md text-text-muted hover:text-danger hover:bg-danger/10 transition-all"
              title="Limpar mês"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar pt-1">
          <table className="w-full text-left border-separate border-spacing-0 min-w-[1000px]">
            <thead>
              <tr className="bg-surface2 border-b border-border">
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Número/Data
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Tipo/Status
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Pagador/Recebedor
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Valor
                </th>
                <th className="sticky right-0 px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted bg-surface2 z-20 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.1)]">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredReceipts.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-text-muted">
                      <FileText size={32} className="opacity-30" />
                      <p className="text-sm font-semibold">
                        {searchTerm ? 'Nenhum recibo encontrado' : 'Nenhum recibo emitido'}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
              {filteredReceipts.map(receipt => (
                <tr key={receipt.id} className="hover:bg-surface2 transition-colors group/row">
                  <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                    <div className="text-sm font-semibold">#{receipt.number}</div>
                    <div className="text-[0.7rem] text-text-muted">
                      {formatDateBR(receipt.date)}
                    </div>
                  </td>
                  <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                    <div className="flex flex-col gap-1 items-start">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[0.55rem] font-bold uppercase tracking-wider border ${
                          receipt.type === 'Inquilino'
                            ? 'bg-info/10 text-info border-info/20'
                            : 'bg-primary/10 text-primary border-primary/20'
                        }`}
                      >
                        {receipt.type}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[0.55rem] font-bold uppercase tracking-wider border ${
                          (receipt.status || 'Pendente') === 'Emitido'
                            ? 'bg-success/10 text-success border-success/20'
                            : 'bg-warning/10 text-warning border-warning/20'
                        }`}
                      >
                        {receipt.status || 'Pendente'}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                    <div className="text-xs font-bold">{receipt.payer}</div>
                    <div className="text-[0.65rem] text-text-muted">para {receipt.receiver}</div>
                  </td>
                  <td className="px-6 py-4 text-sm font-bold text-primary group-hover/row:bg-surface2 transition-colors border-b border-border">
                    R$ {receipt.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="sticky right-0 px-6 py-4 bg-surface z-10 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.05)] group-hover/row:bg-surface2 transition-colors">
                    <div className="flex items-center justify-end gap-2">
                      <a
                        href={buildReceiptWhatsAppUrl(receipt)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 bg-success/10 border border-success/25 rounded-lg text-success hover:bg-success hover:text-white transition-all"
                        title="Enviar recibo por WhatsApp"
                      >
                        <MessageCircle size={14} />
                      </a>
                      <button
                        type="button"
                        onClick={() => printReceipt(receipt)}
                        className="p-1.5 bg-surface2 border border-border rounded-lg text-text-muted hover:text-primary transition-all"
                        title="Imprimir"
                      >
                        <Printer size={14} />
                      </button>
                      {receipt.status !== 'Emitido' && (
                        <button
                          type="button"
                          onClick={() => handleMarkAsIssued(receipt)}
                          className="p-1.5 bg-success/10 border border-success/20 rounded-lg text-success hover:bg-success/20 transition-all"
                          title="Marcar como Emitido"
                        >
                          <CheckCircle size={14} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowConfirmDelete(receipt.id)}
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
            <p className="text-sm font-semibold mb-5">Deseja excluir este recibo?</p>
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
          title={editingReceipt ? 'Editar Recibo' : 'Novo Recibo'}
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
                className="px-8 py-2.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm shadow-md shadow-primary/20 hover:shadow-primary/40 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {isSubmitting && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                {isSubmitting ? 'Salvando...' : 'Salvar Recibo'}
              </button>
            </div>
          }
        >
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Tipo de Recibo
                </label>
                <select
                  {...register('type')}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
                >
                  <option value="Inquilino">Inquilino (Recebimento)</option>
                  <option value="Proprietário">Proprietário (Repasse)</option>
                </select>
              </div>
              <FormField
                label="Número do Recibo *"
                placeholder="Ex: 2026001"
                error={errors.number?.message}
                {...register('number')}
              />
              <FormField
                label="Data *"
                type="date"
                error={errors.date?.message}
                {...register('date')}
              />

              {selectedType === 'Inquilino' ? (
                <>
                  <div className="space-y-2">
                    <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                      Pagador (Inquilino) *
                    </label>
                    <select
                      {...register('payer')}
                      className={`w-full p-3 bg-surface2 border rounded-xl text-text text-sm outline-none transition-all ${
                        errors.payer
                          ? 'border-danger focus:ring-1 focus:ring-danger'
                          : 'border-border focus:border-primary'
                      }`}
                    >
                      <option value="">Selecione um inquilino...</option>
                      {tenants.map(t => (
                        <option key={t.id} value={t.name}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    {errors.payer && (
                      <p className="text-danger text-xs font-semibold ml-1 mt-1">
                        {errors.payer.message}
                      </p>
                    )}
                  </div>
                  <FormField
                    label="Recebedor (Imobiliária) *"
                    readOnly
                    className="opacity-70 cursor-not-allowed w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm"
                    error={errors.receiver?.message}
                    {...register('receiver')}
                  />
                  <FormField
                    label="Proprietário do Imóvel"
                    placeholder="Nome do Proprietário"
                    error={errors.ownerName?.message}
                    {...register('ownerName')}
                  />
                  <FormField
                    label="Endereço do Imóvel"
                    readOnly
                    className="opacity-70 cursor-not-allowed w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm"
                    error={errors.propertyAddress?.message}
                    {...register('propertyAddress')}
                  />
                </>
              ) : (
                <>
                  <FormField
                    label="Pagador (Imobiliária) *"
                    readOnly
                    className="opacity-70 cursor-not-allowed w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm"
                    error={errors.payer?.message}
                    {...register('payer')}
                  />
                  <div className="space-y-2">
                    <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                      Recebedor (Proprietário) *
                    </label>
                    <select
                      {...register('receiver')}
                      className={`w-full p-3 bg-surface2 border rounded-xl text-text text-sm outline-none transition-all ${
                        errors.receiver
                          ? 'border-danger focus:ring-1 focus:ring-danger'
                          : 'border-border focus:border-primary'
                      }`}
                    >
                      <option value="">Selecione um proprietário...</option>
                      {owners.map(o => (
                        <option key={o.id} value={o.name}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                    {errors.receiver && (
                      <p className="text-danger text-xs font-semibold ml-1 mt-1">
                        {errors.receiver.message}
                      </p>
                    )}
                  </div>
                  <FormField
                    label="Inquilino Relacionado"
                    placeholder="Ex: Nome do Inquilino"
                    error={errors.tenantName?.message}
                    {...register('tenantName')}
                  />

                  <div className="md:col-span-2 space-y-2 mt-2 border border-border rounded-xl p-3 bg-surface/50">
                    <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                      Imóveis Relacionados
                    </label>
                    <div className="flex flex-col gap-2 max-h-32 overflow-y-auto pr-2 custom-scrollbar">
                      {ownerProperties.length === 0 ? (
                        <p className="text-xs text-text-muted ml-1">
                          Selecione um proprietário com imóveis associados.
                        </p>
                      ) : (
                        ownerProperties.map(p => {
                          const addrStr = `Ref: ${p.type} - ${p.address}, ${
                            p.houseNumber || 'S/N'
                          }`;
                          return (
                            <label
                              key={p.id}
                              className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-text-soft"
                            >
                              <input
                                type="checkbox"
                                checked={selectedProps.includes(addrStr)}
                                onChange={() => handlePropCheck(addrStr)}
                                className="w-4 h-4 rounded accent-primary bg-surface"
                              />
                              <span className="truncate">{addrStr}</span>
                            </label>
                          );
                        })
                      )}
                    </div>
                    <input type="hidden" {...register('propertyAddress')} />
                  </div>
                </>
              )}

              <div className="md:col-span-2 mt-4 pt-4 border-t border-border">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-[0.72rem] font-bold text-text-muted uppercase tracking-wider">
                    Competências e Composição do Valor
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      append({ competenceDate: '', baseValue: itemsV[0]?.baseValue })
                    }
                    className="text-primary text-xs font-bold flex items-center gap-1 hover:underline"
                  >
                    <Plus size={14} /> Adicionar Mês
                  </button>
                </div>

                <div className="space-y-4">
                  {fields.map((field, index) => (
                    <div
                      key={field.id}
                      className="p-3 bg-surface border border-border rounded-xl relative"
                    >
                      {fields.length > 1 && (
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          className="absolute top-2 right-2 text-danger opacity-70 hover:opacity-100"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        <FormField
                          label="Mês/Ano *"
                          type="month"
                          error={errors.items?.[index]?.competenceDate?.message}
                          {...register(`items.${index}.competenceDate`)}
                        />
                        <FormField
                          label="Valor Base *"
                          type="number"
                          error={errors.items?.[index]?.baseValue?.message}
                          {...register(`items.${index}.baseValue`)}
                        />
                        <FormField
                          label="Luz"
                          type="number"
                          {...register(`items.${index}.luz`)}
                        />
                        <FormField
                          label="Água"
                          type="number"
                          {...register(`items.${index}.agua`)}
                        />
                        <FormField
                          label="Condomínio"
                          type="number"
                          {...register(`items.${index}.condominio`)}
                        />
                        <FormField
                          label="Internet"
                          type="number"
                          {...register(`items.${index}.internet`)}
                        />
                        <FormField
                          label="IPTU"
                          type="number"
                          {...register(`items.${index}.iptu`)}
                        />
                        <FormField
                          label="Parcela IPTU"
                          placeholder="Ex: 1/6"
                          {...register(`items.${index}.iptuInstallment`)}
                        />
                        <FormField
                          label="Outros"
                          type="number"
                          {...register(`items.${index}.outros`)}
                        />
                        {selectedType === 'Inquilino' && (
                          <div className="flex flex-col gap-2 mt-4 md:col-span-2 lg:col-span-3 min-w-full bg-warning/5 border border-warning/20 p-3 rounded-xl">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                className="w-4 h-4 rounded accent-warning"
                                {...register(`items.${index}.applyPenalty`)}
                              />
                              <span className="text-sm font-bold text-warning-dark">
                                Aplicar Multa por Atraso (10% sobre o aluguel)
                              </span>
                            </label>
                            {watchAll.items?.[index]?.applyPenalty && (
                              <div className="flex items-center gap-3 mt-1 ml-6 relative">
                                <span className="text-xs font-semibold text-text-muted absolute -top-4 left-1">
                                  + 1% ao mês:
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="0"
                                  className="w-20 px-3 py-1.5 text-sm border border-border rounded-lg outline-none focus:border-warning bg-surface"
                                  {...register(`items.${index}.lateMonths`)}
                                />
                                <span className="text-xs text-text-muted">meses vencidos</span>
                                <span className="ml-auto text-sm font-black text-danger">
                                  + R${' '}
                                  {(
                                    Number(watchAll.items?.[index]?.baseValue || 0) * 0.1 +
                                    Number(watchAll.items?.[index]?.baseValue || 0) *
                                      0.01 *
                                      Number(watchAll.items?.[index]?.lateMonths || 0)
                                  ).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2 bg-primary/10 border border-primary/20 p-4 rounded-xl flex items-center justify-between mt-2 mb-4">
                <span className="text-sm font-bold text-primary uppercase tracking-wider">
                  Valor Total a ser Pago:
                </span>
                <input
                  type="number"
                  readOnly
                  className="bg-transparent border-none text-right font-black text-2xl text-primary outline-none focus:ring-0 w-1/2"
                  {...register('value')}
                />
              </div>
              {selectedType === 'Proprietário' && (
                <>
                  <FormField
                    label="Valor Líquido Anotado"
                    type="number"
                    error={errors.netValue?.message}
                    {...register('netValue')}
                  />
                  <FormField
                    label="Comissão a deduzir"
                    type="number"
                    error={errors.commission?.message}
                    {...register('commission')}
                  />
                  <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 bg-surface2/50 border border-border p-3 rounded-xl mt-2">
                    <div className="space-y-2">
                      <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                        Descontar Taxa de Contrato?
                      </label>
                      <select
                        {...register('contractFeeOption')}
                        className="w-full p-3 bg-surface border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
                      >
                        <option value="">Não Descontar</option>
                        <option value="Integral">Valor Integral</option>
                        <option value="Parcela 1/2">1ª Parcela (Metade)</option>
                        <option value="Parcela 2/2">2ª Parcela (Metade)</option>
                      </select>
                    </div>
                    <FormField
                      label="Valor da Taxa de Contrato (-)"
                      type="number"
                      readOnly
                      className="opacity-70 bg-surface/50 w-full p-3 border border-border rounded-xl text-text text-sm cursor-not-allowed"
                      error={errors.contractFeeValue?.message}
                      {...register('contractFeeValue')}
                    />
                  </div>
                </>
              )}

              <div className="md:col-span-2 mt-4 pt-4 border-t border-border">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider mb-2">
                  Descrição
                </label>
                <textarea
                  {...register('description')}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm min-h-[80px] outline-none focus:border-primary"
                />
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
