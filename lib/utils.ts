import React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formata um CPF: 000.000.000-00
 */
export function formatCPF(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

/**
 * Formata um CNPJ: 00.000.000/0000-00
 */
export function formatCNPJ(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 14);
  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

/**
 * Detecta automaticamente se o valor é CPF ou CNPJ e formata.
 */
export function formatCpfCnpj(value: string | undefined | null): string {
  if (!value) return '';
  const digits = value.replace(/\D/g, '');
  if (digits.length === 0) return '';
  if (digits.length <= 11) return formatCPF(digits);
  return formatCNPJ(digits);
}

/**
 * Máscara para uso em onChange de inputs de CPF/CNPJ.
 */
export function maskCpfCnpj(e: React.ChangeEvent<HTMLInputElement>): void {
  e.target.value = formatCpfCnpj(e.target.value);
}

/**
 * Máscara para uso em onChange de inputs somente CPF.
 */
export function maskCpf(e: React.ChangeEvent<HTMLInputElement>): void {
  e.target.value = formatCPF(e.target.value);
}

/**
 * Formata um telefone: (00) 00000-0000 ou (00) 0000-0000
 */
export function formatPhone(value: string | undefined | null): string {
  if (!value) return '';
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * Máscara para uso em onChange de inputs de telefone.
 */
export function maskPhone(e: React.ChangeEvent<HTMLInputElement>): void {
  e.target.value = formatPhone(e.target.value);
}

/**
 * Normaliza telefone brasileiro para links wa.me (ex: 5553991651608).
 */
export function formatWhatsAppNumber(phone: string | undefined | null, fallback = '5553991651608'): string {
  if (!phone) return fallback;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10) return fallback;
  return digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`;
}

/**
 * Escapa caracteres HTML para evitar injeção de código (XSS) em documentos gerados.
 */
export function escapeHtml(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formata string de data ISO (YYYY-MM-DD) ou BR (DD/MM/YYYY) com segurança para pt-BR.
 */
export function formatDateBR(dateStr: string | undefined | null): string {
  if (!dateStr) return '-';
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateStr)) return dateStr;
  const clean = dateStr.slice(0, 10);
  const d = new Date(`${clean}T12:00:00`);
  return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('pt-BR');
}

/**
 * Gera um identificador curto temporário para novos registros antes da persistência no banco.
 */
export function createTempId(prefix = ''): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 8)
      : Date.now().toString(36).slice(-6);
  return prefix ? `${prefix}${raw.toUpperCase()}` : raw;
}

/**
 * Extrai código de carteira do campo observações (ex: "[Código 010.01]") quando presente.
 */
export function extractPortfolioCode(observations?: string | null): string {
  if (!observations) return '';
  const match = observations.match(/\[Código\s+([^\]]+)\]/i);
  return match?.[1]?.trim() || '';
}

/**
 * Compara códigos alfanuméricos de forma natural (ex: "001.01" < "002.01" < "010.01"),
 * mantendo registros sem código sempre ao final da listagem.
 */
export function compareCodes(
  codeA: string | undefined | null,
  codeB: string | undefined | null,
  direction: 'asc' | 'desc' = 'asc'
): number {
  const a = (codeA || '').trim();
  const b = (codeB || '').trim();
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const cmp = a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' });
  return direction === 'asc' ? cmp : -cmp;
}

/**
 * Monta linha resumida com Nome do Condomínio, Bloco e Complemento do imóvel quando informados.
 */
export function formatPropertyExtraDetails(property: {
  condoName?: string | null;
  block?: string | null;
  complement?: string | null;
}): string {
  const parts: string[] = [];
  const condo = property.condoName?.trim();
  const block = property.block?.trim();
  const comp = property.complement?.trim();

  if (condo) parts.push(condo);
  if (block) {
    parts.push(/^(bloco|bl\.?|torre)\b/i.test(block) ? block : `Bloco ${block}`);
  }
  if (comp) parts.push(comp);
  return parts.join(' · ');
}

/**
 * Normaliza o código base do proprietário para 3 dígitos (ex: "026.01" -> "026", "3" -> "003").
 */
export function normalizeOwnerBaseCode(rawCode?: string | null): string {
  if (!rawCode) return '';
  const base = rawCode.trim().split('.')[0].trim();
  if (!base) return '';
  if (/^\d+$/.test(base)) {
    return base.padStart(3, '0');
  }
  return base;
}

/**
 * Sugere o próximo código livre de 3 dígitos para um novo proprietário (ex: "048").
 */
export function getNextOwnerCode(owners: { code?: string | null }[]): string {
  let maxNum = 0;
  for (const o of owners) {
    const base = normalizeOwnerBaseCode(o.code);
    if (/^\d+$/.test(base)) {
      const n = parseInt(base, 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return String(maxNum + 1).padStart(3, '0');
}

export const DEFAULT_BROKER_PIX_KEY = '922.419.050-20';

/**
 * Calcula o domingo de Páscoa para um dado ano (algoritmo de Meeus/Jones/Butcher).
 */
function getEasterMonthDay(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

/**
 * Retorna conjunto de feriados (formato 'YYYY-MM-DD') para o ano informado:
 * feriados nacionais fixos, móveis (Carnaval seg/ter, Sexta-feira Santa, Corpus Christi)
 * e feriados estaduais/municipais de Rio Grande - RS (02/02, 29/06, 20/09).
 */
export function getHolidaysForYear(year: number): Set<string> {
  const pad = (n: number) => String(n).padStart(2, '0');
  const fixed = [
    `${year}-01-01`, // Confraternização Universal
    `${year}-02-02`, // Nossa Senhora dos Navegantes (Rio Grande/RS)
    `${year}-04-21`, // Tiradentes
    `${year}-05-01`, // Dia do Trabalho
    `${year}-06-29`, // São Pedro (Rio Grande/RS)
    `${year}-09-07`, // Independência do Brasil
    `${year}-09-20`, // Revolução Farroupilha (RS)
    `${year}-10-12`, // Nossa Senhora Aparecida
    `${year}-11-02`, // Finados
    `${year}-11-15`, // Proclamação da República
    `${year}-11-20`, // Consciência Negra
    `${year}-12-25`, // Natal
  ];

  const holidays = new Set<string>(fixed);
  const easter = getEasterMonthDay(year);
  const easterUtc = Date.UTC(year, easter.month - 1, easter.day);
  const movableOffsets = [-48, -47, -2, 60]; // Seg/Ter Carnaval, Sexta-feira Santa, Corpus Christi

  for (const offset of movableOffsets) {
    const dt = new Date(easterUtc + offset * 86400000);
    holidays.add(
      `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
    );
  }

  return holidays;
}

