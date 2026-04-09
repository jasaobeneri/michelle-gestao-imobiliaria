// ─── Correção de segurança: senha removida do tipo AdminUser ───────────────
export type AdminUser = {
  id: string;
  email: string;
  name: string;
  role: string;
};

export type User = {
  id: string;
  email: string;
  name: string;
  role: string;
};

// ─── Tipo explícito para as configurações do sistema ───────────────────────
export type AppSettings = {
  id?: string;
  name: string;
  cnpj: string;
  creci: string;
  phone: string;
  email: string;
  logo: string;
  darkMode: boolean;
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
  ownerId: string;
  type: 'Casa' | 'Apartamento' | 'Kitnet' | 'JK' | 'Terreno' | 'Comercial';
  address: string;
  houseNumber?: string;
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
