'use client';

import React, { useState, useMemo } from 'react';
import { Filter, FileDown, Eye, Download, DollarSign, Home, FileText, AlertTriangle, X } from 'lucide-react';
import { Panel, StatusBadge } from './ui/Shared';
import { Payment, Contract, Tenant, Owner, Property } from '@/lib/types';
import { currentCompetence } from '@/lib/financialUtils';
import { formatCPF, formatPhone } from '@/lib/utils';

export default function ReportsView({
  payments,
  contracts,
  tenants,
  owners,
  properties,
}: {
  payments: Payment[];
  contracts: Contract[];
  tenants: Tenant[];
  owners: Owner[];
  properties: Property[];
}) {
  const [reportType, setReportType] = useState<'financial' | 'properties' | 'contracts' | 'tenants'>('financial');
  const [dateRange, setDateRange] = useState('month');
  const [filterPurpose, setFilterPurpose] = useState<'Todos' | 'Aluguel' | 'Venda'>('Todos');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [activeQuickFilter, setActiveQuickFilter] = useState<'all' | 'expiring' | 'overdue' | 'paid'>('all');

  // ── Helpers de Data e CSV ─────────────────────────────────────────────
  const parseSafeDate = (dateStr: string | undefined) => {
    if (!dateStr) return null;
    let s = dateStr;
    if (s.includes('/')) {
      const [d, m, y] = s.split('/');
      s = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
    const d = new Date(s + 'T12:00:00');
    return isNaN(d.getTime()) ? null : d;
  };

  const escapeCSV = (v: string | number | undefined) =>
    `"${String(v ?? '').replace(/"/g, '""')}"`;

  const generateCSV = (headers: string[], rows: (string | number | undefined)[][]) =>
    [headers.map(escapeCSV).join(','), ...rows.map(r => r.map(escapeCSV).join(','))].join('\n');

  const downloadCSV = (content: string, filename: string) => {
    const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── Filtro por período ────────────────────────────────────────────────
  const filterByDateRange = (items: Payment[]) => {
    const now = new Date();
    return items.filter(p => {
      const date = parseSafeDate(p.dueDate);
      if (!date) return true;
      const diffDays = (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);
      if (dateRange === 'week') return Math.abs(diffDays) <= 7;
      if (dateRange === 'month') return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      if (dateRange === 'quarter') return Math.abs(diffDays) <= 90;
      if (dateRange === 'year') return date.getFullYear() === now.getFullYear();
      return true;
    });
  };

  // ── Geração real de CSV ───────────────────────────────────────────────
  const handleGenerateReport = (type = reportType, isQuick = false) => {
    setIsGenerating(true);
    try {
      let csvContent = '';
      const filename = `relatorio-${type}-${new Date().toISOString().slice(0, 10)}.csv`;

      if (type === 'financial') {
        let filtered = filterByDateRange(payments);
        
        if (isQuick && activeQuickFilter === 'overdue') {
          filtered = filtered.filter(p => p.status === 'Atrasado');
        } else if (isQuick && activeQuickFilter === 'paid') {
          filtered = filtered.filter(p => p.status === 'Pago' && p.competence === currentCompetence());
        }

        filtered = filtered.filter(p => {
          const contract = contracts.find(c => c.id === p.contractId);
          return contract && properties.some(prop => prop.id === contract.propertyId);
        });
        csvContent = generateCSV(
          ['Competência', 'Contrato ID', 'Valor', 'Status', 'Data Pagamento', 'Valor Pago', 'Status Repasse'],
          filtered.map(p => [p.competence, p.contractId, p.value, p.status, p.paymentDate, p.paidValue, p.ownerPaymentStatus])
        );
      } else if (type === 'properties') {
        const filtered = properties.filter(p => {
          if (filterPurpose === 'Aluguel') return p.purpose === 'Aluguel' || p.purpose === 'Aluguel e Venda';
          if (filterPurpose === 'Venda') return p.purpose === 'Venda' || p.purpose === 'Aluguel e Venda';
          return true;
        });
        csvContent = generateCSV(
          ['Endereço', 'Número', 'Bairro', 'Cidade', 'Tipo', 'Finalidade', 'Status', 'Valor', 'Proprietário'],
          filtered.map(p => {
            const owner = owners.find(o => o.id === p.ownerId);
            const value = p.purpose === 'Venda' ? p.saleValue : p.rentValue;
            return [p.address, p.houseNumber, p.neighborhood, p.city, p.type, p.purpose, p.status, value, owner?.name];
          })
        );
      } else if (type === 'contracts') {
        let filtered = contracts.filter(c => properties.some(p => p.id === c.propertyId));
        
        if (isQuick && activeQuickFilter === 'expiring') {
          const now = Date.now();
          filtered = filtered.filter(c => {
            if (c.status !== 'Ativo' || !c.endDate) return false;
            const end = parseSafeDate(c.endDate);
            if (!end) return false;
            const diff = (end.getTime() - now) / (1000 * 60 * 60 * 24);
            return diff <= 30 && diff >= -1;
          });
        }

        csvContent = generateCSV(
          ['Inquilino', 'Imóvel', 'Início', 'Fim', 'Valor Mensal', 'Dia Venc.', 'Índice', 'Garantia', 'Status'],
          filtered.map(c => {
            const tenant = tenants.find(t => t.id === c.tenantId);
            const property = properties.find(p => p.id === c.propertyId);
            const startDateFormatted = c.startDate ? new Date(c.startDate + 'T12:00:00').toLocaleDateString('pt-BR') : '';
            const endDateFormatted = c.endDate ? new Date(c.endDate + 'T12:00:00').toLocaleDateString('pt-BR') : '';
            return [tenant?.name, property?.address, startDateFormatted, endDateFormatted, c.monthlyValue, c.dueDay, c.adjustmentIndex, c.guaranteeType, c.status];
          })
        );
      } else if (type === 'tenants') {
        csvContent = generateCSV(
          ['Nome', 'CPF', 'Telefone', 'Email', 'Status', 'Imóvel', 'Início Contrato'],
          tenants.map(t => {
            const property = properties.find(p => p.id === t.propertyId);
            const startDateFormatted = t.startDate ? new Date(t.startDate + 'T12:00:00').toLocaleDateString('pt-BR') : '';
            return [t.name, formatCPF(t.cpf), formatPhone(t.phone), t.email, t.status, property?.address, startDateFormatted];
          })
        );
      }

      downloadCSV(csvContent, filename);
    } finally {
      setIsGenerating(false);
    }
  };

  // ── Dados filtrados para visualização ────────────────────────────────
  const competence = useMemo(() => currentCompetence(), []);

  const previewData = useMemo(() => {
    if (reportType === 'financial') {
      let filtered = filterByDateRange(payments);
      
      if (activeQuickFilter === 'overdue') {
        filtered = filtered.filter(p => p.status === 'Atrasado');
      } else if (activeQuickFilter === 'paid') {
        filtered = filtered.filter(p => p.status === 'Pago' && p.competence === competence);
      }

      return filtered
        .filter(p => {
          const contract = contracts.find(c => c.id === p.contractId);
          return contract && properties.some(prop => prop.id === contract.propertyId);
        })
        .map(p => ({
          col1: p.competence,
          col2: `ID: ${p.contractId.slice(0, 8)}...`,
          col3: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(p.value),
          col4: p.status,
          col5: p.paymentDate || '-',
          col6: p.paidValue ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(p.paidValue) : '-',
          status: p.status
        }));
    } else if (reportType === 'properties') {
      return properties
        .filter(p => {
          if (filterPurpose === 'Aluguel') return p.purpose === 'Aluguel' || p.purpose === 'Aluguel e Venda';
          if (filterPurpose === 'Venda') return p.purpose === 'Venda' || p.purpose === 'Aluguel e Venda';
          return true;
        })
        .map(p => {
          const owner = owners.find(o => o.id === p.ownerId);
          const value = p.purpose === 'Venda' ? p.saleValue : (p.adjustedRentValue || p.rentValue);
          return {
            col1: `${p.address}, ${p.houseNumber}`,
            col2: p.neighborhood,
            col3: p.city,
            col4: p.type,
            col5: p.status,
            col6: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0),
            col7: owner?.name || '-',
            status: p.status
          };
        });
    } else if (reportType === 'contracts') {
      let filtered = contracts.filter(c => properties.some(p => p.id === c.propertyId));
      
      if (activeQuickFilter === 'expiring') {
        const now = Date.now();
        filtered = filtered.filter(c => {
          if (c.status !== 'Ativo' || !c.endDate) return false;
          const end = parseSafeDate(c.endDate);
          if (!end) return false;
          const diff = (end.getTime() - now) / (1000 * 60 * 60 * 24);
          return diff <= 30 && diff >= -1;
        });
      }

      return filtered.map(c => {
          const tenant = tenants.find(t => t.id === c.tenantId);
          const property = properties.find(p => p.id === c.propertyId);
          return {
            col1: tenant?.name || 'N/A',
            col2: property?.address || 'N/A',
            col3: c.startDate ? new Date(c.startDate + 'T12:00:00').toLocaleDateString('pt-BR') : '-',
            col4: c.endDate ? new Date(c.endDate + 'T12:00:00').toLocaleDateString('pt-BR') : '-',
            col5: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(c.monthlyValue),
            col6: c.status,
            status: c.status
          };
        });
    } else if (reportType === 'tenants') {
      return tenants
        .filter(t => !t.propertyId || properties.some(p => p.id === t.propertyId))
        .map(t => {
          const property = properties.find(p => p.id === t.propertyId);
        return {
          col1: t.name,
          col2: formatCPF(t.cpf),
          col3: formatPhone(t.phone),
          col4: t.email,
          col5: t.status,
          col6: property?.address || '-',
          col7: t.startDate ? new Date(t.startDate + 'T12:00:00').toLocaleDateString('pt-BR') : '-',
          status: t.status
        };
      });
    }
    return [];
  }, [reportType, dateRange, payments, properties, contracts, tenants, owners, activeQuickFilter, competence]);

  const previewHeaders = useMemo(() => {
    if (reportType === 'financial') return ['Comp.', 'Contrato', 'Valor', 'Status', 'Data Pgto', 'Valor Pago'];
    if (reportType === 'properties') return ['Endereço', 'Bairro', 'Cidade', 'Tipo', 'Status', filterPurpose === 'Venda' ? 'Venda' : 'Aluguel', 'Proprietário'];
    if (reportType === 'contracts') return ['Inquilino', 'Imóvel', 'Início', 'Fim', 'Valor', 'Status'];
    if (reportType === 'tenants') return ['Nome', 'CPF', 'Telefone', 'Email', 'Status', 'Imóvel', 'Início'];
    return [];
  }, [reportType, filterPurpose]);

  // ── Cards dinâmicos com dados reais ───────────────────────────────────
  const reportCards = useMemo(() => {
    const validContracts = contracts.filter(c => properties.some(p => p.id === c.propertyId));
    const validPayments = payments.filter(pay => validContracts.some(c => c.id === pay.contractId));

    const paidThisMonth = validPayments.filter(p => p.status === 'Pago' && p.competence === competence);
    const overduePayments = validPayments.filter(p => p.status === 'Atrasado');
    const expiringContracts = validContracts.filter(c => {
      if (c.status !== 'Ativo' || !c.endDate) return false;
      const end = parseSafeDate(c.endDate);
      if (!end) return false;
      const diff = (end.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      return diff <= 30 && diff >= -1;
    });
    const rentalProperties = properties.filter(p => p.purpose === 'Aluguel' || p.purpose === 'Aluguel e Venda');
    const occupiedProperties = rentalProperties.filter(p => p.status === 'Alugado');

    return [
      { id: '1', name: 'Relatório Financeiro Mensal', type: 'Financeiro', summary: `${paidThisMonth.length} pagamento(s) recebido(s) este mês`, icon: <DollarSign size={20} />, csvType: 'financial' as const, purpose: 'Todos' as const, quick: 'paid' as const },
      { id: '2', name: 'Ocupação de Imóveis', type: 'Imóveis', summary: `${occupiedProperties.length} de ${rentalProperties.length} imóvel(is) alugado(s)`, icon: <Home size={20} />, csvType: 'properties' as const, purpose: 'Aluguel' as const, quick: 'all' as const },
      { id: '3', name: 'Contratos a Vencer', type: 'Contratos', summary: `${expiringContracts.length} contrato(s) vencendo em 30 dias`, icon: <FileText size={20} />, csvType: 'contracts' as const, purpose: 'Todos' as const, quick: 'expiring' as const },
      { id: '4', name: 'Inadimplência Geral', type: 'Financeiro', summary: `${overduePayments.length} pagamento(s) em atraso`, icon: <AlertTriangle size={20} />, csvType: 'financial' as const, purpose: 'Todos' as const, quick: 'overdue' as const },
    ];
  }, [payments, contracts, properties, competence]);

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Relatórios</h1>
        <p className="text-sm text-text-muted">Análise de dados e exportação de informações</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Panel title="Filtros do Relatório" icon={<Filter size={18} />}>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">Tipo de Relatório</label>
              <select value={reportType} onChange={e => { setReportType(e.target.value as typeof reportType); setActiveQuickFilter('all'); }} className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary">
                <option value="financial">Financeiro</option>
                <option value="properties">Imóveis</option>
                <option value="contracts">Contratos</option>
                <option value="tenants">Inquilinos</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">Período</label>
              <select value={dateRange} onChange={e => setDateRange(e.target.value)} className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary">
                <option value="week">Última Semana</option>
                <option value="month">Este Mês</option>
                <option value="quarter">Último Trimestre</option>
                <option value="year">Este Ano</option>
                <option value="all">Todos</option>
              </select>
            </div>
            {reportType === 'properties' && (
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">Finalidade</label>
                <select value={filterPurpose} onChange={e => setFilterPurpose(e.target.value as any)} className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary">
                  <option value="Todos">Todas</option>
                  <option value="Aluguel">Aluguel</option>
                  <option value="Venda">Venda</option>
                </select>
              </div>
            )}
            <button
              onClick={() => handleGenerateReport()}
              disabled={isGenerating}
              className="w-full py-3 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isGenerating ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <FileDown size={18} />}
              {isGenerating ? 'Gerando...' : 'Exportar CSV'}
            </button>
            <button
              onClick={() => setShowPreview(!showPreview)}
              className="w-full py-3 bg-surface2 border border-border text-text rounded-xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-2"
            >
              <Eye size={18} />
              {showPreview ? 'Ocultar Visualização' : 'Ver Visualização'}
            </button>
          </div>
        </Panel>

        <div className="md:col-span-2 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-text-muted ml-2">Relatórios Rápidos</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {reportCards.map(report => (
              <div key={report.id} className="bg-surface border border-border p-5 rounded-2xl hover:border-primary/30 transition-all group cursor-pointer">
                <div className="flex items-start justify-between mb-3">
                  <div className="p-2.5 bg-primary/10 text-primary rounded-xl group-hover:bg-primary group-hover:text-white transition-all">
                    {report.icon}
                  </div>
                  <span className="text-[0.6rem] font-bold uppercase tracking-widest text-text-muted bg-surface2 px-2 py-1 rounded-md border border-border">
                    {report.type}
                  </span>
                </div>
                <h4 className="text-sm font-bold mb-1">{report.name}</h4>
                {/* Dados reais em vez de data hardcoded */}
                <p className="text-[0.7rem] text-text-muted">{report.summary}</p>
                <div className="mt-4 flex gap-2">
                  {/* Botão "Ver" filtra pelo tipo do card */}
                  <button
                    onClick={() => { 
                      setReportType(report.csvType); 
                      if (report.purpose !== 'Todos') setFilterPurpose(report.purpose);
                      setActiveQuickFilter(report.quick);
                      setShowPreview(true); 
                    }}
                    className="flex-1 py-2 bg-surface2 border border-border rounded-lg text-[0.7rem] font-bold hover:border-primary transition-all flex items-center justify-center gap-1.5"
                  >
                    <Eye size={14} /> Ver
                  </button>
                  {/* Botão "CSV" exporta os dados do tipo do card */}
                  <button
                    onClick={() => handleGenerateReport(report.csvType)}
                    className="flex-1 py-2 bg-surface2 border border-border rounded-lg text-[0.7rem] font-bold hover:border-primary transition-all flex items-center justify-center gap-1.5"
                  >
                    <Download size={14} /> CSV
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Visualização de Dados ────────────────────────────────────────── */}
      {showPreview && (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-surface border border-border rounded-[32px] overflow-hidden shadow-xl shadow-black/5">
            <div className="px-8 py-5 border-b border-border bg-surface2/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 text-primary rounded-lg">
                  <FileText size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider">Visualização de Dados</h3>
                  <p className="text-[0.65rem] text-text-muted">Mostrando {previewData.length} registro(s)</p>
                </div>
              </div>
              <button 
                onClick={() => setShowPreview(false)}
                className="p-2 hover:bg-bg rounded-xl transition-colors text-text-muted"
                title="Fechar visualização"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface2/30 border-b border-border">
                    {previewHeaders.map((header, i) => (
                      <th key={i} className="px-6 py-4 text-[0.7rem] font-bold text-text-muted uppercase tracking-wider">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {previewData.length > 0 ? (
                    previewData.map((row, i) => (
                      <tr key={i} className="hover:bg-surface2/50 transition-colors">
                        {Object.entries(row).filter(([key]) => key !== 'status').map(([key, val], j) => (
                          <td key={j} className="px-6 py-4 text-sm text-text whitespace-nowrap">
                            {key === 'col4' && reportType === 'financial' ? (
                              <StatusBadge status={val as string} />
                            ) : key === 'col5' && reportType === 'properties' ? (
                              <StatusBadge status={val as string} />
                            ) : key === 'col6' && (reportType === 'contracts') ? (
                              <StatusBadge status={val as string} />
                            ) : key === 'col5' && reportType === 'tenants' ? (
                              <StatusBadge status={val as string} />
                            ) : (
                              val
                            )}
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={previewHeaders.length} className="px-6 py-12 text-center text-text-muted italic">
                        Nenhum dado encontrado para os filtros selecionados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
