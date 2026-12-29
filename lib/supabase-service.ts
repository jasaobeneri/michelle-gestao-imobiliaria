import { getSupabase } from './supabase';
import {
  Owner,
  Tenant,
  Property,
  Contract,
  Payment,
  AdminUser,
  Receipt,
  AppSettings,
  Lead,
  Inspection,
} from './types';

const getClient = () => {
  const client = getSupabase();
  if (!client) {
    throw new Error('Cliente Supabase não inicializado. Verifique as variáveis de ambiente.');
  }
  return client;
};

const toSnake = (obj: any): any => {
  if (Array.isArray(obj)) return obj.map(toSnake);
  if (obj !== null && typeof obj === 'object' && !(obj instanceof Date)) {
    return Object.keys(obj).reduce((acc, key) => {
      const val = obj[key];
      if (val !== undefined) {
        const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
        acc[snakeKey] = toSnake(val);
      }
      return acc;
    }, {} as Record<string, any>);
  }
  return obj;
};

const toCamel = (obj: any): any => {
  if (Array.isArray(obj)) return obj.map(toCamel);
  if (obj !== null && typeof obj === 'object' && !(obj instanceof Date)) {
    return Object.keys(obj).reduce((acc, key) => {
      const camelKey = key.replace(/(_\w)/g, m => m[1].toUpperCase());
      acc[camelKey] = toCamel(obj[key]);
      return acc;
    }, {} as Record<string, any>);
  }
  return obj;
};

const isMissingTableOrColumnError = (error: any): boolean => {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
};

const readLocalList = <T>(key: string): T[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
};

const writeLocalList = <T>(key: string, items: T[]) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
};

const PROPERTY_META_REGEX = /\n?\[MetaImovel:\s*(\{[^\n]*\})\]\s*$/;

const stripPropertyMetaTag = (observations?: string | null): string => {
  if (!observations) return '';
  return observations.replace(PROPERTY_META_REGEX, '').trimEnd();
};

const embedPropertyMetaTag = (
  cleanObservations: string,
  meta: { complement?: string; block?: string; condoName?: string }
): string => {
  const payload: Record<string, string> = {};
  if (meta.complement?.trim()) payload.complement = meta.complement.trim();
  if (meta.block?.trim()) payload.block = meta.block.trim();
  if (meta.condoName?.trim()) payload.condoName = meta.condoName.trim();
  if (Object.keys(payload).length === 0) return cleanObservations;
  const tag = `[MetaImovel: ${JSON.stringify(payload)}]`;
  return cleanObservations ? `${cleanObservations}\n${tag}` : tag;
};

const hydratePropertyMeta = (prop: Property): Property => {
  const rawObs = prop.observations || '';
  const match = rawObs.match(PROPERTY_META_REGEX);
  if (!match) return prop;
  let parsed: { complement?: string; block?: string; condoName?: string } = {};
  try {
    parsed = JSON.parse(match[1]);
  } catch {
    parsed = {};
  }
  return {
    ...prop,
    complement: prop.complement || parsed.complement || '',
    block: prop.block || parsed.block || '',
    condoName: prop.condoName || parsed.condoName || '',
    observations: stripPropertyMetaTag(rawObs),
  };
};

