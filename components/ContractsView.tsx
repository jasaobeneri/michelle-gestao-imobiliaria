'use client';

import React, { useState, useMemo, useRef } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  FileText,
  XCircle,
  ClipboardCheck,
  Percent,
  Printer,
  Upload,
  X,
  TrendingUp,
} from 'lucide-react';
import { addMonths, differenceInMonths, format, parseISO } from 'date-fns';
import {
  Contract,
  Property,
  Tenant,
  Owner,
  AppSettings,
  Inspection,
  InspectionRoomItem,
  InspectionRoomCondition,
} from '@/lib/types';
import { Modal, FormField, StatusBadge, SmartImage } from './ui/Shared';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { contractSchema, ContractFormData } from '@/lib/validations/contract';
import {
  formatDateBR,
  formatCpfCnpj,
  formatCPF,
  formatPhone,
  escapeHtml,
  createTempId,
} from '@/lib/utils';
import { useToast } from './ui/Toast';
import { uploadMultipleImages } from '@/lib/storage-service';

const DEFAULT_INSPECTION_ROOMS: InspectionRoomItem[] = [
  { room: 'Sala / Estar', condition: 'Ótimo', notes: '' },
  { room: 'Cozinha', condition: 'Ótimo', notes: '' },
  { room: 'Quartos', condition: 'Ótimo', notes: '' },
  { room: 'Banheiros', condition: 'Ótimo', notes: '' },
  { room: 'Pintura Interna / Externa', condition: 'Ótimo', notes: '' },
  { room: 'Pisos e Rodapés', condition: 'Ótimo', notes: '' },
  { room: 'Portas, Fechaduras e Janelas', condition: 'Ótimo', notes: '' },
  { room: 'Elétrica e Hidráulica', condition: 'Ótimo', notes: '' },
];

