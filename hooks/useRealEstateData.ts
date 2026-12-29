import { useState, useEffect, useRef, useCallback } from 'react';
import { addMonths, format, parseISO } from 'date-fns';
import {
  User,
  Owner,
  Tenant,
  Property,
  Contract,
  Payment,
  Receipt,
  AdminUser,
  Lead,
  Inspection,
} from '@/lib/types';
import { db } from '@/lib/supabase-service';
import {
  importPortfolioToSupabase,
  normalizeExistingCodesInDb,
} from '@/lib/portfolio-seed';
import { getSupabase } from '@/lib/supabase';
import { normalizeOwnerBaseCode } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';

function detectRecoveryInUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash || '';
  const search = window.location.search || '';
  return hash.includes('type=recovery') || search.includes('type=recovery');
}

export function useRealEstateData() {
  const { toast } = useToast();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(detectRecoveryInUrl);
  const [showPublic, setShowPublic] = useState<boolean>(() => !detectRecoveryInUrl());
  const [user, setUser] = useState<User | null>(null);
  const [loginError, setLoginError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [isImportingPortfolio, setIsImportingPortfolio] = useState(false);

  // Centralized State
  const [owners, setOwners] = useState<Owner[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [inspections, setInspections] = useState<Inspection[]>([]);

  const hasLoadedAdminRef = useRef(false);

  const fetchPublicData = useCallback(async () => {
    try {
      const publicProps = await db.properties.getPublic();
      if (!hasLoadedAdminRef.current) {
        setProperties(publicProps);
      }
    } catch (error) {
      console.warn('Erro ao carregar imóveis públicos:', error);
    }
  }, []);

  const fetchAdminData = useCallback(async (sessionUser?: User) => {
    if (hasLoadedAdminRef.current) return;
    hasLoadedAdminRef.current = true;
    try {
      // Auto-sincroniza o administrador logado na tabela compartilhada admin_users
      // para que contas antigas do Supabase Auth apareçam para todos os administradores
      if (sessionUser?.email) {
        await db.adminUsers.ensureUser({
          email: sessionUser.email,
          name: sessionUser.name,
          role:
            sessionUser.role === 'admin'
              ? 'Administrador'
              : sessionUser.role || 'Administrador',
        });
      }

      const [o, t, p, c, pay, u, r, l, insp] = await Promise.allSettled([
        db.owners.getAll(),
        db.tenants.getAll(),
        db.properties.getAll(),
        db.contracts.getAll(),
        db.payments.getAll(),
        db.adminUsers.getAll(),
        db.receipts.getAll(),
        db.leads.getAll(),
        db.inspections.getAll(),
      ]);
      let loadedOwners = o.status === 'fulfilled' ? o.value : [];
      let loadedProperties = p.status === 'fulfilled' ? p.value : [];

      if (loadedOwners.length > 0 || loadedProperties.length > 0) {
        try {
          const normalized = await normalizeExistingCodesInDb(loadedOwners, loadedProperties);
          if (normalized.didChange) {
            loadedOwners = normalized.owners;
            loadedProperties = normalized.properties;
          }
        } catch (normErr) {
          console.warn('Aviso ao padronizar códigos da carteira:', normErr);
        }
      }

      if (o.status === 'fulfilled') setOwners(loadedOwners);
      if (t.status === 'fulfilled') setTenants(t.value);
      if (p.status === 'fulfilled') setProperties(loadedProperties);
      if (c.status === 'fulfilled') setContracts(c.value);
      if (pay.status === 'fulfilled') setPayments(pay.value);
      if (u.status === 'fulfilled') {
        setAdminUsers(u.value);
        if (sessionUser?.email) {
          const matched = u.value.find(
            item => item.email.toLowerCase() === sessionUser.email.toLowerCase()
          );
          if (matched) {
            setUser(prev =>
              prev ? { ...prev, name: matched.name, role: matched.role } : prev
            );
          }
        }
      }
      if (r.status === 'fulfilled') setReceipts(r.value);
      if (l.status === 'fulfilled') setLeads(l.value);
      if (insp.status === 'fulfilled') setInspections(insp.value);
    } catch (error) {
      hasLoadedAdminRef.current = false;
      console.warn('Erro ao carregar dados administrativos:', error);
    }
  }, []);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      setIsDataLoading(false);
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      setIsDataLoading(false);
      return;
    }

    let isMounted = true;

    // Garantia absoluta: nunca travar a tela em "Carregando dados..." por mais de 4s
    const safetyTimer = setTimeout(() => {
      if (isMounted) setIsDataLoading(false);
    }, 4000);

    // Suporta links de recuperação com ?token_hash=...&type=recovery (templates customizados)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tokenHash = params.get('token_hash');
      if (tokenHash && params.get('type') === 'recovery') {
        setTimeout(() => {
          supabase.auth
            .verifyOtp({ token_hash: tokenHash, type: 'recovery' })
            .then(({ error }) => {
              if (!error && isMounted) {
                setIsPasswordRecovery(true);
                setShowPublic(false);
              }
            })
            .catch(() => {});
        }, 0);
      }
    }

    // IMPORTANTE: callback síncrono (sem await interno) para não causar deadlock no navigator.locks do Supabase Auth v2
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
        setShowPublic(false);
        if (session?.user) {
          setUser({
            id: session.user.id,
            email: session.user.email || '',
            name:
              session.user.user_metadata?.full_name ||
              session.user.email?.split('@')[0] ||
              'Usuário',
            role: session.user.user_metadata?.role || 'admin',
          });
          setIsLoggedIn(true);
        }
        setIsDataLoading(false);
        return;
      }

      if (
        (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') &&
        session?.user
      ) {
        const loggedUser: User = {
          id: session.user.id,
          email: session.user.email || '',
          name:
            session.user.user_metadata?.full_name ||
            session.user.email?.split('@')[0] ||
            'Usuário',
          role:
            session.user.user_metadata?.role === 'admin'
              ? 'Administrador'
              : session.user.user_metadata?.role || 'Administrador',
        };
        setUser(loggedUser);
        setIsLoggedIn(true);
        setShowPublic(false);

        setTimeout(() => {
          fetchAdminData(loggedUser).finally(() => {
            if (isMounted) setIsDataLoading(false);
          });
        }, 0);
      } else if (event === 'INITIAL_SESSION' && !session) {
        setTimeout(() => {
          fetchPublicData().finally(() => {
            if (isMounted) setIsDataLoading(false);
          });
        }, 0);
      } else if (event === 'SIGNED_OUT') {
        hasLoadedAdminRef.current = false;
        setIsLoggedIn(false);
        setUser(null);
        setOwners([]);
        setTenants([]);
        setContracts([]);
        setPayments([]);
        setReceipts([]);
        setAdminUsers([]);
        setShowPublic(true);
        if (isMounted) setIsDataLoading(false);

        setTimeout(() => {
          fetchPublicData();
        }, 0);
      }
    });

    return () => {
      isMounted = false;
      clearTimeout(safetyTimer);
      subscription.unsubscribe();
    };
  }, [fetchAdminData, fetchPublicData]);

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
        const loggedUser: User = {
          id: data.user.id,
          email: data.user.email || '',
          name:
            data.user.user_metadata?.full_name ||
            data.user.email?.split('@')[0] ||
            'Usuário',
          role:
            data.user.user_metadata?.role === 'admin'
              ? 'Administrador'
              : data.user.user_metadata?.role || 'Administrador',
        };
        setIsLoggedIn(true);
        setUser(loggedUser);
        setShowPublic(false);
        await fetchAdminData(loggedUser);
      }
    } catch (err) {
      console.warn('Login error:', err);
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
    hasLoadedAdminRef.current = false;
    setIsLoggedIn(false);
    setUser(null);
    setOwners([]);
    setTenants([]);
    setContracts([]);
    setPayments([]);
    setReceipts([]);
    setAdminUsers([]);
    setShowPublic(true);
    await fetchPublicData();
  };

  // --- Owners ---
  const handleAddOwner = async (owner: Owner) => {
    try {
      const { id, ...rest } = owner;
      const newOwner = await db.owners.create(rest);
      if (newOwner) {
        setOwners(p => [...p, newOwner]);
        toast.success('Proprietário cadastrado com sucesso!');
      }
    } catch (error: any) {
      console.warn('Error adding owner:', error.message || error);
      toast.error('Erro ao adicionar proprietário: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleUpdateOwner = async (owner: Owner) => {
    try {
      const { id, createdAt, ...rest } = owner as any;
      const oldOwner = owners.find(item => item.id === id);
      const cleanBaseCode = normalizeOwnerBaseCode(rest.code);
      const updated = await db.owners.update(id, { ...rest, code: cleanBaseCode });
      if (updated) {
        setOwners(p => p.map(o => (o.id === updated.id ? updated : o)));

        // Se o código base do proprietário mudou, atualiza os códigos dos imóveis vinculados (XXX.01, XXX.02...)
        if (cleanBaseCode && oldOwner?.code !== cleanBaseCode) {
          const ownerProps = properties.filter(p => p.ownerId === id);
          if (ownerProps.length > 0) {
            const updatedProps = await Promise.all(
              ownerProps.map((prop, idx) =>
                db.properties.update(prop.id, {
                  code: `${cleanBaseCode}.${String(idx + 1).padStart(2, '0')}`,
                })
              )
            );
            const mapById = new Map(updatedProps.filter(Boolean).map(p => [p.id, p]));
            setProperties(prev => prev.map(p => mapById.get(p.id) || p));
          }
        }

        toast.success('Proprietário atualizado com sucesso!');
      }
    } catch (error: any) {
      console.warn('Error updating owner:', error.message || error);
      toast.error('Erro ao atualizar proprietário: ' + (error.message || 'Verifique os dados.'));
    }
  };

  const handleDeleteOwner = async (id: string) => {
    try {
      const ownerProperties = properties.filter(p => p.ownerId === id);
      if (ownerProperties.length > 0) {
        toast.warning(
          `Não é possível excluir: este proprietário possui ${ownerProperties.length} imóvel(is) vinculado(s).`
        );
        return;
      }
      await db.owners.delete(id);
      setOwners(p => p.filter(o => o.id !== id));
      toast.success('Proprietário excluído.');
    } catch (error: any) {
      console.warn('Error deleting owner:', error.message || error);
      toast.error('Erro ao excluir proprietário: ' + (error.message || 'Verifique vínculos ativos.'));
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
        setProperties(p => p.map(item => (item.id === updated.id ? updated : item)));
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
        if (property && newTenant.status === 'Ativo') {
          const baseStart = newTenant.startDate || format(new Date(), 'yyyy-MM-dd');
          const contractData: Omit<Contract, 'id'> = {
            propertyId: property.id,
            tenantId: newTenant.id,
            startDate: baseStart,
            endDate: newTenant.endDate || format(addMonths(parseISO(baseStart), 30), 'yyyy-MM-dd'),
            monthlyValue: property.adjustedRentValue || property.rentValue,
            dueDay: 10,
            adjustmentIndex: 'IGP-M',
            guaranteeType: newTenant.guaranteeType || 'Caução',
            status: 'Ativo',
          };
          const newContract = await db.contracts.create(contractData);
          if (newContract) {
            setContracts(p => [newContract, ...p]);
          }
        }
      }
      toast.success('Inquilino cadastrado com sucesso!');
    } catch (error: any) {
      console.warn('Error adding tenant:', error.message || error);
      toast.error('Erro ao adicionar inquilino: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleUpdateTenant = async (tenant: Tenant) => {
    try {
      const { id, createdAt, ...rest } = tenant as any;
      const oldTenant = tenants.find(t => t.id === id);
      const updated = await db.tenants.update(id, rest);
      if (!updated) throw new Error('Falha ao atualizar inquilino. O registro pode ter sido removido.');

      const updatedTenants = tenants.map(t => (t.id === updated.id ? updated : t));
      setTenants(updatedTenants);

      if (oldTenant?.propertyId && oldTenant.propertyId !== updated.propertyId) {
        await syncPropertyStatus(oldTenant.propertyId, updatedTenants);
      }

      // Se o inquilino foi inativado ("Finalizar Contrato"), encerra contratos ativos vinculados
      if (updated.status === 'Inativo') {
        const activeLinked = contracts.filter(
          c => c.tenantId === updated.id && (c.status === 'Ativo' || c.status === 'Vencendo')
        );
        for (const c of activeLinked) {
          const ended = await db.contracts.update(c.id, {
            status: 'Encerrado',
            endDate: updated.endDate || format(new Date(), 'yyyy-MM-dd'),
          });
          if (ended) {
            setContracts(prev => prev.map(item => (item.id === ended.id ? ended : item)));
          }
        }
      }

      if (updated.propertyId) {
        await syncPropertyStatus(updated.propertyId, updatedTenants);
        if (updated.status === 'Ativo') {
          const existingContract = contracts.find(
            c =>
              c.tenantId === updated.id &&
              c.propertyId === updated.propertyId &&
              (c.status === 'Ativo' || c.status === 'Vencendo')
          );
          if (!existingContract) {
            const property = properties.find(p => p.id === updated.propertyId);
            if (property) {
              const baseStart = updated.startDate || format(new Date(), 'yyyy-MM-dd');
              const contractData: Omit<Contract, 'id'> = {
                propertyId: property.id,
                tenantId: updated.id,
                startDate: baseStart,
                endDate: updated.endDate || format(addMonths(parseISO(baseStart), 30), 'yyyy-MM-dd'),
                monthlyValue: property.adjustedRentValue || property.rentValue,
                dueDay: 10,
                adjustmentIndex: 'IGP-M',
                guaranteeType: updated.guaranteeType || 'Caução',
                status: 'Ativo',
              };
              const newContract = await db.contracts.create(contractData);
              if (newContract) {
                setContracts(p => [newContract, ...p]);
              }
            }
          }
        }
      }
      toast.success('Inquilino atualizado com sucesso!');
    } catch (error: any) {
      console.warn('Error updating tenant:', error.message || error);
      toast.error('Erro ao atualizar inquilino: ' + (error.message || 'Verifique os campos.'));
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
      toast.success('Inquilino excluído.');
    } catch (error: any) {
      console.warn('Error deleting tenant:', error.message || error);
      toast.error('Erro ao excluir inquilino: ' + (error.message || 'Verifique contratos vinculados.'));
    }
  };

  // --- Properties ---
  const handleAddProperty = async (property: Property) => {
    try {
      const { id, ...rest } = property;
      const newProperty = await db.properties.create(rest);
      if (newProperty) {
        setProperties(p => [newProperty, ...p]);
        toast.success('Imóvel cadastrado com sucesso!');
      }
    } catch (error: any) {
      console.warn('Error adding property:', error.message || error);
      toast.error('Erro ao adicionar imóvel: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleUpdateProperty = async (property: Property) => {
    try {
      const { id, createdAt, ...rest } = property as any;
      const oldProperty = properties.find(p => p.id === id);
      const updated = await db.properties.update(id, rest);
      if (updated) {
        setProperties(p => p.map(item => (item.id === updated.id ? updated : item)));
      } else {
        throw new Error('Imóvel não encontrado para atualização.');
      }

      const oldEffectiveRent = oldProperty?.adjustedRentValue || oldProperty?.rentValue;
      const newEffectiveRent = updated.adjustedRentValue || updated.rentValue;

      if (oldProperty && oldEffectiveRent !== newEffectiveRent) {
        const activeContracts = contracts.filter(c => c.propertyId === id && c.status === 'Ativo');
        const adjMonth = updated.lastAdjustmentDate?.slice(0, 7);

        for (const contract of activeContracts) {
          await db.contracts.update(contract.id, { monthlyValue: newEffectiveRent });
          setContracts(prev =>
            prev.map(c => (c.id === contract.id ? { ...c, monthlyValue: newEffectiveRent } : c))
          );

          const pendingPayments = payments.filter(
            pay => pay.contractId === contract.id && pay.status === 'Pendente'
          );
          for (const pay of pendingPayments) {
            let valueToApply = updated.rentValue;
            if (adjMonth && updated.adjustedRentValue && pay.competence >= adjMonth) {
              valueToApply = updated.adjustedRentValue;
            }
            if (pay.value !== valueToApply) {
              await db.payments.update(pay.id, { value: valueToApply });
              setPayments(prev =>
                prev.map(p => (p.id === pay.id ? { ...p, value: valueToApply } : p))
              );
            }
          }
        }
      }
      toast.success('Imóvel atualizado com sucesso!');
    } catch (error: any) {
      console.warn('Error updating property:', error.message || error);
      toast.error('Erro ao atualizar imóvel: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleDeleteProperty = async (id: string) => {
    try {
      await db.properties.delete(id);
      setProperties(p => p.filter(item => item.id !== id));
      toast.success('Imóvel excluído.');
    } catch (error: any) {
      console.warn('Error deleting property:', error.message || error);
      toast.error('Erro ao excluir imóvel: ' + (error.message || 'Verifique vínculos ativos.'));
    }
  };

  // --- Contracts ---
  const handleAddContract = async (contract: Contract) => {
    try {
      const { id, ...rest } = contract;
      const newContract = await db.contracts.create(rest);
      if (newContract) {
        setContracts(p => [newContract, ...p]);
        if (contract.status === 'Ativo' || contract.status === 'Vencendo') {
          const updatedProperty = await db.properties.update(contract.propertyId, {
            status: 'Alugado',
          });
          if (updatedProperty) {
            setProperties(p =>
              p.map(item => (item.id === updatedProperty.id ? updatedProperty : item))
            );
          }
        }
        toast.success('Contrato criado com sucesso!');
      }
    } catch (error: any) {
      console.warn('Error adding contract:', error.message || error);
      toast.error('Erro ao criar contrato: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleUpdateContract = async (contract: Contract) => {
    try {
      const { id, createdAt, ...rest } = contract as any;
      const updated = await db.contracts.update(id, rest);
      if (updated) {
        setContracts(p => p.map(c => (c.id === updated.id ? updated : c)));
        toast.success('Contrato atualizado com sucesso!');
      }
    } catch (error: any) {
      console.warn('Error updating contract:', error.message || error);
      toast.error('Erro ao atualizar contrato: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleDeleteContract = async (id: string) => {
    try {
      await db.contracts.delete(id);
      setContracts(p => p.filter(c => c.id !== id));
      toast.success('Contrato excluído.');
    } catch (error: any) {
      console.warn('Error deleting contract:', error.message || error);
      toast.error('Erro ao excluir contrato: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleEndContract = async (contractId: string, endDate: string, reason: string) => {
    try {
      const contract = contracts.find(c => c.id === contractId);
      if (contract) {
        const updatedContract = await db.contracts.update(contractId, {
          status: 'Encerrado',
          endDate,
          endReason: reason,
        });
        if (updatedContract) {
          setContracts(p => p.map(c => (c.id === contractId ? updatedContract : c)));
        }

        const updatedProperty = await db.properties.update(contract.propertyId, {
          status: 'Disponível',
        });
        if (updatedProperty) {
          setProperties(p =>
            p.map(item => (item.id === updatedProperty.id ? updatedProperty : item))
          );
        }
        toast.success('Contrato encerrado com sucesso!');
      }
    } catch (error: any) {
      console.warn('Error ending contract:', error.message || error);
      toast.error('Erro ao encerrar contrato: ' + (error.message || 'Erro desconhecido'));
    }
  };

  // --- Payments ---
  const handlePaymentUpdate = async (
    payment: Omit<Payment, 'id'> & { id?: string }
  ): Promise<boolean> => {
    try {
      const { id, createdAt, ...rest } = payment as any;
      if (!id) {
        const newPayment = await db.payments.create(rest);
        if (newPayment) {
          setPayments(p => [newPayment, ...p]);
          return true;
        }
        return false;
      }
      const updated = await db.payments.update(id, rest);
      if (updated) {
        setPayments(p => p.map(item => (item.id === updated.id ? updated : item)));
        return true;
      }
      return false;
    } catch (error: any) {
      console.warn('Error updating payment:', error.message || error);
      toast.error('Erro ao salvar lançamento financeiro: ' + (error.message || 'Erro desconhecido'));
      return false;
    }
  };

  // Garante um contrato válido para o inquilino antes de salvar pagamentos/boletos (evita erro de FK)
  const handleEnsureContractForTenant = async (tenant: Tenant): Promise<string | null> => {
    const existing = contracts.find(
      c =>
        c.tenantId === tenant.id &&
        (!tenant.propertyId || c.propertyId === tenant.propertyId)
    );
    if (existing) return existing.id;
    if (!tenant.propertyId) return null;

    const property = properties.find(p => p.id === tenant.propertyId);
    if (!property) return null;

    try {
      const baseStart = tenant.startDate || format(new Date(), 'yyyy-MM-dd');
      const created = await db.contracts.create({
        propertyId: property.id,
        tenantId: tenant.id,
        startDate: baseStart,
        endDate: tenant.endDate || format(addMonths(parseISO(baseStart), 30), 'yyyy-MM-dd'),
        monthlyValue: property.adjustedRentValue || property.rentValue,
        dueDay: 10,
        adjustmentIndex: 'IGP-M',
        guaranteeType: tenant.guaranteeType || 'Caução',
        status: 'Ativo',
      });
      if (created?.id) {
        setContracts(prev => [created, ...prev]);
        return created.id;
      }
      return null;
    } catch (err) {
      console.warn('Erro ao garantir contrato para pagamento:', err);
      return null;
    }
  };

  // --- Receipts ---
  const handleAddReceipt = async (receipt: Receipt): Promise<Receipt | null> => {
    try {
      const { id, ...rest } = receipt;
      const newReceipt = await db.receipts.create(rest);
      if (newReceipt) {
        setReceipts(p => [newReceipt, ...p]);
        return newReceipt;
      }
      return null;
    } catch (error: any) {
      console.warn('Error adding receipt:', error.message || error);
      toast.error('Erro ao adicionar recibo: ' + (error.message || 'Erro desconhecido'));
      return null;
    }
  };

  const handleUpdateReceipt = async (receipt: Receipt) => {
    try {
      const { id, createdAt, ...rest } = receipt as any;
      const updated = await db.receipts.update(id, rest);
      if (updated) {
        setReceipts(p => p.map(r => (r.id === updated.id ? updated : r)));
        toast.success('Recibo atualizado!');
      }
    } catch (error: any) {
      console.warn('Error updating receipt:', error.message || error);
      toast.error('Erro ao atualizar recibo: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleDeleteReceipt = async (id: string) => {
    try {
      await db.receipts.delete(id);
      setReceipts(p => p.filter(r => r.id !== id));
      toast.success('Recibo excluído.');
    } catch (error: any) {
      console.warn('Error deleting receipt:', error);
      toast.error('Erro ao excluir recibo.');
    }
  };

  // --- Admin Users ---
  const handleAddAdminUser = async (admin: Omit<AdminUser, 'id'> & { id?: string }) => {
    try {
      const saved = await db.adminUsers.create({
        email: admin.email.trim().toLowerCase(),
        name: admin.name.trim(),
        role: admin.role,
      });
      setAdminUsers(prev => {
        const idx = prev.findIndex(
          u => u.email.toLowerCase() === saved.email.toLowerCase()
        );
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = saved;
          return copy;
        }
        return [...prev, saved];
      });
    } catch (error: any) {
      console.warn('Aviso ao sincronizar admin_users:', error?.message || error);
      toast.error(
        'Erro ao salvar na tabela de administradores: ' +
          (error?.message || 'Verifique as permissões da tabela admin_users.')
      );
    }
  };

  const handleUpdateAdminUser = async (
    id: string,
    updates: { name: string; role: string },
    isCurrent?: boolean
  ) => {
    try {
      const updated = await db.adminUsers.update(id, updates);
      setAdminUsers(prev => prev.map(u => (u.id === updated.id ? updated : u)));
      if (isCurrent) {
        setUser(prev => (prev ? { ...prev, name: updated.name, role: updated.role } : prev));
        const supabase = getSupabase();
        if (supabase) {
          await supabase.auth.updateUser({
            data: { full_name: updated.name, role: updated.role },
          });
        }
      }
      toast.success('Dados do administrador atualizados!');
    } catch (error: any) {
      console.warn('Error updating admin user:', error?.message || error);
      toast.error('Erro ao atualizar administrador: ' + (error?.message || 'Tente novamente.'));
    }
  };

  const handleDeleteAdminUser = async (id: string) => {
    try {
      await db.adminUsers.delete(id);
      setAdminUsers(prev => prev.filter(u => u.id !== id));
      toast.success('Administrador removido da lista.');
    } catch (error: any) {
      console.warn('Error deleting admin user:', error?.message || error);
      toast.error('Erro ao remover administrador: ' + (error?.message || 'Tente novamente.'));
    }
  };

  // --- Leads & Captação ---
  const handleAddLead = async (lead: Omit<Lead, 'id'>) => {
    try {
      const created = await db.leads.create(lead);
      setLeads(prev => [created, ...prev]);
      toast.success('Lead registrado com sucesso!');
    } catch (error: any) {
      console.warn('Error adding lead:', error);
      toast.error('Erro ao registrar lead.');
    }
  };

  const handleUpdateLead = async (id: string, updates: Partial<Lead>) => {
    try {
      const updated = await db.leads.update(id, updates);
      setLeads(prev => prev.map(l => (l.id === id ? { ...l, ...updated } : l)));
      toast.success('Lead atualizado!');
    } catch (error: any) {
      console.warn('Error updating lead:', error);
      toast.error('Erro ao atualizar lead.');
    }
  };

  const handleDeleteLead = async (id: string) => {
    try {
      await db.leads.delete(id);
      setLeads(prev => prev.filter(l => l.id !== id));
      toast.success('Lead removido.');
    } catch (error: any) {
      console.warn('Error deleting lead:', error);
      toast.error('Erro ao remover lead.');
    }
  };

  // --- Vistorias ---
  const handleAddInspection = async (inspection: Omit<Inspection, 'id'>) => {
    try {
      const created = await db.inspections.create(inspection);
      setInspections(prev => [created, ...prev]);
      toast.success('Termo de vistoria salvo com sucesso!');
    } catch (error: any) {
      console.warn('Error adding inspection:', error);
      toast.error('Erro ao salvar vistoria.');
    }
  };

  const handleDeleteInspection = async (id: string) => {
    try {
      await db.inspections.delete(id);
      setInspections(prev => prev.filter(i => i.id !== id));
      toast.success('Vistoria excluída.');
    } catch (error: any) {
      console.warn('Error deleting inspection:', error);
      toast.error('Erro ao excluir vistoria.');
    }
  };

  // --- Importação em Lote da Planilha da Carteira ---
  const handleImportPortfolio = async () => {
    if (isImportingPortfolio) return;
    setIsImportingPortfolio(true);
    try {
      const summary = await importPortfolioToSupabase();
      const [o, t, p, c] = await Promise.all([
        db.owners.getAll(),
        db.tenants.getAll(),
        db.properties.getAll(),
        db.contracts.getAll(),
      ]);
      setOwners(o);
      setTenants(t);
      setProperties(p);
      setContracts(c);

      const totalAdded =
        summary.createdOwners +
        summary.createdProperties +
        summary.createdTenants +
        summary.createdContracts;

      if (totalAdded === 0) {
        toast.info('Todos os registros da planilha já estão cadastrados no sistema!');
      } else {
        toast.success(
          `Carteira importada: ${summary.createdOwners} proprietários, ${summary.createdProperties} imóveis, ${summary.createdTenants} inquilinos e ${summary.createdContracts} contratos!`
        );
      }
    } catch (error: any) {
      console.warn('Erro ao importar carteira:', error);
      toast.error(
        'Erro ao importar carteira: ' + (error?.message || 'Verifique sua conexão e permissões.')
      );
    } finally {
      setIsImportingPortfolio(false);
    }
  };

  return {
    isLoggedIn,
    isPasswordRecovery,
    setIsPasswordRecovery,
    showPublic,
    user,
    loginError,
    isLoading,
    isDataLoading,
    isImportingPortfolio,
    owners,
    tenants,
    properties,
    contracts,
    payments,
    receipts,
    adminUsers,
    leads,
    inspections,
    setLeads,
    setShowPublic,
    setAdminUsers,

    handleLogin,
    handleLogout,
    handleAddAdminUser,
    handleUpdateAdminUser,
    handleDeleteAdminUser,
    handleAddLead,
    handleUpdateLead,
    handleDeleteLead,
    handleAddInspection,
    handleDeleteInspection,

    handleAddOwner,
    handleUpdateOwner,
    handleDeleteOwner,

    handleAddTenant,
    handleUpdateTenant,
    handleDeleteTenant,

    handleAddProperty,
    handleUpdateProperty,
    handleDeleteProperty,

    handleAddContract,
    handleUpdateContract,
    handleDeleteContract,
    handleEndContract,

    handlePaymentUpdate,
    handleEnsureContractForTenant,
    handleAddReceipt,
    handleUpdateReceipt,
    handleDeleteReceipt,
    handleImportPortfolio,
  };
}
