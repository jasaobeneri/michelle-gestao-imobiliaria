'use client';

import React, { useState } from 'react';
import { Building2, Lock, ShieldCheck } from 'lucide-react';
import { Panel, FormField } from './ui/Shared';
import { AdminUser, AppSettings } from '@/lib/types';
import { formatPhone } from '@/lib/utils';

export default function SettingsView({
  adminUsers,
  settings,
  onUpdateSettings,
  onAddUser,
  onDeleteUser,
  onSaveSettings,
}: {
  adminUsers: AdminUser[];
  settings: AppSettings;
  onUpdateSettings: (settings: AppSettings) => void;
  onAddUser: (user: Omit<AdminUser, 'id'>) => void;
  onDeleteUser: (id: string) => void;
  onSaveSettings?: () => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState('general');
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // BUG FIX: salvar chama o handler real em vez de apenas alert()
  const handleSaveSettings = async () => {
    setIsSaving(true);
    setSaveMessage(null);
    try {
      if (onSaveSettings) {
        await onSaveSettings();
      }
      // As configurações já estão no estado via onUpdateSettings — persistência é responsabilidade do pai
      setSaveMessage('Configurações salvas com sucesso!');
      setTimeout(() => setSaveMessage(null), 3000);
    } catch {
      setSaveMessage('Erro ao salvar configurações.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações</h1>
        <p className="text-sm text-text-muted">Personalize sua experiência no sistema</p>
      </div>

      <div className="flex bg-surface border border-border rounded-2xl p-1 w-fit">
        {[['general', 'Geral'], ['security', 'Segurança']].map(([tab, label]) => (
          <button key={tab} onClick={() => setActiveTab(tab)} className={`px-6 py-2.5 rounded-xl transition-all text-sm font-bold ${activeTab === tab ? 'bg-surface2 text-primary shadow-sm' : 'text-text-muted hover:text-text'}`}>
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Panel title="Dados da Imobiliária" icon={<Building2 size={18} />}>
            <div className="space-y-4">
              {saveMessage && (
                <div className={`p-3 rounded-xl text-sm font-semibold ${saveMessage.includes('Erro') ? 'bg-danger/10 text-danger border border-danger/20' : 'bg-success/10 text-success border border-success/20'}`}>
                  {saveMessage}
                </div>
              )}
              <div className="p-4 bg-surface2 border border-border rounded-xl space-y-3">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-lg overflow-hidden border border-border bg-white flex items-center justify-center cursor-pointer" onClick={() => settings.logo && window.open(settings.logo, '_blank')} title="Clique para ver em tamanho real">
                    {settings.logo && <img src={settings.logo} alt="Logo" className="max-w-full max-h-full object-contain" />}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-bold mb-1">Logo da Imobiliária</div>
                    <div className="text-[0.65rem] text-text-muted">Insira qualquer URL de armazenamento online. Proporção recomendada: 1:1 ou 16:9.</div>
                  </div>
                </div>
                <FormField label="URL do Logo" value={settings.logo} onChange={e => onUpdateSettings({ ...settings, logo: e.target.value })} placeholder="https://imgur.com/..." />
              </div>
              <FormField label="Nome da Imobiliária" value={settings.name} onChange={e => onUpdateSettings({ ...settings, name: e.target.value })} />
              <FormField label="CRECI" value={settings.creci} onChange={e => onUpdateSettings({ ...settings, creci: e.target.value })} />
              <FormField label="Telefone de Contato" value={settings.phone} onChange={e => onUpdateSettings({ ...settings, phone: formatPhone(e.target.value) })} placeholder="(11) 99999-9999" />
              <FormField label="E-mail Administrativo" value={settings.email} onChange={e => onUpdateSettings({ ...settings, email: e.target.value })} />
              <button onClick={handleSaveSettings} disabled={isSaving} className="px-6 py-3 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all disabled:opacity-50 flex items-center gap-2">
                {isSaving && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {isSaving ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </Panel>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="max-w-2xl space-y-6">
          <Panel title="Alterar Senha" icon={<Lock size={18} />}>
            <div className="space-y-4">
              <FormField label="Senha Atual" type="password" />
              <FormField label="Nova Senha" type="password" />
              <FormField label="Confirmar Nova Senha" type="password" />
              <button className="px-6 py-3 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all">
                Atualizar Senha
              </button>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
