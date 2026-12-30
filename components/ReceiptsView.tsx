'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  Printer,
  Trash2,
  FileText,
  CheckCircle,
  X,
  MessageCircle,
  DollarSign,
  ArrowRight,
  Eye,
} from 'lucide-react';
import { Receipt, Tenant, Owner, Property, AppSettings } from '@/lib/types';
import { Modal } from './ui/Shared';
import { formatPhone, formatCPF, escapeHtml, formatDateBR, formatWhatsAppNumber } from '@/lib/utils';

export default function ReceiptsView({
  receipts,
  tenants,
  owners,
  settings,
  onDelete,
  onNavigateToFinancial,
}: {
  receipts: Receipt[];
  tenants: Tenant[];
  owners: Owner[];
  properties?: Property[];
  settings: AppSettings;
  onAdd?: (receipt: Receipt) => void;
  onUpdate?: (receipt: Receipt) => void;
  onDelete: (id: string) => void;
  onNavigateToFinancial?: () => void;
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'Todos' | 'Inquilino' | 'Proprietário'>('Todos');
  const [filterComp, setFilterComp] = useState('');
  const [showConfirmDelete, setShowConfirmDelete] = useState<string | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState<Receipt | null>(null);

  // Exibe os recibos baixados (exclui eventuais rascunhos legados marcados como 'Pendente')
  const baixadosReceipts = useMemo(
    () => receipts.filter(r => r.status !== 'Pendente'),
    [receipts]
  );

  const filteredReceipts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const formattedFilterComp = filterComp ? filterComp.split('-').reverse().join('/') : '';
    return baixadosReceipts.filter(r => {
      const matchSearch =
        !term ||
        r.payer.toLowerCase().includes(term) ||
        r.receiver.toLowerCase().includes(term) ||
        r.number.toLowerCase().includes(term) ||
        (r.propertyAddress && r.propertyAddress.toLowerCase().includes(term));
      const matchType = filterType === 'Todos' || r.type === filterType;
      const matchComp =
        !formattedFilterComp || (r.competence && r.competence.includes(formattedFilterComp));

      return matchSearch && matchType && matchComp;
    });
  }, [baixadosReceipts, searchTerm, filterType, filterComp]);

  const summary = useMemo(() => {
    let totalInquilinos = 0;
    let countInquilinos = 0;
    let totalProprietarios = 0;
    let countProprietarios = 0;

    for (const r of filteredReceipts) {
      if (r.type === 'Inquilino') {
        totalInquilinos += Number(r.value || 0);
        countInquilinos++;
      } else {
        totalProprietarios += Number(r.value || 0);
        countProprietarios++;
      }
    }

    return {
      totalInquilinos,
      countInquilinos,
      totalProprietarios,
      countProprietarios,
    };
  }, [filteredReceipts]);

  const buildReceiptWhatsAppUrl = (receipt: Receipt) => {
    const contactPhone =
      receipt.type === 'Inquilino'
        ? tenants.find(t => t.name === receipt.payer)?.phone
        : owners.find(o => o.name === receipt.receiver)?.phone;

    const cleanPhone = contactPhone ? formatWhatsAppNumber(contactPhone, '') : '';
    const msg = `Olá! Segue o comprovante do *Recibo Nº ${receipt.number}* (pagamento baixado) emitido por *${
      settings.name
    }*:\n\n• Data da Baixa: ${formatDateBR(receipt.date)}\n• Tipo: ${receipt.type}\n• Pagador: ${
      receipt.payer
    }\n• Recebedor: ${receipt.receiver}${
      receipt.propertyAddress ? `\n• Imóvel: ${receipt.propertyAddress}` : ''
    }${
      receipt.competence ? `\n• Competência: ${receipt.competence}` : ''
    }\n• *Valor Total Pago: R$ ${receipt.value.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
    })}*${receipt.description ? `\n\n${receipt.description}` : ''}`;

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  };

  // Impressão segura com sanitização HTML completa contra XSS
  const printReceipt = (receipt: Receipt) => {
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
    :root {
      --primary: #2C3E50;
      --secondary: #34495E;
      --accent: #b8965a;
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
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.25);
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
          <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: var(--muted); margin-top: 2px;">Corretora de Imóveis</div>
          <div style="margin-top: 8px; font-size: 14px; color: var(--muted); line-height: 1.8;">
            ${safeCreci ? `<span style="display:inline-block;padding:2px 12px;border-radius:999px;background:#fef3c7;color:#92400e;font-weight:800;margin-bottom:4px;">CRECI ${safeCreci}</span><br>` : ''}
            ${safeCpf ? `CPF: <strong>${safeCpf}</strong> <br>` : ''}
            ${safePhone ? `Telefone: <strong>${safePhone}</strong>` : ''}
          </div>
        </div>
        <div class="receipt-meta">
          <h2>RECIBO</h2>
          <div class="meta-badge">Nº ${safeNumber}</div><br>
          <div style="margin-top: 12px; font-size: 14px; color: var(--muted);">
            Data da Baixa: <strong>${safeDate}</strong>
          </div>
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

      <div class="details">
        <div class="details-row">
          <span class="details-label">Categoria</span>
          <span class="details-value">${safeType === 'Inquilino' ? 'Recebimento de Aluguel (Inquilino)' : 'Repasse de Locação (Proprietário)'}</span>
        </div>
        ${
          safePropertyAddress
            ? `<div class="details-row"><span class="details-label">Imóvel</span><span class="details-value">${safePropertyAddress}</span></div>`
            : ''
        }
        ${
          safeCompetence
            ? `<div class="details-row"><span class="details-label">Competência</span><span class="details-value">${safeCompetence}</span></div>`
            : ''
        }
        ${
          safeTenantName
            ? `<div class="details-row"><span class="details-label">Inquilino</span><span class="details-value">${safeTenantName}</span></div>`
            : ''
        }
        ${
          safeOwnerName
            ? `<div class="details-row"><span class="details-label">Proprietário</span><span class="details-value">${safeOwnerName}</span></div>`
            : ''
        }
      </div>

      ${safeDescription ? `<div class="description-box">${safeDescription}</div>` : ''}

      <div class="total-section">
        <div class="total-box">
          <div class="total-label">Valor Total Quitado</div>
          <div class="total-value">R$ ${safeValue}</div>
        </div>
      </div>

      <div style="margin-top: 70px; text-align: center;">
        <div style="width: 300px; border-top: 1px solid #94a3b8; margin: 0 auto 8px auto;"></div>
        <div style="font-size: 14px; font-weight: 700; color: var(--primary);">${safeCompanyName} — Corretora de Imóveis</div>
        ${safeCreci ? `<div style="font-size: 13px; font-weight: 800; color: #92400e; margin-top: 2px;">CRECI ${safeCreci}</div>` : ''}
      </div>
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

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Recibos Baixados</h1>
          <p className="text-sm text-text-muted">
            Histórico oficial dos recebimentos e repasses dados como baixados na aba Financeiro
          </p>
        </div>
        {onNavigateToFinancial && (
          <button
            type="button"
            onClick={onNavigateToFinancial}
            className="flex items-center gap-2 px-4 py-2.5 bg-surface border border-border hover:border-primary text-text rounded-xl font-bold text-xs sm:text-sm transition-all w-fit"
          >
            <DollarSign size={16} className="text-primary" /> Ir para Financeiro{' '}
            <ArrowRight size={15} />
          </button>
        )}
      </div>

      {/* Resumo dos Recibos Baixados */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-surface border border-border rounded-2xl">
          <div className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted">
            Recibos na Listagem
          </div>
          <div className="text-2xl font-black text-text mt-1">{filteredReceipts.length}</div>
        </div>
        <div className="p-4 bg-surface border border-border rounded-2xl">
          <div className="text-[0.65rem] font-bold uppercase tracking-wider text-info">
            Baixados de Inquilinos ({summary.countInquilinos})
          </div>
          <div className="text-2xl font-black text-primary mt-1">
            R$ {summary.totalInquilinos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
        </div>
        <div className="p-4 bg-surface border border-border rounded-2xl">
          <div className="text-[0.65rem] font-bold uppercase tracking-wider text-success">
            Baixados de Proprietários ({summary.countProprietarios})
          </div>
          <div className="text-2xl font-black text-success mt-1">
            R$ {summary.totalProprietarios.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-3 bg-surface border border-border rounded-xl px-4 py-3">
        <div className="flex-1 flex items-center gap-2 bg-surface2 rounded-lg px-3 py-2 w-full">
          <Search size={16} className="text-text-muted" />
          <input
            type="text"
            placeholder="Buscar por número, pagador, recebedor ou imóvel..."
            className="bg-transparent border-none text-sm w-full outline-none"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value as any)}
          className="bg-surface2 border-none rounded-lg px-3 py-2.5 text-sm font-bold text-text outline-none cursor-pointer w-full md:w-auto"
        >
          <option value="Todos">Todos os Tipos</option>
          <option value="Inquilino">Recibos: Inquilinos</option>
          <option value="Proprietário">Recibos: Proprietários</option>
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
                  Número / Data da Baixa
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Competência / Tipo
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Pagador / Recebedor / Imóvel
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted border-b border-border">
                  Valor Baixado
                </th>
                <th className="sticky right-0 px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted bg-surface2 z-20 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.1)] text-right">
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
                        {searchTerm || filterComp || filterType !== 'Todos'
                          ? 'Nenhum recibo encontrado para os filtros aplicados'
                          : 'Nenhum recibo baixado até o momento'}
                      </p>
                      <p className="text-xs text-text-muted max-w-md">
                        Os recibos são gerados e salvos automaticamente aqui sempre que você clica em{' '}
                        <strong>Dar Baixa</strong> em um aluguel ou repasse na aba{' '}
                        <strong>Financeiro</strong>.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
              {filteredReceipts.map(receipt => (
                <tr
                  key={receipt.id}
                  onClick={() => setViewingReceipt(receipt)}
                  className="hover:bg-surface2 transition-colors group/row cursor-pointer"
                >
                  <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                    <div className="text-sm font-semibold">#{receipt.number}</div>
                    <div className="text-[0.7rem] text-text-muted">
                      {formatDateBR(receipt.date)}
                    </div>
                  </td>
                  <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                    <div className="flex flex-col gap-1 items-start">
                      {receipt.competence && (
                        <span className="text-xs font-mono font-bold text-text">
                          {receipt.competence}
                        </span>
                      )}
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[0.55rem] font-bold uppercase tracking-wider border ${
                            receipt.type === 'Inquilino'
                              ? 'bg-info/10 text-info border-info/20'
                              : 'bg-primary/10 text-primary border-primary/20'
                          }`}
                        >
                          {receipt.type}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.55rem] font-bold uppercase tracking-wider border bg-success/10 text-success border-success/20">
                          <CheckCircle size={10} /> Baixado
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 border-b border-border group-hover/row:bg-surface2 transition-colors">
                    <div className="text-xs font-bold">{receipt.payer}</div>
                    <div className="text-[0.68rem] text-text-muted">para {receipt.receiver}</div>
                    {receipt.propertyAddress && (
                      <div className="text-[0.65rem] text-text-soft truncate max-w-[280px] mt-0.5">
                        {receipt.propertyAddress}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm font-bold text-primary group-hover/row:bg-surface2 transition-colors border-b border-border">
                    R$ {receipt.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </td>
                  <td
                    onClick={e => e.stopPropagation()}
                    className="sticky right-0 px-6 py-4 bg-surface z-10 border-l border-b border-border shadow-[-4px_0_10px_rgba(0,0,0,0.05)] group-hover/row:bg-surface2 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingReceipt(receipt)}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-primary/10 border border-primary/30 rounded-lg text-primary hover:bg-primary hover:text-white text-[0.65rem] font-bold transition-all"
                        title="Visualizar recibo gerado"
                      >
                        <Eye size={13} /> Ver Recibo
                      </button>
                      <a
                        href={buildReceiptWhatsAppUrl(receipt)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-success/10 border border-success/25 rounded-lg text-success hover:bg-success hover:text-white text-[0.65rem] font-bold transition-all"
                        title="Enviar recibo por WhatsApp"
                      >
                        <MessageCircle size={13} /> WhatsApp
                      </a>
                      <button
                        type="button"
                        onClick={() => printReceipt(receipt)}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-surface2 border border-border rounded-lg text-text-soft hover:text-primary hover:border-primary text-[0.65rem] font-bold transition-all"
                        title="Imprimir / Salvar PDF"
                      >
                        <Printer size={13} /> Imprimir
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowConfirmDelete(receipt.id)}
                        className="p-1.5 bg-danger/10 border border-danger/20 rounded-lg text-danger hover:bg-danger/20 transition-all"
                        title="Excluir recibo"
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
                  href={buildReceiptWhatsAppUrl(viewingReceipt)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 bg-success/15 border border-success/35 text-success rounded-xl text-xs sm:text-sm font-bold hover:bg-success hover:text-white transition-all flex items-center gap-2"
                >
                  <MessageCircle size={15} /> Enviar no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => printReceipt(viewingReceipt)}
                  className="px-5 py-2.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl text-xs sm:text-sm font-bold shadow-md shadow-primary/20 hover:opacity-95 transition-all flex items-center gap-2"
                >
                  <Printer size={15} /> Imprimir / Salvar PDF
                </button>
              </div>
            </div>
          }
        >
          <div className="space-y-4">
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
    </div>
  );
}
