'use client';

import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  Search,
  MessageCircle,
  Plus,
  Trash2,
  Calendar,
  Building2,
  Phone,
  Mail,
  FileText,
} from 'lucide-react';
import { Lead, Property } from '@/lib/types';
import { Modal, FormField } from './ui/Shared';
import { formatPhone, formatWhatsAppNumber, maskPhone, formatDateBR } from '@/lib/utils';
import { useToast } from './ui/Toast';

export default function LeadsView({
  leads,
  properties,
  canDelete = true,
  onAdd,
  onUpdate,
  onDelete,
}: {
  leads: Lead[];
  properties: Property[];
  canDelete?: boolean;
  onAdd: (lead: Omit<Lead, 'id'>) => Promise<void> | void;
  onUpdate: (id: string, updates: Partial<Lead>) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
}) {
  const { confirm } = useToast();
  const [activeTab, setActiveTab] = useState<'Todos' | 'Interesse' | 'Captacao'>('Todos');
  const [statusFilter, setStatusFilter] = useState<string>('Todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newType, setNewType] = useState<'Interesse' | 'Captacao'>('Interesse');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPropId, setNewPropId] = useState('');
  const [newMessage, setNewMessage] = useState('');

  const filteredLeads = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return leads.filter(l => {
      const matchTab = activeTab === 'Todos' || l.type === activeTab;
      const matchStatus = statusFilter === 'Todos' || l.status === statusFilter;
      const matchSearch =
        !term ||
        l.name.toLowerCase().includes(term) ||
        l.phone.includes(term) ||
        (l.propertyTitle && l.propertyTitle.toLowerCase().includes(term)) ||
        (l.offeredNeighborhood && l.offeredNeighborhood.toLowerCase().includes(term));
      return matchTab && matchStatus && matchSearch;
    });
  }, [leads, activeTab, statusFilter, searchTerm]);

  const counts = useMemo(() => {
    return {
      novos: leads.filter(l => l.status === 'Novo').length,
      visitas: leads.filter(l => l.type === 'Interesse').length,
      captacoes: leads.filter(l => l.type === 'Captacao').length,
    };
  }, [leads]);

  const buildLeadWhatsApp = (lead: Lead) => {
    const num = formatWhatsAppNumber(lead.phone, '');
    const msg =
      lead.type === 'Captacao'
        ? `Olá ${lead.name}! Tudo bem? Aqui é de Michelle Machado — Corretora de Imóveis. Recebemos o cadastro do seu imóvel (${
            lead.offeredType || 'Imóvel'
          } no bairro ${lead.offeredNeighborhood || ''}) para ${
            lead.offeredPurpose || 'avaliação'
          }. Podemos conversar?`
        : `Olá ${lead.name}! Tudo bem? Aqui é de Michelle Machado — Corretora de Imóveis. Recebemos seu interesse${
            lead.propertyTitle ? ` no imóvel (${lead.propertyTitle})` : ''
          }. Vamos agendar sua visita?`;
    return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
  };

  const handleCreateManualLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    const selectedProp = properties.find(p => p.id === newPropId);
    await onAdd({
      type: newType,
      name: newName.trim(),
      phone: newPhone.trim(),
      email: newEmail.trim(),
      propertyId: selectedProp?.id,
      propertyTitle: selectedProp
        ? `${selectedProp.type} - ${selectedProp.address} (${selectedProp.neighborhood})`
        : '',
      message: newMessage.trim(),
      status: 'Novo',
    });
    setNewName('');
    setNewPhone('');
    setNewEmail('');
    setNewPropId('');
    setNewMessage('');
    setIsNewModalOpen(false);
  };

  const statusColors: Record<Lead['status'], string> = {
    Novo: 'bg-primary/15 text-primary border-primary/30',
    'Em Atendimento': 'bg-info/15 text-info border-info/30',
    Convertido: 'bg-success/15 text-success border-success/30',
    Arquivado: 'bg-surface3 text-text-muted border-border',
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Leads & Captação</h1>
          <p className="text-sm text-text-muted">
            Pedidos de visita da vitrine pública e imóveis enviados por proprietários
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsNewModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all w-fit"
        >
          <Plus size={18} /> Novo Lead Manual
        </button>
      </div>

      <div className="flex flex-col gap-3 bg-surface border border-border rounded-xl p-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="flex flex-wrap gap-1 p-1 bg-surface2 border border-border rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('Todos')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'Todos' ? 'bg-primary text-white' : 'text-text-muted'
              }`}
            >
              Todos ({leads.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('Interesse')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'Interesse' ? 'bg-primary text-white' : 'text-text-muted'
              }`}
            >
              Visitas / Interessados ({counts.visitas})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('Captacao')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'Captacao' ? 'bg-primary text-white' : 'text-text-muted'
              }`}
            >
              Captação de Imóveis ({counts.captacoes})
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 flex-1 md:max-w-md">
            <div className="flex-1 flex items-center gap-2 bg-surface2 border border-border rounded-lg px-3 py-2">
              <Search size={16} className="text-text-muted shrink-0" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar nome, WhatsApp ou bairro..."
                className="bg-transparent border-none text-sm w-full outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="bg-surface2 border border-border rounded-lg px-3 py-2 text-xs font-bold outline-none"
            >
              <option value="Todos">Todos os Status</option>
              <option value="Novo">Novos ({counts.novos})</option>
              <option value="Em Atendimento">Em Atendimento</option>
              <option value="Convertido">Convertidos</option>
              <option value="Arquivado">Arquivados</option>
            </select>
          </div>
        </div>
      </div>

      {filteredLeads.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl py-16 px-6 text-center">
          <div className="flex flex-col items-center gap-2 text-text-muted">
            <Sparkles size={32} className="opacity-30" />
            <p className="text-sm font-semibold">Nenhum lead ou captação registrado ainda</p>
            <p className="text-xs max-w-md">
              Quando clientes agendarem visitas ou proprietários clicarem em &ldquo;Anuncie seu
              Imóvel&rdquo; na vitrine pública, eles aparecerão automaticamente aqui.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredLeads.map(lead => (
            <div
              key={lead.id}
              className="bg-surface border border-border rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-primary/30 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[0.6rem] font-black uppercase tracking-wider border ${
                          lead.type === 'Captacao'
                            ? 'bg-warning/15 text-warning border-warning/30'
                            : 'bg-info/15 text-info border-info/30'
                        }`}
                      >
                        {lead.type === 'Captacao' ? 'Captação Proprietário' : 'Agendamento Visita'}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[0.6rem] font-black uppercase tracking-wider border ${
                          statusColors[lead.status]
                        }`}
                      >
                        {lead.status}
                      </span>
                      {lead.createdAt && (
                        <span className="text-[0.65rem] text-text-muted">
                          {formatDateBR(lead.createdAt)}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold">{lead.name}</h3>
                  </div>

                  <select
                    value={lead.status}
                    onChange={e => onUpdate(lead.id, { status: e.target.value as Lead['status'] })}
                    className="bg-surface2 border border-border rounded-lg px-2.5 py-1.5 text-xs font-bold outline-none focus:border-primary"
                  >
                    <option value="Novo">Novo</option>
                    <option value="Em Atendimento">Em Atendimento</option>
                    <option value="Convertido">Convertido</option>
                    <option value="Arquivado">Arquivado</option>
                  </select>
                </div>

                <div className="flex flex-wrap gap-4 text-xs text-text-soft">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Phone size={13} className="text-primary" /> {formatPhone(lead.phone)}
                  </span>
                  {lead.email && (
                    <span className="flex items-center gap-1.5">
                      <Mail size={13} className="text-primary" /> {lead.email}
                    </span>
                  )}
                </div>

                {lead.type === 'Interesse' && lead.propertyTitle && (
                  <div className="p-3 bg-surface2 border border-border rounded-xl text-xs space-y-1">
                    <div className="font-bold text-primary flex items-center gap-1.5">
                      <Building2 size={13} /> {lead.propertyTitle}
                    </div>
                    {lead.preferredVisit && (
                      <div className="text-text-muted flex items-center gap-1.5">
                        <Calendar size={12} /> Preferência: {lead.preferredVisit}
                      </div>
                    )}
                  </div>
                )}

                {lead.type === 'Captacao' && (
                  <div className="p-3 bg-surface2 border border-border rounded-xl text-xs space-y-1">
                    <div className="font-bold text-primary">
                      {lead.offeredType || 'Imóvel'} para {lead.offeredPurpose || 'Avaliação'} —{' '}
                      {lead.offeredNeighborhood || 'Bairro não informado'}
                    </div>
                    {lead.offeredValue && (
                      <div className="text-text-soft">
                        Valor pretendido:{' '}
                        <strong>R$ {Number(lead.offeredValue).toLocaleString('pt-BR')}</strong>
                      </div>
                    )}
                  </div>
                )}

                {lead.message && (
                  <p className="text-xs text-text-muted italic bg-surface2/50 p-2.5 rounded-lg">
                    &ldquo;{lead.message}&rdquo;
                  </p>
                )}

                {lead.notes && (
                  <div className="text-xs text-text-soft border-l-2 border-primary pl-3 py-0.5">
                    <strong className="text-primary">Anotações:</strong> {lead.notes}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
                <a
                  href={buildLeadWhatsApp(lead)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (lead.status === 'Novo') {
                      onUpdate(lead.id, { status: 'Em Atendimento' });
                    }
                  }}
                  className="flex-1 py-2.5 px-3 bg-success/15 text-success border border-success/30 rounded-xl text-xs font-bold hover:bg-success hover:text-white transition-all flex items-center justify-center gap-2"
                >
                  <MessageCircle size={15} /> Atender no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setEditingLead(lead);
                    setNotesDraft(lead.notes || '');
                  }}
                  className="px-3 py-2.5 bg-surface2 border border-border rounded-xl text-xs font-bold hover:border-primary transition-all flex items-center gap-1.5"
                >
                  <FileText size={14} /> Notas
                </button>
                {canDelete && (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm(`Excluir o lead de ${lead.name}?`);
                      if (ok) onDelete(lead.id);
                    }}
                    className="p-2.5 bg-danger/10 border border-danger/20 rounded-xl text-danger hover:bg-danger/20 transition-all"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editingLead && (
        <Modal
          title={`Anotações — ${editingLead.name}`}
          onClose={() => setEditingLead(null)}
        >
          <div className="space-y-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-text-muted">
              Histórico de atendimento interno
            </label>
            <textarea
              value={notesDraft}
              onChange={e => setNotesDraft(e.target.value)}
              placeholder="Ex: Visita confirmada para sexta às 15h..."
              className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm min-h-[120px]"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingLead(null)}
                className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-sm font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdate(editingLead.id, { notes: notesDraft });
                  setEditingLead(null);
                }}
                className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold"
              >
                Salvar Anotação
              </button>
            </div>
          </div>
        </Modal>
      )}

      {isNewModalOpen && (
        <Modal title="Registrar Novo Lead" onClose={() => setIsNewModalOpen(false)}>
          <form onSubmit={handleCreateManualLead} className="space-y-4">
            <div className="grid grid-cols-2 gap-2 p-1 bg-surface2 border border-border rounded-xl">
              <button
                type="button"
                onClick={() => setNewType('Interesse')}
                className={`py-2 rounded-lg text-xs font-bold ${
                  newType === 'Interesse' ? 'bg-primary text-white' : 'text-text-muted'
                }`}
              >
                Interessado / Visita
              </button>
              <button
                type="button"
                onClick={() => setNewType('Captacao')}
                className={`py-2 rounded-lg text-xs font-bold ${
                  newType === 'Captacao' ? 'bg-primary text-white' : 'text-text-muted'
                }`}
              >
                Captação Proprietário
              </button>
            </div>
            <FormField
              label="Nome do Cliente *"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="WhatsApp / Telefone *"
                value={newPhone}
                onChange={e => {
                  maskPhone(e);
                  setNewPhone(e.target.value);
                }}
                required
              />
              <FormField
                label="E-mail"
                type="email"
                value={newEmail}
                onChange={e => setNewEmail(e.target.value)}
              />
            </div>
            {newType === 'Interesse' && (
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Imóvel de Interesse
                </label>
                <select
                  value={newPropId}
                  onChange={e => setNewPropId(e.target.value)}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm"
                >
                  <option value="">Selecione (opcional)...</option>
                  {properties.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.type} — {p.address} ({p.neighborhood})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider mb-2 ml-1">
                Observações / Canal de Origem
              </label>
              <textarea
                value={newMessage}
                onChange={e => setNewMessage(e.target.value)}
                placeholder="Ex: Veio pelo Instagram perguntando sobre locação..."
                className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm min-h-[80px]"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-sm font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold"
              >
                Salvar Lead
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
