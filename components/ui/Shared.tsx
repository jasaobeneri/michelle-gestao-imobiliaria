'use client';

import React, { useEffect, useState } from 'react';
import { X, ImageOff } from 'lucide-react';
import { motion } from 'motion/react';
import Image, { ImageProps } from 'next/image';

export function SmartImage({
  src,
  alt,
  fallbackSrc,
  className,
  ...rest
}: Omit<ImageProps, 'src'> & { src?: string | null; fallbackSrc?: string }) {
  const [errorSrc, setErrorSrc] = useState<string | null>(null);

  const effectiveSrc =
    src && src.trim().length > 0 && errorSrc !== src ? src : fallbackSrc || '';

  if (!effectiveSrc) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-surface2 text-text-muted">
        <ImageOff size={28} className="opacity-40" />
      </div>
    );
  }

  if (effectiveSrc.startsWith('data:') || effectiveSrc.startsWith('blob:')) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={effectiveSrc}
        alt={alt}
        className={
          rest.fill
            ? `absolute inset-0 w-full h-full ${className || ''}`
            : className
        }
      />
    );
  }

  const isKnownOptimizedHost =
    effectiveSrc.startsWith('/') ||
    effectiveSrc.includes('picsum.photos') ||
    effectiveSrc.includes('.supabase.co');

  return (
    <Image
      src={effectiveSrc}
      alt={alt}
      className={className}
      unoptimized={!isKnownOptimizedHost}
      onError={() => {
        if (src && errorSrc !== src) {
          setErrorSrc(src);
        }
      }}
      {...rest}
    />
  );
}

export function Modal({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        onClick={e => e.stopPropagation()}
        className="bg-surface border border-border w-full max-w-2xl rounded-[32px] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-6 sm:px-8 py-5 border-b border-border flex items-center justify-between bg-surface2 shrink-0">
          <h3 className="text-lg sm:text-xl font-bold tracking-tight">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-2 hover:bg-bg rounded-xl transition-colors text-text-muted"
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-6 sm:p-8 max-h-[72vh] overflow-y-auto custom-scrollbar">
          {children}
        </div>
        {footer && (
          <div className="px-6 sm:px-8 py-5 border-t border-border bg-surface2 shrink-0">
            {footer}
          </div>
        )}
      </motion.div>
    </div>
  );
}

export const FormField = React.forwardRef<
  HTMLInputElement,
  {
    label: string;
    placeholder?: string;
    type?: string;
    defaultValue?: string;
    value?: any;
    onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
    name?: string;
    required?: boolean;
    error?: string;
    readOnly?: boolean;
    step?: string | number;
    min?: string | number;
    max?: string | number;
    className?: string;
  }
>((props, ref) => {
  const {
    label,
    placeholder,
    type = 'text',
    defaultValue,
    value,
    onChange,
    onBlur,
    name,
    required,
    error,
    className,
    step,
    ...rest
  } = props;
  const resolvedStep = step !== undefined ? step : type === 'number' ? 'any' : undefined;
  return (
    <div className="space-y-2">
      <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
        {label} {required && <span className="text-danger">*</span>}
      </label>
      <input
        ref={ref}
        type={type}
        step={resolvedStep}
        name={name}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        defaultValue={defaultValue}
        placeholder={placeholder}
        required={required}
        className={
          className ||
          `w-full p-3 bg-surface2 border rounded-xl text-text text-sm focus:border-primary transition-all outline-none ${
            error ? 'border-danger focus:ring-1 focus:ring-danger' : 'border-border'
          }`
        }
        {...rest}
      />
      {error && <p className="text-danger text-xs font-semibold ml-1 mt-1">{error}</p>}
    </div>
  );
});
FormField.displayName = 'FormField';

export function StatusBadge({ status }: { status: string }) {
  const getStyles = () => {
    switch (status) {
      case 'Alugado':
      case 'Ativo':
      case 'Pago':
      case 'Emitido':
        return 'bg-success/10 text-success border-success/20';
      case 'Disponível':
      case 'Pendente':
        return 'bg-warning/10 text-warning border-warning/20';
      case 'Atrasado':
      case 'Urgente':
      case 'Rescindido':
        return 'bg-danger/10 text-danger border-danger/20';
      case 'Vencendo':
      case 'Em andamento':
        return 'bg-info/10 text-info border-info/20';
      default:
        return 'bg-surface3 text-text-muted border-border';
    }
  };

  return (
    <span
      className={`px-2.5 py-1 rounded-full text-[0.65rem] font-black uppercase tracking-widest border ${getStyles()}`}
    >
      {status}
    </span>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  color,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  color: string;
}) {
  const colors: Record<string, string> = {
    gold: 'from-primary/20 to-primary/5 text-primary border-primary/20',
    green: 'from-success/20 to-success/5 text-success border-success/20',
    red: 'from-danger/20 to-danger/5 text-danger border-danger/20',
    blue: 'from-info/20 to-info/5 text-info border-info/20',
  };

  return (
    <div
      className={`bg-gradient-to-br ${
        colors[color] || colors.gold
      } border p-6 rounded-[28px] relative overflow-hidden group`}
    >
      <div className="absolute -right-4 -bottom-4 opacity-10 group-hover:scale-110 transition-transform duration-500">
        {React.isValidElement(icon) &&
          React.cloneElement(icon as React.ReactElement<any>, { size: 100 })}
      </div>
      <div className="relative z-10">
        <div className="p-2.5 bg-surface/50 rounded-xl w-fit mb-4 border border-white/5">
          {icon}
        </div>
        <div className="text-[0.7rem] font-bold uppercase tracking-[0.15em] opacity-70 mb-1">
          {label}
        </div>
        <div className="text-2xl font-black tracking-tight mb-1">{value}</div>
        <div className="text-[0.65rem] font-medium opacity-60">{sub}</div>
      </div>
    </div>
  );
}

export function Panel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-surface border border-border rounded-[32px] overflow-hidden shadow-xl shadow-black/5">
      <div className="px-6 sm:px-8 py-5 border-b border-border bg-surface2/50 flex items-center gap-3">
        <div className="text-primary">{icon}</div>
        <h3 className="text-sm font-bold uppercase tracking-wider">{title}</h3>
      </div>
      <div className="p-6 sm:p-8">{children}</div>
    </div>
  );
}
