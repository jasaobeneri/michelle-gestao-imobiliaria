import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json(
        { error: 'Variáveis de ambiente do Supabase não configuradas.' },
        { status: 500 }
      );
    }

    // 1. Verifica se quem está chamando é um administrador autenticado
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return NextResponse.json({ error: 'Sessão inválida ou expirada.' }, { status: 401 });
    }

    const verifyClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    const {
      data: { user: caller },
      error: callerError,
    } = await verifyClient.auth.getUser(token);

    if (callerError || !caller) {
      return NextResponse.json(
        { error: 'Apenas administradores autenticados podem criar novos acessos.' },
        { status: 401 }
      );
    }

    // 2. Valida dados enviados
    const body = await request.json();
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    const role = String(body?.role || 'Administrador').trim();

    if (name.length < 2) {
      return NextResponse.json({ error: 'Informe o nome completo do administrador.' }, { status: 400 });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Informe um e-mail válido.' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'A senha inicial deve ter no mínimo 6 caracteres.' },
        { status: 400 }
      );
    }

    // 3. Se houver SUPABASE_SERVICE_ROLE_KEY, cria já confirmado via Admin API
    if (serviceRoleKey) {
      const adminClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });

      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: name, role },
      });

      if (createErr) {
        const msg = createErr.message.includes('already')
          ? 'Este e-mail já possui cadastro no sistema.'
          : createErr.message;
        return NextResponse.json({ error: msg }, { status: 400 });
      }

      return NextResponse.json({
        user: {
          id: created.user.id,
          email: created.user.email || email,
          name,
          role,
        },
        needsEmailConfirmation: false,
      });
    }

    // 4. Caso contrário, cria via cliente isolado no servidor (sem deslogar o admin atual no navegador)
    const isolatedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    const origin = request.headers.get('origin') || undefined;
    const { data, error } = await isolatedClient.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name, role },
        ...(origin ? { emailRedirectTo: origin } : {}),
      },
    });

    if (error) {
      const isAlreadyRegistered =
        error.message.toLowerCase().includes('already registered') ||
        error.message.toLowerCase().includes('already exists');

      if (isAlreadyRegistered) {
        return NextResponse.json({
          user: { email, name, role },
          alreadyExistedInAuth: true,
          needsEmailConfirmation: false,
        });
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!data.user) {
      return NextResponse.json({ error: 'Não foi possível criar o usuário.' }, { status: 400 });
    }

    // Quando proteção contra enumeração está ativa, identities vazio indica e-mail já existente no Auth
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return NextResponse.json({
        user: { email, name, role },
        alreadyExistedInAuth: true,
        needsEmailConfirmation: false,
      });
    }

    return NextResponse.json({
      user: {
        id: data.user.id,
        email: data.user.email || email,
        name,
        role,
      },
      needsEmailConfirmation: !data.session,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro interno ao criar administrador.' },
      { status: 500 }
    );
  }
}
