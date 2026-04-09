import React, { useState, useEffect } from 'react';
import { addMonths, format, parseISO } from 'date-fns';
import { User, Owner, Tenant, Property, Contract, Payment, Receipt, AdminUser } from '@/lib/types';
import { db } from '@/lib/supabase-service';
import { getSupabase } from '@/lib/supabase';

export function useRealEstateData() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showPublic, setShowPublic] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [loginError, setLoginError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(true);

  // Centralized State
  const [owners, setOwners] = useState<Owner[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [o, t, p, c, pay, u, r] = await Promise.allSettled([
          db.owners.getAll(),
          db.tenants.getAll(),
          db.properties.getAll(),
          db.contracts.getAll(),
          db.payments.getAll(),
          db.adminUsers.getAll(),
          db.receipts.getAll()
        ]);
        if (o.status === 'fulfilled') setOwners(o.value);
        if (t.status === 'fulfilled') setTenants(t.value);
        if (p.status === 'fulfilled') setProperties(p.value);
        if (c.status === 'fulfilled') setContracts(c.value);
        if (pay.status === 'fulfilled') setPayments(pay.value);
        if (u.status === 'fulfilled') setAdminUsers(u.value);
        if (r.status === 'fulfilled') setReceipts(r.value);
      } catch (error) {
        console.error('Error fetching data from Supabase:', error);
      } finally {
        setIsDataLoading(false);
      }
    };

    const checkSession = async () => {
      const supabase = getSupabase();
      if (!supabase) return;

      // Primeiro, tentamos pegar o usuário atual de forma segura
      const { data: { user: currentUser }, error: userError } = await supabase.auth.getUser();
      
      if (userError || !currentUser) {
        if (userError && userError.message.includes('Refresh Token Not Found')) {
          await supabase.auth.signOut();
        }
        setIsDataLoading(false);
        return;
      }

      setUser({
        id: currentUser.id,
        email: currentUser.email || '',
        name: currentUser.user_metadata?.full_name || currentUser.email?.split('@')[0] || 'Usuário',
        role: currentUser.user_metadata?.role || 'admin',
      });
      setIsLoggedIn(true);
      setShowPublic(false);
      setIsDataLoading(false);
    };

    // Listener para mudanças de estado de autenticação
    const setupAuthListener = () => {
      const supabase = getSupabase();
      if (!supabase) return;

      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
        if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') && session?.user) {
          setIsLoggedIn(true);
          setUser({
            id: session.user.id,
            email: session.user.email || '',
            name: session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Usuário',
            role: session.user.user_metadata?.role || 'admin',
          });
          setShowPublic(false);
        } else if (event === 'SIGNED_OUT') {
          setIsLoggedIn(false);
          setUser(null);
          setShowPublic(true);
        }
      });

      return subscription;
    };

    let authSubscription: any = null;
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      fetchData();
      checkSession();
      authSubscription = setupAuthListener();
    } else {
      setIsDataLoading(false);
    }

    return () => {
      if (authSubscription) authSubscription.unsubscribe();
    };
  }, []);

  const handleLogin = async (email: string, password: string) => {
    setIsLoading(true);
    setLoginError(false);

    const supabase = getSupabase();
    if (!supabase) {
      setLoginError(true);
      setIsLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setLoginError(true);
      } else if (data.user) {
        setIsLoggedIn(true);
        setUser({
          id: data.user.id,
          email: data.user.email || '',
          name: data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || 'Usuário',
          role: data.user.user_metadata?.role || 'admin',
        });
        setShowPublic(false);
      }
    } catch (err) {
      console.error('Login error:', err);
      setLoginError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    const supabase = getSupabase();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setIsLoggedIn(false);
    setUser(null);
    setShowPublic(true);
  };

  // --- Owners ---
  const handleAddOwner = async (owner: Owner) => {
    try {
      const { id, ...rest } = owner;
      const newOwner = await db.owners.create(rest);
      if (newOwner) {
        setOwners(p => [...p, newOwner]);
      }
    } catch (error: any) {
      console.error('Error adding owner:', error.message || error);
      alert('Erro ao adicionar proprietário: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleUpdateOwner = async (owner: Owner) => {
    try {
      const { id, createdAt, ...rest } = owner as any;
      const updated = await db.owners.update(id, rest);
      if (updated) {
        setOwners(p => p.map(o => o.id === updated.id ? updated : o));
      }
    } catch (error: any) {
      console.error('Error updating owner:', error.message || error);
      alert('Erro ao atualizar proprietário: ' + (error.message || 'Verifique os dados.'));
    }
  };

  const handleDeleteOwner = async (id: string) => {
    try {
      const ownerProperties = properties.filter(p => p.ownerId === id);
      if (ownerProperties.length > 0) {
        alert(`Não é possível excluir este proprietário pois ele possui ${ownerProperties.length} imóvel(is) vinculado(s).`);
        return;
      }
      await db.owners.delete(id);
      setOwners(p => p.filter(o => o.id !== id));
    } catch (error: any) {
      console.error('Error deleting owner:', error.message || error);
      alert('Erro ao excluir proprietário: ' + (error.message || 'Verifique se existem vínculos ativos.'));
    }
  };

  // --- Sync Property Status Helper ---
  const syncPropertyStatus = async (propertyId: string, allTenants: Tenant[]) => {
    const propertyTenants = allTenants.filter(t => t.propertyId === propertyId);
    const hasActiveTenant = propertyTenants.some(t => t.status === 'Ativo');
    const newStatus = hasActiveTenant ? 'Alugado' : 'Disponível';
    
    const property = properties.find(p => p.id === propertyId);
    if (property && property.status !== newStatus && property.status !== 'Indisponível') {
      const updated = await db.properties.update(propertyId, { status: newStatus });
      if (updated) {
        setProperties(p => p.map(item => item.id === updated.id ? updated : item));
      }
    }
  };

  // --- Tenants ---
  const handleAddTenant = async (tenant: Tenant) => {
    try {
      const { id, ...rest } = tenant;
      const newTenant = await db.tenants.create(rest);
      if (!newTenant) throw new Error('Falha ao criar inquilino');

      const updatedTenants = [...tenants, newTenant];
      setTenants(updatedTenants);
      
      if (newTenant.propertyId) {
        await syncPropertyStatus(newTenant.propertyId, updatedTenants);
        const property = properties.find(p => p.id === newTenant.propertyId);
        if (property) {
          const contractData: any = {
            propertyId: property.id,
            tenantId: newTenant.id,
            startDate: newTenant.startDate || format(new Date(), 'yyyy-MM-dd'),
            endDate: newTenant.endDate || format(addMonths(parseISO(newTenant.startDate || format(new Date(), 'yyyy-MM-dd')), 30), 'yyyy-MM-dd'),
            monthlyValue: property.rentValue,
            dueDay: 10,
            adjustmentIndex: 'IGP-M',
            guaranteeType: 'Caução',
            status: 'Ativo'
          };
          const newContract = await db.contracts.create(contractData);
          if (newContract) {
            setContracts(p => [...p, newContract]);
          }
        }
      }
    } catch (error: any) {
      console.error('Error adding tenant:', error.message || error);
      alert('Erro ao adicionar inquilino: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleUpdateTenant = async (tenant: Tenant) => {
    try {
      const { id, createdAt, ...rest } = tenant as any;
      const oldTenant = tenants.find(t => t.id === id);
      const updated = await db.tenants.update(id, rest);
      if (!updated) throw new Error('Falha ao atualizar inquilino. O registro pode ter sido removido.');

      const updatedTenants = tenants.map(t => t.id === updated.id ? updated : t);
      setTenants(updatedTenants);

      if (oldTenant?.propertyId && oldTenant.propertyId !== updated.propertyId) {
        await syncPropertyStatus(oldTenant.propertyId, updatedTenants);
      }
      if (updated.propertyId) {
        await syncPropertyStatus(updated.propertyId, updatedTenants);
        const existingContract = contracts.find(c => c.tenantId === updated.id && c.propertyId === updated.propertyId && c.status === 'Ativo');
        if (!existingContract) {
          const property = properties.find(p => p.id === updated.propertyId);
          if (property) {
            const contractData: any = {
              propertyId: property.id,
              tenantId: updated.id,
              startDate: updated.startDate || format(new Date(), 'yyyy-MM-dd'),
              endDate: updated.endDate || format(addMonths(parseISO(updated.startDate || format(new Date(), 'yyyy-MM-dd')), 30), 'yyyy-MM-dd'),
              monthlyValue: property.rentValue,
              dueDay: 10,
              adjustmentIndex: 'IGP-M',
              guaranteeType: 'Caução',
              status: 'Ativo'
            };
            const newContract = await db.contracts.create(contractData);
            if (newContract) {
              setContracts(p => [...p, newContract]);
            }
          }
        }
      }
    } catch (error: any) {
      console.error('Error updating tenant:', error.message || error);
      alert('Erro ao atualizar inquilino: ' + (error.message || 'Verifique se todos os campos estão corretos.'));
    }
  };

  const handleDeleteTenant = async (id: string) => {
    try {
      const tenant = tenants.find(t => t.id === id);
      await db.tenants.delete(id);
      const updatedTenants = tenants.filter(t => t.id !== id);
      setTenants(updatedTenants);
      
      if (tenant?.propertyId) {
        await syncPropertyStatus(tenant.propertyId, updatedTenants);
      }
    } catch (error: any) {
      console.error('Error deleting tenant:', error.message || error);
      alert('Erro ao excluir inquilino: ' + (error.message || 'Verifique se existem contratos ou recibos vinculados.'));
    }
  };

  // --- Properties ---
  const handleAddProperty = async (property: Property) => {
    try {
      const { id, ...rest } = property;
      const newProperty = await db.properties.create(rest);
      if (newProperty) {
        setProperties(p => [...p, newProperty]);
      }
    } catch (error: any) {
      console.error('Error adding property:', error.message || error);
      alert('Erro ao adicionar imóvel: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleUpdateProperty = async (property: Property) => {
    try {
      const { id, createdAt, ...rest } = property as any;
      const oldProperty = properties.find(p => p.id === id);
      const updated = await db.properties.update(id, rest);
      if (updated) {
        setProperties(p => p.map(item => item.id === updated.id ? updated : item));
      } else {
        throw new Error('Imóvel não encontrado para atualização.');
      }

      const oldEffectiveRent = oldProperty?.adjustedRentValue || oldProperty?.rentValue;
      const newEffectiveRent = updated.adjustedRentValue || updated.rentValue;

      if (oldProperty && oldEffectiveRent !== newEffectiveRent) {
        const activeContracts = contracts.filter(c => c.propertyId === id && c.status === 'Ativo');
        const adjMonth = updated.lastAdjustmentDate?.slice(0, 7); // YYYY-MM

        for (const contract of activeContracts) {
          // Atualiza o valor mensal do contrato para o valor mais atualizado (efetivo)
          await db.contracts.update(contract.id, { monthlyValue: newEffectiveRent });
          setContracts(prev => prev.map(c => c.id === contract.id ? { ...c, monthlyValue: newEffectiveRent } : c));
          
          const pendingPayments = payments.filter(pay => pay.contractId === contract.id && pay.status === 'Pendente');
          for (const pay of pendingPayments) {
            // Lógica de valor transicional por competência
            let valueToApply = updated.rentValue;
            if (adjMonth && updated.adjustedRentValue && pay.competence >= adjMonth) {
              valueToApply = updated.adjustedRentValue;
            }

            if (pay.value !== valueToApply) {
              await db.payments.update(pay.id, { value: valueToApply });
              setPayments(prev => prev.map(p => p.id === pay.id ? { ...p, value: valueToApply } : p));
            }
          }
        }
      }
    } catch (error: any) {
      console.error('Error updating property:', error.message || error);
      alert('Erro ao atualizar imóvel: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleDeleteProperty = async (id: string) => {
    try {
      await db.properties.delete(id);
      setProperties(p => p.filter(item => item.id !== id));
    } catch (error: any) {
      console.error('Error deleting property:', error.message || error);
      alert('Erro ao excluir imóvel: ' + (error.message || 'Verifique se existem inquilinos ou contratos vinculados.'));
    }
  };

  // --- Contracts ---
  const handleAddContract = async (contract: Contract) => {
    try {
      const { id, ...rest } = contract;
      const newContract = await db.contracts.create(rest);
      if (newContract) {
        setContracts(p => [...p, newContract]);
        const updatedProperty = await db.properties.update(contract.propertyId, { status: 'Alugado' });
        if (updatedProperty) {
          setProperties(p => p.map(item => item.id === updatedProperty.id ? updatedProperty : item));
        }
      }
    } catch (error: any) {
      console.error('Error adding contract:', error.message || error);
    }
  };

  const handleUpdateContract = async (contract: Contract) => {
    try {
      const { id, createdAt, ...rest } = contract as any;
      const updated = await db.contracts.update(id, rest);
      if (updated) {
        setContracts(p => p.map(c => c.id === updated.id ? updated : c));
      }
    } catch (error: any) {
      console.error('Error updating contract:', error.message || error);
    }
  };

  const handleDeleteContract = async (id: string) => {
    try {
      await db.contracts.delete(id);
      setContracts(p => p.filter(c => c.id !== id));
    } catch (error: any) {
      console.error('Error deleting contract:', error.message || error);
    }
  };

  const handleEndContract = async (contractId: string, endDate: string, reason: string) => {
    try {
      const contract = contracts.find(c => c.id === contractId);
      if (contract) {
        const updatedContract = await db.contracts.update(contractId, { status: 'Encerrado', endDate, endReason: reason });
        if (updatedContract) {
          setContracts(p => p.map(c => c.id === contractId ? updatedContract : c));
        }
        
        const updatedProperty = await db.properties.update(contract.propertyId, { status: 'Disponível' });
        if (updatedProperty) {
          setProperties(p => p.map(item => item.id === updatedProperty.id ? updatedProperty : item));
        }
      }
    } catch (error: any) {
      console.error('Error ending contract:', error.message || error);
    }
  };

  // --- Payments ---
  const handlePaymentUpdate = async (payment: Omit<Payment, 'id'> & { id?: string }) => {
    const { id, ...rest } = payment as any;
    if (!id) {
      const newPayment = await db.payments.create(rest);
      setPayments(p => [newPayment, ...p]);
      return;
    }
    const updated = await db.payments.update(id, rest);
    setPayments(p => p.map(item => item.id === updated.id ? updated : item));
  };

  // --- Receipts ---
  const handleAddReceipt = async (receipt: Receipt) => {
    try {
      const { id, ...rest } = receipt;
      const newReceipt = await db.receipts.create(rest);
      setReceipts(p => [newReceipt, ...p]);
    } catch (error: any) {
      console.error('Error adding receipt:', error.message || error);
      alert('Erro ao adicionar recibo: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleUpdateReceipt = async (receipt: Receipt) => {
    try {
      const { id, ...rest } = receipt;
      const updated = await db.receipts.update(id, rest);
      setReceipts(p => p.map(r => r.id === updated.id ? updated : r));
    } catch (error: any) {
      console.error('Error updating receipt:', error.message || error);
      alert('Erro ao atualizar recibo: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleDeleteReceipt = async (id: string) => {
    try {
      await db.receipts.delete(id);
      setReceipts(p => p.filter(r => r.id !== id));
    } catch (error) {
      console.error('Error deleting receipt:', error);
    }
  };

  return {
    // State
    isLoggedIn, showPublic, user, loginError, isLoading, isDataLoading,
    owners, tenants, properties, contracts, payments, receipts, adminUsers,
    setShowPublic, setAdminUsers,
    
    // Auth Actions
    handleLogin, handleLogout,
    
    // Owners Actions
    handleAddOwner, handleUpdateOwner, handleDeleteOwner,
    
    // Tenants Actions
    handleAddTenant, handleUpdateTenant, handleDeleteTenant,
    
    // Properties Actions
    handleAddProperty, handleUpdateProperty, handleDeleteProperty,
    
    // Contracts Actions
    handleAddContract, handleUpdateContract, handleDeleteContract, handleEndContract,
    
    // Payments & Receipts Actions
    handlePaymentUpdate, handleAddReceipt, handleUpdateReceipt, handleDeleteReceipt
  };
}
