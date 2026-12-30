export type AdminRole = 'Administrador' | 'Gestor' | 'Corretor' | string;

export type AdminUser = {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
};

export type User = {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
};

export type AppSettings = {
  id?: string;
  name: string;
  cnpj: string;
  creci: string;
  phone: string;
  email: string;
  logo: string;
  pixKey?: string;
  darkMode: boolean;
};

export type OwnerRepassCharges = {
  condominio?: boolean;
  iptu?: boolean;
  agua?: boolean;
  luz?: boolean;
  internet?: boolean;
  outros?: boolean;
};

export type Owner = {
  id: string;
  code?: string;
  name: string;
  cpfCnpj: string;
  phone: string;
  email: string;
  commission: number;
  contractFee?: number;
  isFreeFromContractFee?: boolean;
  repassCharges?: OwnerRepassCharges;
  bank?: string;
  account?: string;
  pix?: string;
  observations?: string;
  externalLink?: string;
  isArchived?: boolean;
  splitContractFee?: boolean;
};

export type Tenant = {
  id: string;
  name: string;
  cpf: string;
  rg?: string;
  phone: string;
  email: string;
  profession?: string;
  income?: number;
  maritalStatus?: string;
  observations?: string;
  externalLink?: string;
  guaranteeType?: 'Fiador' | 'Caução' | 'Seguro Fiança' | '';
  guarantorName?: string;
  guarantorPhone?: string;
  guaranteeValue?: number;
  propertyId?: string;
  status: 'Ativo' | 'Inativo';
  startDate?: string;
  endDate?: string;
  isFreeFromContractFee?: boolean;
};

export type Property = {
  id: string;
  code?: string;
  ownerId: string;
  type: 'Casa' | 'Apartamento' | 'Kitnet' | 'JK' | 'Terreno' | 'Comercial';
  address: string;
  houseNumber?: string;
  complement?: string;
  block?: string;
  condoName?: string;
  neighborhood: string;
  city: string;
  state: string;
  zipCode: string;
  area: number;
  bedrooms: number;
  bathrooms: number;
  parkingSpots: number;
  rentValue: number;
  adjustedRentValue?: number;
  lastAdjustmentDate?: string;
  iptuValue: number;
  condoValue: number;
  status: 'Disponível' | 'Alugado' | 'Indisponível';
  observations?: string;
  externalLink?: string;
  videoLink?: string;
  isPublic: boolean;
  purpose: 'Aluguel' | 'Venda' | 'Aluguel e Venda';
  saleValue?: number;
  photos?: string[];
  mainPhotoUrl?: string;
};

export type Contract = {
  id: string;
  propertyId: string;
  tenantId: string;
  startDate: string;
  endDate: string;
  monthlyValue: number;
  dueDay: number;
  adjustmentIndex: string;
  guaranteeType: string;
  status: 'Ativo' | 'Vencendo' | 'Encerrado' | 'Rescindido';
  observations?: string;
  endReason?: string;
};

export type MaintenanceDeduction = {
  description: string;
  value: number;
};

export type TenantChargeSnapshot = {
  generatedAt: string;
  dueDate: string;
  baseValue: number;
  condominio?: number;
  iptu?: number;
  iptuInstallment?: string;
  agua?: number;
  luz?: number;
  internet?: number;
  outros?: number;
  multa?: number;
  lateMonths?: number;
  applyPenalty?: boolean;
  barcodeOrPix?: string;
  notes?: string;
  totalValue: number;
};

export type OwnerChargeSnapshot = {
  generatedAt: string;
  dueDate: string;
  baseValue: number;
  condominio?: number;
  iptu?: number;
  iptuInstallment?: string;
  agua?: number;
  luz?: number;
  internet?: number;
  outros?: number;
  repassCharges?: OwnerRepassCharges;
  barcodeOrPix?: string;
  notes?: string;
  totalValue: number;
};

export type BoletoDetails = {
  generatedAt: string;
  targetType: 'Inquilino' | 'Proprietário';
  dueDate: string;
  baseValue: number;
  condominio?: number;
  iptu?: number;
  iptuInstallment?: string;
  agua?: number;
  luz?: number;
  internet?: number;
  outros?: number;
  multa?: number;
  lateMonths?: number;
  applyPenalty?: boolean;
  barcodeOrPix?: string;
  notes?: string;
  totalValue: number;
  tenantCharge?: TenantChargeSnapshot;
  ownerCharge?: OwnerChargeSnapshot;
};

export type Payment = {
  id: string;
  contractId: string;
  competence: string;
  dueDate: string;
  value: number;
  status: 'Pago' | 'Pendente' | 'Atrasado' | 'Cancelado';
  paymentDate?: string;
  paidValue?: number;
  penalty?: number;
  interest?: number;
  observations?: string;
  ownerPaymentDate?: string;
  ownerPaymentStatus?: 'Pendente' | 'Pago';
  maintenanceDeductions?: MaintenanceDeduction[];
  maintenanceTotal?: number;
  boletoDetails?: BoletoDetails;
};

export type Receipt = {
  id: string;
  type: 'Inquilino' | 'Proprietário';
  number: string;
  date: string;
  value: number;
  payer: string;
  receiver: string;
  description: string;
  propertyAddress?: string;
  competence?: string;
  commission?: number;
  netValue?: number;
  status?: 'Pendente' | 'Emitido';
  tenantName?: string;
  ownerName?: string;
};

export type Lead = {
  id: string;
  type: 'Interesse' | 'Captacao';
  name: string;
  phone: string;
  email?: string;
  propertyId?: string;
  propertyTitle?: string;
  offeredPurpose?: string;
  offeredType?: string;
  offeredNeighborhood?: string;
  offeredValue?: number;
  preferredVisit?: string;
  message?: string;
  status: 'Novo' | 'Em Atendimento' | 'Convertido' | 'Arquivado';
  notes?: string;
  createdAt?: string;
};

export type InspectionRoomCondition = 'Ótimo' | 'Bom' | 'Regular' | 'Com Avaria';

export type InspectionRoomItem = {
  room: string;
  condition: InspectionRoomCondition;
  notes: string;
};

export type Inspection = {
  id: string;
  contractId: string;
  propertyId: string;
  type: 'Entrada' | 'Saída';
  date: string;
  keysCount: number;
  electricityMeter?: string;
  waterMeter?: string;
  gasMeter?: string;
  rooms: InspectionRoomItem[];
  photos?: string[];
  generalNotes?: string;
  createdAt?: string;
};