/**
 * Calcula o N-ésimo dia útil de um mês (padrão: 5º dia útil),
 * desconsiderando sábados, domingos e feriados.
 * Exemplo: Janeiro de 2027 -> '2027-01-08' (01/01 feriado, 02 sáb, 03 dom, 04..08 = 5º dia útil).
 */
export function getFifthBusinessDay(year: number, month1To12: number, nth = 5): string {
  const holidays = getHolidaysForYear(year);
  const daysInMonth = new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  let businessCount = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const dt = new Date(Date.UTC(year, month1To12 - 1, day));
    const dow = dt.getUTCDay(); // 0 = Domingo, 6 = Sábado
    if (dow === 0 || dow === 6) continue;
    const iso = `${year}-${pad(month1To12)}-${pad(day)}`;
    if (holidays.has(iso)) continue;
    businessCount++;
    if (businessCount === nth) {
      return iso;
    }
  }

  return `${year}-${pad(month1To12)}-${pad(Math.min(10, daysInMonth))}`;
}

/**
 * Retorna a data de vencimento padrão (5º dia útil do mês subsequente) para uma competência 'YYYY-MM'.
 * Exemplo: competência '2026-12' -> vencimento em janeiro/2027 -> '2027-01-08'.
 */
export function getTenantDueDateForCompetence(comp: string): string {
  const [year, month] = comp.split('-').map(Number);
  if (!year || !month) {
    const now = new Date();
    return getFifthBusinessDay(now.getFullYear(), now.getMonth() + 1);
  }
  let nextMonth = month + 1;
  let nextYear = year;
  if (nextMonth > 12) {
    nextMonth = 1;
    nextYear += 1;
  }
  return getFifthBusinessDay(nextYear, nextMonth);
}

/**
 * Gera o próximo código interno do imóvel para o proprietário selecionado (ex: "026.01", "026.02").
 */
export function generatePropertyCodeForOwner(
  ownerCode: string | undefined | null,
  ownerProperties: { id?: string; code?: string | null }[],
  excludePropertyId?: string
): string {
  const base = normalizeOwnerBaseCode(ownerCode);
  if (!base) return '';

  const usedSuffixes = new Set<number>();
  for (const p of ownerProperties) {
    if (excludePropertyId && p.id === excludePropertyId) continue;
    const c = (p.code || '').trim();
    if (c.startsWith(`${base}.`)) {
      const suffixPart = c.slice(base.length + 1);
      if (/^\d+$/.test(suffixPart)) {
        usedSuffixes.add(parseInt(suffixPart, 10));
      }
    }
  }

  let seq = 1;
  while (usedSuffixes.has(seq)) {
    seq++;
  }
  // Caso os imóveis existentes ainda não tenham código no formato base.NN, considera a quantidade existente + 1
  if (usedSuffixes.size === 0) {
    const countOthers = ownerProperties.filter(
      p => !excludePropertyId || p.id !== excludePropertyId
    ).length;
    seq = countOthers + 1;
  }

  return `${base}.${String(seq).padStart(2, '0')}`;
}