export const db = {
  owners: {
    async getAll() {
      const { data, error } = await getClient().from('owners').select('*').order('name');
      if (error) throw error;
      return toCamel(data ?? []) as Owner[];
    },
    async create(owner: Omit<Owner, 'id'>) {
      const { data, error } = await getClient()
        .from('owners')
        .insert(toSnake(owner))
        .select()
        .maybeSingle();
      if (error) throw error;
      return toCamel(data) as Owner;
    },
    async update(id: string, owner: Partial<Owner>) {
      const { data, error } = await getClient()
        .from('owners')
        .update(toSnake(owner))
        .eq('id', id)
        .select()
        .maybeSingle();
      if (error) throw error;
      return toCamel(data) as Owner;
    },
    async delete(id: string) {
      const { error } = await getClient().from('owners').delete().eq('id', id);
      if (error) throw error;
    },
  },
  tenants: {
    async getAll() {
      const { data, error } = await getClient().from('tenants').select('*').order('name');
      if (error) throw error;
      return toCamel(data ?? []) as Tenant[];
    },
    async create(tenant: Omit<Tenant, 'id'>) {
      const { data, error } = await getClient()
        .from('tenants')
        .insert(toSnake(tenant))
        .select()
        .maybeSingle();
      if (error) throw error;
      return toCamel(data) as Tenant;
    },
    async update(id: string, tenant: Partial<Tenant>) {
      const { data, error } = await getClient()
        .from('tenants')
        .update(toSnake(tenant))
        .eq('id', id)
        .select()
        .maybeSingle();
      if (error) throw error;
      return toCamel(data) as Tenant;
    },
    async delete(id: string) {
      const { error } = await getClient().from('tenants').delete().eq('id', id);
      if (error) throw error;
    },
  },
  properties: {
    async getPublic() {
      const client = getClient();
      const fullCols =
        'id, type, address, house_number, complement, block, condo_name, neighborhood, city, state, zip_code, area, bedrooms, bathrooms, parking_spots, rent_value, adjusted_rent_value, iptu_value, condo_value, status, observations, external_link, video_link, is_public, purpose, sale_value, photos, main_photo_url';
      const legacyCols =
        'id, type, address, house_number, neighborhood, city, state, zip_code, area, bedrooms, bathrooms, parking_spots, rent_value, adjusted_rent_value, iptu_value, condo_value, status, observations, external_link, video_link, is_public, purpose, sale_value, photos, main_photo_url';

      const { data, error } = await client
        .from('properties')
        .select(fullCols)
        .eq('is_public', true)
        .eq('status', 'Disponível')
        .order('created_at', { ascending: false });

      if (!error) {
        return ((toCamel(data ?? []) as Property[]) || []).map(hydratePropertyMeta);
      }
      if (isMissingTableOrColumnError(error)) {
        const retry = await client
          .from('properties')
          .select(legacyCols)
          .eq('is_public', true)
          .eq('status', 'Disponível')
          .order('created_at', { ascending: false });
        if (retry.error) throw retry.error;
        return ((toCamel(retry.data ?? []) as Property[]) || []).map(hydratePropertyMeta);
      }
      throw error;
    },
    async getPublicById(id: string): Promise<Property | null> {
      const client = getClient();
      const fullCols =
        'id, type, address, house_number, complement, block, condo_name, neighborhood, city, state, zip_code, area, bedrooms, bathrooms, parking_spots, rent_value, adjusted_rent_value, iptu_value, condo_value, status, observations, external_link, video_link, is_public, purpose, sale_value, photos, main_photo_url';
      const legacyCols =
        'id, type, address, house_number, neighborhood, city, state, zip_code, area, bedrooms, bathrooms, parking_spots, rent_value, adjusted_rent_value, iptu_value, condo_value, status, observations, external_link, video_link, is_public, purpose, sale_value, photos, main_photo_url';

      const { data, error } = await client
        .from('properties')
        .select(fullCols)
        .eq('id', id)
        .eq('is_public', true)
        .maybeSingle();

      if (!error) {
        return data ? hydratePropertyMeta(toCamel(data) as Property) : null;
      }
      if (isMissingTableOrColumnError(error)) {
        const retry = await client
          .from('properties')
          .select(legacyCols)
          .eq('id', id)
          .eq('is_public', true)
          .maybeSingle();
        if (retry.error) throw retry.error;
        return retry.data ? hydratePropertyMeta(toCamel(retry.data) as Property) : null;
      }
      throw error;
    },
    async getAll() {
      const { data, error } = await getClient()
        .from('properties')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return ((toCamel(data ?? []) as Property[]) || []).map(hydratePropertyMeta);
    },
    async create(property: Omit<Property, 'id'>) {
      const client = getClient();
      const cleanedObs = stripPropertyMetaTag(property.observations);
      const payload = {
        area: 0,
        zip_code: '',
        ...toSnake({ ...property, observations: cleanedObs }),
      };
      const { data, error } = await client
        .from('properties')
        .insert(payload)
        .select()
        .maybeSingle();
      if (!error) return hydratePropertyMeta(toCamel(data) as Property);

      if (isMissingTableOrColumnError(error)) {
        const { complement, block, condo_name, ...legacyPayload } = payload;
        legacyPayload.observations = embedPropertyMetaTag(cleanedObs, {
          complement: property.complement,
          block: property.block,
          condoName: property.condoName,
        });
        const retry = await client
          .from('properties')
          .insert(legacyPayload)
          .select()
          .maybeSingle();
        if (retry.error) throw retry.error;
        return hydratePropertyMeta(toCamel(retry.data) as Property);
      }
      throw error;
    },
    async update(id: string, property: Partial<Property>) {
      const client = getClient();
      const nextPayload =
        property.observations !== undefined
          ? { ...property, observations: stripPropertyMetaTag(property.observations) }
          : property;
      const snake = toSnake(nextPayload);
      const { data, error } = await client
        .from('properties')
        .update(snake)
        .eq('id', id)
        .select()
        .maybeSingle();
      if (!error) return hydratePropertyMeta(toCamel(data) as Property);

      if (isMissingTableOrColumnError(error)) {
        const { complement, block, condo_name, ...legacyPayload } = snake;
        if (
          property.complement !== undefined ||
          property.block !== undefined ||
          property.condoName !== undefined ||
          property.observations !== undefined
        ) {
          legacyPayload.observations = embedPropertyMetaTag(
            stripPropertyMetaTag(property.observations),
            {
              complement: property.complement,
              block: property.block,
              condoName: property.condoName,
            }
          );
        }
        const retry = await client
          .from('properties')
          .update(legacyPayload)
          .eq('id', id)
          .select()
          .maybeSingle();
        if (retry.error) throw retry.error;
        return hydratePropertyMeta(toCamel(retry.data) as Property);
      }
      throw error;
    },
    async delete(id: string) {
      const { error } = await getClient().from('properties').delete().eq('id', id);
      if (error) throw error;
    },
  },
  contracts: {
    async getAll() {
      const { data, error } = await getClient()
        .from('contracts')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return toCamel(data ?? []) as Contract[];
    },
    async create(contract: Omit<Contract, 'id'>) {
      const { data, error } = await getClient()
        .from('contracts')
        .insert(toSnake(contract))
        .select()
        .maybeSingle();
      if (error) throw error;
      return toCamel(data) as Contract;
    },
    async update(id: string, contract: Partial<Contract>) {
      const { data, error } = await getClient()
        .from('contracts')
        .update(toSnake(contract))
        .eq('id', id)
        .select()
        .maybeSingle();
      if (error) throw error;
      return toCamel(data) as Contract;
    },
    async delete(id: string) {
      const { error } = await getClient().from('contracts').delete().eq('id', id);
      if (error) throw error;
    },
  },
  payments: {
    async getAll() {
      const { data, error } = await getClient()
        .from('payments')
        .select('*')
        .order('due_date', { ascending: false });
      if (error) throw error;
      return toCamel(data ?? []) as Payment[];
    },
    async create(payment: Omit<Payment, 'id'>) {
      const client = getClient();
      const snake = toSnake(payment);
      const { data, error } = await client.from('payments').insert(snake).select().maybeSingle();
      if (!error) return toCamel(data) as Payment;

      if (isMissingTableOrColumnError(error)) {
        const { maintenance_deductions, maintenance_total, ...legacyPayload } = snake;
        const retry = await client.from('payments').insert(legacyPayload).select().maybeSingle();
        if (retry.error) throw retry.error;
        return {
          ...(toCamel(retry.data) as Payment),
          maintenanceDeductions: payment.maintenanceDeductions,
          maintenanceTotal: payment.maintenanceTotal,
        };
      }
      throw error;
    },
    async update(id: string, payment: Partial<Payment>) {
      const client = getClient();
      const snake = toSnake(payment);
      const { data, error } = await client
        .from('payments')
        .update(snake)
        .eq('id', id)
        .select()
        .maybeSingle();
      if (!error) return toCamel(data) as Payment;

      if (isMissingTableOrColumnError(error)) {
        const { maintenance_deductions, maintenance_total, ...legacyPayload } = snake;
        const retry = await client
          .from('payments')
          .update(legacyPayload)
          .eq('id', id)
          .select()
          .maybeSingle();
        if (retry.error) throw retry.error;
        return {
          ...(toCamel(retry.data) as Payment),
          maintenanceDeductions: payment.maintenanceDeductions,
          maintenanceTotal: payment.maintenanceTotal,
        };
      }
      throw error;
    },
    async delete(id: string) {
      const { error } = await getClient().from('payments').delete().eq('id', id);
      if (error) throw error;
    },
  },
  adminUsers: {
    async getAll() {
      const { data, error } = await getClient()
        .from('admin_users')
        .select('id, email, name, role')
        .order('name');
      if (error) throw error;
      return toCamel(data ?? []) as AdminUser[];
    },
    async create(admin: Omit<AdminUser, 'id'>): Promise<AdminUser> {
      const client = getClient();
      const cleanEmail = admin.email.trim().toLowerCase();
      const cleanName = admin.name.trim();
      const cleanRole = admin.role || 'Administrador';

      const { data: existing } = await client
        .from('admin_users')
        .select('id, email, name, role')
        .ilike('email', cleanEmail)
        .maybeSingle();

      if (existing) {
        return toCamel(existing) as AdminUser;
      }

      const { data, error } = await client
        .from('admin_users')
        .insert({ email: cleanEmail, name: cleanName, role: cleanRole })
        .select('id, email, name, role')
        .maybeSingle();

      if (!error && data) {
        return toCamel(data) as AdminUser;
      }

      if (error && (error.code === '23502' || error.message?.includes('password'))) {
        const retry = await client
          .from('admin_users')
          .insert({
            email: cleanEmail,
            name: cleanName,
            role: cleanRole,
            password: '***supabase-auth***',
          })
          .select('id, email, name, role')
          .maybeSingle();
        if (retry.error) throw retry.error;
        return toCamel(retry.data) as AdminUser;
      }

      if (error) throw error;
      throw new Error('Falha ao registrar administrador na tabela.');
    },
    async ensureUser(admin: Omit<AdminUser, 'id'>): Promise<AdminUser | null> {
      if (!admin.email) return null;
      try {
        return await this.create(admin);
      } catch (err) {
        console.warn('Não foi possível auto-registrar administrador atual:', err);
        return null;
      }
    },
    async update(
      id: string,
      updates: Partial<Pick<AdminUser, 'name' | 'role'>>
    ): Promise<AdminUser> {
      const { data, error } = await getClient()
        .from('admin_users')
        .update(toSnake(updates))
        .eq('id', id)
        .select('id, email, name, role')
        .maybeSingle();
      if (error) throw error;
      return toCamel(data) as AdminUser;
    },
    async delete(id: string) {
      const { error } = await getClient().from('admin_users').delete().eq('id', id);
      if (error) throw error;
    },
  },
  receipts: {
    async getAll() {
      const { data, error } = await getClient()
        .from('receipts')
        .select('*')
        .order('date', { ascending: false });
      if (error) throw error;
      return toCamel(data ?? []) as Receipt[];
    },
    async create(receipt: Omit<Receipt, 'id'>) {
      const { data, error } = await getClient()
        .from('receipts')
        .insert(toSnake(receipt))
        .select()
        .maybeSingle();
      if (error) throw error;
      return toCamel(data) as Receipt;
    },
    async update(id: string, receipt: Partial<Receipt>) {
      const { data, error } = await getClient()
        .from('receipts')
        .update(toSnake(receipt))
        .eq('id', id)
        .select()
        .maybeSingle();
      if (error) throw error;
      return toCamel(data) as Receipt;
    },
    async delete(id: string) {
      const { error } = await getClient().from('receipts').delete().eq('id', id);
      if (error) throw error;
    },
  },
  leads: {
    async getAll(): Promise<Lead[]> {
      try {
        const { data, error } = await getClient()
          .from('leads')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) {
          if (isMissingTableOrColumnError(error)) {
            return readLocalList<Lead>('michelle_leads_local');
          }
          throw error;
        }
        return toCamel(data ?? []) as Lead[];
      } catch {
        return readLocalList<Lead>('michelle_leads_local');
      }
    },
    async create(lead: Omit<Lead, 'id'>): Promise<Lead> {
      try {
        const { data, error } = await getClient()
          .from('leads')
          .insert(toSnake(lead))
          .select()
          .maybeSingle();
        if (!error && data) {
          return toCamel(data) as Lead;
        }
      } catch {
        // Fallback local transparente
      }
      const fallback: Lead = {
        ...lead,
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      const existing = readLocalList<Lead>('michelle_leads_local');
      writeLocalList('michelle_leads_local', [fallback, ...existing]);
      return fallback;
    },
    async update(id: string, updates: Partial<Lead>): Promise<Lead> {
      if (!id.startsWith('local-')) {
        try {
          const { data, error } = await getClient()
            .from('leads')
            .update(toSnake(updates))
            .eq('id', id)
            .select()
            .maybeSingle();
          if (!error && data) {
            return toCamel(data) as Lead;
          }
        } catch {
          // fallback below
        }
      }
      const existing = readLocalList<Lead>('michelle_leads_local');
      let updatedItem: Lead | null = null;
      const next = existing.map(item => {
        if (item.id === id) {
          updatedItem = { ...item, ...updates };
          return updatedItem;
        }
        return item;
      });
      writeLocalList('michelle_leads_local', next);
      if (updatedItem) return updatedItem;
      return { id, ...(updates as any) } as Lead;
    },
    async delete(id: string) {
      if (!id.startsWith('local-')) {
        try {
          const { error } = await getClient().from('leads').delete().eq('id', id);
          if (!error) return;
        } catch {
          // fallback below
        }
      }
      const existing = readLocalList<Lead>('michelle_leads_local');
      writeLocalList(
        'michelle_leads_local',
        existing.filter(i => i.id !== id)
      );
    },
  },
  inspections: {
    async getAll(): Promise<Inspection[]> {
      try {
        const { data, error } = await getClient()
          .from('inspections')
          .select('*')
          .order('date', { ascending: false });
        if (error) {
          if (isMissingTableOrColumnError(error)) {
            return readLocalList<Inspection>('michelle_inspections_local');
          }
          throw error;
        }
        return toCamel(data ?? []) as Inspection[];
      } catch {
        return readLocalList<Inspection>('michelle_inspections_local');
      }
    },
    async create(inspection: Omit<Inspection, 'id'>): Promise<Inspection> {
      try {
        const { data, error } = await getClient()
          .from('inspections')
          .insert(toSnake(inspection))
          .select()
          .maybeSingle();
        if (!error && data) {
          return toCamel(data) as Inspection;
        }
      } catch {
        // fallback below
      }
      const fallback: Inspection = {
        ...inspection,
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      const existing = readLocalList<Inspection>('michelle_inspections_local');
      writeLocalList('michelle_inspections_local', [fallback, ...existing]);
      return fallback;
    },
    async update(id: string, updates: Partial<Inspection>): Promise<Inspection> {
      if (!id.startsWith('local-')) {
        try {
          const { data, error } = await getClient()
            .from('inspections')
            .update(toSnake(updates))
            .eq('id', id)
            .select()
            .maybeSingle();
          if (!error && data) {
            return toCamel(data) as Inspection;
          }
        } catch {
          // fallback below
        }
      }
      const existing = readLocalList<Inspection>('michelle_inspections_local');
      let updatedItem: Inspection | null = null;
      const next = existing.map(item => {
        if (item.id === id) {
          updatedItem = { ...item, ...updates };
          return updatedItem;
        }
        return item;
      });
      writeLocalList('michelle_inspections_local', next);
      if (updatedItem) return updatedItem;
      return { id, ...(updates as any) } as Inspection;
    },
    async delete(id: string) {
      if (!id.startsWith('local-')) {
        try {
          const { error } = await getClient().from('inspections').delete().eq('id', id);
          if (!error) return;
        } catch {
          // fallback below
        }
      }
      const existing = readLocalList<Inspection>('michelle_inspections_local');
      writeLocalList(
        'michelle_inspections_local',
        existing.filter(i => i.id !== id)
      );
    },
  },
  settings: {
    async get(): Promise<AppSettings | null> {
      const { data, error } = await getClient()
        .from('app_settings')
        .select('*')
        .limit(1)
        .maybeSingle();
      if (error) {
        if (error.code === 'PGRST116') return null;
        throw error;
      }
      return data ? (toCamel(data) as AppSettings) : null;
    },
    async upsert(settings: Partial<AppSettings> & { id?: string }): Promise<AppSettings> {
      const { id, ...rest } = settings;
      const client = getClient();
      const existing = await this.get();
      const snakePayload = toSnake(rest);

      if (existing?.id) {
        const { data, error } = await client
          .from('app_settings')
          .update({ ...snakePayload, updated_at: new Date().toISOString() })
          .eq('id', existing.id)
          .select()
          .maybeSingle();
        if (!error && data) return toCamel(data) as AppSettings;

        if (isMissingTableOrColumnError(error)) {
          const { pix_key, ...legacy } = snakePayload;
          const retry = await client
            .from('app_settings')
            .update({ ...legacy, updated_at: new Date().toISOString() })
            .eq('id', existing.id)
            .select()
            .maybeSingle();
          if (retry.error) throw retry.error;
          return { ...(toCamel(retry.data) as AppSettings), pixKey: settings.pixKey };
        }
        throw error;
      } else {
        const { data, error } = await client
          .from('app_settings')
          .insert(snakePayload)
          .select()
          .maybeSingle();
        if (!error && data) return toCamel(data) as AppSettings;

        if (isMissingTableOrColumnError(error)) {
          const { pix_key, ...legacy } = snakePayload;
          const retry = await client
            .from('app_settings')
            .insert(legacy)
            .select()
            .maybeSingle();
          if (retry.error) throw retry.error;
          return { ...(toCamel(retry.data) as AppSettings), pixKey: settings.pixKey };
        }
        throw error;
      }
    },
  },
};
