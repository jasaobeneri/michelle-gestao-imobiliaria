'use client';

import React, { useState, useMemo, useCallback } from 'react';
import {
  Filter,
  FileDown,
  Eye,
  Download,
  DollarSign,
  Home,
  FileText,
  AlertTriangle,
  X,
  Landmark,
  Printer,
} from 'lucide-react';
import { Panel, StatusBadge } from './ui/Shared';
import { Payment, Contract, Tenant, Owner, Property, AppSettings } from '@/lib/types';
import { currentCompetence } from '@/lib/financialUtils';
import { formatCpfCnpj, formatCPF, formatPhone, formatDateBR, escapeHtml } from '@/lib/utils';

type ReportType = 'financial' | 'irpf' | 'properties' | 'contracts' | 'tenants';
type QuickFilter = 'all' | 'expiring' | 'overdue' | 'paid';

export default function ReportsView({
  payments,
  contracts,
  tenants,
  owners,
  properties,
  settings,
}: {
  payments: Payment[];
  contracts: Contract[];
  tenants: Tenant[];
  owners: Owner[];
  properties: Property[];
  settings?: AppSettings;
}) {
  const [reportType, setReportType] = useState<ReportType>('financial');
  const [dateRange, setDateRange] = useState('month');
  const [filterPurpose, setFilterPurpose] = useState<'Todos' | 'Aluguel' | 'Venda'>('Todos');
  const [irpfYear, setIrpfYear] = useState(() => String(new Date().getFullYear()));
  const [irpfOwnerId, setIrpfOwnerId] = useState('Todos');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [activeQuickFilter, setActiveQuickFilter] = useState<QuickFilter>('all');

  const propertyMap = useMemo(() => new Map(properties.map(p => [p.id, p])), [properties]);
  const ownerMap = useMemo(() => new Map(owners.map(o => [o.id, o])), [owners]);
  const tenantMap = useMemo(() => new Map(tenants.map(t => [t.id, t])), [tenants]);
  const contractMap = useMemo(() => new Map(contracts.map(c => [c.id, c])), [contracts]);

  const availableYears = useMemo(() => {
    const years = new Set<string>([
      String(new Date().getFullYear()),
      String(new Date().getFullYear() - 1),
    ]);
    payments.forEach(p => {
      if (p.competence && p.competence.length >= 4) {
        years.add(p.competence.slice(0, 4));
      }
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [payments]);

  // Consolidação Anual para Informe de Rendimentos (IRPF)
  const irpfRows = useMemo(() => {
    return payments
      .filter(p => {
        if (p.status !== 'Pago') return false;
        const year = (p.paymentDate || p.competence || '').slice(0, 4);
        if (year !== irpfYear) return false;
        const contract = contractMap.get(p.contractId);
        const prop = contract ? propertyMap.get(contract.propertyId) : undefined;
        if (!prop) return false;
        if (irpfOwnerId !== 'Todos' && prop.ownerId !== irpfOwnerId) return false;
        return true;
      })
      .map(p => {
        const contract = contractMap.get(p.contractId)!;
        const prop = propertyMap.get(contract.propertyId)!;
        const owner = ownerMap.get(prop.ownerId);
        const tenant = tenantMap.get(contract.tenantId);

        const grossRent = p.value;
        const adminFee = (grossRent * (owner?.commission ?? 10)) / 100;
        let contractFee = 0;
        if (contract.startDate && owner?.contractFee && !tenant?.isFreeFromContractFee) {
          const startComp = contract.startDate.slice(0, 7);
          const compDate = new Date(p.competence + '-01T12:00:00');
          const startDate = new Date(startComp + '-01T12:00:00');
          const diff =
            (compDate.getFullYear() - startDate.getFullYear()) * 12 +
            (compDate.getMonth() - startDate.getMonth());
          const fullFee = (grossRent * owner.contractFee) / 100;
          if (diff === 0) contractFee = owner.splitContractFee ? fullFee / 2 : fullFee;
          else if (diff === 1 && owner.splitContractFee) contractFee = fullFee / 2;
        }
        const totalCommission = adminFee + contractFee;
        const maint = p.maintenanceTotal || 0;
        const netIncome = grossRent - totalCommission - maint;

        return {
          competence: p.competence,
          paymentDate: p.paymentDate,
          ownerName: owner?.name || '-',
          ownerCpfCnpj: formatCpfCnpj(owner?.cpfCnpj),
          tenantName: tenant?.name || '-',
          tenantCpfCnpj: formatCpfCnpj(tenant?.cpf),
          propertyAddress: prop.address,
          grossRent,
          totalCommission,
          maint,
          netIncome,
        };
      })
      .sort((a, b) => a.competence.localeCompare(b.competence));
  }, [payments, irpfYear, irpfOwnerId, contractMap, propertyMap, ownerMap, tenantMap]);

  const irpfTotals = useMemo(() => {
    return irpfRows.reduce(
      (acc, r) => ({
        gross: acc.gross + r.grossRent,
        commission: acc.commission + r.totalCommission,
        maint: acc.maint + r.maint,
        net: acc.net + r.netIncome,
      }),
      { gross: 0, commission: 0, maint: 0, net: 0 }
    );
  }, [irpfRows]);

  const printIrpfStatement = () => {
    const selectedOwner = irpfOwnerId !== 'Todos' ? ownerMap.get(irpfOwnerId) : undefined;
    const rowsHtml = irpfRows
      .map(
        r => `<tr>
          <td>${escapeHtml(r.competence)}</td>
          <td>${escapeHtml(r.ownerName)}<br/><small>${escapeHtml(r.ownerCpfCnpj)}</small></td>
          <td>${escapeHtml(r.tenantName)}<br/><small>${escapeHtml(r.tenantCpfCnpj)}</small></td>
          <td>${escapeHtml(r.propertyAddress)}</td>
          <td style="text-align:right;">R$ ${r.grossRent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
          <td style="text-align:right;">R$ ${r.totalCommission.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
          <td style="text-align:right;"><strong>R$ ${r.netIncome.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
        </tr>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Informe de Rendimentos de Aluguéis - ${escapeHtml(irpfYear)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1e293b; max-width: 900px; margin: 0 auto; padding: 32px; font-size: 12.5px; }
    h1 { margin: 0; font-size: 20px; }
    .box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; margin: 16px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; }
    th { background: #f1f5f9; text-transform: uppercase; font-size: 11px; text-align: left; }
    tfoot td { background: #f8fafc; font-weight: bold; }
    .print-btn { position: fixed; bottom: 24px; right: 24px; background: #1e293b; color: #fff; border: 0; padding: 12px 24px; border-radius: 999px; font-weight: bold; cursor: pointer; }
    @media print { .print-btn { display: none; } }
  </style>
</head>
<body>
  <h1>DEMONSTRATIVO ANUAL DE RENDIMENTOS DE LOCAÇÃO (IRPF ${escapeHtml(irpfYear)})</h1>
  <div style="color:#64748b;margin-top:6px;">Corretora de Imóveis: <strong>${escapeHtml(settings?.name || 'Michelle Machado')}</strong> — <strong style="color:#92400e;background:#fef3c7;padding:2px 10px;border-radius:999px;">CRECI ${escapeHtml(settings?.creci || '')}</strong> ${settings?.cnpj ? `• CPF: <strong>${escapeHtml(formatCPF(settings.cnpj))}</strong>` : ''}</div>
  <div class="box">
    <div><strong>Ano-Calendário:</strong> ${escapeHtml(irpfYear)}</div>
    <div><strong>Beneficiário (Locador):</strong> ${escapeHtml(selectedOwner ? `${selectedOwner.name} (${formatCpfCnpj(selectedOwner.cpfCnpj)})` : 'Todos os Proprietários')}</div>
    <div><strong>Total Bruto de Aluguéis:</strong> R$ ${irpfTotals.gross.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
    <div><strong>Total Taxas Adm. Dedutíveis:</strong> R$ ${irpfTotals.commission.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Comp.</th>
        <th>Locador (CPF/CNPJ)</th>
        <th>Locatário (CPF/CNPJ)</th>
        <th>Imóvel</th>
        <th style="text-align:right;">Bruto</th>
        <th style="text-align:right;">Taxa Adm.</th>
        <th style="text-align:right;">Líquido</th>
      </tr>
    </thead>
    <tbody>${rowsHtml || '<tr><td colspan="7" style="text-align:center;">Sem registros pagos neste ano-calendário</td></tr>'}</tbody>
    <tfoot>
      <tr>
        <td colspan="4">TOTAIS NO ANO-CALENDÁRIO ${escapeHtml(irpfYear)}</td>
        <td style="text-align:right;">R$ ${irpfTotals.gross.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        <td style="text-align:right;">R$ ${irpfTotals.commission.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        <td style="text-align:right;">R$ ${irpfTotals.net.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
      </tr>
    </tfoot>
  </table>
  <button class="print-btn" onclick="window.print()">Imprimir Informe IRPF</button>
</body>
</html>`;

    const win = window.open('', '_blank');
    if (win) {
      win.opener = null;
      win.document.write(html);
      win.document.close();
    }
  };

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

  const filterByDateRange = useCallback(
    (items: Payment[]) => {
      if (dateRange === 'all') return items;
      const now = new Date();
      return items.filter(p => {
        const date = parseSafeDate(p.dueDate);
        if (!date) return true;
        const diffDays = (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);
        if (dateRange === 'week') return Math.abs(diffDays) <= 7;
        if (dateRange === 'month')
          return (
            date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
          );
        if (dateRange === 'quarter') return Math.abs(diffDays) <= 90;
        if (dateRange === 'year') return date.getFullYear() === now.getFullYear();
        return true;
      });
    },
    [dateRange]
  );

  const competence = useMemo(() => currentCompetence(), []);

  const handleGenerateReport = (
    type: ReportType = reportType,
    quickOverride: QuickFilter = activeQuickFilter,
    purposeOverride: 'Todos' | 'Aluguel' | 'Venda' = filterPurpose
  ) => {
    setIsGenerating(true);
    try {
      let csvContent = '';
      const filename = `relatorio-${type}-${new Date().toISOString().slice(0, 10)}.csv`;

      if (type === 'irpf') {
        csvContent = generateCSV(
          [
            'Competência',
            'Data Pagamento',
            'Proprietário (Locador)',
            'CPF/CNPJ Locador',
            'Inquilino (Locatário)',
            'CPF/CNPJ Locatário',
            'Imóvel',
            'Aluguel Bruto (R$)',
            'Taxa Adm. Retida (R$)',
            'Manutenções (R$)',
            'Líquido Recebido (R$)',
          ],
          irpfRows.map(r => [
            r.competence,
            r.paymentDate,
            r.ownerName,
            r.ownerCpfCnpj,
            r.tenantName,
            r.tenantCpfCnpj,
            r.propertyAddress,
            r.grossRent.toFixed(2),
            r.totalCommission.toFixed(2),
            r.maint.toFixed(2),
            r.netIncome.toFixed(2),
          ])
        );
      } else if (type === 'financial') {
        let filtered = quickOverride === 'all' ? filterByDateRange(payments) : payments;

        if (quickOverride === 'overdue') {
          filtered = filtered.filter(p => p.status === 'Atrasado');
        } else if (quickOverride === 'paid') {
          filtered = filtered.filter(p => p.status === 'Pago' && p.competence === competence);
        }

        filtered = filtered.filter(p => {
          const contract = contractMap.get(p.contractId);
          return contract && propertyMap.has(contract.propertyId);
        });
        csvContent = generateCSV(
          [
            'Competência',
            'Inquilino',
            'Imóvel',
            'Valor',
            'Status',
            'Data Pagamento',
            'Valor Pago',
            'Status Repasse',
          ],
          filtered.map(p => {
            const contract = contractMap.get(p.contractId);
            const tenant = contract ? tenantMap.get(contract.tenantId) : undefined;
            const prop = contract ? propertyMap.get(contract.propertyId) : undefined;
            return [
              p.competence,
              tenant?.name,
              prop?.address,
              p.value,
              p.status,
              p.paymentDate,
              p.paidValue,
              p.ownerPaymentStatus,
            ];
          })
        );
      } else if (type === 'properties') {
        const filtered = properties.filter(p => {
          if (purposeOverride === 'Aluguel')
            return p.purpose === 'Aluguel' || p.purpose === 'Aluguel e Venda';
          if (purposeOverride === 'Venda')
            return p.purpose === 'Venda' || p.purpose === 'Aluguel e Venda';
          return true;
        });
        csvContent = generateCSV(
          [
            'Endereço',
            'Número',
            'Bairro',
            'Cidade',
            'Tipo',
            'Finalidade',
            'Status',
            'Valor',
            'Proprietário',
          ],
          filtered.map(p => {
            const owner = ownerMap.get(p.ownerId);
            const value =
              p.purpose === 'Venda' ? p.saleValue : p.adjustedRentValue || p.rentValue;
            return [
              p.address,
              p.houseNumber,
              p.neighborhood,
              p.city,
              p.type,
              p.purpose,
              p.status,
              value,
              owner?.name,
            ];
          })
        );
      } else if (type === 'contracts') {
        let filtered = contracts.filter(c => propertyMap.has(c.propertyId));

        if (quickOverride === 'expiring') {
          const now = Date.now();
          filtered = filtered.filter(c => {
            if ((c.status !== 'Ativo' && c.status !== 'Vencendo') || !c.endDate) return false;
            const end = parseSafeDate(c.endDate);
            if (!end) return false;
            const diff = (end.getTime() - now) / (1000 * 60 * 60 * 24);
            return diff <= 30 && diff >= -1;
          });
        }

        csvContent = generateCSV(
          [
            'Inquilino',
            'Imóvel',
            'Início',
            'Fim',
            'Valor Mensal',
            'Dia Venc.',
            'Índice',
            'Garantia',
            'Status',
          ],
          filtered.map(c => {
            const tenant = tenantMap.get(c.tenantId);
            const property = propertyMap.get(c.propertyId);
            return [
              tenant?.name,
              property?.address,
              formatDateBR(c.startDate),
              formatDateBR(c.endDate),
              c.monthlyValue,
              c.dueDay,
              c.adjustmentIndex,
              c.guaranteeType,
              c.status,
            ];
          })
        );
      } else if (type === 'tenants') {
        csvContent = generateCSV(
          ['Nome', 'CPF/CNPJ', 'Telefone', 'Email', 'Status', 'Imóvel', 'Início Contrato'],
          tenants.map(t => {
            const property = t.propertyId ? propertyMap.get(t.propertyId) : undefined;
            return [
              t.name,
              formatCpfCnpj(t.cpf),
              formatPhone(t.phone),
              t.email,
              t.status,
              property?.address,
              formatDateBR(t.startDate),
            ];
          })
        );
      }

      downloadCSV(csvContent, filename);
    } finally {
      setIsGenerating(false);
    }
  };

  const previewData = useMemo(() => {
    if (reportType === 'irpf') {
      return irpfRows.map(r => ({
        col1: r.competence,
        col2: `${r.ownerName} (${r.ownerCpfCnpj})`,
        col3: `${r.tenantName} (${r.tenantCpfCnpj})`,
        col4: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
          r.grossRent
        ),
        col5: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
          r.totalCommission
        ),
        col6: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
          r.netIncome
        ),
        status: 'Pago',
      }));
    } else if (reportType === 'financial') {
      let filtered = activeQuickFilter === 'all' ? filterByDateRange(payments) : payments;

      if (activeQuickFilter === 'overdue') {
        filtered = filtered.filter(p => p.status === 'Atrasado');
      } else if (activeQuickFilter === 'paid') {
        filtered = filtered.filter(p => p.status === 'Pago' && p.competence === competence);
      }

      return filtered
        .filter(p => {
          const contract = contractMap.get(p.contractId);
          return contract && propertyMap.has(contract.propertyId);
        })
        .map(p => {
          const contract = contractMap.get(p.contractId);
          const tenant = contract ? tenantMap.get(contract.tenantId) : undefined;
          return {
            col1: p.competence,
            col2: tenant?.name || `ID: ${p.contractId.slice(0, 8)}...`,
            col3: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
              p.value
            ),
            col4: p.status,
            col5: formatDateBR(p.paymentDate),
            col6: p.paidValue
              ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                  p.paidValue
                )
              : '-',
            status: p.status,
          };
        });
    } else if (reportType === 'properties') {
      return properties
        .filter(p => {
          if (filterPurpose === 'Aluguel')
            return p.purpose === 'Aluguel' || p.purpose === 'Aluguel e Venda';
          if (filterPurpose === 'Venda')
            return p.purpose === 'Venda' || p.purpose === 'Aluguel e Venda';
          return true;
        })
        .map(p => {
          const owner = ownerMap.get(p.ownerId);
          const value =
            p.purpose === 'Venda' ? p.saleValue : p.adjustedRentValue || p.rentValue;
          return {
            col1: `${p.address}${p.houseNumber ? `, ${p.houseNumber}` : ''}`,
            col2: p.neighborhood,
            col3: p.city,
            col4: p.type,
            col5: p.status,
            col6: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
              value || 0
            ),
            col7: owner?.name || '-',
            status: p.status,
          };
        });
    } else if (reportType === 'contracts') {
      let filtered = contracts.filter(c => propertyMap.has(c.propertyId));

      if (activeQuickFilter === 'expiring') {
        const now = Date.now();
        filtered = filtered.filter(c => {
          if ((c.status !== 'Ativo' && c.status !== 'Vencendo') || !c.endDate) return false;
          const end = parseSafeDate(c.endDate);
          if (!end) return false;
          const diff = (end.getTime() - now) / (1000 * 60 * 60 * 24);
          return diff <= 30 && diff >= -1;
        });
      }

      return filtered.map(c => {
        const tenant = tenantMap.get(c.tenantId);
        const property = propertyMap.get(c.propertyId);
        return {
          col1: tenant?.name || 'N/A',
          col2: property?.address || 'N/A',
          col3: formatDateBR(c.startDate),
          col4: formatDateBR(c.endDate),
          col5: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
            c.monthlyValue
          ),
          col6: c.status,
          status: c.status,
        };
      });
    } else if (reportType === 'tenants') {
      return tenants
        .filter(t => !t.propertyId || propertyMap.has(t.propertyId))
        .map(t => {
          const property = t.propertyId ? propertyMap.get(t.propertyId) : undefined;
          return {
            col1: t.name,
            col2: formatCpfCnpj(t.cpf),
            col3: formatPhone(t.phone),
            col4: t.email || '-',
            col5: t.status,
            col6: property?.address || '-',
            col7: formatDateBR(t.startDate),
            status: t.status,
          };
        });
    }
    return [];
  }, [
    reportType,
    irpfRows,
    filterPurpose,
    filterByDateRange,
    payments,
    properties,
    contracts,
    tenants,
    propertyMap,
    ownerMap,
    tenantMap,
    contractMap,
    activeQuickFilter,
    competence,
  ]);

  const previewHeaders = useMemo(() => {
    if (reportType === 'irpf')
      return ['Comp.', 'Locador', 'Locatário', 'Bruto', 'Taxa Adm.', 'Líquido'];
    if (reportType === 'financial')
      return ['Comp.', 'Inquilino', 'Valor', 'Status', 'Data Pgto', 'Valor Pago'];
    if (reportType === 'properties')
      return [
        'Endereço',
        'Bairro',
        'Cidade',
        'Tipo',
        'Status',
        filterPurpose === 'Venda' ? 'Venda' : 'Aluguel',
        'Proprietário',
      ];
    if (reportType === 'contracts')
      return ['Inquilino', 'Imóvel', 'Início', 'Fim', 'Valor', 'Status'];
    if (reportType === 'tenants')
      return ['Nome', 'CPF/CNPJ', 'Telefone', 'Email', 'Status', 'Imóvel', 'Início'];
    return [];
  }, [reportType, filterPurpose]);

  const reportCards = useMemo(() => {
    const validContractIds = new Set(
      contracts.filter(c => propertyMap.has(c.propertyId)).map(c => c.id)
    );
    const validPayments = payments.filter(pay => validContractIds.has(pay.contractId));

    const paidThisMonth = validPayments.filter(
      p => p.status === 'Pago' && p.competence === competence
    );
    const overduePayments = validPayments.filter(p => p.status === 'Atrasado');
    const expiringContracts = contracts.filter(c => {
      if (!validContractIds.has(c.id)) return false;
      if ((c.status !== 'Ativo' && c.status !== 'Vencendo') || !c.endDate) return false;
      const end = parseSafeDate(c.endDate);
      if (!end) return false;
      const diff = (end.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      return diff <= 30 && diff >= -1;
    });

    return [
      {
        id: 'irpf',
        name: `Informe de Rendimentos (IRPF ${irpfYear})`,
        type: 'Contábil / IR',
        summary: `Aluguéis brutos, taxas retidas e líquidos por CPF/CNPJ`,
        icon: <Landmark size={20} />,
        csvType: 'irpf' as const,
        purpose: 'Todos' as const,
        quick: 'all' as const,
      },
      {
        id: '1',
        name: 'Relatório Financeiro Mensal',
        type: 'Financeiro',
        summary: `${paidThisMonth.length} pagamento(s) recebido(s) este mês`,
        icon: <DollarSign size={20} />,
        csvType: 'financial' as const,
        purpose: 'Todos' as const,
        quick: 'paid' as const,
      },
      {
        id: '3',
        name: 'Contratos a Vencer',
        type: 'Contratos',
        summary: `${expiringContracts.length} contrato(s) vencendo em 30 dias`,
        icon: <FileText size={20} />,
        csvType: 'contracts' as const,
        purpose: 'Todos' as const,
        quick: 'expiring' as const,
      },
      {
        id: '4',
        name: 'Inadimplência Geral',
        type: 'Financeiro',
        summary: `${overduePayments.length} pagamento(s) registrado(s) em atraso`,
        icon: <AlertTriangle size={20} />,
        csvType: 'financial' as const,
        purpose: 'Todos' as const,
        quick: 'overdue' as const,
      },
    ];
  }, [payments, contracts, propertyMap, competence, irpfYear]);

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Relatórios & Informe IRPF</h1>
        <p className="text-sm text-text-muted">
          Análise contábil, informe anual para Imposto de Renda e exportação CSV/PDF
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Panel title="Filtros do Relatório" icon={<Filter size={18} />}>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                Tipo de Relatório
              </label>
              <select
                value={reportType}
                onChange={e => {
                  setReportType(e.target.value as ReportType);
                  setActiveQuickFilter('all');
                }}
                className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
              >
                <option value="financial">Financeiro</option>
                <option value="irpf">Informe de Rendimentos (IRPF)</option>
                <option value="properties">Imóveis</option>
                <option value="contracts">Contratos</option>
                <option value="tenants">Inquilinos</option>
              </select>
            </div>

            {reportType === 'irpf' ? (
              <>
                <div className="space-y-2">
                  <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                    Ano-Calendário
                  </label>
                  <select
                    value={irpfYear}
                    onChange={e => setIrpfYear(e.target.value)}
                    className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
                  >
                    {availableYears.map(y => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                    Proprietário (Locador)
                  </label>
                  <select
                    value={irpfOwnerId}
                    onChange={e => setIrpfOwnerId(e.target.value)}
                    className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
                  >
                    <option value="Todos">Todos os Proprietários</option>
                    {owners.map(o => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={printIrpfStatement}
                  className="w-full py-3 bg-surface2 border border-primary/40 text-primary rounded-xl font-bold text-sm hover:bg-primary hover:text-white transition-all flex items-center justify-center gap-2"
                >
                  <Printer size={18} /> Imprimir Informe IRPF (PDF)
                </button>
              </>
            ) : (
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Período
                </label>
                <select
                  value={dateRange}
                  onChange={e => {
                    setDateRange(e.target.value);
                    setActiveQuickFilter('all');
                  }}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
                >
                  <option value="week">Última Semana</option>
                  <option value="month">Este Mês</option>
                  <option value="quarter">Último Trimestre</option>
                  <option value="year">Este Ano</option>
                  <option value="all">Todos</option>
                </select>
              </div>
            )}

            {reportType === 'properties' && (
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Finalidade
                </label>
                <select
                  value={filterPurpose}
                  onChange={e =>
                    setFilterPurpose(e.target.value as 'Todos' | 'Aluguel' | 'Venda')
                  }
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
                >
                  <option value="Todos">Todas</option>
                  <option value="Aluguel">Aluguel</option>
                  <option value="Venda">Venda</option>
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleGenerateReport()}
              disabled={isGenerating}
              className="w-full py-3 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isGenerating ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <FileDown size={18} />
              )}
              {isGenerating ? 'Gerando...' : 'Exportar CSV'}
            </button>
            <button
              type="button"
              onClick={() => setShowPreview(!showPreview)}
              className="w-full py-3 bg-surface2 border border-border text-text rounded-xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-2"
            >
              <Eye size={18} />
              {showPreview ? 'Ocultar Visualização' : 'Ver Visualização'}
            </button>
          </div>
        </Panel>

        <div className="md:col-span-2 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-text-muted ml-2">
            Relatórios Rápidos
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {reportCards.map(report => (
              <div
                key={report.id}
                className="bg-surface border border-border p-5 rounded-2xl hover:border-primary/30 transition-all group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="p-2.5 bg-primary/10 text-primary rounded-xl group-hover:bg-primary group-hover:text-white transition-all">
                    {report.icon}
                  </div>
                  <span className="text-[0.6rem] font-bold uppercase tracking-widest text-text-muted bg-surface2 px-2 py-1 rounded-md border border-border">
                    {report.type}
                  </span>
                </div>
                <h4 className="text-sm font-bold mb-1">{report.name}</h4>
                <p className="text-[0.7rem] text-text-muted">{report.summary}</p>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReportType(report.csvType);
                      setFilterPurpose(report.purpose);
                      setActiveQuickFilter(report.quick);
                      setShowPreview(true);
                    }}
                    className="flex-1 py-2 bg-surface2 border border-border rounded-lg text-[0.7rem] font-bold hover:border-primary transition-all flex items-center justify-center gap-1.5"
                  >
                    <Eye size={14} /> Ver
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleGenerateReport(report.csvType, report.quick, report.purpose)
                    }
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

      {showPreview && (
        <div className="animate-fade-up">
          <div className="bg-surface border border-border rounded-[32px] overflow-hidden shadow-xl shadow-black/5">
            <div className="px-8 py-5 border-b border-border bg-surface2/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 text-primary rounded-lg">
                  <FileText size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider">
                    Visualização de Dados
                  </h3>
                  <p className="text-[0.65rem] text-text-muted">
                    Mostrando {previewData.length} registro(s)
                    {reportType === 'irpf' &&
                      ` • Líquido Total: R$ ${irpfTotals.net.toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                      })}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="p-2 hover:bg-bg rounded-xl transition-colors text-text-muted"
                title="Fechar visualização"
              >
                <X size={20} />
              </button>
            </div>

            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface2/30 border-b border-border">
                    {previewHeaders.map((header, i) => (
                      <th
                        key={i}
                        className="px-6 py-4 text-[0.7rem] font-bold text-text-muted uppercase tracking-wider"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {previewData.length > 0 ? (
                    previewData.map((row, i) => (
                      <tr key={i} className="hover:bg-surface2/50 transition-colors">
                        {Object.entries(row)
                          .filter(([key]) => key !== 'status')
                          .map(([key, val], j) => (
                            <td
                              key={j}
                              className="px-6 py-4 text-sm text-text whitespace-nowrap"
                            >
                              {key === 'col4' && reportType === 'financial' ? (
                                <StatusBadge status={val as string} />
                              ) : key === 'col5' && reportType === 'properties' ? (
                                <StatusBadge status={val as string} />
                              ) : key === 'col6' && reportType === 'contracts' ? (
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
                      <td
                        colSpan={previewHeaders.length}
                        className="px-6 py-12 text-center text-text-muted italic"
                      >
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
