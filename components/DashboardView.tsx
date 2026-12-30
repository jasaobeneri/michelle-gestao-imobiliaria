'use client';

import React, { useMemo } from 'react';
import {
  BarChart as ReBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RePieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Wallet,
  Home,
  CalendarClock,
  AlertCircle,
  Plus,
  BarChart3,
  PieChart,
  UploadCloud,
} from 'lucide-react';
import { Owner, Tenant, Property, Contract, Payment } from '@/lib/types';
import { StatCard, Panel } from './ui/Shared';
import { getFifthBusinessDay } from '@/lib/utils';

export default function DashboardView({
  owners,
  tenants,
  properties,
  contracts,
  payments,
  onNewOwner,
  onNewTenant,
  onImportPortfolio,
  isImportingPortfolio = false,
}: {
  owners: Owner[];
  tenants: Tenant[];
  properties: Property[];
  contracts: Contract[];
  payments: Payment[];
  onNewOwner: () => void;
  onNewTenant: () => void;
  onImportPortfolio?: () => Promise<void> | void;
  isImportingPortfolio?: boolean;
}) {
  const propertyMap = useMemo(() => new Map(properties.map(p => [p.id, p])), [properties]);
  const ownerMap = useMemo(() => new Map(owners.map(o => [o.id, o])), [owners]);
  const contractMap = useMemo(() => new Map(contracts.map(c => [c.id, c])), [contracts]);

  const stats = useMemo(() => {
    let imoveisAlugados = 0;
    let disponiveisAluguel = 0;
    let disponiveisVenda = 0;
    let exclusivoVenda = 0;
    let aluguelEVenda = 0;
    let vgvPotencialTotal = 0;

    for (const p of properties) {
      const isRentPurpose = p.purpose === 'Aluguel' || p.purpose === 'Aluguel e Venda';
      const isSalePurpose = p.purpose === 'Venda' || p.purpose === 'Aluguel e Venda';

      if (p.status === 'Alugado' && isRentPurpose) {
        imoveisAlugados++;
      }
      if (p.status === 'Disponível') {
        if (isRentPurpose) disponiveisAluguel++;
        if (isSalePurpose) {
          disponiveisVenda++;
          vgvPotencialTotal += p.saleValue || 0;
          if (p.purpose === 'Venda') exclusivoVenda++;
          else if (p.purpose === 'Aluguel e Venda') aluguelEVenda++;
        }
      }
    }

    const vgvComissaoPrevista = vgvPotencialTotal * 0.06;
    const currentMonth = new Date().toISOString().slice(0, 7);
    const activeContracts = contracts.filter(
      c => c.status === 'Ativo' && propertyMap.has(c.propertyId)
    );

    const receitaMensal = activeContracts.reduce((sum, c) => {
      const property = propertyMap.get(c.propertyId);
      const owner = property ? ownerMap.get(property.ownerId) : undefined;

      const rent = property?.adjustedRentValue || property?.rentValue || c.monthlyValue;
      const adminFeeRate = (owner?.commission ?? 10) / 100;
      const monthlyAdminFee = rent * adminFeeRate;

      let contractFee = 0;
      if (
        c.startDate &&
        c.startDate.slice(0, 7) === currentMonth &&
        owner?.contractFee &&
        !owner?.isFreeFromContractFee
      ) {
        const totalFee = (rent * owner.contractFee) / 100;
        contractFee = owner.splitContractFee ? totalFee / 2 : totalFee;
      }

      return sum + monthlyAdminFee + contractFee;
    }, 0);

    const pagamentosAtrasados = payments.filter(p => p.status === 'Atrasado');
    const overdueContractIds = new Set(
      pagamentosAtrasados.map(p => `${p.contractId}:${p.competence}`)
    );

    // Soma também contratos ativos cujo vencimento do mês atual já passou sem pagamento registrado
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const prevMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const dueCompetence = `${prevMonthDate.getFullYear()}-${String(
      prevMonthDate.getMonth() + 1
    ).padStart(2, '0')}`;
    const fifthBusinessDueStr = getFifthBusinessDay(
      today.getFullYear(),
      today.getMonth() + 1
    );

    let autoOverdueCount = 0;
    let autoOverdueValue = 0;
    for (const c of activeContracts) {
      if (c.startDate.slice(0, 7) > dueCompetence) continue;
      const existingCompPayment = payments.find(
        p => p.contractId === c.id && p.competence === dueCompetence
      );
      const dueStr =
        existingCompPayment?.boletoDetails?.tenantCharge?.dueDate ||
        existingCompPayment?.dueDate ||
        fifthBusinessDueStr;
      if (todayStr > dueStr && !overdueContractIds.has(`${c.id}:${dueCompetence}`)) {
        const hasPaid = payments.some(
          p =>
            p.contractId === c.id &&
            p.competence === dueCompetence &&
            (p.status === 'Pago' || p.status === 'Cancelado')
        );
        if (!hasPaid) {
          const prop = propertyMap.get(c.propertyId);
          autoOverdueCount++;
          autoOverdueValue += prop?.adjustedRentValue || prop?.rentValue || c.monthlyValue;
        }
      }
    }

    const valorInadimplencia =
      pagamentosAtrasados.reduce((sum, p) => sum + p.value, 0) + autoOverdueValue;

    return {
      imoveisAlugados,
      disponiveisAluguel,
      disponiveisVenda,
      exclusivoVenda,
      aluguelEVenda,
      vgvComissaoPrevista,
      contratosAtivos: activeContracts.length,
      receitaMensal,
      atrasadosCount: pagamentosAtrasados.length + autoOverdueCount,
      valorInadimplencia,
    };
  }, [properties, contracts, payments, propertyMap, ownerMap]);

  const chartData = useMemo(() => {
    const grouped: Record<string, number> = {};
    for (const p of payments) {
      if (p.status !== 'Pago') continue;
      const contract = contractMap.get(p.contractId);
      if (!contract) continue;
      const property = propertyMap.get(contract.propertyId);
      if (!property) continue;
      const owner = ownerMap.get(property.ownerId);

      const rentBase = p.value;
      const adminFee = (rentBase * (owner?.commission ?? 10)) / 100;

      let contractFee = 0;
      if (contract.startDate && owner?.contractFee && !owner?.isFreeFromContractFee) {
        const startComp = contract.startDate.slice(0, 7);
        const compDate = new Date(p.competence + '-01T12:00:00');
        const startDate = new Date(startComp + '-01T12:00:00');
        const diffMonths =
          (compDate.getFullYear() - startDate.getFullYear()) * 12 +
          (compDate.getMonth() - startDate.getMonth());
        const totalContractFee = (rentBase * owner.contractFee) / 100;
        const isSplit = owner.splitContractFee === true;

        if (diffMonths === 0) {
          contractFee = isSplit ? totalContractFee / 2 : totalContractFee;
        } else if (diffMonths === 1 && isSplit) {
          contractFee = totalContractFee / 2;
        }
      }

      const agencyEarning = adminFee + contractFee;
      const key = p.competence || p.dueDate?.slice(0, 7) || 'N/A';
      grouped[key] = (grouped[key] ?? 0) + agencyEarning;
    }

    return Object.entries(grouped)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([key, value]) => ({
        name: key.slice(5) + '/' + key.slice(2, 4),
        value: Math.round(value),
      }));
  }, [payments, contractMap, propertyMap, ownerMap]);

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-text-muted">Visão geral da carteira — Corretora de Imóveis</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onNewOwner}
            className="flex items-center gap-2 px-4 py-2 bg-surface/80 backdrop-blur-sm border border-border/50 text-text rounded-xl font-bold text-sm hover:border-primary/50 hover:shadow-md hover:shadow-primary/5 hover:-translate-y-[1px] transition-all duration-300"
          >
            <Plus size={18} /> Novo Proprietário
          </button>
          <button
            type="button"
            onClick={onNewTenant}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-95 shadow-md shadow-primary/20 hover:shadow-primary/40 hover:-translate-y-[1px] transition-all duration-300"
          >
            <Plus size={18} /> Novo Inquilino
          </button>
        </div>
      </div>

      {onImportPortfolio && properties.length < 43 && (
        <div className="p-5 bg-primary/10 border border-primary/35 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-bold text-text flex items-center gap-2">
              <UploadCloud size={18} className="text-primary shrink-0" />
              Carteira da Planilha Pronta para Importação
            </div>
            <p className="text-xs text-text-soft leading-relaxed">
              Importe com 1 clique os <strong>33 proprietários</strong>, <strong>43 imóveis</strong>{' '}
              (38 alugados + 5 disponíveis), <strong>38 inquilinos</strong> e{' '}
              <strong>38 contratos</strong> da relação de imóveis (sem duplicar cadastros existentes).
            </p>
          </div>
          <button
            type="button"
            disabled={isImportingPortfolio}
            onClick={onImportPortfolio}
            className="px-5 py-3 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-xs sm:text-sm hover:opacity-95 transition-all flex items-center justify-center gap-2 shrink-0 disabled:opacity-60"
          >
            <UploadCloud size={16} />
            {isImportingPortfolio ? 'Importando carteira...' : 'Importar Carteira (43 Imóveis)'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Receita Mensal Aluguel"
          value={`R$ ${stats.receitaMensal.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`}
          sub={`${stats.contratosAtivos} contratos ativos`}
          icon={<Wallet size={22} />}
          color="gold"
        />
        <StatCard
          label="Comissão Prevista (Venda)"
          value={`R$ ${(stats.vgvComissaoPrevista / 1000).toFixed(0)}k`}
          sub="6% sobre VGV ativo"
          icon={<Home size={22} />}
          color="green"
        />
        <StatCard
          label="Disp. para Aluguel"
          value={stats.disponiveisAluguel.toString()}
          sub="foco na ocupação"
          icon={<CalendarClock size={22} />}
          color="red"
        />
        <StatCard
          label="Inadimplência Aluguel"
          value={`R$ ${stats.valorInadimplencia.toLocaleString('pt-BR')}`}
          sub={`${stats.atrasadosCount} em atraso`}
          icon={<AlertCircle size={22} />}
          color="blue"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel title="Receita por Mês (dados reais)" icon={<BarChart3 size={20} />}>
          {chartData.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-text-muted text-sm">
              Nenhum pagamento registrado ainda
            </div>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ReBarChart data={chartData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255,255,255,0.05)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#6B7280', fontSize: 11 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#6B7280', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1A1F2B',
                      border: '1px solid #1F2537',
                      borderRadius: '8px',
                    }}
                    itemStyle={{ color: '#EEF0F5' }}
                  />
                  <Bar dataKey="value" fill="#C8A96E" radius={[4, 4, 0, 0]} />
                </ReBarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="Carteira de Locação" icon={<PieChart size={20} />}>
          {stats.imoveisAlugados + stats.disponiveisAluguel === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-text-muted text-sm">
              Sem dados de locação
            </div>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie
                    data={[
                      { name: 'Alugados', value: stats.imoveisAlugados },
                      { name: 'Disponíveis', value: stats.disponiveisAluguel },
                    ]}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    <Cell fill="#34D399" />
                    <Cell fill="#C8A96E" />
                  </Pie>
                  <Tooltip />
                </RePieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-4 mt-2">
                <div className="flex items-center gap-2 text-[0.65rem] font-bold">
                  <div className="w-2 h-2 rounded-full bg-[#34D399]" /> Alugados
                </div>
                <div className="flex items-center gap-2 text-[0.65rem] font-bold">
                  <div className="w-2 h-2 rounded-full bg-[#C8A96E]" /> Disponíveis
                </div>
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Carteira de Vendas" icon={<PieChart size={20} />}>
          {stats.disponiveisVenda === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-text-muted text-sm">
              Sem imóveis p/ venda
            </div>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie
                    data={[
                      { name: 'Exclusivo Venda', value: stats.exclusivoVenda },
                      { name: 'Aluguel e Venda', value: stats.aluguelEVenda },
                    ]}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    <Cell fill="#FBBF24" />
                    <Cell fill="#C8A96E" />
                  </Pie>
                  <Tooltip />
                </RePieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-4 mt-2">
                <div className="flex items-center gap-2 text-[0.65rem] font-bold">
                  <div className="w-2 h-2 rounded-full bg-[#FBBF24]" /> Exclusivo Venda
                </div>
                <div className="flex items-center gap-2 text-[0.65rem] font-bold">
                  <div className="w-2 h-2 rounded-full bg-[#C8A96E]" /> Aluguel e Venda
                </div>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
