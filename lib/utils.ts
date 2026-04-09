import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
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
 * CPF: até 11 dígitos → 000.000.000-00
 * CNPJ: mais de 11 dígitos → 00.000.000/0000-00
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
 * Aplica a formatação enquanto o usuário digita.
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
    // Fixo: (00) 0000-0000
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  // Celular: (00) 00000-0000
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * Máscara para uso em onChange de inputs de telefone.
 */
export function maskPhone(e: React.ChangeEvent<HTMLInputElement>): void {
  e.target.value = formatPhone(e.target.value);
}
