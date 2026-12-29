import { NextResponse } from 'next/server';

interface NormalizedCepResult {
  address: string;
  neighborhood: string;
  city: string;
  state: string;
}

async function fetchFromBrasilApi(cep: string): Promise<NormalizedCepResult | null> {
  const res = await fetch(`https://brasilapi.com.br/api/cep/v1/${cep}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(4500),
    next: { revalidate: 86400 },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data || data.errors) return null;
  return {
    address: data.street || '',
    neighborhood: data.neighborhood || '',
    city: data.city || '',
    state: data.state || '',
  };
}

async function fetchFromViaCep(cep: string): Promise<NormalizedCepResult | null> {
  const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(4500),
    next: { revalidate: 86400 },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data || data.erro) return null;
  return {
    address: data.logradouro || '',
    neighborhood: data.bairro || '',
    city: data.localidade || '',
    state: data.uf || '',
  };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ cep: string }> }
) {
  const { cep: rawCep } = await context.params;
  const cep = (rawCep || '').replace(/\D/g, '');

  if (cep.length !== 8) {
    return NextResponse.json({ found: false, reason: 'invalid_cep' });
  }

  // Tenta BrasilAPI (agrega Correios, ViaCEP e OpenCEP) e usa ViaCEP direto como fallback
  try {
    const brasilApiData = await fetchFromBrasilApi(cep);
    if (brasilApiData) {
      return NextResponse.json({ found: true, ...brasilApiData });
    }
  } catch {
    // Continua para o fallback
  }

  try {
    const viaCepData = await fetchFromViaCep(cep);
    if (viaCepData) {
      return NextResponse.json({ found: true, ...viaCepData });
    }
  } catch {
    return NextResponse.json({ found: false, reason: 'unavailable' });
  }

  return NextResponse.json({ found: false, reason: 'not_found' });
}
