'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Home,
  Mail,
  Lock,
  Globe,
  Bell,
  LogOut,
  LayoutDashboard,
  UserCircle,
  Users,
  DollarSign,
  Printer,
  BarChart3,
  Settings,
  Calendar,
  FileText,
  Menu,
  X,
  Sun,
  Moon,
  KeyRound,
  ArrowLeft,
  CheckCircle2,
  Check,
  CheckCheck,
  Trash2,
  RotateCcw,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react';
import { differenceInMonths } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import dynamic from 'next/dynamic';
import { AppSettings } from '@/lib/types';
import { useRealEstateData } from '@/hooks/useRealEstateData';
import { db } from '@/lib/supabase-service';
import { getSupabase } from '@/lib/supabase';
import { SmartImage } from '@/components/ui/Shared';
import { useToast } from '@/components/ui/Toast';
import { DEFAULT_BROKER_PIX_KEY } from '@/lib/utils';

// Dynamic View Components
const DashboardView = dynamic(() => import('@/components/DashboardView'), { loading: () => <ViewLoading /> });
const OwnersView = dynamic(() => import('@/components/OwnersView'), { loading: () => <ViewLoading /> });
const TenantsView = dynamic(() => import('@/components/TenantsView'), { loading: () => <ViewLoading /> });
const PropertiesView = dynamic(() => import('@/components/PropertiesView'), { loading: () => <ViewLoading /> });
const ContractsView = dynamic(() => import('@/components/ContractsView'), { loading: () => <ViewLoading /> });
const FinancialView = dynamic(() => import('@/components/FinancialView'), { loading: () => <ViewLoading /> });
const ReceiptsView = dynamic(() => import('@/components/ReceiptsView'), { loading: () => <ViewLoading /> });
const ReportsView = dynamic(() => import('@/components/ReportsView'), { loading: () => <ViewLoading /> });
const SettingsView = dynamic(() => import('@/components/SettingsView'), { loading: () => <ViewLoading /> });
const PublicPropertiesView = dynamic(() => import('@/components/PublicPropertiesView'), { loading: () => <ViewLoading /> });
const SobrePage = dynamic(() => import('@/components/SobrePage'), { loading: () => <ViewLoading /> });
const LeadsView = dynamic(() => import('@/components/LeadsView'), { loading: () => <ViewLoading /> });

const DEFAULT_SETTINGS: AppSettings = {
  name: 'Michelle Machado',
  cnpj: '922.419.050-20',
  creci: '58340 F',
  phone: '(53) 99165-1608',
  email: 'michellecorretoradeimoveis@gmail.com',
  logo: 'https://picsum.photos/seed/logo/200/200',
  pixKey: DEFAULT_BROKER_PIX_KEY,
  darkMode: true,
};

type ViewKey =
  | 'dashboard'
  | 'leads'
  | 'owners'
  | 'properties'
  | 'tenants'
  | 'contracts'
  | 'financial'
  | 'receipts'
  | 'reports'
  | 'settings';

function loadCachedSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const saved = localStorage.getItem('michelle_settings');
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<AppSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        pixKey: parsed.pixKey?.trim() || DEFAULT_BROKER_PIX_KEY,
      };
    }
  } catch {
    localStorage.removeItem('michelle_settings');
  }
  return DEFAULT_SETTINGS;
}

