'use client';

import React, { useState, useMemo } from 'react';
import {
  Building2,
  Lock,
  UserPlus,
  Users,
  Trash2,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  KeyRound,
  Edit2,
  Check,
  X,
  Link2,
  Database,
  Download,
  UploadCloud,
} from 'lucide-react';
import { Panel, FormField } from './ui/Shared';
import { AdminUser, AppSettings, User } from '@/lib/types';
import { formatCPF, formatPhone } from '@/lib/utils';
import { getSupabase } from '@/lib/supabase';
import { useToast } from './ui/Toast';

export default function SettingsView({
  adminUsers,
  currentUser,
  settings,
  canManageAdmins = true,
  backupPayload,
  onUpdateSettings,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  onSaveSettings,
  onImportPortfolio,
  isImportingPortfolio = false,
}: {
  adminUsers: AdminUser[];
  currentUser?: User | null;
  settings: AppSettings;
  canManageAdmins?: boolean;
  backupPayload?: Record<string, any>;
  onUpdateSettings: (settings: AppSettings) => void;
  onAddUser: (user: Omit<AdminUser, 'id'> & { id?: string }) => Promise<void> | void;
  onUpdateUser?: (
    id: string,
    updates: { name: string; role: string },
    isCurrent?: boolean
  ) => Promise<void> | void;
  onDeleteUser: (id: string) => Promise<void> | void;
  onSaveSettings?: () => Promise<void>;
  onImportPortfolio?: () => Promise<void> | void;
  isImportingPortfolio?: boolean;
}) {
  const { toast, confirm } = useToast();
  const isBrokerOnly = currentUser?.role === 'Corretor';
  const [activeTab, setActiveTab] = useState<'general' | 'admins' | 'security'>(
    isBrokerOnly ? 'security' : 'general'
  );
  const [isSaving, setIsSaving] = useState(false);

  // Modo do formulário: criar novo login ou vincular conta já existente no Supabase Auth
  const [adminFormMode, setAdminFormMode] = useState<'create' | 'link'>('create');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminRole, setAdminRole] = useState('Administrador');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [isCreatingAdmin, setIsCreatingAdmin] = useState(false);
  const [sendingResetTo, setSendingResetTo] = useState<string | null>(null);

  // Edição inline de nome/cargo de administrador
  const [editingAdminId, setEditingAdminId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState('Administrador');

  // Estado real para alteração da própria senha
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Garante que o administrador logado sempre apareça na listagem (no topo)
  const combinedAdmins = useMemo(() => {
    const list: (AdminUser & { isCurrent?: boolean; isVirtual?: boolean })[] = adminUsers.map(
      a => ({
        ...a,
        isCurrent: Boolean(
          currentUser?.email && a.email.toLowerCase() === currentUser.email.toLowerCase()
        ),
      })
    );

    if (
      currentUser?.email &&
      !list.some(a => a.email.toLowerCase() === currentUser.email.toLowerCase())
    ) {
      list.unshift({
        id: currentUser.id,
        name: currentUser.name,
        email: currentUser.email,
        role: currentUser.role || 'Administrador',
        isCurrent: true,
        isVirtual: true,
      });
    } else {
      list.sort((a, b) => (a.isCurrent ? -1 : b.isCurrent ? 1 : a.name.localeCompare(b.name)));
    }

    return list;
  }, [adminUsers, currentUser]);

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      if (onSaveSettings) {
        await onSaveSettings();
      }
      toast.success('Configurações salvas com sucesso!');
    } catch {
      toast.error('Erro ao salvar configurações no banco de dados.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateOrLinkAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = adminName.trim();
    const cleanEmail = adminEmail.trim().toLowerCase();

    if (cleanName.length < 2) {
      toast.warning('Informe o nome completo do administrador.');
      return;
    }
    if (!cleanEmail) {
      toast.warning('Informe o e-mail de acesso.');
      return;
    }

    // Modo 1: apenas vincular conta já criada anteriormente no Supabase Auth
    if (adminFormMode === 'link') {
      setIsCreatingAdmin(true);
      try {
        await onAddUser({
          name: cleanName,
          email: cleanEmail,
          role: adminRole,
        });
        setAdminName('');
        setAdminEmail('');
        setAdminRole('Administrador');
        toast.success(`Conta ${cleanEmail} vinculada à lista de administradores!`);
      } finally {
        setIsCreatingAdmin(false);
      }
      return;
    }

    // Modo 2: criar nova conta no Supabase Auth + registrar na tabela admin_users
    if (adminPassword.length < 6) {
      toast.warning('A senha inicial deve ter pelo menos 6 caracteres.');
      return;
    }
    if (adminPassword !== adminConfirmPassword) {
      toast.error('A confirmação da senha inicial não confere.');
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      toast.error('Cliente Supabase não configurado.');
      return;
    }

    setIsCreatingAdmin(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        toast.error('Sua sessão expirou. Faça login novamente.');
        return;
      }

      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          password: adminPassword,
          role: adminRole,
        }),
      });

      const result = await res.json();
      if (!res.ok) {
        toast.error(result?.error || 'Não foi possível criar o administrador.');
        return;
      }

      await onAddUser({
        id: result.user?.id,
        name: cleanName,
        email: cleanEmail,
        role: adminRole,
      });

      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      setAdminConfirmPassword('');
      setAdminRole('Administrador');

      if (result.alreadyExistedInAuth) {
        toast.success(
          `O e-mail ${cleanEmail} já possuía conta de login e foi vinculado à lista de administradores!`
        );
      } else if (result.needsEmailConfirmation) {
        toast.info(
          `Administrador criado! Um e-mail de confirmação foi enviado para ${cleanEmail} para ativar o primeiro acesso.`
        );
      } else {
        toast.success(`Administrador ${cleanName} criado com sucesso e já liberado para login!`);
      }
    } catch (err: any) {
      toast.error('Erro ao criar administrador: ' + (err?.message || 'Tente novamente.'));
    } finally {
      setIsCreatingAdmin(false);
    }
  };

  const startEditAdmin = (admin: AdminUser) => {
    setEditingAdminId(admin.id);
    setEditName(admin.name);
    setEditRole(
      admin.role === 'admin' || admin.role === 'ADMIN'
        ? 'Administrador'
        : admin.role || 'Administrador'
    );
  };

  const saveEditAdmin = async (admin: AdminUser & { isCurrent?: boolean; isVirtual?: boolean }) => {
    if (!editName.trim()) {
      toast.warning('Informe um nome válido.');
      return;
    }
    if (admin.isVirtual) {
      await onAddUser({
        email: admin.email,
        name: editName.trim(),
        role: editRole,
      });
    } else if (onUpdateUser) {
      await onUpdateUser(
        admin.id,
        { name: editName.trim(), role: editRole },
        admin.isCurrent
      );
    }
    setEditingAdminId(null);
  };

  const handleSendPasswordReset = async (targetEmail: string) => {
    const supabase = getSupabase();
    if (!supabase) {
      toast.error('Cliente Supabase não configurado.');
      return;
    }

    setSendingResetTo(targetEmail);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: window.location.origin,
      });
      if (error) throw error;
      toast.success(`Link de redefinição de senha enviado para ${targetEmail}!`);
    } catch (err: any) {
      toast.error('Erro ao enviar e-mail de recuperação: ' + (err?.message || 'Tente mais tarde.'));
    } finally {
      setSendingResetTo(null);
    }
  };

  const handleRemoveAdmin = async (admin: AdminUser & { isCurrent?: boolean }) => {
    if (admin.isCurrent) {
      toast.warning('Você não pode remover seu próprio usuário logado.');
      return;
    }
    const ok = await confirm(
      `Deseja remover ${admin.name} (${admin.email}) da lista de administradores?`
    );
    if (!ok) return;
    await onDeleteUser(admin.id);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      toast.warning('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('A confirmação da nova senha não confere.');
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      toast.error('Cliente Supabase não configurado.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      if (currentPassword && currentUser?.email) {
        const { error: verifyErr } = await supabase.auth.signInWithPassword({
          email: currentUser.email,
          password: currentPassword,
        });
        if (verifyErr) {
          toast.error('A senha atual informada está incorreta.');
          setIsUpdatingPassword(false);
          return;
        }
      }

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Senha atualizada com sucesso!');
    } catch (err: any) {
      toast.error('Erro ao atualizar senha: ' + (err.message || 'Tente novamente.'));
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações</h1>
        <p className="text-sm text-text-muted">
          Gerencie os dados da Corretora de Imóveis, administradores e segurança de acesso
        </p>
      </div>

      <div className="flex flex-wrap bg-surface border border-border rounded-2xl p-1 w-fit gap-1">
        {(
          [
            ...(!isBrokerOnly ? [['general', 'Geral'] as const] : []),
            ...(canManageAdmins && !isBrokerOnly
              ? [['admins', 'Administradores'] as const]
              : []),
            ['security', 'Segurança'] as const,
          ]
        ).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-5 sm:px-6 py-2.5 rounded-xl transition-all text-sm font-bold ${
              activeTab === tab
                ? 'bg-surface2 text-primary shadow-sm'
                : 'text-text-muted hover:text-text'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Panel title="Dados da Corretora de Imóveis" icon={<Building2 size={18} />}>
            <div className="space-y-4">
              <div className="p-4 bg-surface2 border border-border rounded-xl space-y-3">
                <div className="flex items-center gap-4">
                  <div
                    className="w-16 h-16 rounded-lg overflow-hidden border border-border bg-white flex items-center justify-center cursor-pointer shrink-0"
                    onClick={() => settings.logo && window.open(settings.logo, '_blank')}
                    title="Clique para ver em tamanho real"
                  >
                    {settings.logo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={settings.logo}
                        alt="Logo"
                        className="max-w-full max-h-full object-contain"
                      />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-bold mb-1">Logo da Corretora de Imóveis</div>
                    <div className="text-[0.65rem] text-text-muted">
                      Insira qualquer URL de imagem online. Proporção recomendada: 1:1 ou 2:1.
                    </div>
                  </div>
                </div>
                <FormField
                  label="URL do Logo"
                  value={settings.logo}
                  onChange={e => onUpdateSettings({ ...settings, logo: e.target.value })}
                  placeholder="https://..."
                />
              </div>

              <FormField
                label="Nome da Corretora de Imóveis"
                value={settings.name}
                onChange={e => onUpdateSettings({ ...settings, name: e.target.value })}
              />

              <div className="p-4 bg-primary/10 border border-primary/35 rounded-xl space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[0.7rem] font-black uppercase tracking-wider text-primary">
                    Registro Profissional em Destaque
                  </span>
                  {settings.creci && (
                    <span className="px-2.5 py-0.5 rounded-full bg-primary text-white text-[0.65rem] font-black uppercase tracking-wider">
                      CRECI {settings.creci}
                    </span>
                  )}
                </div>
                <FormField
                  label="CRECI *"
                  value={settings.creci}
                  onChange={e => onUpdateSettings({ ...settings, creci: e.target.value })}
                  placeholder="Ex: 58340 F"
                />
              </div>

              <FormField
                label="CPF da Corretora"
                value={formatCPF(settings.cnpj || '')}
                onChange={e =>
                  onUpdateSettings({ ...settings, cnpj: formatCPF(e.target.value) })
                }
                placeholder="000.000.000-00"
              />
              <FormField
                label="Telefone / WhatsApp de Contato"
                value={settings.phone}
                onChange={e =>
                  onUpdateSettings({ ...settings, phone: formatPhone(e.target.value) })
                }
                placeholder="(53) 99999-9999"
              />
              <FormField
                label="E-mail Administrativo"
                type="email"
                value={settings.email}
                onChange={e => onUpdateSettings({ ...settings, email: e.target.value })}
              />
              <FormField
                label="Chave PIX da Corretora (usada nas cobranças por WhatsApp)"
                placeholder="CPF, E-mail, Celular ou Chave Aleatória"
                value={settings.pixKey || ''}
                onChange={e => onUpdateSettings({ ...settings, pixKey: e.target.value })}
              />
              <button
                type="button"
                onClick={handleSaveSettings}
                disabled={isSaving}
                className="px-6 py-3 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {isSaving && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                {isSaving ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </Panel>

          {backupPayload && (
            <Panel title="Backup Completo do Sistema" icon={<Database size={18} />}>
              <div className="space-y-4">
                <p className="text-sm text-text-soft leading-relaxed">
                  Gere a qualquer momento uma cópia completa de segurança com todos os cadastros da
                  Corretora de Imóveis (Proprietários, Imóveis, Inquilinos, Contratos, Vistorias,
                  Leads, Financeiro e Recibos).
                </p>
                <div className="grid grid-cols-2 gap-3 p-4 bg-surface2 border border-border rounded-2xl text-xs">
                  <div>
                    <span className="text-text-muted">Proprietários:</span>{' '}
                    <strong>{backupPayload.owners?.length ?? 0}</strong>
                  </div>
                  <div>
                    <span className="text-text-muted">Imóveis:</span>{' '}
                    <strong>{backupPayload.properties?.length ?? 0}</strong>
                  </div>
                  <div>
                    <span className="text-text-muted">Inquilinos:</span>{' '}
                    <strong>{backupPayload.tenants?.length ?? 0}</strong>
                  </div>
                  <div>
                    <span className="text-text-muted">Contratos:</span>{' '}
                    <strong>{backupPayload.contracts?.length ?? 0}</strong>
                  </div>
                  <div>
                    <span className="text-text-muted">Pagamentos:</span>{' '}
                    <strong>{backupPayload.payments?.length ?? 0}</strong>
                  </div>
                  <div>
                    <span className="text-text-muted">Recibos:</span>{' '}
                    <strong>{backupPayload.receipts?.length ?? 0}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const dateStr = new Date().toISOString().slice(0, 10);
                    const json = JSON.stringify(
                      {
                        exportedAt: new Date().toISOString(),
                        system: settings.name,
                        ...backupPayload,
                      },
                      null,
                      2
                    );
                    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `backup-corretora-${dateStr}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success('Backup completo baixado com sucesso!');
                  }}
                  className="w-full py-3.5 bg-surface2 border border-primary/40 text-primary rounded-xl font-bold text-sm hover:bg-primary hover:text-white transition-all flex items-center justify-center gap-2"
                >
                  <Download size={18} /> Baixar Backup Geral (JSON)
                </button>
                {onImportPortfolio && (
                  <button
                    type="button"
                    disabled={isImportingPortfolio}
                    onClick={onImportPortfolio}
                    className="w-full py-3.5 bg-primary/10 border border-primary/40 text-primary rounded-xl font-bold text-sm hover:bg-primary hover:text-white transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <UploadCloud size={18} />
                    {isImportingPortfolio
                      ? 'Importando carteira da planilha...'
                      : 'Sincronizar Carteira da Planilha (43 Imóveis)'}
                  </button>
                )}
              </div>
            </Panel>
          )}
        </div>
      )}

      {activeTab === 'admins' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <Panel title="Adicionar Administrador" icon={<UserPlus size={18} />}>
              <div className="flex bg-surface2 border border-border rounded-xl p-1 mb-5">
                <button
                  type="button"
                  onClick={() => setAdminFormMode('create')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    adminFormMode === 'create'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  <UserPlus size={14} /> Criar Nova Conta
                </button>
                <button
                  type="button"
                  onClick={() => setAdminFormMode('link')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    adminFormMode === 'link'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  <Link2 size={14} /> Conta Já Existente
                </button>
              </div>

              <form onSubmit={handleCreateOrLinkAdmin} className="space-y-4">
                <FormField
                  label="Nome Completo"
                  placeholder="Ex: Michelle Machado"
                  value={adminName}
                  onChange={e => setAdminName(e.target.value)}
                  required
                />
                <FormField
                  label="E-mail de Acesso"
                  type="email"
                  placeholder="contato@michellecorretoradeimoveis.com.br"
                  value={adminEmail}
                  onChange={e => setAdminEmail(e.target.value)}
                  required
                />
                <div className="space-y-2">
                  <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                    Perfil / Cargo
                  </label>
                  <select
                    value={adminRole}
                    onChange={e => setAdminRole(e.target.value)}
                    className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
                  >
                    <option value="Administrador">Administrador</option>
                    <option value="Gestor">Gestor</option>
                    <option value="Corretor">Corretor</option>
                  </select>
                </div>

                {adminFormMode === 'create' ? (
                  <>
                    <div className="space-y-2">
                      <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                        Senha Inicial <span className="text-danger">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type={showAdminPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={adminPassword}
                          onChange={e => setAdminPassword(e.target.value)}
                          placeholder="Mínimo de 6 caracteres"
                          className="w-full p-3 pr-11 bg-surface2 border border-border rounded-xl text-text text-sm focus:border-primary transition-all outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAdminPassword(v => !v)}
                          aria-label="Mostrar ou ocultar senha"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                        >
                          {showAdminPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>

                    <FormField
                      label="Confirmar Senha Inicial"
                      type={showAdminPassword ? 'text' : 'password'}
                      placeholder="Repita a senha inicial"
                      value={adminConfirmPassword}
                      onChange={e => setAdminConfirmPassword(e.target.value)}
                      required
                    />

                    <div className="p-3 bg-primary/5 border border-primary/15 rounded-xl text-xs text-text-soft leading-relaxed">
                      Cria um novo login e senha no sistema e já adiciona o usuário na lista
                      compartilhada de administradores.
                    </div>
                  </>
                ) : (
                  <div className="p-3 bg-primary/5 border border-primary/15 rounded-xl text-xs text-text-soft leading-relaxed">
                    Use esta opção se a pessoa <strong>já possui login ativo</strong> (criado antes
                    no Supabase) e você deseja apenas exibi-la na lista compartilhada sem alterar a
                    senha dela.
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isCreatingAdmin}
                  className="w-full py-3 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isCreatingAdmin ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : adminFormMode === 'create' ? (
                    <UserPlus size={18} />
                  ) : (
                    <Link2 size={18} />
                  )}
                  {isCreatingAdmin
                    ? 'Salvando...'
                    : adminFormMode === 'create'
                    ? 'Criar Administrador'
                    : 'Vincular Administrador'}
                </button>
              </form>
            </Panel>
          </div>

          <div className="lg:col-span-7">
            <Panel
              title={`Administradores com Acesso (${combinedAdmins.length})`}
              icon={<Users size={18} />}
            >
              <div className="space-y-3">
                {combinedAdmins.map(admin => {
                  const isEditing = editingAdminId === admin.id;
                  return (
                    <div
                      key={admin.id || admin.email}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-surface2 border border-border rounded-2xl"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-full bg-primary/15 text-primary border border-primary/30 flex items-center justify-center font-black text-sm uppercase shrink-0">
                          {admin.name?.charAt(0) || admin.email.charAt(0)}
                        </div>
                        {isEditing ? (
                          <div className="flex flex-col sm:flex-row gap-2 flex-1">
                            <input
                              type="text"
                              value={editName}
                              onChange={e => setEditName(e.target.value)}
                              placeholder="Nome completo"
                              className="flex-1 px-3 py-1.5 bg-surface border border-border rounded-lg text-sm text-text focus:border-primary"
                            />
                            <select
                              value={editRole}
                              onChange={e => setEditRole(e.target.value)}
                              className="px-3 py-1.5 bg-surface border border-border rounded-lg text-xs font-bold text-text focus:border-primary"
                            >
                              <option value="Administrador">Administrador</option>
                              <option value="Gestor">Gestor</option>
                              <option value="Corretor">Corretor</option>
                            </select>
                          </div>
                        ) : (
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold truncate">{admin.name}</span>
                              {admin.isCurrent && (
                                <span className="px-2 py-0.5 rounded-full text-[0.6rem] font-black uppercase tracking-wider bg-success/15 text-success border border-success/30">
                                  Você
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded-full text-[0.6rem] font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                                {admin.role === 'admin' ? 'Administrador' : admin.role || 'Administrador'}
                              </span>
                            </div>
                            <div className="text-xs text-text-muted truncate flex items-center gap-1.5 mt-0.5">
                              <Mail size={12} /> {admin.email}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => saveEditAdmin(admin)}
                              title="Salvar"
                              className="p-2 bg-success/15 border border-success/30 rounded-xl text-success hover:bg-success/25 transition-all"
                            >
                              <Check size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingAdminId(null)}
                              title="Cancelar"
                              className="p-2 bg-surface border border-border rounded-xl text-text-muted hover:text-text transition-all"
                            >
                              <X size={15} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditAdmin(admin)}
                              title="Editar nome ou cargo"
                              className="p-2 bg-surface border border-border rounded-xl text-text-muted hover:text-primary hover:border-primary transition-all"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              disabled={sendingResetTo === admin.email}
                              onClick={() => handleSendPasswordReset(admin.email)}
                              title="Enviar e-mail de redefinição de senha"
                              className="px-3 py-2 bg-surface border border-border rounded-xl text-xs font-bold text-text-soft hover:border-primary hover:text-primary transition-all flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <KeyRound size={14} />
                              {sendingResetTo === admin.email ? 'Enviando...' : 'Redefinir Senha'}
                            </button>
                            {!admin.isCurrent && !admin.isVirtual && (
                              <button
                                type="button"
                                onClick={() => handleRemoveAdmin(admin)}
                                title="Remover da lista"
                                className="p-2 bg-danger/10 border border-danger/20 rounded-xl text-danger hover:bg-danger/20 transition-all"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Panel title="Alterar Minha Senha" icon={<Lock size={18} />}>
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <FormField
                label="Senha Atual"
                type="password"
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
                placeholder="Digite sua senha atual"
                required
              />
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Nova Senha <span className="text-danger">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Mínimo de 6 caracteres"
                    className="w-full p-3 pr-11 bg-surface2 border border-border rounded-xl text-text text-sm focus:border-primary transition-all outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(v => !v)}
                    aria-label="Mostrar ou ocultar nova senha"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                  >
                    {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
              <FormField
                label="Confirmar Nova Senha"
                type={showNewPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Repita a nova senha"
                required
              />
              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="px-6 py-3 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {isUpdatingPassword && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                {isUpdatingPassword ? 'Atualizando...' : 'Atualizar Senha'}
              </button>
            </form>
          </Panel>

          <Panel title="Recuperação de Acesso por E-mail" icon={<ShieldCheck size={18} />}>
            <div className="space-y-4">
              <p className="text-sm text-text-soft leading-relaxed">
                Caso esqueça sua senha no futuro, basta clicar em{' '}
                <strong className="text-primary">&ldquo;Esqueci minha senha&rdquo;</strong> na tela
                de login para receber um link seguro de redefinição no seu e-mail cadastrado.
              </p>
              {currentUser?.email && (
                <div className="p-4 bg-surface2 border border-border rounded-2xl space-y-3">
                  <div className="text-xs text-text-muted uppercase font-bold tracking-wider">
                    Seu e-mail de recuperação atual
                  </div>
                  <div className="text-sm font-bold text-primary">{currentUser.email}</div>
                  <button
                    type="button"
                    disabled={sendingResetTo === currentUser.email}
                    onClick={() => handleSendPasswordReset(currentUser.email)}
                    className="px-4 py-2.5 bg-surface border border-border rounded-xl text-xs font-bold hover:border-primary hover:text-primary transition-all flex items-center gap-2 disabled:opacity-50"
                  >
                    <KeyRound size={15} />
                    {sendingResetTo === currentUser.email
                      ? 'Enviando e-mail...'
                      : 'Testar envio de link de recuperação'}
                  </button>
                </div>
              )}
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
