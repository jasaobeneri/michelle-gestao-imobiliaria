'use client';

import React, { createContext, useContext, useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { CheckCircle, XCircle, Info, X, AlertTriangle } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

interface ConfirmState {
  message: string;
  resolve: (value: boolean) => void;
}

interface ToastContextValue {
  toast: {
    success: (msg: string) => void;
    error: (msg: string) => void;
    info: (msg: string) => void;
    warning: (msg: string) => void;
  };
  confirm: (message: string) => Promise<boolean>;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const ICONS: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle size={18} className="shrink-0" />,
  error: <XCircle size={18} className="shrink-0" />,
  info: <Info size={18} className="shrink-0" />,
  warning: <AlertTriangle size={18} className="shrink-0" />,
};

const COLORS: Record<ToastType, string> = {
  success: 'bg-surface border-success/40 text-success',
  error: 'bg-surface border-danger/40 text-danger',
  info: 'bg-surface border-info/40 text-info',
  warning: 'bg-surface border-warning/40 text-warning',
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const nextId = useRef(0);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const removeToast = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const addToast = useCallback(
    (type: ToastType, message: string) => {
      const id = ++nextId.current;
      setToasts(prev => [...prev, { id, type, message }]);
      const timer = setTimeout(() => {
        timers.current.delete(id);
        setToasts(prev => prev.filter(t => t.id !== id));
      }, 4200);
      timers.current.set(id, timer);
    },
    []
  );

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      activeTimers.forEach(t => clearTimeout(t));
      activeTimers.clear();
    };
  }, []);

  const toast = useMemo(
    () => ({
      success: (msg: string) => addToast('success', msg),
      error: (msg: string) => addToast('error', msg),
      info: (msg: string) => addToast('info', msg),
      warning: (msg: string) => addToast('warning', msg),
    }),
    [addToast]
  );

  const confirm = useCallback((message: string): Promise<boolean> => {
    return new Promise(resolve => {
      setConfirmState({ message, resolve });
    });
  }, []);

  const handleConfirm = useCallback(
    (value: boolean) => {
      confirmState?.resolve(value);
      setConfirmState(null);
    },
    [confirmState]
  );

  useEffect(() => {
    if (!confirmState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleConfirm(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmState, handleConfirm]);

  const contextValue = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}

      {/* Toasts */}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2 pointer-events-none max-w-sm">
        {toasts.map(t => (
          <div
            key={t.id}
            role="status"
            className={`flex items-center gap-3 px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-md pointer-events-auto animate-fade-up ${COLORS[t.type]}`}
          >
            {ICONS[t.type]}
            <span className="text-sm font-semibold text-text flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              aria-label="Fechar notificação"
              className="ml-1 text-text-muted hover:text-text transition-colors"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>

      {/* Confirm Dialog */}
      {confirmState && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => handleConfirm(false)}
        >
          <div
            className="bg-surface border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-fade-up"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 mb-5">
              <div className="p-2 bg-warning/10 rounded-xl text-warning shrink-0">
                <AlertTriangle size={20} />
              </div>
              <p className="text-sm font-semibold pt-1 text-text">{confirmState.message}</p>
            </div>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => handleConfirm(false)}
                className="px-4 py-2 bg-surface2 border border-border rounded-xl text-sm font-bold hover:border-primary transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleConfirm(true)}
                className="px-4 py-2 bg-danger text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast deve ser utilizado dentro de um ToastProvider');
  }
  return ctx;
}
