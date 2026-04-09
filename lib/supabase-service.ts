import { getSupabase } from './supabase';
import { Owner, Tenant, Property, Contract, Payment, AdminUser, Receipt, AppSettings } from './types';

const getClient = () => {
  const client = getSupabase();
  if (!client) {
    throw new Error('Supabase client not initialized. Check your environment variables.');
  }
  return client;
};

// Utility to convert camelCase to snake_case
const toSnake = (obj: any): any => {
  if (Array.isArray(obj)) return obj.map(toSnake);
  if (obj !== null && typeof obj === 'object') {
    return Object.keys(obj).reduce((acc, key) => {
      const val = obj[key];
      // Skip undefined values to avoid errors with missing columns in DB
      if (val !== undefined) {
        const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
        acc[snakeKey] = toSnake(val);
      }
      return acc;
    }, {} as any);
  }
  return obj;
};

// Utility to convert snake_case to camelCase
const toCamel = (obj: any): any => {
  if (Array.isArray(obj)) return obj.map(toCamel);
  if (obj !== null && typeof obj === 'object') {
    return Object.keys(obj).reduce((acc, key) => {
      const camelKey = key.replace(/(_\w)/g, m => m[1].toUpperCase());
      acc[camelKey] = toCamel(obj[key]);
      return acc;
    }, {} as any);
  }
  return obj;
};

export const db = {
  owners: {
    async getAll() {
      const { data, error } = await getClient().from('owners').select('*').order('name');
      if (error) throw error;
      return toCamel(data) as Owner[];
    },
    async create(owner: Omit<Owner, 'id'>) {
      const { data, error } = await getClient().from('owners').insert(toSnake(owner)).select().maybeSingle();
      if (error) throw error;
      return toCamel(data) as Owner;
    },
    async update(id: string, owner: Partial<Owner>) {
      const { data, error } = await getClient().from('owners').update(toSnake(owner)).eq('id', id).select().maybeSingle();
      if (error) throw error;
      return toCamel(data) as Owner;
    },
    async delete(id: string) {
      const { error } = await getClient().from('owners').delete().eq('id', id);
      if (error) throw error;
    }
  },
  tenants: {
    async getAll() {
      const { data, error } = await getClient().from('tenants').select('*').order('name');
      if (error) throw error;
      return toCamel(data) as Tenant[];
    },
    async create(tenant: Omit<Tenant, 'id'>) {
      const { data, error } = await getClient().from('tenants').insert(toSnake(tenant)).select().maybeSingle();
      if (error) throw error;
      return toCamel(data) as Tenant;
    },
    async update(id: string, tenant: Partial<Tenant>) {
      const { data, error } = await getClient().from('tenants').update(toSnake(tenant)).eq('id', id).select().maybeSingle();
      if (error) throw error;
      return toCamel(data) as Tenant;
    },
    async delete(id: string) {
      const { error } = await getClient().from('tenants').delete().eq('id', id);
      if (error) throw error;
    }
  },
  properties: {
    async getAll() {
      const { data, error } = await getClient().from('properties').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return toCamel(data) as Property[];
    },
    async create(property: Omit<Property, 'id'>) {
      const payload = { area: 0, ...toSnake(property) };
      const { data, error } = await getClient().from('properties').insert(payload).select().maybeSingle();
      if (error) throw error;
      return toCamel(data) as Property;
    },
    async update(id: string, property: Partial<Property>) {
      const { data, error } = await getClient().from('properties').update(toSnake(property)).eq('id', id).select().maybeSingle();
      if (error) throw error;
      return toCamel(data) as Property;
    },
    async delete(id: string) {
      const { error } = await getClient().from('properties').delete().eq('id', id);
      if (error) throw error;
    }
  },
  contracts: {
    async getAll() {
      const { data, error } = await getClient().from('contracts').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return toCamel(data) as Contract[];
    },
    async create(contract: Omit<Contract, 'id'>) {
      const { data, error } = await getClient().from('contracts').insert(toSnake(contract)).select().maybeSingle();
      if (error) throw error;
      return toCamel(data) as Contract;
    },
    async update(id: string, contract: Partial<Contract>) {
      const { data, error } = await getClient().from('contracts').update(toSnake(contract)).eq('id', id).select().maybeSingle();
      if (error) throw error;
      return toCamel(data) as Contract;
    },
    async delete(id: string) {
      const { error } = await getClient().from('contracts').delete().eq('id', id);
      if (error) throw error;
    }
  },
  payments: {
    async getAll() {
      const { data, error } = await getClient().from('payments').select('*').order('due_date', { ascending: false });
      if (error) throw error;
      return toCamel(data) as Payment[];
    },
    async create(payment: Omit<Payment, 'id'>) {
      const { data, error } = await getClient().from('payments').insert(toSnake(payment)).select().maybeSingle();
      if (error) throw error;
      return toCamel(data) as Payment;
    },
    async update(id: string, payment: Partial<Payment>) {
      const { data, error } = await getClient().from('payments').update(toSnake(payment)).eq('id', id).select().maybeSingle();
      if (error) throw error;
      return toCamel(data) as Payment;
    },
    async delete(id: string) {
      const { error } = await getClient().from('payments').delete().eq('id', id);
      if (error) throw error;
    }
  },
  adminUsers: {
    async getAll() {
      const { data, error } = await getClient().from('admin_users').select('*');
      if (error) throw error;
      return toCamel(data) as AdminUser[];
    }
  },
  receipts: {
    async getAll() {
      const { data, error } = await getClient().from('receipts').select('*').order('date', { ascending: false });
      if (error) throw error;
      return toCamel(data) as Receipt[];
    },
    async create(receipt: Omit<Receipt, 'id'>) {
      const { data, error } = await getClient().from('receipts').insert(toSnake(receipt)).select().maybeSingle();
      if (error) throw error;
      return toCamel(data) as Receipt;
    },
    async update(id: string, receipt: Partial<Receipt>) {
      const { data, error } = await getClient().from('receipts').update(toSnake(receipt)).eq('id', id).select().maybeSingle();
      if (error) throw error;
      return toCamel(data) as Receipt;
    },
    async delete(id: string) {
      const { error } = await getClient().from('receipts').delete().eq('id', id);
      if (error) throw error;
    }
  },
  settings: {
    async get(): Promise<AppSettings | null> {
      const { data, error } = await getClient().from('app_settings').select('*').limit(1).maybeSingle();
      if (error) {
        // PGRST116 = no rows found, which is expected on first run
        if (error.code === 'PGRST116') return null;
        throw error;
      }
      return toCamel(data) as AppSettings;
    },
    async upsert(settings: Partial<AppSettings> & { id?: string }): Promise<AppSettings> {
      const { id, ...rest } = settings;
      // Try to get existing
      const existing = await this.get();
      if (existing) {
        const { data, error } = await getClient()
          .from('app_settings')
          .update({ ...toSnake(rest), updated_at: new Date().toISOString() })
          .eq('id', (existing as any).id)
          .select()
          .maybeSingle();
        if (error) throw error;
        return toCamel(data) as AppSettings;
      } else {
        const { data, error } = await getClient()
          .from('app_settings')
          .insert(toSnake(rest))
          .select()
          .maybeSingle();
        if (error) throw error;
        return toCamel(data) as AppSettings;
      }
    }
  }
};
