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
