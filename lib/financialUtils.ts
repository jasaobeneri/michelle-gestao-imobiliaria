// ─── lib/financialUtils.ts ─────────────────────────────────────────────────
// Funções de cálculo financeiro centralizadas.
// Antes estavam duplicadas em FinancialView.tsx e TenantsView.tsx com lógicas
// ligeiramente diferentes, podendo divergir silenciosamente.
// ──────────────────────────────────────────────────────────────────────────

import { Owner, Property, Tenant } from './types';

/**
 * Calcula aluguel proporcional ao número de dias restantes no mês de entrada.
 */
export function calculateProportionalRent(rent: number, startDate: string): number {
  const date = new Date(startDate + 'T12:00:00');
  const day = date.getDate();
  const month = date.getMonth() + 1;
  const year = date.getFullYear();
  const daysInMonth = new Date(year, month, 0).getDate();
  const remainingDays = daysInMonth - day + 1;
  return (rent / daysInMonth) * remainingDays;
}

export interface FinancialSummary {
  property: Property;
  owner: Owner | undefined;
  rent: number;
  propRent: number;
  monthlyAdminFee: number;
  contractFeeTotal: number;
  firstMonthAgency: number;
  firstMonthOwner: number;
  secondMonthAgency: number;
  secondMonthOwner: number;
}

/**
 * Calcula a distribuição financeira de um inquilino ativo:
 * - Aluguel proporcional do 1º mês
 * - Taxa de administração mensal
 * - Taxa de contrato (cobrada do 1º mês, saldo no 2º se necessário)
 * - Repasse líquido ao proprietário em cada mês
 */
export function calculateFinancials(
  tenant: Tenant,
  properties: Property[],
  owners: Owner[]
): FinancialSummary | null {
  const property = properties.find(p => p.id === tenant.propertyId);
  if (!property) return null;

  const owner = owners.find(o => o.id === property.ownerId);
  const rent = property.rentValue;

  const adminFeeRate = (owner?.commission ?? 10) / 100;
  const monthlyAdminFee = rent * adminFeeRate;
  const isOwnerExemptFromContractFee = Boolean(owner?.isFreeFromContractFee);
  const contractFeeTotal = isOwnerExemptFromContractFee
    ? 0
    : owner?.contractFee
    ? rent * (owner.contractFee / 100)
    : 0;
  const propRent = tenant.startDate
    ? calculateProportionalRent(rent, tenant.startDate)
    : rent;

  let firstMonthAgency = 0;
  let firstMonthOwner = 0;
  let secondMonthAgency = monthlyAdminFee;
  let secondMonthOwner = rent - monthlyAdminFee;

  const totalFeesFirstMonth = monthlyAdminFee + contractFeeTotal;

  if (propRent >= totalFeesFirstMonth) {
    firstMonthAgency = totalFeesFirstMonth;
    firstMonthOwner = propRent - totalFeesFirstMonth;
  } else {
    firstMonthAgency = propRent;
    firstMonthOwner = 0;
    const remainingFee = totalFeesFirstMonth - propRent;
    secondMonthAgency += remainingFee;
    secondMonthOwner -= remainingFee;
  }

  return {
    property,
    owner,
    rent,
    propRent,
    monthlyAdminFee,
    contractFeeTotal,
    firstMonthAgency,
    firstMonthOwner,
    secondMonthAgency,
    secondMonthOwner,
  };
}

/**
 * Retorna a competência no formato estável 'YYYY-MM' (ex: '2026-03').
 * Evita variações de toLocaleDateString() entre ambientes.
 */
export function currentCompetence(): string {
  return new Date().toISOString().slice(0, 7);
}
