'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Home, Mail, Lock, Globe, Bell, LogOut, LayoutDashboard, UserCircle, Users, DollarSign, Printer, BarChart3, Settings, Plus, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Image from 'next/image';
import { User, Owner, Tenant, Property, Contract, Payment, Receipt, AdminUser, AppSettings } from '@/lib/types';
import { useRealEstateData } from '@/hooks/useRealEstateData';
import { db } from '@/lib/supabase-service';

import dynamic from 'next/dynamic';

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

export default function MichelleApp() {
  const [currentPage, setCurrentPage] = useState<'imoveis' | 'sobre'>('imoveis');
  const [activeView, setActiveView] = useState('dashboard');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const defaultSettings: AppSettings = {
    name: "Michelle Machado",
    cnpj: "",
    creci: "58340 F",
    phone: "(53) 99165-1608",
    email: "michellecorretoradeimoveis@gmail.com",
    logo: "https://picsum.photos/seed/logo/200/200",
    darkMode: true
  };

  const [settings, setSettings] = useState<AppSettings>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('michelle_settings');
      if (saved) return JSON.parse(saved);
    }
    return defaultSettings;
  });

  // Carrega settings do Supabase ao iniciar
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const remote = await db.settings.get();
        if (remote) {
          setSettings(remote);
          localStorage.setItem('michelle_settings', JSON.stringify(remote));
        }
      } catch (err) {
        console.warn('Não foi possível carregar configurações do banco:', err);
      }
    };
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      loadSettings();
    }
  }, []);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);

  const {
    isLoggedIn, showPublic, user, loginError, isLoading, isDataLoading,
    owners, tenants, properties, contracts, payments, receipts, adminUsers,

    setShowPublic, setAdminUsers,
    handleLogin, handleLogout,
    handleAddOwner, handleUpdateOwner, handleDeleteOwner,
    handleAddTenant, handleUpdateTenant, handleDeleteTenant,
    handleAddProperty, handleUpdateProperty, handleDeleteProperty,
    handleAddContract, handleUpdateContract, handleDeleteContract, handleEndContract,
    handlePaymentUpdate, handleAddReceipt, handleUpdateReceipt, handleDeleteReceipt
  } = useRealEstateData();

  const notifications = useMemo(() => {
    const alerts: { id: string; title: string; type: 'vencendo' | 'atrasado'; detail?: string }[] = [];
    
    // Contratos vencendo nos próximos 30 dias
    const today = new Date();
    const next30 = new Date();
    next30.setDate(today.getDate() + 30);
    
    contracts.filter(c => c.status === 'Ativo' || c.status === 'Vencendo').forEach(c => {
      if (!c.endDate) return;
      
      let s = c.endDate;
      if (s.includes('/')) {
        const [d, m, y] = s.split('/');
        s = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
      }
      const endDate = new Date(s + 'T12:00:00');
      
      if (!isNaN(endDate.getTime()) && endDate >= today && endDate <= next30) {
        const prop = properties.find(p => p.id === c.propertyId);
        alerts.push({
          id: `cont-${c.id}`,
          title: `Contrato vencendo`,
          detail: `${prop?.address || 'Imóvel'} em ${endDate.toLocaleDateString('pt-BR')}`,
          type: 'vencendo'
        });
      }
    });
    
    // Aluguéis atrasados
    payments.filter(p => p.status === 'Atrasado').forEach(p => {
       const contract = contracts.find(c => c.id === p.contractId);
       const prop = properties.find(pr => pr.id === contract?.propertyId);
       alerts.push({
         id: `pay-${p.id}`,
         title: `Aluguel atrasado`,
         detail: `${prop?.address || 'Imóvel'} (Ref: ${p.competence})`,
         type: 'atrasado'
       });
    });
    
    return alerts;
  }, [contracts, payments, properties]);

  const handleLoginFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleLogin(email, password);
  };

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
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

  if (showPublic) {
    if (currentPage === 'sobre') {
      return <SobrePage settings={settings} onBack={() => setCurrentPage('imoveis')} onGoToLogin={() => setShowPublic(false)} />;
    }
    return (
      <PublicPropertiesView
        properties={properties}
        settings={settings}
        onGoToLogin={() => setShowPublic(false)}
        onGoToAbout={() => setCurrentPage('sobre')}
      />
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="relative h-screen w-full bg-sidebar-bg flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(200,169,110,0.12)_0%,transparent_70%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[linear-gradient(var(--sidebar-border)_1px,transparent_1px),linear-gradient(90deg,var(--sidebar-border)_1px,transparent_1px)] bg-[length:48px_48px] opacity-40" />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative bg-surface border border-border p-10 rounded-[20px] w-[420px] shadow-[0_32px_64px_rgba(0,0,0,0.6)]"
        >
          <div className="flex flex-col items-center text-center mb-10">
            <div className="w-full max-w-[240px] aspect-[2/1] bg-primary/5 rounded-2xl flex items-center justify-center text-white shadow-2xl shadow-primary/10 overflow-hidden mb-6 p-4 border border-border/50">
              {settings.logo ? (
                <div className="relative w-full h-full">
                  <Image 
                    src={settings.logo} 
                    alt="Logo" 
                    fill 
                    className="object-contain" 
                    priority
                  />
                </div>
              ) : (
                <Home size={48} className="text-primary" />
              )}
            </div>
            <div className="space-y-1">
              <div className="text-2xl font-black tracking-tight text-primary uppercase leading-tight">{settings.name}</div>
              <div className="text-[0.7rem] font-bold tracking-[0.4em] text-text-muted uppercase">Gestão Imobiliária</div>
            </div>
          </div>

          <p className="text-[0.85rem] text-text-muted mb-8">Sistema de Gestão Imobiliária Avançada</p>

          <form onSubmit={handleLoginFormSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="block text-[0.75rem] font-bold text-text-soft uppercase tracking-wider">E-mail</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" size={20} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="w-full pl-11 pr-4 py-3 bg-surface2 border border-border rounded-xl text-text text-sm focus:border-primary focus:ring-4 focus:ring-primary/15"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-[0.75rem] font-bold text-text-soft uppercase tracking-wider">Senha</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" size={20} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-4 py-3 bg-surface2 border border-border rounded-xl text-text text-sm focus:border-primary focus:ring-4 focus:ring-primary/15"
                />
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

          <div className="mt-6 pt-6 border-t border-border">
            <button
              onClick={() => setShowPublic(true)}
              className="w-full py-3 bg-surface2 border border-border text-text-soft rounded-xl font-bold text-sm hover:border-primary transition-all flex items-center justify-center gap-2"
            >
              <Globe size={18} /> Ver Imóveis Disponíveis
            </button>
          </div>

          {loginError && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-4 p-3 bg-danger/10 border border-danger/25 rounded-lg text-danger text-[0.85rem]"
            >
              E-mail ou senha incorretos.
            </motion.div>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-bg text-text">
      {/* Sidebar */}
      <aside className="w-64 min-w-[256px] bg-sidebar-bg border-r border-sidebar-border flex flex-col p-6">
        <div className="px-2 pb-10">
          <div className="flex flex-col items-center">
            <div 
              className="w-full aspect-[2/1] bg-primary/5 rounded-2xl flex items-center justify-center text-white shadow-2xl shadow-primary/10 overflow-hidden cursor-pointer group relative transition-all hover:bg-primary/10" 
              onClick={() => settings.logo && window.open(settings.logo, '_blank')} 
              title="Ver logo em tamanho real"
            >
              {settings.logo ? (
                <div className="relative w-full h-full">
                  <Image 
                    src={settings.logo} 
                    alt="Logo" 
                    fill 
                    className="object-contain p-2 transition-transform duration-500 group-hover:scale-105" 
                  />
                </div>
              ) : (
                <Home size={32} className="text-primary" />
              )}
            </div>
            
            <div className="mt-4 text-center">
              <div className="text-sm font-black tracking-tight text-primary uppercase">{settings.name}</div>
              <div className="text-[0.6rem] font-bold tracking-[0.3em] text-text-muted uppercase mt-1">Gestão Imobiliária</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto">
          <div className="space-y-1">
            <div className="px-3 text-[0.65rem] font-bold text-text-muted uppercase tracking-widest mb-2">Menu Principal</div>
            <NavItem active={activeView === 'dashboard'} onClick={() => setActiveView('dashboard')} icon={<LayoutDashboard size={18} />} label="Dashboard" />
            <NavItem active={activeView === 'owners'} onClick={() => setActiveView('owners')} icon={<UserCircle size={18} />} label="Proprietários" />
            <NavItem active={activeView === 'properties'} onClick={() => setActiveView('properties')} icon={<Home size={18} />} label="Imóveis" />
            <NavItem active={activeView === 'tenants'} onClick={() => setActiveView('tenants')} icon={<Users size={18} />} label="Inquilinos" />
          </div>

          <div className="space-y-1">
            <div className="px-3 text-[0.65rem] font-bold text-text-muted uppercase tracking-widest mb-2">Operacional</div>
            <NavItem active={activeView === 'financial'} onClick={() => setActiveView('financial')} icon={<DollarSign size={18} />} label="Financeiro" />
            <NavItem active={activeView === 'receipts'} onClick={() => setActiveView('receipts')} icon={<Printer size={18} />} label="Recibos" />
          </div>

          <div className="space-y-1">
            <div className="px-3 text-[0.65rem] font-bold text-text-muted uppercase tracking-widest mb-2">Sistema</div>
            <NavItem active={activeView === 'reports'} onClick={() => setActiveView('reports')} icon={<BarChart3 size={18} />} label="Relatórios" />
            <NavItem active={activeView === 'settings'} onClick={() => setActiveView('settings')} icon={<Settings size={18} />} label="Configurações" />
          </div>
        </nav>

        <div className="mt-auto pt-5 border-t border-sidebar-border">
          <div className="flex items-center gap-3 px-3 mb-5">
            <div className="w-8 h-8 rounded-full bg-surface3 flex items-center justify-center text-xs font-bold border border-border">
              {user?.name.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold truncate">{user?.name}</div>
              <div className="text-[0.65rem] text-text-muted truncate">{user?.role}</div>
            </div>
          </div>
          <button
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
        <header className="h-16 border-b border-border/50 flex items-center justify-between px-8 bg-surface/50 backdrop-blur-xl z-20 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="text-xs font-medium text-text-muted flex items-center gap-2">
              <Calendar size={14} /> {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
            </div>
          </div>
          <div className="flex items-center gap-4 relative">
            <button 
              onClick={() => setShowNotifications(!showNotifications)}
              className={`relative p-2 hover:bg-surface2 rounded-xl transition-all ${showNotifications ? 'bg-primary/10 text-primary' : 'text-text-muted'}`}
            >
              <Bell size={18} />
              {notifications.length > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 bg-danger rounded-full border-2 border-bg animate-pulse" />
              )}
            </button>

            <AnimatePresence>
              {showNotifications && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute right-0 top-12 w-80 bg-surface border border-border rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.4)] z-[60] overflow-hidden"
                >
                  <div className="p-4 border-b border-border bg-surface2 flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-widest text-primary">Notificações</span>
                    <span className="text-[0.65rem] bg-danger/10 text-danger px-2 py-0.5 rounded-full font-bold">{notifications.length} Alertas</span>
                  </div>
                  <div className="max-h-[360px] overflow-y-auto custom-scrollbar">
                    {notifications.length === 0 ? (
                      <div className="p-10 text-center text-text-muted text-xs italic">Nenhuma nova notificação</div>
                    ) : (
                      notifications.map((n: any) => (
                        <div key={n.id} className="p-4 border-b border-border hover:bg-surface2 transition-all cursor-pointer group">
                          <div className="flex gap-3">
                            <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${n.type === 'atrasado' ? 'bg-danger' : 'bg-primary'}`} />
                            <div>
                              <div className="text-[0.7rem] font-bold uppercase tracking-wide group-hover:text-primary transition-colors">{n.title}</div>
                              <div className="text-[0.75rem] text-text-muted mt-1 leading-relaxed">{n.detail}</div>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="p-3 bg-surface2 text-center">
                    <button onClick={() => setShowNotifications(false)} className="text-[0.65rem] font-bold text-text-muted hover:text-primary uppercase tracking-widest">Fechar Painel</button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        {/* View Content */}
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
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
                />
              )}
              {activeView === 'owners' && (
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
                  onAdd={handleAddProperty}
                  onUpdate={handleUpdateProperty}
                  onDelete={handleDeleteProperty}
                />
              )}
              {activeView === 'contracts' && (
                <ContractsView
                  contracts={contracts}
                  owners={owners}
                  tenants={tenants}
                  properties={properties}
                  onAdd={handleAddContract}
                  onUpdate={handleUpdateContract}
                  onDelete={handleDeleteContract}
                  onEndContract={handleEndContract}
                />
              )}
              {activeView === 'financial' && (
                <FinancialView
                  contracts={contracts}
                  payments={payments}
                  tenants={tenants}
                  owners={owners}
                  properties={properties}
                  receipts={receipts}
                  settings={settings}
                  onPaymentUpdate={handlePaymentUpdate}
                  onAddReceipt={handleAddReceipt}
                  onDeleteReceipt={handleDeleteReceipt}
                />
              )}
              {activeView === 'receipts' && (
                <ReceiptsView
                  receipts={receipts}
                  tenants={tenants}
                  owners={owners}
                  properties={properties}
                  settings={settings}
                  onAdd={handleAddReceipt}
                  onUpdate={handleUpdateReceipt}
                  onDelete={handleDeleteReceipt}
                />
              )}
              {activeView === 'reports' && (
                <ReportsView
                  contracts={contracts}
                  payments={payments}
                  tenants={tenants}
                  owners={owners}
                  properties={properties}
                />
              )}
              {activeView === 'settings' && (
                <SettingsView
                  adminUsers={adminUsers}
                  settings={settings}
                  onUpdateSettings={setSettings}
                  onAddUser={(u) => setAdminUsers(p => [...p, u as AdminUser])}
                  onDeleteUser={(id) => setAdminUsers(p => p.filter(u => u.id !== id))}
                  onSaveSettings={async () => {
                    try {
                      const saved = await db.settings.upsert(settings);
                      setSettings(saved);
                      localStorage.setItem('michelle_settings', JSON.stringify(saved));
                    } catch (err) {
                      console.error('Erro ao salvar configurações:', err);
                      throw err;
                    }
                  }}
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
      <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function NavItem({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-xs font-bold ${active ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-text-muted hover:text-text hover:bg-surface2'}`}
    >
      {icon}
      {label}
    </button>
  );
}