export default function MichelleApp() {
  const { toast } = useToast();
  const [currentPage, setCurrentPage] = useState<'imoveis' | 'sobre'>('imoveis');
  const [activeView, setActiveView] = useState<ViewKey>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(loadCachedSettings);
  const [isDark, setIsDark] = useState<boolean>(() => loadCachedSettings().darkMode !== false);

  // Sincroniza configurações remotas do Supabase ao iniciar
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      db.settings
        .get()
        .then(remote => {
          if (remote) {
            const cached = loadCachedSettings();
            const merged: AppSettings = {
              ...DEFAULT_SETTINGS,
              ...remote,
              pixKey: remote.pixKey?.trim() || cached.pixKey?.trim() || DEFAULT_BROKER_PIX_KEY,
            };
            setSettings(merged);
            if (typeof merged.darkMode === 'boolean') {
              setIsDark(merged.darkMode);
            }
            localStorage.setItem('michelle_settings', JSON.stringify(merged));
          }
        })
        .catch(err => console.warn('Não foi possível carregar configurações do banco:', err));
    }
  }, []);

  // Sincroniza classe body.light com o tema atual
  useEffect(() => {
    document.body.classList.toggle('light', !isDark);
  }, [isDark]);

  const toggleTheme = () => {
    setIsDark(prev => {
      const next = !prev;
      const updated = { ...settings, darkMode: next };
      setSettings(updated);
      try {
        localStorage.setItem('michelle_settings', JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'forgot'>('login');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [isSendingRecovery, setIsSendingRecovery] = useState(false);
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  // Estado para redefinir nova senha ao abrir link/código de recuperação
  const [newRecoveryPassword, setNewRecoveryPassword] = useState('');
  const [confirmRecoveryPassword, setConfirmRecoveryPassword] = useState('');
  const [showNewRecoveryPassword, setShowNewRecoveryPassword] = useState(false);
  const [isSavingRecoveredPassword, setIsSavingRecoveredPassword] = useState(false);

  const [showNotifications, setShowNotifications] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('michelle_notif_read');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [dismissedNotifIds, setDismissedNotifIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('michelle_notif_dismissed');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const persistNotifStorage = (key: string, list: string[]) => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {
      // ignore storage quota errors
    }
  };

  const {
    isLoggedIn,
    isPasswordRecovery,
    setIsPasswordRecovery,
    showPublic,
    user,
    loginError,
    isLoading,
    isDataLoading,
    isImportingPortfolio,
    owners,
    tenants,
    properties,
    contracts,
    payments,
    receipts,
    adminUsers,
    leads,
    inspections,
    setLeads,
    setShowPublic,
    handleLogin,
    handleLogout,
    handleAddAdminUser,
    handleUpdateAdminUser,
    handleDeleteAdminUser,
    handleAddLead,
    handleUpdateLead,
    handleDeleteLead,
    handleAddInspection,
    handleDeleteInspection,
    handleAddOwner,
    handleUpdateOwner,
    handleDeleteOwner,
    handleAddTenant,
    handleUpdateTenant,
    handleDeleteTenant,
    handleAddProperty,
    handleUpdateProperty,
    handleDeleteProperty,
    handleAddContract,
    handleUpdateContract,
    handleDeleteContract,
    handleEndContract,
    handlePaymentUpdate,
    handleEnsureContractForTenant,
    handleAddReceipt,
    handleUpdateReceipt,
    handleDeleteReceipt,
    handleImportPortfolio,
  } = useRealEstateData();

  const propertyMap = useMemo(() => new Map(properties.map(p => [p.id, p])), [properties]);
  const contractMap = useMemo(() => new Map(contracts.map(c => [c.id, c])), [contracts]);

  // Permissões por perfil (Administrador, Gestor, Corretor)
  const normalizedRole = user?.role || 'Administrador';
  const isBroker = normalizedRole === 'Corretor';
  const isAdmin =
    normalizedRole === 'Administrador' ||
    normalizedRole === 'admin' ||
    normalizedRole === 'ADMIN';
  const canDeleteRecords = !isBroker;

  useEffect(() => {
    if (
      isBroker &&
      (activeView === 'owners' ||
        activeView === 'financial' ||
        activeView === 'receipts' ||
        activeView === 'reports' ||
        activeView === 'contracts')
    ) {
      setActiveView('properties');
    }
  }, [isBroker, activeView]);

  const newLeadsCount = useMemo(
    () => leads.filter(l => l.status === 'Novo').length,
    [leads]
  );

  const notifications = useMemo(() => {
    const alerts: {
      id: string;
      title: string;
      type: 'vencendo' | 'atrasado' | 'reajuste' | 'lead';
      targetView: ViewKey;
      detail?: string;
    }[] = [];

    if (newLeadsCount > 0) {
      leads
        .filter(l => l.status === 'Novo')
        .forEach(l => {
          alerts.push({
            id: `lead-${l.id}`,
            title:
              l.type === 'Captacao' ? 'Nova Captação de Imóvel' : 'Novo Interesse / Visita',
            detail: `${l.name}${l.propertyTitle ? ` — ${l.propertyTitle}` : ''}`,
            type: 'lead',
            targetView: 'leads',
          });
        });
    }

    const today = new Date();
    const next30 = new Date();
    next30.setDate(today.getDate() + 30);

    if (!isBroker) {
      contracts.forEach(c => {
        if (c.status !== 'Ativo' && c.status !== 'Vencendo') return;
        const prop = propertyMap.get(c.propertyId);

        // Aniversário de reajuste anual (11+ meses sem reajuste)
        const refStr = prop?.lastAdjustmentDate || c.startDate;
        if (refStr) {
          const refDate = new Date(`${refStr.slice(0, 10)}T12:00:00`);
          if (!isNaN(refDate.getTime()) && differenceInMonths(today, refDate) >= 11) {
            alerts.push({
              id: `adj-${c.id}-${refStr.slice(0, 7)}`,
              title: 'Reajuste anual pendente',
              detail: `${prop?.address || 'Imóvel'} (${c.adjustmentIndex || 'IGP-M'})`,
              type: 'reajuste',
              targetView: 'contracts',
            });
          }
        }

        if (!c.endDate) return;
        let s = c.endDate;
        if (s.includes('/')) {
          const [d, m, y] = s.split('/');
          s = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
        }
        const endDate = new Date(s + 'T12:00:00');

        if (!isNaN(endDate.getTime()) && endDate >= today && endDate <= next30) {
          alerts.push({
            id: `cont-${c.id}-${s.slice(0, 10)}`,
            title: 'Contrato vencendo',
            detail: `${prop?.address || 'Imóvel'} em ${endDate.toLocaleDateString('pt-BR')}`,
            type: 'vencendo',
            targetView: 'contracts',
          });
        }
      });

      payments.forEach(p => {
        if (p.status !== 'Atrasado') return;
        const contract = contractMap.get(p.contractId);
        const prop = contract ? propertyMap.get(contract.propertyId) : undefined;
        alerts.push({
          id: `pay-${p.id}`,
          title: 'Aluguel atrasado',
          detail: `${prop?.address || 'Imóvel'} (Ref: ${p.competence})`,
          type: 'atrasado',
          targetView: 'financial',
        });
      });
    }

    return alerts;
  }, [contracts, payments, propertyMap, contractMap, newLeadsCount, leads, isBroker]);

  const readNotifSet = useMemo(() => new Set(readNotifIds), [readNotifIds]);
  const dismissedNotifSet = useMemo(() => new Set(dismissedNotifIds), [dismissedNotifIds]);

  const activeNotifications = useMemo(
    () => notifications.filter(n => !dismissedNotifSet.has(n.id)),
    [notifications, dismissedNotifSet]
  );

  const unreadNotifications = useMemo(
    () => activeNotifications.filter(n => !readNotifSet.has(n.id)),
    [activeNotifications, readNotifSet]
  );

  const visibleNotifications = useMemo(
    () => (notifFilter === 'unread' ? unreadNotifications : activeNotifications),
    [notifFilter, unreadNotifications, activeNotifications]
  );

  const clearedActiveCount = notifications.length - activeNotifications.length;

  const markNotificationRead = (id: string, shouldBeRead = true) => {
    setReadNotifIds(prev => {
      const next = shouldBeRead
        ? prev.includes(id)
          ? prev
          : [...prev, id]
        : prev.filter(item => item !== id);
      persistNotifStorage('michelle_notif_read', next);
      return next;
    });
  };

  const markAllNotificationsRead = () => {
    setReadNotifIds(prev => {
      const merged = Array.from(new Set([...prev, ...activeNotifications.map(n => n.id)]));
      persistNotifStorage('michelle_notif_read', merged);
      return merged;
    });
  };

  const dismissNotification = (id: string) => {
    setDismissedNotifIds(prev => {
      const next = prev.includes(id) ? prev : [...prev, id];
      persistNotifStorage('michelle_notif_dismissed', next);
      return next;
    });
  };

  const clearAllNotifications = () => {
    const idsToClear = visibleNotifications.map(n => n.id);
    if (idsToClear.length === 0) return;
    setDismissedNotifIds(prev => {
      const merged = Array.from(new Set([...prev, ...idsToClear]));
      persistNotifStorage('michelle_notif_dismissed', merged);
      return merged;
    });
  };

  const restoreClearedNotifications = () => {
    setDismissedNotifIds([]);
    persistNotifStorage('michelle_notif_dismissed', []);
  };

  const handleLoginFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleLogin(email, password);
  };

  const handleRequestPasswordRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = recoveryEmail.trim().toLowerCase();
    if (!targetEmail) return;

    const supabase = getSupabase();
    if (!supabase) {
      setRecoveryError('Cliente Supabase não configurado. Verifique o arquivo .env.local.');
      return;
    }

    setIsSendingRecovery(true);
    setRecoveryError(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: window.location.origin,
      });
      if (error) throw error;
      setRecoverySent(true);
    } catch (err: any) {
      setRecoveryError(err?.message || 'Não foi possível enviar o e-mail de recuperação.');
    } finally {
      setIsSendingRecovery(false);
    }
  };

  const handleVerifyRecoveryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = recoveryEmail.trim().toLowerCase();
    const token = recoveryCode.trim();
    if (!targetEmail || !token) return;

    const supabase = getSupabase();
    if (!supabase) return;

    setIsVerifyingCode(true);
    setRecoveryError(null);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: targetEmail,
        token,
        type: 'recovery',
      });
      if (error) throw error;
      setRecoveryCode('');
      setIsPasswordRecovery(true);
    } catch (err: any) {
      setRecoveryError('Código inválido ou expirado. Solicite um novo link/código.');
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handleSaveRecoveredPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newRecoveryPassword.length < 6) {
      toast.warning('A nova senha deve ter no mínimo 6 caracteres.');
      return;
    }
    if (newRecoveryPassword !== confirmRecoveryPassword) {
      toast.error('A confirmação da senha não confere.');
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      toast.error('Cliente Supabase não configurado.');
      return;
    }

    setIsSavingRecoveredPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newRecoveryPassword });
      if (error) throw error;

      setNewRecoveryPassword('');
      setConfirmRecoveryPassword('');
      setIsPasswordRecovery(false);
      setAuthMode('login');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', window.location.pathname);
      }
      toast.success('Nova senha definida com sucesso! Acesso restaurado.');
    } catch (err: any) {
      toast.error('Erro ao redefinir senha: ' + (err?.message || 'Solicite um novo link.'));
    } finally {
      setIsSavingRecoveredPassword(false);
    }
  };

  const navigateTo = (view: ViewKey) => {
    setActiveView(view);
    setIsSidebarOpen(false);
  };

  if (isDataLoading) {
    return (
      <div className="h-screen w-full bg-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-text-muted font-medium">Carregando dados...</p>
        </div>
      </div>
    );
  }

  // Tela prioritária quando o usuário abre o link de recuperação de senha do e-mail
  if (isPasswordRecovery) {
    return (
      <div className="relative min-h-screen w-full bg-sidebar-bg flex items-center justify-center p-4 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(200,169,110,0.12)_0%,transparent_70%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[linear-gradient(var(--sidebar-border)_1px,transparent_1px),linear-gradient(90deg,var(--sidebar-border)_1px,transparent_1px)] bg-[length:48px_48px] opacity-40" />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative bg-surface border border-border p-8 sm:p-10 rounded-[20px] w-full max-w-[420px] shadow-[0_32px_64px_rgba(0,0,0,0.6)]"
        >
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-primary/15 border border-primary/30 text-primary flex items-center justify-center mb-4">
              <KeyRound size={28} />
            </div>
            <h1 className="text-xl font-black tracking-tight text-primary uppercase">
              Definir Nova Senha
            </h1>
            <p className="text-xs text-text-muted mt-1.5 leading-relaxed">
              Crie uma nova senha segura para acessar o painel administrativo.
            </p>
          </div>

          <form onSubmit={handleSaveRecoveredPassword} className="space-y-4">
            <div className="space-y-2">
              <label className="block text-[0.75rem] font-bold text-text-soft uppercase tracking-wider">
                Nova Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" size={18} />
                <input
                  type={showNewRecoveryPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newRecoveryPassword}
                  onChange={e => setNewRecoveryPassword(e.target.value)}
                  placeholder="Mínimo de 6 caracteres"
                  className="w-full pl-11 pr-11 py-3 bg-surface2 border border-border rounded-xl text-text text-sm focus:border-primary focus:ring-4 focus:ring-primary/15"
                />
                <button
                  type="button"
                  onClick={() => setShowNewRecoveryPassword(v => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                >
                  {showNewRecoveryPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-[0.75rem] font-bold text-text-soft uppercase tracking-wider">
                Confirmar Nova Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" size={18} />
                <input
                  type={showNewRecoveryPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmRecoveryPassword}
                  onChange={e => setConfirmRecoveryPassword(e.target.value)}
                  placeholder="Repita a nova senha"
                  className="w-full pl-11 pr-4 py-3 bg-surface2 border border-border rounded-xl text-text text-sm focus:border-primary focus:ring-4 focus:ring-primary/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingRecoveredPassword}
              className="w-full py-3.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm cursor-pointer hover:opacity-90 transition-all disabled:opacity-50"
            >
              {isSavingRecoveredPassword ? 'Salvando nova senha...' : 'Salvar e Acessar Sistema'}
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-border text-center">
            <button
              type="button"
              onClick={() => {
                setIsPasswordRecovery(false);
                if (typeof window !== 'undefined') {
                  window.history.replaceState(null, '', window.location.pathname);
                }
              }}
              className="text-xs font-bold text-text-muted hover:text-primary transition-colors"
            >
              Cancelar
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  if (showPublic) {
    if (currentPage === 'sobre') {
      return (
        <SobrePage
          settings={settings}
          onBack={() => setCurrentPage('imoveis')}
          onGoToLogin={() => setShowPublic(false)}
        />
      );
    }
    return (
      <PublicPropertiesView
        properties={properties}
        settings={settings}
        onGoToLogin={() => setShowPublic(false)}
        onGoToAbout={() => setCurrentPage('sobre')}
        onLeadCreated={lead => setLeads(prev => [lead, ...prev])}
      />
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="relative min-h-screen w-full bg-sidebar-bg flex items-center justify-center p-4 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(200,169,110,0.12)_0%,transparent_70%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[linear-gradient(var(--sidebar-border)_1px,transparent_1px),linear-gradient(90deg,var(--sidebar-border)_1px,transparent_1px)] bg-[length:48px_48px] opacity-40" />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative bg-surface border border-border p-8 sm:p-10 rounded-[20px] w-full max-w-[420px] shadow-[0_32px_64px_rgba(0,0,0,0.6)]"
        >
          <div className="flex flex-col items-center text-center mb-8">
            <div className="w-full max-w-[240px] aspect-[2/1] bg-primary/5 rounded-2xl flex items-center justify-center text-white shadow-2xl shadow-primary/10 overflow-hidden mb-6 p-4 border border-border/50">
              {settings.logo ? (
                <div className="relative w-full h-full">
                  <SmartImage
                    src={settings.logo}
                    alt={settings.name}
                    fill
                    className="object-contain"
                    priority
                  />
                </div>
              ) : (
                <Home size={48} className="text-primary" />
              )}
            </div>
            <div className="space-y-1.5 flex flex-col items-center">
              <div className="text-2xl font-black tracking-tight text-primary uppercase leading-tight">
                {settings.name}
              </div>
              <div className="text-[0.7rem] font-bold tracking-[0.28em] text-text-muted uppercase">
                Corretora de Imóveis
              </div>
              {settings.creci && (
                <span className="mt-1 inline-flex items-center px-3 py-1 rounded-full bg-primary/15 border border-primary/40 text-primary text-xs font-black tracking-wider uppercase shadow-sm">
                  CRECI {settings.creci}
                </span>
              )}
            </div>
          </div>

          {authMode === 'login' ? (
            <>
              <p className="text-[0.85rem] text-text-muted mb-6 text-center">
                Painel Administrativo — Corretora de Imóveis
              </p>

              <form onSubmit={handleLoginFormSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-[0.75rem] font-bold text-text-soft uppercase tracking-wider">
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted"
                      size={20}
                    />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="seu@email.com"
                      className="w-full pl-11 pr-4 py-3 bg-surface2 border border-border rounded-xl text-text text-sm focus:border-primary focus:ring-4 focus:ring-primary/15"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[0.75rem] font-bold text-text-soft uppercase tracking-wider">
                      Senha
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryEmail(email);
                        setRecoverySent(false);
                        setRecoveryError(null);
                        setAuthMode('forgot');
                      }}
                      className="text-[0.72rem] font-bold text-primary hover:underline"
                    >
                      Esqueci minha senha
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted"
                      size={20}
                    />
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-11 pr-11 py-3 bg-surface2 border border-border rounded-xl text-text text-sm focus:border-primary focus:ring-4 focus:ring-primary/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(v => !v)}
                      aria-label="Mostrar ou ocultar senha"
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                    >
                      {showLoginPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm cursor-pointer hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50"
                >
                  {isLoading ? 'Autenticando...' : 'Acessar Sistema'}
                </button>
              </form>

              {loginError && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="mt-4 p-3 bg-danger/10 border border-danger/25 rounded-lg text-danger text-[0.85rem] text-center"
                >
                  E-mail ou senha incorretos.
                </motion.div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="text-center mb-2">
                <h2 className="text-base font-black text-text uppercase tracking-wide">
                  Recuperar Acesso
                </h2>
                <p className="text-xs text-text-muted mt-1 leading-relaxed">
                  Informe seu e-mail administrativo para receber o link de redefinição de senha.
                </p>
              </div>

              {!recoverySent ? (
                <form onSubmit={handleRequestPasswordRecovery} className="space-y-4">
                  <div className="space-y-2">
                    <label className="block text-[0.75rem] font-bold text-text-soft uppercase tracking-wider">
                      E-mail Cadastrado
                    </label>
                    <div className="relative">
                      <Mail
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted"
                        size={20}
                      />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={recoveryEmail}
                        onChange={e => setRecoveryEmail(e.target.value)}
                        placeholder="seu@email.com"
                        className="w-full pl-11 pr-4 py-3 bg-surface2 border border-border rounded-xl text-text text-sm focus:border-primary focus:ring-4 focus:ring-primary/15"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSendingRecovery}
                    className="w-full py-3.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm cursor-pointer hover:opacity-90 transition-all disabled:opacity-50"
                  >
                    {isSendingRecovery ? 'Enviando instruções...' : 'Enviar Link de Recuperação'}
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 bg-success/10 border border-success/25 rounded-xl text-xs text-text space-y-1.5 leading-relaxed">
                    <div className="flex items-center gap-2 font-bold text-success text-sm">
                      <CheckCircle2 size={18} /> E-mail enviado!
                    </div>
                    <p className="text-text-soft">
                      Enviamos um link de recuperação para{' '}
                      <strong className="text-text">{recoveryEmail}</strong>. Verifique sua caixa
                      de entrada (e a pasta de Spam) e clique no link para criar uma nova senha.
                    </p>
                  </div>

                  <form
                    onSubmit={handleVerifyRecoveryCode}
                    className="p-3.5 bg-surface2 border border-border rounded-xl space-y-2.5"
                  >
                    <label className="block text-[0.7rem] font-bold text-text-muted uppercase tracking-wider">
                      Recebeu um código numérico no e-mail? (Opcional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={recoveryCode}
                        onChange={e => setRecoveryCode(e.target.value)}
                        placeholder="Código do e-mail"
                        className="flex-1 px-3 py-2 bg-surface border border-border rounded-lg text-text text-sm focus:border-primary"
                      />
                      <button
                        type="submit"
                        disabled={isVerifyingCode || !recoveryCode.trim()}
                        className="px-4 py-2 bg-primary text-white rounded-lg text-xs font-bold hover:opacity-90 transition-all disabled:opacity-50"
                      >
                        {isVerifyingCode ? '...' : 'Validar'}
                      </button>
                    </div>
                  </form>

                  <button
                    type="button"
                    onClick={() => setRecoverySent(false)}
                    className="w-full text-center text-xs font-bold text-primary hover:underline"
                  >
                    Reenviar para outro e-mail
                  </button>
                </div>
              )}

              {recoveryError && (
                <div className="p-3 bg-danger/10 border border-danger/25 rounded-lg text-danger text-xs text-center">
                  {recoveryError}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setRecoveryError(null);
                }}
                className="w-full py-2.5 text-xs font-bold text-text-muted hover:text-text transition-all flex items-center justify-center gap-1.5"
              >
                <ArrowLeft size={14} /> Voltar para o Login
              </button>
            </div>
          )}

          <div className="mt-6 pt-6 border-t border-border">
            <button
              type="button"
              onClick={() => setShowPublic(true)}
              className="w-full py-3 bg-surface2 border border-border text-text-soft rounded-xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-2"
            >
              <Globe size={18} /> Ver Imóveis Disponíveis
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-bg text-text">
      {/* Mobile Sidebar Backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 min-w-[256px] bg-sidebar-bg border-r border-sidebar-border flex flex-col p-6 transition-transform duration-300 md:static md:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-end md:hidden mb-2">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Fechar menu"
            className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface2"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-2 pb-8">
          <div className="flex flex-col items-center">
            <div
              className="w-full aspect-[2/1] bg-primary/5 rounded-2xl flex items-center justify-center text-white shadow-2xl shadow-primary/10 overflow-hidden cursor-pointer group relative transition-all hover:bg-primary/10"
              onClick={() => settings.logo && window.open(settings.logo, '_blank')}
              title="Ver logo em tamanho real"
            >
              {settings.logo ? (
                <div className="relative w-full h-full">
                  <SmartImage
                    src={settings.logo}
                    alt={settings.name}
                    fill
                    className="object-contain p-2 transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
              ) : (
                <Home size={32} className="text-primary" />
              )}
            </div>

            <div className="mt-4 text-center flex flex-col items-center">
              <div className="text-sm font-black tracking-tight text-primary uppercase">
                {settings.name}
              </div>
              <div className="text-[0.6rem] font-bold tracking-[0.22em] text-text-muted uppercase mt-1">
                Corretora de Imóveis
              </div>
              {settings.creci && (
                <span className="mt-2 inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary/15 border border-primary/35 text-primary text-[0.65rem] font-black tracking-wider uppercase">
                  CRECI {settings.creci}
                </span>
              )}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto custom-scrollbar">
          <div className="space-y-1">
            <div className="px-3 text-[0.65rem] font-bold text-text-muted uppercase tracking-widest mb-2">
              Menu Principal
            </div>
            <NavItem
              active={activeView === 'dashboard'}
              onClick={() => navigateTo('dashboard')}
              icon={<LayoutDashboard size={18} />}
              label="Dashboard"
            />
            <NavItem
              active={activeView === 'leads'}
              onClick={() => navigateTo('leads')}
              icon={<Sparkles size={18} />}
              label="Leads & Captação"
              badge={newLeadsCount > 0 ? newLeadsCount : undefined}
            />
            {!isBroker && (
              <NavItem
                active={activeView === 'owners'}
                onClick={() => navigateTo('owners')}
                icon={<UserCircle size={18} />}
                label="Proprietários"
              />
            )}
            <NavItem
              active={activeView === 'properties'}
              onClick={() => navigateTo('properties')}
              icon={<Home size={18} />}
              label="Imóveis"
            />
            <NavItem
              active={activeView === 'tenants'}
              onClick={() => navigateTo('tenants')}
              icon={<Users size={18} />}
              label="Inquilinos"
            />
          </div>

          {!isBroker && (
            <div className="space-y-1">
              <div className="px-3 text-[0.65rem] font-bold text-text-muted uppercase tracking-widest mb-2">
                Operacional
              </div>
              <NavItem
                active={activeView === 'contracts'}
                onClick={() => navigateTo('contracts')}
                icon={<FileText size={18} />}
                label="Contratos & Vistorias"
              />
              <NavItem
                active={activeView === 'financial'}
                onClick={() => navigateTo('financial')}
                icon={<DollarSign size={18} />}
                label="Financeiro"
              />
              <NavItem
                active={activeView === 'receipts'}
                onClick={() => navigateTo('receipts')}
                icon={<Printer size={18} />}
                label="Recibos"
              />
            </div>
          )}

          <div className="space-y-1">
            <div className="px-3 text-[0.65rem] font-bold text-text-muted uppercase tracking-widest mb-2">
              Sistema
            </div>
            {!isBroker && (
              <NavItem
                active={activeView === 'reports'}
                onClick={() => navigateTo('reports')}
                icon={<BarChart3 size={18} />}
                label="Relatórios & IRPF"
              />
            )}
            <NavItem
              active={activeView === 'settings'}
              onClick={() => navigateTo('settings')}
              icon={<Settings size={18} />}
              label="Configurações"
            />
            <NavItem
              active={false}
              onClick={() => {
                setIsSidebarOpen(false);
                setShowPublic(true);
              }}
              icon={<Globe size={18} />}
              label="Ver Site Público"
            />
          </div>
        </nav>

        <div className="mt-auto pt-5 border-t border-sidebar-border">
          <div className="flex items-center gap-3 px-3 mb-4">
            <div className="w-8 h-8 rounded-full bg-surface3 flex items-center justify-center text-xs font-bold border border-border uppercase">
              {user?.name?.charAt(0) || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold truncate">{user?.name}</div>
              <div className="text-[0.65rem] text-text-muted truncate">{user?.role}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-text-muted hover:text-danger hover:bg-danger/5 rounded-xl transition-all text-xs font-bold"
          >
            <LogOut size={16} /> Sair do Sistema
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="h-16 border-b border-border/50 flex items-center justify-between px-4 sm:px-8 bg-surface/50 backdrop-blur-xl z-20 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Abrir menu"
              className="p-2 rounded-xl text-text-muted hover:bg-surface2 md:hidden"
            >
              <Menu size={20} />
            </button>
            <div className="text-xs font-medium text-text-muted flex items-center gap-2">
              <Calendar size={14} />{' '}
              {new Date().toLocaleDateString('pt-BR', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Alternar para modo claro' : 'Alternar para modo escuro'}
              aria-label="Alternar tema"
              className="p-2 hover:bg-surface2 rounded-xl transition-all text-text-muted hover:text-primary"
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <button
              type="button"
              onClick={() => setShowNotifications(!showNotifications)}
              aria-label="Notificações"
              className={`relative p-2 hover:bg-surface2 rounded-xl transition-all ${
                showNotifications ? 'bg-primary/10 text-primary' : 'text-text-muted'
              }`}
            >
              <Bell size={18} />
              {unreadNotifications.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-danger text-white text-[0.6rem] font-black rounded-full border-2 border-bg flex items-center justify-center">
                  {unreadNotifications.length > 99 ? '99+' : unreadNotifications.length}
                </span>
              )}
            </button>

            <AnimatePresence>
              {showNotifications && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute right-0 top-12 w-[calc(100vw-2rem)] sm:w-96 max-w-md bg-surface border border-border rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.4)] z-[60] overflow-hidden"
                >
                  <div className="p-4 border-b border-border bg-surface2 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black uppercase tracking-widest text-primary">
                        Notificações
                      </span>
                      <span
                        className={`text-[0.65rem] px-2.5 py-0.5 rounded-full font-bold ${
                          unreadNotifications.length > 0
                            ? 'bg-danger/10 text-danger'
                            : 'bg-success/10 text-success'
                        }`}
                      >
                        {unreadNotifications.length} não{' '}
                        {unreadNotifications.length === 1 ? 'lida' : 'lidas'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex bg-surface border border-border rounded-xl p-0.5">
                        <button
                          type="button"
                          onClick={() => setNotifFilter('all')}
                          className={`px-2.5 py-1 rounded-lg text-[0.68rem] font-bold transition-all ${
                            notifFilter === 'all'
                              ? 'bg-primary text-white'
                              : 'text-text-muted hover:text-text'
                          }`}
                        >
                          Todas ({activeNotifications.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setNotifFilter('unread')}
                          className={`px-2.5 py-1 rounded-lg text-[0.68rem] font-bold transition-all ${
                            notifFilter === 'unread'
                              ? 'bg-primary text-white'
                              : 'text-text-muted hover:text-text'
                          }`}
                        >
                          Não lidas ({unreadNotifications.length})
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {unreadNotifications.length > 0 && (
                          <button
                            type="button"
                            onClick={markAllNotificationsRead}
                            title="Marcar todas como lidas"
                            className="px-2 py-1 rounded-lg bg-surface border border-border text-[0.65rem] font-bold text-text-soft hover:text-primary hover:border-primary/40 transition-all inline-flex items-center gap-1"
                          >
                            <CheckCheck size={12} /> Lidas
                          </button>
                        )}
                        {visibleNotifications.length > 0 && (
                          <button
                            type="button"
                            onClick={clearAllNotifications}
                            title="Limpar notificações exibidas"
                            className="px-2 py-1 rounded-lg bg-surface border border-border text-[0.65rem] font-bold text-text-soft hover:text-danger hover:border-danger/40 transition-all inline-flex items-center gap-1"
                          >
                            <Trash2 size={12} /> Limpar
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="max-h-[360px] overflow-y-auto custom-scrollbar">
                    {visibleNotifications.length === 0 ? (
                      <div className="p-10 text-center text-text-muted text-xs space-y-2">
                        <p className="italic">
                          {notifFilter === 'unread'
                            ? 'Nenhuma notificação não lida'
                            : 'Nenhuma notificação no painel'}
                        </p>
                        {notifFilter === 'unread' && activeNotifications.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setNotifFilter('all')}
                            className="text-primary font-bold hover:underline block mx-auto"
                          >
                            Ver todas ({activeNotifications.length})
                          </button>
                        )}
                      </div>
                    ) : (
                      visibleNotifications.map(n => {
                        const isRead = readNotifSet.has(n.id);
                        return (
                          <div
                            key={n.id}
                            className={`p-3.5 border-b border-border transition-all flex items-start justify-between gap-2 group ${
                              isRead
                                ? 'bg-surface/60 opacity-75 hover:opacity-100 hover:bg-surface2/60'
                                : 'bg-primary/[0.04] hover:bg-surface2'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                markNotificationRead(n.id, true);
                                setActiveView(n.targetView);
                                setShowNotifications(false);
                              }}
                              className="flex-1 text-left flex gap-3 cursor-pointer min-w-0"
                            >
                              <div
                                className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                  isRead
                                    ? 'bg-text-muted/40'
                                    : n.type === 'atrasado'
                                    ? 'bg-danger'
                                    : 'bg-primary'
                                }`}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className={`text-[0.7rem] uppercase tracking-wide group-hover:text-primary transition-colors ${
                                      isRead ? 'font-semibold text-text-soft' : 'font-black text-text'
                                    }`}
                                  >
                                    {n.title}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[0.58rem] font-bold uppercase ${
                                      isRead
                                        ? 'bg-surface2 text-text-muted border border-border'
                                        : 'bg-primary/15 text-primary'
                                    }`}
                                  >
                                    {isRead ? 'Lida' : 'Não lida'}
                                  </span>
                                </div>
                                <div className="text-[0.74rem] text-text-muted mt-1 leading-relaxed break-words">
                                  {n.detail}
                                </div>
                              </div>
                            </button>

                            <div className="flex items-center gap-1 shrink-0 pt-0.5">
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  markNotificationRead(n.id, !isRead);
                                }}
                                title={isRead ? 'Marcar como não lida' : 'Marcar como lida'}
                                className={`p-1.5 rounded-lg border transition-all ${
                                  isRead
                                    ? 'bg-surface2 border-border text-text-muted hover:text-primary hover:border-primary/40'
                                    : 'bg-primary/10 border-primary/25 text-primary hover:bg-primary hover:text-white'
                                }`}
                              >
                                {isRead ? <RotateCcw size={12} /> : <Check size={12} />}
                              </button>
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  dismissNotification(n.id);
                                }}
                                title="Limpar notificação"
                                className="p-1.5 rounded-lg bg-surface2 border border-border text-text-muted hover:text-danger hover:border-danger/40 transition-all"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="p-3 bg-surface2 flex items-center justify-between gap-2">
                    {clearedActiveCount > 0 ? (
                      <button
                        type="button"
                        onClick={restoreClearedNotifications}
                        className="text-[0.65rem] font-bold text-primary hover:underline inline-flex items-center gap-1"
                      >
                        <RotateCcw size={11} /> Restaurar limpas ({clearedActiveCount})
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      className="text-[0.65rem] font-bold text-text-muted hover:text-primary uppercase tracking-widest"
                    >
                      Fechar Painel
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        {/* View Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 custom-scrollbar">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.18 }}
            >
              {activeView === 'dashboard' && (
                <DashboardView
                  owners={owners}
                  tenants={tenants}
                  properties={properties}
                  contracts={contracts}
                  payments={payments}
                  onNewOwner={() => setActiveView('owners')}
                  onNewTenant={() => setActiveView('tenants')}
                  onImportPortfolio={!isBroker ? handleImportPortfolio : undefined}
                  isImportingPortfolio={isImportingPortfolio}
                />
              )}
              {activeView === 'leads' && (
                <LeadsView
                  leads={leads}
                  properties={properties}
                  canDelete={canDeleteRecords}
                  onAdd={handleAddLead}
                  onUpdate={handleUpdateLead}
                  onDelete={handleDeleteLead}
                />
              )}
              {activeView === 'owners' && !isBroker && (
                <OwnersView
                  owners={owners}
                  onAdd={handleAddOwner}
                  onUpdate={handleUpdateOwner}
                  onDelete={handleDeleteOwner}
                />
              )}
              {activeView === 'tenants' && (
                <TenantsView
                  tenants={tenants}
                  properties={properties}
                  owners={owners}
                  onAdd={handleAddTenant}
                  onUpdate={handleUpdateTenant}
                  onDelete={handleDeleteTenant}
                />
              )}
              {activeView === 'properties' && (
                <PropertiesView
                  properties={properties}
                  owners={owners}
                  canDelete={canDeleteRecords}
                  onAdd={handleAddProperty}
                  onUpdate={handleUpdateProperty}
                  onDelete={handleDeleteProperty}
                />
              )}
              {activeView === 'contracts' && !isBroker && (
                <ContractsView
                  contracts={contracts}
                  owners={owners}
                  tenants={tenants}
                  properties={properties}
                  inspections={inspections}
                  settings={settings}
                  canDelete={canDeleteRecords}
                  onAdd={handleAddContract}
                  onUpdate={handleUpdateContract}
                  onDelete={handleDeleteContract}
                  onEndContract={handleEndContract}
                  onUpdateProperty={handleUpdateProperty}
                  onAddInspection={handleAddInspection}
                  onDeleteInspection={handleDeleteInspection}
                />
              )}
              {activeView === 'financial' && !isBroker && (
                <FinancialView
                  contracts={contracts}
                  payments={payments}
                  tenants={tenants}
                  owners={owners}
                  properties={properties}
                  receipts={receipts}
                  settings={settings}
                  onPaymentUpdate={handlePaymentUpdate}
                  onEnsureContract={handleEnsureContractForTenant}
                  onAddReceipt={handleAddReceipt}
                  onUpdateReceipt={handleUpdateReceipt}
                  onDeleteReceipt={handleDeleteReceipt}
                />
              )}
              {activeView === 'receipts' && !isBroker && (
                <ReceiptsView
                  receipts={receipts}
                  tenants={tenants}
                  owners={owners}
                  properties={properties}
                  settings={settings}
                  onAdd={handleAddReceipt}
                  onUpdate={handleUpdateReceipt}
                  onDelete={handleDeleteReceipt}
                  onNavigateToFinancial={() => setActiveView('financial')}
                />
              )}
              {activeView === 'reports' && !isBroker && (
                <ReportsView
                  contracts={contracts}
                  payments={payments}
                  tenants={tenants}
                  owners={owners}
                  properties={properties}
                  settings={settings}
                />
              )}
              {activeView === 'settings' && (
                <SettingsView
                  adminUsers={adminUsers}
                  currentUser={user}
                  settings={settings}
                  canManageAdmins={isAdmin}
                  backupPayload={
                    !isBroker
                      ? {
                          settings,
                          owners,
                          properties,
                          tenants,
                          contracts,
                          payments,
                          receipts,
                          leads,
                          inspections,
                        }
                      : undefined
                  }
                  onUpdateSettings={setSettings}
                  onAddUser={handleAddAdminUser}
                  onUpdateUser={handleUpdateAdminUser}
                  onDeleteUser={handleDeleteAdminUser}
                  onSaveSettings={async () => {
                    const saved = await db.settings.upsert(settings);
                    setSettings(saved);
                    localStorage.setItem('michelle_settings', JSON.stringify(saved));
                  }}
                  onImportPortfolio={!isBroker ? handleImportPortfolio : undefined}
                  isImportingPortfolio={isImportingPortfolio}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function ViewLoading() {
  return (
    <div className="flex items-center justify-center p-20">
      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function NavItem({
  active,
  onClick,
  icon,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl transition-all text-xs font-bold ${
        active
          ? 'bg-primary text-white shadow-lg shadow-primary/20'
          : 'text-text-muted hover:text-text hover:bg-surface2'
      }`}
    >
      <span className="flex items-center gap-3">
        {icon}
        {label}
      </span>
      {badge !== undefined && badge > 0 && (
        <span
          className={`px-2 py-0.5 rounded-full text-[0.62rem] font-black ${
            active ? 'bg-white text-primary' : 'bg-primary/20 text-primary'
          }`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}
