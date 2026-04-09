'use client';

import React, { useMemo } from 'react';
import { BarChart as ReBarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart as RePieChart, Pie, Cell } from 'recharts';
import { Wallet, Home, CalendarClock, AlertCircle, Plus, BarChart3, PieChart } from 'lucide-react';
import { Owner, Tenant, Property, Contract, Payment } from '@/lib/types';
import { StatCard, Panel } from './ui/Shared';

export default function DashboardView({
  owners, tenants, properties, contracts, payments, onNewOwner, onNewTenant,
}: {
  owners: Owner[]; tenants: Tenant[]; properties: Property[]; contracts: Contract[]; payments: Payment[];
  onNewOwner: () => void; onNewTenant: () => void;
}) {
  const totalImoveis = properties.length;
  const imoveisAlugados = properties.filter(p => p.status === 'Alugado' && (p.purpose === 'Aluguel' || p.purpose === 'Aluguel e Venda')).length;
  
  // Disponíveis por finalidade
  const disponiveisAluguel = properties.filter(p => p.status === 'Disponível' && (p.purpose === 'Aluguel' || p.purpose === 'Aluguel e Venda')).length;
  const disponiveisVenda = properties.filter(p => p.status === 'Disponível' && (p.purpose === 'Venda' || p.purpose === 'Aluguel e Venda')).length;
  
  const vgvPotencialTotal = properties.filter(p => p.status === 'Disponível' && (p.purpose === 'Venda' || p.purpose === 'Aluguel e Venda')).reduce((sum, p) => sum + (p.saleValue || 0), 0);
  const vgvComissaoPrevista = vgvPotencialTotal * 0.06;
  const activeContracts = contracts.filter(c => c.status === 'Ativo' && properties.some(p => p.id === c.propertyId));
  const contratosAtivos = activeContracts.length;
  const receitaMensal = activeContracts.reduce((sum, c) => {
    const property = properties.find(p => p.id === c.propertyId);
    const owner = property ? owners.find(o => o.id === property.ownerId) : null;
    
    // Aluguel base para comissão (prioriza reajustado se existir)
    const rent = property?.adjustedRentValue || property?.rentValue || c.monthlyValue;
    const adminFeeRate = (owner?.commission || 10) / 100;
    const monthlyAdminFee = rent * adminFeeRate;

    // Taxa de contrato aproximada para exibição de projeção (primeiro mês)
    let contractFee = 0;
    const currentMonth = new Date().toISOString().slice(0, 7);
    if (c.startDate && c.startDate.slice(0, 7) === currentMonth && owner?.contractFee) {
       const totalFee = (rent * owner.contractFee) / 100;
       contractFee = owner.splitContractFee ? totalFee / 2 : totalFee;
    }

    return sum + monthlyAdminFee + contractFee;
  }, 0);
  const pagamentosAtrasados = payments.filter(p => p.status === 'Atrasado');
  const valorInadimplencia = pagamentosAtrasados.reduce((sum, p) => sum + p.value, 0);

  // BUG FIX: gráfico com dados reais agrupados por competência (não mais * 0.8 / 0.9)
  const chartData = useMemo(() => {
    const grouped: Record<string, number> = {};
    payments
      .filter(p => p.status === 'Pago') // Foco em quem efetivamente PAGOU
      .forEach(p => {
        const contract = contracts.find(c => c.id === p.contractId);
        if (!contract) return;
        const property = properties.find(prop => prop.id === contract.propertyId);
        if (!property) return;
        const owner = owners.find(o => o.id === property.ownerId);
        
        // Receita Real = Comissão Adm + Taxa de Contrato
        const rentBase = p.value; // Valor do aluguel na competência
        const adminFee = (rentBase * (owner?.commission || 10)) / 100;
        
        let contractFee = 0;
        if (contract.startDate && owner?.contractFee) {
          const startComp = contract.startDate.slice(0, 7); // Mês de início
          const compDate = new Date(p.competence + '-01T12:00:00');
          const startDate = new Date(startComp + '-01T12:00:00');
          const diffMonths = (compDate.getFullYear() - startDate.getFullYear()) * 12 + (compDate.getMonth() - startDate.getMonth());
          const totalContractFee = (rentBase * owner.contractFee) / 100;
          const isSplit = owner.splitContractFee === true;

          if (diffMonths === 0) { // 1º Mês
            contractFee = isSplit ? totalContractFee / 2 : totalContractFee;
          } else if (diffMonths === 1 && isSplit) { // 2º Mês (se parcelado)
            contractFee = totalContractFee / 2;
          }
        }

        const agencyEarning = adminFee + contractFee;
        const key = p.competence || p.dueDate?.slice(0, 7) || 'N/A';
        grouped[key] = (grouped[key] ?? 0) + agencyEarning;
      });
      
    return Object.entries(grouped)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([key, value]) => ({ name: key.slice(5) + '/' + key.slice(2, 4), value: Math.round(value) }));
  }, [payments, contracts, properties, owners]);

  const pieData = [
    { name: 'Em Locação', value: imoveisAlugados },
    { name: 'Disp. Aluguel', value: disponiveisAluguel },
    { name: 'Disp. Venda', value: disponiveisVenda },
    { name: 'Inadimplentes', value: pagamentosAtrasados.length },
  ].filter(d => d.value > 0);

  const COLORS = ['#34D399', '#C8A96E', '#FBBF24', '#FF5757'];

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-text-muted">Visão geral da carteira imobiliária</p>
        </div>
        <div className="flex gap-2">
          <button onClick={onNewOwner} className="flex items-center gap-2 px-4 py-2 bg-surface/80 backdrop-blur-sm border border-border/50 text-text rounded-xl font-bold text-sm hover:border-primary/50 hover:shadow-md hover:shadow-primary/5 hover:-translate-y-[1px] transition-all duration-300">
            <Plus size={18} /> Novo Proprietário
          </button>
          <button onClick={onNewTenant} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-95 shadow-md shadow-primary/20 hover:shadow-primary/40 hover:-translate-y-[1px] transition-all duration-300">
            <Plus size={18} /> Novo Inquilino
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Receita Mensal Aluguel" value={`R$ ${receitaMensal.toLocaleString('pt-BR')}`} sub={`${contratosAtivos} contratos ativos`} icon={<Wallet size={22} />} color="gold" />
        <StatCard label="Comissão Prevista (Venda)" value={`R$ ${(vgvComissaoPrevista / 1000).toFixed(0)}k`} sub="6% sobre VGV ativo" icon={<Home size={22} />} color="green" />
        <StatCard label="Disp. para Aluguel" value={disponiveisAluguel.toString()} sub="foco na ocupação" icon={<CalendarClock size={22} />} color="red" />
        <StatCard label="Inadimplência Aluguel" value={`R$ ${valorInadimplencia.toLocaleString('pt-BR')}`} sub={`${pagamentosAtrasados.length} em atraso`} icon={<AlertCircle size={22} />} color="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel title="Receita por Mês (dados reais)" icon={<BarChart3 size={20} />}>
          {chartData.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-text-muted text-sm">Nenhum pagamento registrado ainda</div>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ReBarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 11 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#1A1F2B', border: '1px solid #1F2537', borderRadius: '8px' }} itemStyle={{ color: '#EEF0F5' }} />
                  <Bar dataKey="value" fill="#C8A96E" radius={[4, 4, 0, 0]} />
                </ReBarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="Carteira de Locação" icon={<PieChart size={20} />}>
          {imoveisAlugados + disponiveisAluguel === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-text-muted text-sm">Sem dados de locação</div>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie data={[
                    { name: 'Alugados', value: imoveisAlugados },
                    { name: 'Disponíveis', value: disponiveisAluguel }
                  ]} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    <Cell fill="#34D399" />
                    <Cell fill="#C8A96E" />
                  </Pie>
                  <Tooltip />
                </RePieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-4 mt-2">
                <div className="flex items-center gap-2 text-[0.65rem] font-bold"><div className="w-2 h-2 rounded-full bg-[#34D399]" /> Alugados</div>
                <div className="flex items-center gap-2 text-[0.65rem] font-bold"><div className="w-2 h-2 rounded-full bg-[#C8A96E]" /> Disponíveis</div>
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Carteira de Vendas" icon={<PieChart size={20} />}>
          {disponiveisVenda === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-text-muted text-sm">Sem imóveis p/ venda</div>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie data={[
                    { name: 'Exclusivo Venda', value: properties.filter(p => p.status === 'Disponível' && p.purpose === 'Venda').length },
                    { name: 'Aluguel e Venda', value: properties.filter(p => p.status === 'Disponível' && p.purpose === 'Aluguel e Venda').length }
                  ]} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    <Cell fill="#FBBF24" />
                    <Cell fill="#C8A96E" />
                  </Pie>
                  <Tooltip />
                </RePieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-4 mt-2">
                <div className="flex items-center gap-2 text-[0.65rem] font-bold"><div className="w-2 h-2 rounded-full bg-[#FBBF24]" /> Exclusivo Venda</div>
                <div className="flex items-center gap-2 text-[0.65rem] font-bold"><div className="w-2 h-2 rounded-full bg-[#C8A96E]" /> Aluguel e Venda</div>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