export default function ContractsView({
  contracts,
  owners,
  tenants,
  properties,
  inspections = [],
  settings,
  canDelete = true,
  onAdd,
  onUpdate,
  onDelete,
  onEndContract,
  onUpdateProperty,
  onAddInspection,
  onDeleteInspection,
}: {
  contracts: Contract[];
  owners: Owner[];
  tenants: Tenant[];
  properties: Property[];
  inspections?: Inspection[];
  settings?: AppSettings;
  canDelete?: boolean;
  onAdd: (contract: Contract) => void;
  onUpdate: (contract: Contract) => void;
  onDelete: (id: string) => void;
  onEndContract: (contractId: string, endDate: string, reason: string) => void;
  onUpdateProperty?: (property: Property) => void;
  onAddInspection?: (inspection: Omit<Inspection, 'id'>) => Promise<void> | void;
  onDeleteInspection?: (id: string) => Promise<void> | void;
}) {
  const { toast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyAdjustmentDue, setOnlyAdjustmentDue] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState<string | null>(null);

  // Modal: Calculadora de Reajuste Anual (%)
  const [adjustingContract, setAdjustingContract] = useState<Contract | null>(null);
  const [adjustPct, setAdjustPct] = useState('4.5');
  const [adjustDate, setAdjustDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Modal: Gerador de Minuta de Contrato
  const [draftContract, setDraftContract] = useState<Contract | null>(null);
  const [draftText, setDraftText] = useState('');

  // Modal: Checklist de Vistoria (Entrada e Saída)
  const [inspectionContract, setInspectionContract] = useState<Contract | null>(null);
  const [inspType, setInspType] = useState<'Entrada' | 'Saída'>('Entrada');
  const [inspDate, setInspDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [inspKeys, setInspKeys] = useState(2);
  const [inspElec, setInspElec] = useState('');
  const [inspWater, setInspWater] = useState('');
  const [inspGas, setInspGas] = useState('');
  const [inspRooms, setInspRooms] = useState<InspectionRoomItem[]>(DEFAULT_INSPECTION_ROOMS);
  const [inspNewRoom, setInspNewRoom] = useState('');
  const [inspPhotos, setInspPhotos] = useState<string[]>([]);
  const [inspNotes, setInspNotes] = useState('');
  const [isUploadingInsp, setIsUploadingInsp] = useState(false);
  const inspFileRef = useRef<HTMLInputElement | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ContractFormData>({
    resolver: zodResolver(contractSchema) as any,
    defaultValues: {
      status: 'Ativo',
      monthlyValue: 0,
      dueDay: 10,
    },
  });

  const formStartDate = watch('startDate');
  const formEndDate = watch('endDate');

  React.useEffect(() => {
    if (formStartDate && !formEndDate) {
      const start = parseISO(formStartDate);
      if (!isNaN(start.getTime())) {
        const end = addMonths(start, 30);
        setValue('endDate', format(end, 'yyyy-MM-dd'));
      }
    }
  }, [formStartDate, formEndDate, setValue]);

  const tenantMap = useMemo(() => new Map(tenants.map(t => [t.id, t])), [tenants]);
  const propertyMap = useMemo(() => new Map(properties.map(p => [p.id, p])), [properties]);
  const ownerMap = useMemo(() => new Map(owners.map(o => [o.id, o])), [owners]);

  // Identifica contratos com aniversário de reajuste anual pendente (>= 11 meses desde início ou último reajuste)
  const adjustmentDueSet = useMemo(() => {
    const dueIds = new Set<string>();
    const now = new Date();
    for (const c of contracts) {
      if (c.status !== 'Ativo' && c.status !== 'Vencendo') continue;
      const prop = propertyMap.get(c.propertyId);
      const refStr = prop?.lastAdjustmentDate || c.startDate;
      if (!refStr) continue;
      const refDate = new Date(`${refStr.slice(0, 10)}T12:00:00`);
      if (!isNaN(refDate.getTime()) && differenceInMonths(now, refDate) >= 11) {
        dueIds.add(c.id);
      }
    }
    return dueIds;
  }, [contracts, propertyMap]);

  const filteredContracts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return contracts.filter(c => {
      if (onlyAdjustmentDue && !adjustmentDueSet.has(c.id)) return false;
      if (!term) return true;
      const tenant = tenantMap.get(c.tenantId);
      const property = propertyMap.get(c.propertyId);
      return (
        tenant?.name.toLowerCase().includes(term) ||
        property?.address.toLowerCase().includes(term) ||
        c.status.toLowerCase().includes(term)
      );
    });
  }, [contracts, searchTerm, onlyAdjustmentDue, adjustmentDueSet, tenantMap, propertyMap]);

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingContract(null);
    reset();
  };

  const openEditModal = (contract: Contract) => {
    setEditingContract(contract);
    reset({ ...contract });
    setIsModalOpen(true);
  };

  const openNewModal = () => {
    setEditingContract(null);
    reset({
      status: 'Ativo',
      monthlyValue: 0,
      dueDay: 10,
      adjustmentIndex: 'IGP-M',
      guaranteeType: 'Caução',
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (data: ContractFormData) => {
    const contractData: Contract = {
      ...data,
      adjustmentIndex: data.adjustmentIndex || 'IGP-M',
      guaranteeType: data.guaranteeType || 'Caução',
      id: editingContract?.id || createTempId(),
    };
    if (editingContract) {
      onUpdate(contractData);
    } else {
      onAdd(contractData);
    }
    closeModal();
  };

  const handleApplyContractAdjustment = () => {
    if (!adjustingContract) return;
    const pct = Number(adjustPct.replace(',', '.'));
    if (isNaN(pct) || pct <= 0) {
      toast.warning('Informe um percentual válido maior que zero.');
      return;
    }
    const prop = propertyMap.get(adjustingContract.propertyId);
    const currentBase =
      prop?.adjustedRentValue || adjustingContract.monthlyValue || prop?.rentValue || 0;
    const nextValue = Math.round(currentBase * (1 + pct / 100) * 100) / 100;

    if (prop && onUpdateProperty) {
      onUpdateProperty({
        ...prop,
        adjustedRentValue: nextValue,
        lastAdjustmentDate: adjustDate,
      });
    } else {
      onUpdate({ ...adjustingContract, monthlyValue: nextValue });
    }
    setAdjustingContract(null);
  };

  // Geração automática da Minuta de Contrato de Locação
  const openContractDraftGenerator = (contract: Contract) => {
    const tenant = tenantMap.get(contract.tenantId);
    const property = propertyMap.get(contract.propertyId);
    const owner = property ? ownerMap.get(property.ownerId) : undefined;

    const startD = new Date(`${contract.startDate.slice(0, 10)}T12:00:00`);
    const endD = new Date(`${contract.endDate.slice(0, 10)}T12:00:00`);
    const totalMonths =
      !isNaN(startD.getTime()) && !isNaN(endD.getTime())
        ? Math.max(1, differenceInMonths(endD, startD))
        : 30;

    const isCommercial = property?.type === 'Comercial';
    const agencyName = settings?.name || 'Michelle Machado';
    const agencyCreci = settings?.creci || '58340 F';
    const agencyCpf = settings?.cnpj ? formatCPF(settings.cnpj) : '';
    const cityName = property?.city || 'Rio Grande';
    const stateUf = property?.state || 'RS';

    const guaranteeClause =
      tenant?.guaranteeType === 'Fiador' || contract.guaranteeType === 'Fiador'
        ? `MODALIDADE FIADOR: Assina o presente instrumento como Fiador(a) e principal pagador(a), solidariamente responsável por todas as obrigações até a efetiva entrega das chaves: ${
            tenant?.guarantorName || '[NOME DO FIADOR]'
          }, telefone ${formatPhone(tenant?.guarantorPhone) || '[TELEFONE]'}.`
        : tenant?.guaranteeType === 'Caução' || contract.guaranteeType === 'Caução'
        ? `MODALIDADE CAUÇÃO: O(A) LOCATÁRIO(A) presta garantia mediante depósito caução no valor de R$ ${Number(
            tenant?.guaranteeValue || contract.monthlyValue * 3
          ).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`
        : `MODALIDADE GARANTIA: ${
            contract.guaranteeType || 'Conforme acordado entre as partes'
          }.`;

    const generated = `CONTRATO DE LOCAÇÃO DE IMÓVEL ${
      isCommercial ? 'COMERCIAL' : 'RESIDENCIAL'
    }

CORRETORA DE IMÓVEIS / ADMINISTRADORA: ${agencyName.toUpperCase()} — Corretora de Imóveis, inscrita no CRECI sob nº ${agencyCreci}${
      agencyCpf ? `, CPF nº ${agencyCpf}` : ''
    }, telefone ${formatPhone(settings?.phone)}, e-mail ${settings?.email || ''}.

LOCADOR(A): ${owner?.name || '[NOME DO PROPRIETÁRIO]'}, inscrito(a) no CPF/CNPJ sob nº ${
      formatCpfCnpj(owner?.cpfCnpj) || '[CPF/CNPJ]'
    }, telefone ${formatPhone(owner?.phone) || '[TELEFONE]'}, e-mail ${owner?.email || '-'}.

LOCATÁRIO(A): ${tenant?.name || '[NOME DO INQUILINO]'}, ${
      tenant?.maritalStatus ? `${tenant.maritalStatus}, ` : ''
    }${tenant?.profession ? `${tenant.profession}, ` : ''}portador(a) do RG nº ${
      tenant?.rg || '[RG]'
    } e inscrito(a) no CPF/CNPJ sob nº ${
      formatCpfCnpj(tenant?.cpf) || '[CPF]'
    }, telefone ${formatPhone(tenant?.phone) || '[TELEFONE]'}, e-mail ${tenant?.email || '-'}.

CLÁUSULA 1ª — DO OBJETO DA LOCAÇÃO
O presente contrato tem como objeto a locação do imóvel tipo ${
      property?.type || 'Imóvel'
    }, situado em ${property?.address || '[ENDEREÇO]'}${
      property?.houseNumber ? `, nº ${property.houseNumber}` : ''
    }, Bairro ${property?.neighborhood || '[BAIRRO]'}, ${cityName}/${stateUf}${
      property?.zipCode ? `, CEP ${property.zipCode}` : ''
    }, destinado exclusivamente para fins ${
      isCommercial ? 'comerciais' : 'residenciais'
    }.

CLÁUSULA 2ª — DO PRAZO DE VIGÊNCIA
A locação terá prazo determinado de ${totalMonths} meses, iniciando-se em ${formatDateBR(
      contract.startDate
    )} e encerrando-se em ${formatDateBR(
      contract.endDate
    )}, data em que o(a) LOCATÁRIO(A) obriga-se a restituir o imóvel livre e desocupado, nas mesmas condições constantes no Termo de Vistoria Inicial.

CLÁUSULA 3ª — DO ALUGUEL, ENCARGOS E REAJUSTE
O aluguel mensal convencionado é de R$ ${contract.monthlyValue.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
    })}, devendo ser pago pontualmente até o 5º (quinto) dia útil de cada mês subsequente ao vencido (não se considerando o sábado como dia útil e prorrogando-se em caso de feriado), diretamente à Corretora de Imóveis ${agencyName} (CRECI ${agencyCreci}).
§ 1º — Além do aluguel, caberá ao(à) LOCATÁRIO(A) o pagamento pontual do consumo de energia elétrica, água/esgoto, IPTU${
      property?.iptuValue ? ` (estimado em R$ ${property.iptuValue.toLocaleString('pt-BR')})` : ''
    }${
      property?.condoValue
        ? `, taxa condominial ordinária (estimada em R$ ${property.condoValue.toLocaleString(
            'pt-BR'
          )})`
        : ''
    } e demais taxas incidentes sobre o uso do imóvel.
§ 2º — O valor do aluguel será reajustado anualmente pela variação acumulada positiva do índice ${
      contract.adjustmentIndex || 'IGP-M'
    } (ou outro índice oficial que venha a substituí-lo).
§ 3º — O atraso no pagamento implicará multa moratória de 10% (dez por cento) sobre o valor devido, acrescida de juros de mora de 1% (um por cento) ao mês e correção monetária.

CLÁUSULA 4ª — DA CONSERVAÇÃO E BENFEITORIAS
O(A) LOCATÁRIO(A) declara receber o imóvel em perfeito estado de conservação e limpeza, conforme Termo de Vistoria de Entrada que integra este contrato, obrigando-se a mantê-lo e devolvê-lo nas mesmas condições, vedada qualquer modificação estrutural sem autorização prévia e por escrito do(a) LOCADOR(A).

CLÁUSULA 5ª — DA GARANTIA LOCATÍCIA
${guaranteeClause}

CLÁUSULA 6ª — DA MULTA CONTRATUAL POR RESCISÃO
A infração a qualquer cláusula contratual ou a desocupação antecipada antes do prazo estipulado sujeitará a parte infratora à multa equivalente a 03 (três) aluguéis vigentes, calculada proporcionalmente ao tempo restante do contrato, nos termos do art. 4º da Lei nº 8.245/91.

CLÁUSULA 7ª — DO FORO
As partes elegem o Foro da Comarca de ${cityName}/${stateUf} para dirimir quaisquer dúvidas oriundas deste contrato.
${contract.observations ? `\nOBSERVAÇÕES ESPECIAIS:\n${contract.observations}\n` : ''}
E, por estarem justos e contratados, assinam o presente instrumento em 02 (duas) vias de igual teor.

${cityName}/${stateUf}, ${new Date().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })}.`;

    setDraftContract(contract);
    setDraftText(generated);
  };

  const printContractDocument = () => {
    if (!draftContract) return;
    const tenant = tenantMap.get(draftContract.tenantId);
    const property = propertyMap.get(draftContract.propertyId);
    const owner = property ? ownerMap.get(property.ownerId) : undefined;

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Contrato de Locação - ${escapeHtml(tenant?.name || '')}</title>
  <style>
    body {
      font-family: Georgia, 'Times New Roman', serif;
      color: #111827;
      max-width: 780px;
      margin: 0 auto;
      padding: 40px 32px;
      line-height: 1.75;
      font-size: 13.5px;
    }
    .doc-body { white-space: pre-wrap; text-align: justify; }
    .signatures {
      margin-top: 56px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 44px 36px;
      page-break-inside: avoid;
    }
    .sig-line {
      border-top: 1px solid #111827;
      padding-top: 8px;
      text-align: center;
      font-size: 12px;
    }
    .print-btn {
      position: fixed;
      bottom: 28px;
      right: 28px;
      background: #C8A96E;
      color: #fff;
      border: 0;
      padding: 14px 26px;
      border-radius: 999px;
      font-weight: bold;
      cursor: pointer;
      font-family: system-ui, sans-serif;
      box-shadow: 0 10px 25px rgba(0,0,0,0.2);
    }
    @media print {
      body { padding: 16px; }
      .print-btn { display: none; }
    }
  </style>
</head>
<body>
  <div class="doc-body">${escapeHtml(draftText)}</div>
  <div class="signatures">
    <div class="sig-line"><strong>${escapeHtml(owner?.name || 'LOCADOR(A)')}</strong><br/>Locador(a)</div>
    <div class="sig-line"><strong>${escapeHtml(tenant?.name || 'LOCATÁRIO(A)')}</strong><br/>Locatário(a)</div>
    <div class="sig-line"><strong>${escapeHtml(settings?.name || 'Michelle Machado')}</strong><br/>Corretora de Imóveis — <strong>CRECI ${escapeHtml(settings?.creci || '')}</strong></div>
    <div class="sig-line"><strong>${escapeHtml(tenant?.guarantorName || 'Testemunha / Fiador(a)')}</strong><br/>${tenant?.guarantorName ? 'Fiador(a)' : '1ª Testemunha'}</div>
  </div>
  <button class="print-btn" onclick="window.print()">Imprimir / Salvar em PDF</button>
</body>
</html>`;

    const win = window.open('', '_blank');
    if (win) {
      win.opener = null;
      win.document.write(html);
      win.document.close();
    }
  };

  // Checklist de Vistoria
  const openInspectionModal = (contract: Contract) => {
    setInspectionContract(contract);
    setInspType('Entrada');
    setInspDate(new Date().toISOString().slice(0, 10));
    setInspKeys(2);
    setInspElec('');
    setInspWater('');
    setInspGas('');
    setInspRooms(DEFAULT_INSPECTION_ROOMS.map(r => ({ ...r })));
    setInspPhotos([]);
    setInspNotes('');
  };

  const handleUploadInspectionPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploadingInsp(true);
    try {
      const { urls } = await uploadMultipleImages(files, 'vistorias');
      if (urls.length > 0) {
        setInspPhotos(prev => [...prev, ...urls]);
        toast.success(`${urls.length} foto(s) anexada(s) à vistoria!`);
      }
    } catch {
      toast.error('Falha ao anexar fotos da vistoria.');
    } finally {
      setIsUploadingInsp(false);
    }
  };

  const handleSaveInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectionContract || !onAddInspection) return;
    await onAddInspection({
      contractId: inspectionContract.id,
      propertyId: inspectionContract.propertyId,
      type: inspType,
      date: inspDate,
      keysCount: Number(inspKeys) || 1,
      electricityMeter: inspElec.trim(),
      waterMeter: inspWater.trim(),
      gasMeter: inspGas.trim(),
      rooms: inspRooms,
      photos: inspPhotos,
      generalNotes: inspNotes.trim(),
    });
    setInspNotes('');
    setInspPhotos([]);
  };

  const printInspectionReport = (insp: Inspection) => {
    const contract = contracts.find(c => c.id === insp.contractId);
    const tenant = contract ? tenantMap.get(contract.tenantId) : undefined;
    const property = propertyMap.get(insp.propertyId);

    const rowsHtml = (insp.rooms || [])
      .map(
        r =>
          `<tr>
            <td><strong>${escapeHtml(r.room)}</strong></td>
            <td>${escapeHtml(r.condition)}</td>
            <td>${escapeHtml(r.notes || '-')}</td>
          </tr>`
      )
      .join('');

    const photosHtml =
      insp.photos && insp.photos.length > 0
        ? `<h3 style="margin-top:28px;">Registro Fotográfico</h3>
           <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
             ${insp.photos
               .map(
                 p =>
                   `<img src="${escapeHtml(
                     p
                   )}" style="width:100%;height:190px;object-fit:cover;border-radius:8px;border:1px solid #cbd5e1;" />`
               )
               .join('')}
           </div>`
        : '';

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Laudo de Vistoria de ${escapeHtml(insp.type)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1e293b; max-width: 820px; margin: 0 auto; padding: 32px; line-height: 1.5; font-size: 13px; }
    h1 { margin: 0 0 4px 0; font-size: 22px; }
    .meta { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin: 18px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    table { width: 100%; border-collapse: collapse; margin-top: 14px; }
    th, td { border: 1px solid #cbd5e1; padding: 9px 12px; text-align: left; }
    th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; }
    .sigs { margin-top: 52px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px; page-break-inside: avoid; }
    .sig { border-top: 1px solid #334155; padding-top: 8px; text-align: center; }
    .print-btn { position: fixed; bottom: 24px; right: 24px; background: #2563eb; color: #fff; border: 0; padding: 12px 24px; border-radius: 999px; font-weight: bold; cursor: pointer; }
    @media print { .print-btn { display: none; } }
  </style>
</head>
<body>
  <h1>TERMO DE VISTORIA DE ${escapeHtml(insp.type.toUpperCase())}</h1>
  <div style="color:#64748b;margin-top:4px;"><strong>${escapeHtml(settings?.name || 'Michelle Machado')}</strong> — Corretora de Imóveis · <strong style="color:#92400e;background:#fef3c7;padding:2px 10px;border-radius:999px;">CRECI ${escapeHtml(settings?.creci || '')}</strong>${settings?.cnpj ? ` · CPF: ${escapeHtml(formatCPF(settings.cnpj))}` : ''}</div>
  <div class="meta">
    <div><strong>Imóvel:</strong> ${escapeHtml(property?.address || '-')} (${escapeHtml(property?.neighborhood || '')})</div>
    <div><strong>Data da Vistoria:</strong> ${escapeHtml(formatDateBR(insp.date))}</div>
    <div><strong>Locatário(a):</strong> ${escapeHtml(tenant?.name || '-')}</div>
    <div><strong>Chaves Entregues:</strong> ${escapeHtml(insp.keysCount)} unidade(s)</div>
    <div><strong>Medidor Luz:</strong> ${escapeHtml(insp.electricityMeter || '-')}</div>
    <div><strong>Medidor Água / Gás:</strong> ${escapeHtml(insp.waterMeter || '-')} / ${escapeHtml(insp.gasMeter || '-')}</div>
  </div>
  <table>
    <thead><tr><th>Ambiente / Item</th><th>Estado</th><th>Observações</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  ${insp.generalNotes ? `<div style="margin-top:16px;padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;"><strong>Observações Gerais:</strong><br/>${escapeHtml(insp.generalNotes)}</div>` : ''}
  ${photosHtml}
  <div class="sigs">
    <div class="sig"><strong>${escapeHtml(settings?.name || 'Michelle Machado')}</strong><br/>Corretora de Imóveis — <strong>CRECI ${escapeHtml(settings?.creci || '')}</strong></div>
    <div class="sig"><strong>${escapeHtml(tenant?.name || 'Locatário(a)')}</strong><br/>Locatário(a) — De acordo</div>
  </div>
  <button class="print-btn" onclick="window.print()">Imprimir Laudo</button>
</body>
</html>`;

    const win = window.open('', '_blank');
    if (win) {
      win.opener = null;
      win.document.write(html);
      win.document.close();
    }
  };

  const contractInspections = useMemo(
    () =>
      inspectionContract
        ? inspections.filter(i => i.contractId === inspectionContract.id)
        : [],
    [inspections, inspectionContract]
  );

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Contratos & Vistorias</h1>
          <p className="text-sm text-text-muted">
            Gestão de locações, gerador de minuta jurídica, reajuste anual e termos de vistoria
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all w-fit"
        >
          <Plus size={18} /> Novo Contrato
        </button>
      </div>

      {adjustmentDueSet.size > 0 && (
        <div className="p-4 bg-warning/10 border border-warning/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-warning/20 text-warning rounded-xl">
              <TrendingUp size={18} />
            </div>
            <div>
              <div className="text-sm font-bold text-text">
                {adjustmentDueSet.size} contrato(s) em período de aniversário de reajuste anual
              </div>
              <div className="text-xs text-text-muted">
                Completaram 11+ meses desde o início ou último reajuste de aluguel.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOnlyAdjustmentDue(v => !v)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all shrink-0 ${
              onlyAdjustmentDue
                ? 'bg-warning text-black border-warning'
                : 'bg-surface border-warning/40 text-warning hover:bg-warning/15'
            }`}
          >
            {onlyAdjustmentDue ? 'Mostrar Todos' : 'Filtrar Para Reajuste'}
          </button>
        </div>
      )}

      <div className="flex gap-3 items-center">
        <div className="flex-1 flex items-center gap-2 bg-surface border border-border rounded-xl px-4 py-2.5">
          <Search size={18} className="text-text-muted" />
          <input
            type="text"
            placeholder="Buscar por nome do inquilino, endereço ou status..."
            className="bg-transparent border-none text-sm w-full outline-none"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[980px]">
            <thead>
              <tr className="bg-surface2 border-b border-border">
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                  Inquilino
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                  Imóvel
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                  Vigência
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                  Valor / Dia
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                  Garantia
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                  Status
                </th>
                <th className="px-6 py-4 text-[0.7rem] font-bold uppercase tracking-wider text-text-muted">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredContracts.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-text-muted">
                      <FileText size={32} className="opacity-30" />
                      <p className="text-sm font-semibold">
                        {searchTerm || onlyAdjustmentDue
                          ? 'Nenhum contrato encontrado para este filtro'
                          : 'Nenhum contrato cadastrado'}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
              {filteredContracts.map(contract => {
                const tenant = tenantMap.get(contract.tenantId);
                const property = propertyMap.get(contract.propertyId);
                const isAdjustmentDue = adjustmentDueSet.has(contract.id);
                const inspCount = inspections.filter(i => i.contractId === contract.id).length;

                return (
                  <tr key={contract.id} className="hover:bg-surface2 transition-colors">
                    <td className="px-6 py-4">
                      <div className="text-sm font-semibold">{tenant?.name ?? '—'}</div>
                      <div className="text-[0.7rem] text-text-muted">{tenant?.email}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-bold truncate max-w-[200px]">
                        {property?.address ?? '—'}
                      </div>
                      <div className="text-[0.65rem] text-text-muted">{property?.neighborhood}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-bold">{formatDateBR(contract.startDate)}</div>
                      <div className="text-[0.65rem] text-text-muted">
                        até {formatDateBR(contract.endDate)}
                      </div>
                      {isAdjustmentDue && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[0.58rem] font-black uppercase bg-warning/15 text-warning border border-warning/30">
                          Reajuste Anual
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-bold text-primary">
                        R$ {contract.monthlyValue.toLocaleString('pt-BR')}
                      </div>
                      <div className="text-[0.65rem] text-text-muted">
                        Vence dia {contract.dueDay}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-bold">{contract.guaranteeType || '-'}</div>
                      <div className="text-[0.65rem] text-text-muted">
                        Reajuste: {contract.adjustmentIndex || '-'}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={contract.status} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openContractDraftGenerator(contract)}
                          title="Gerar Minuta Jurídica de Contrato (PDF)"
                          className="p-1.5 bg-primary/10 border border-primary/25 rounded-lg text-primary hover:bg-primary hover:text-white transition-all"
                        >
                          <Printer size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openInspectionModal(contract)}
                          title="Checklist de Vistoria (Entrada/Saída)"
                          className="px-2 py-1.5 bg-info/10 border border-info/25 rounded-lg text-info hover:bg-info hover:text-white transition-all flex items-center gap-1 text-[0.65rem] font-bold"
                        >
                          <ClipboardCheck size={14} />
                          {inspCount > 0 && <span>{inspCount}</span>}
                        </button>
                        {(contract.status === 'Ativo' || contract.status === 'Vencendo') && (
                          <button
                            type="button"
                            onClick={() => setAdjustingContract(contract)}
                            title="Calculadora de Reajuste Anual (%)"
                            className="p-1.5 bg-surface2 border border-border rounded-lg text-text-muted hover:text-primary hover:border-primary transition-all"
                          >
                            <Percent size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(contract)}
                          title="Editar"
                          className="p-1.5 bg-surface2 border border-border rounded-lg text-text-muted hover:text-primary transition-all"
                        >
                          <Edit2 size={14} />
                        </button>
                        {(contract.status === 'Ativo' || contract.status === 'Vencendo') && (
                          <button
                            type="button"
                            onClick={() =>
                              onEndContract(
                                contract.id,
                                format(new Date(), 'yyyy-MM-dd'),
                                'Encerrado manualmente'
                              )
                            }
                            title="Encerrar Contrato"
                            className="p-1.5 bg-warning/10 border border-warning/20 rounded-lg text-warning hover:bg-warning/20 transition-all"
                          >
                            <XCircle size={14} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setShowConfirmDelete(contract.id)}
                            title="Excluir"
                            className="p-1.5 bg-danger/10 border border-danger/20 rounded-lg text-danger hover:bg-danger/20 transition-all"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Calculadora de Reajuste Anual */}
      {adjustingContract && (
        <Modal
          title={`Reajuste Anual (${adjustingContract.adjustmentIndex || 'IGP-M / IPCA'})`}
          onClose={() => setAdjustingContract(null)}
        >
          <div className="space-y-4">
            <div className="p-4 bg-surface2 border border-border rounded-xl text-xs space-y-1">
              <div className="font-bold text-sm">
                {propertyMap.get(adjustingContract.propertyId)?.address || 'Imóvel'}
              </div>
              <div className="text-text-muted">
                Inquilino: {tenantMap.get(adjustingContract.tenantId)?.name || '-'} • Valor Atual:{' '}
                <strong className="text-text">
                  R${' '}
                  {adjustingContract.monthlyValue.toLocaleString('pt-BR', {
                    minimumFractionDigits: 2,
                  })}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="Índice Acumulado no Período (%)"
                value={adjustPct}
                onChange={e => setAdjustPct(e.target.value)}
                placeholder="Ex: 4.5"
              />
              <FormField
                label="Data de Vigência"
                type="date"
                value={adjustDate}
                onChange={e => setAdjustDate(e.target.value)}
              />
            </div>

            {(() => {
              const pct = Number(adjustPct.replace(',', '.'));
              const nextVal =
                !isNaN(pct) && pct > 0
                  ? adjustingContract.monthlyValue * (1 + pct / 100)
                  : adjustingContract.monthlyValue;
              return (
                <div className="p-4 bg-primary/10 border border-primary/25 rounded-2xl flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-primary">
                    Novo Aluguel Mensal
                  </span>
                  <span className="text-2xl font-black text-primary">
                    R${' '}
                    {nextVal.toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              );
            })()}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setAdjustingContract(null)}
                className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-sm font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleApplyContractAdjustment}
                className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold"
              >
                Aplicar Reajuste
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Gerador de Minuta Jurídica de Contrato */}
      {draftContract && (
        <Modal
          title="Minuta de Contrato de Locação (Editável)"
          onClose={() => setDraftContract(null)}
          footer={
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDraftContract(null)}
                className="px-5 py-2.5 bg-surface border border-border rounded-xl text-sm font-bold"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={printContractDocument}
                className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold flex items-center gap-2"
              >
                <Printer size={16} /> Imprimir / Salvar PDF
              </button>
            </div>
          }
        >
          <div className="space-y-3">
            <p className="text-xs text-text-muted">
              Todos os dados do proprietário, inquilino, garantia e imóvel foram preenchidos
              automaticamente. Você pode ajustar qualquer cláusula abaixo antes de imprimir ou
              salvar em PDF:
            </p>
            <textarea
              value={draftText}
              onChange={e => setDraftText(e.target.value)}
              className="w-full p-4 bg-surface2 border border-border rounded-2xl text-xs font-mono leading-relaxed min-h-[380px] focus:border-primary"
            />
          </div>
        </Modal>
      )}

      {/* Modal: Checklist de Vistoria (Entrada e Saída) */}
      {inspectionContract && (
        <Modal
          title="Checklist de Vistoria do Imóvel"
          onClose={() => setInspectionContract(null)}
        >
          <div className="space-y-6">
            {contractInspections.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-primary">
                  Vistorias Registradas ({contractInspections.length})
                </div>
                <div className="space-y-2">
                  {contractInspections.map(insp => (
                    <div
                      key={insp.id}
                      className="flex items-center justify-between p-3 bg-surface2 border border-border rounded-xl"
                    >
                      <div>
                        <span className="text-xs font-black uppercase text-primary">
                          Vistoria de {insp.type}
                        </span>
                        <span className="text-xs text-text-muted ml-2">
                          • {formatDateBR(insp.date)} • {insp.keysCount} chave(s)
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => printInspectionReport(insp)}
                          className="px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
                        >
                          <Printer size={13} /> Imprimir Laudo
                        </button>
                        {onDeleteInspection && canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteInspection(insp.id)}
                            className="p-1.5 bg-danger/10 text-danger rounded-lg"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleSaveInspection} className="space-y-4 border-t border-border pt-4">
              <div className="text-xs font-bold uppercase tracking-wider text-text-soft">
                Nova Vistoria
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-2">
                  <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                    Tipo
                  </label>
                  <select
                    value={inspType}
                    onChange={e => setInspType(e.target.value as 'Entrada' | 'Saída')}
                    className="w-full p-3 bg-surface2 border border-border rounded-xl text-sm"
                  >
                    <option value="Entrada">Entrada (Entrega de Chaves)</option>
                    <option value="Saída">Saída (Devolução do Imóvel)</option>
                  </select>
                </div>
                <FormField
                  label="Data"
                  type="date"
                  value={inspDate}
                  onChange={e => setInspDate(e.target.value)}
                />
                <FormField
                  label="Qtd. Chaves"
                  type="number"
                  value={inspKeys}
                  onChange={e => setInspKeys(Number(e.target.value))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField
                  label="Leitura Luz (kWh)"
                  placeholder="Ex: 14520"
                  value={inspElec}
                  onChange={e => setInspElec(e.target.value)}
                />
                <FormField
                  label="Leitura Água (m³)"
                  placeholder="Ex: 842"
                  value={inspWater}
                  onChange={e => setInspWater(e.target.value)}
                />
                <FormField
                  label="Leitura Gás"
                  placeholder="Opcional"
                  value={inspGas}
                  onChange={e => setInspGas(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <div className="text-[0.72rem] font-bold text-text-muted uppercase tracking-wider">
                  Avaliação por Ambiente
                </div>
                <div className="space-y-2">
                  {inspRooms.map((item, idx) => (
                    <div
                      key={`${item.room}-${idx}`}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 bg-surface2 border border-border rounded-xl items-center"
                    >
                      <div className="sm:col-span-4 text-xs font-bold">{item.room}</div>
                      <div className="sm:col-span-3">
                        <select
                          value={item.condition}
                          onChange={e => {
                            const next = [...inspRooms];
                            next[idx] = {
                              ...next[idx],
                              condition: e.target.value as InspectionRoomCondition,
                            };
                            setInspRooms(next);
                          }}
                          className="w-full p-2 bg-surface border border-border rounded-lg text-xs font-bold"
                        >
                          <option value="Ótimo">Ótimo</option>
                          <option value="Bom">Bom</option>
                          <option value="Regular">Regular</option>
                          <option value="Com Avaria">Com Avaria</option>
                        </select>
                      </div>
                      <div className="sm:col-span-5">
                        <input
                          type="text"
                          value={item.notes}
                          onChange={e => {
                            const next = [...inspRooms];
                            next[idx] = { ...next[idx], notes: e.target.value };
                            setInspRooms(next);
                          }}
                          placeholder="Observação do ambiente..."
                          className="w-full p-2 bg-surface border border-border rounded-lg text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={inspNewRoom}
                    onChange={e => setInspNewRoom(e.target.value)}
                    placeholder="Adicionar outro ambiente (ex: Garagem, Churrasqueira...)"
                    className="flex-1 px-3 py-2 bg-surface2 border border-border rounded-xl text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!inspNewRoom.trim()) return;
                      setInspRooms(prev => [
                        ...prev,
                        { room: inspNewRoom.trim(), condition: 'Ótimo', notes: '' },
                      ]);
                      setInspNewRoom('');
                    }}
                    className="px-4 py-2 bg-surface2 border border-border hover:border-primary rounded-xl text-xs font-bold"
                  >
                    + Ambiente
                  </button>
                </div>
              </div>

              {/* Fotos da Vistoria */}
              <div className="space-y-2">
                <input
                  ref={inspFileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={e => handleUploadInspectionPhotos(e.target.files)}
                />
                <button
                  type="button"
                  disabled={isUploadingInsp}
                  onClick={() => inspFileRef.current?.click()}
                  className="px-4 py-2.5 bg-surface2 border border-border hover:border-primary rounded-xl text-xs font-bold flex items-center gap-2"
                >
                  <Upload size={15} className="text-primary" />
                  {isUploadingInsp
                    ? 'Enviando fotos...'
                    : `Anexar Fotos da Vistoria (${inspPhotos.length})`}
                </button>
                {inspPhotos.length > 0 && (
                  <div className="grid grid-cols-4 gap-2">
                    {inspPhotos.map((p, idx) => (
                      <div
                        key={idx}
                        className="relative aspect-square rounded-xl overflow-hidden border border-border"
                      >
                        <SmartImage src={p} alt="Foto vistoria" fill className="object-cover" />
                        <button
                          type="button"
                          onClick={() => setInspPhotos(prev => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 p-1 bg-danger text-white rounded-md"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider mb-1.5">
                  Observações Gerais do Laudo
                </label>
                <textarea
                  value={inspNotes}
                  onChange={e => setInspNotes(e.target.value)}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-xs min-h-[70px]"
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setInspectionContract(null)}
                  className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-sm font-bold"
                >
                  Fechar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold"
                >
                  Salvar Vistoria
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}

      {showConfirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-surface border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <p className="text-sm font-semibold mb-5">
              Tem certeza que deseja excluir este contrato?
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setShowConfirmDelete(null)}
                className="px-4 py-2 bg-surface2 border border-border rounded-xl text-sm font-bold hover:border-primary transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(showConfirmDelete);
                  setShowConfirmDelete(null);
                }}
                className="px-4 py-2 bg-danger text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <Modal
          title={editingContract ? 'Editar Contrato' : 'Novo Contrato'}
          onClose={closeModal}
        >
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Imóvel *
                </label>
                <select
                  {...register('propertyId', {
                    onChange: e => {
                      const prop = propertyMap.get(e.target.value);
                      if (prop && !editingContract) {
                        setValue('monthlyValue', prop.adjustedRentValue || prop.rentValue);
                      }
                    },
                  })}
                  className={`w-full p-3 bg-surface2 border rounded-xl text-text text-sm outline-none focus:border-primary ${
                    errors.propertyId
                      ? 'border-danger focus:ring-1 focus:ring-danger'
                      : 'border-border'
                  }`}
                >
                  <option value="">Selecione um imóvel</option>
                  {properties
                    .filter(
                      p =>
                        (p.purpose === 'Aluguel' || p.purpose === 'Aluguel e Venda') &&
                        (p.status !== 'Indisponível' || p.id === editingContract?.propertyId)
                    )
                    .map(p => (
                      <option key={p.id} value={p.id}>
                        {p.address}
                        {p.houseNumber ? `, ${p.houseNumber}` : ''}
                      </option>
                    ))}
                </select>
                {errors.propertyId && (
                  <p className="text-danger text-xs font-semibold ml-1">
                    {errors.propertyId.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Inquilino *
                </label>
                <select
                  {...register('tenantId')}
                  className={`w-full p-3 bg-surface2 border rounded-xl text-text text-sm outline-none focus:border-primary ${
                    errors.tenantId
                      ? 'border-danger focus:ring-1 focus:ring-danger'
                      : 'border-border'
                  }`}
                >
                  <option value="">Selecione um inquilino</option>
                  {tenants.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                {errors.tenantId && (
                  <p className="text-danger text-xs font-semibold ml-1">
                    {errors.tenantId.message}
                  </p>
                )}
              </div>

              <FormField
                label="Data Início *"
                type="date"
                error={errors.startDate?.message}
                {...register('startDate')}
              />
              <FormField
                label="Data Fim *"
                type="date"
                error={errors.endDate?.message}
                {...register('endDate')}
              />

              <FormField
                label="Valor Mensal *"
                type="number"
                error={errors.monthlyValue?.message}
                {...register('monthlyValue')}
              />
              <FormField
                label="Dia de Vencimento *"
                type="number"
                error={errors.dueDay?.message}
                {...register('dueDay')}
              />

              <FormField
                label="Índice de Reajuste"
                placeholder="Ex: IGP-M, IPCA"
                error={errors.adjustmentIndex?.message}
                {...register('adjustmentIndex')}
              />
              <FormField
                label="Tipo de Garantia"
                placeholder="Ex: Seguro Fiança, Caução"
                error={errors.guaranteeType?.message}
                {...register('guaranteeType')}
              />

              <div className="space-y-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider ml-1">
                  Status
                </label>
                <select
                  {...register('status')}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm outline-none focus:border-primary"
                >
                  <option value="Ativo">Ativo</option>
                  <option value="Vencendo">Vencendo</option>
                  <option value="Encerrado">Encerrado</option>
                  <option value="Rescindido">Rescindido</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[0.72rem] font-bold text-text-muted uppercase tracking-wider mb-2">
                  Observações
                </label>
                <textarea
                  {...register('observations')}
                  className="w-full p-3 bg-surface2 border border-border rounded-xl text-text text-sm min-h-[80px] outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={closeModal}
                className="px-5 py-2.5 bg-surface2 border border-border rounded-xl text-text-soft font-bold text-sm hover:border-primary transition-all"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 bg-gradient-to-br from-primary to-primary-dark text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {isSubmitting && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                {isSubmitting ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
