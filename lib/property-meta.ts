import { BoletoDetails, Owner, OwnerRepassCharges, Payment, Property } from './types';

const PROPERTY_META_REGEX = /\n?\[MetaImovel:\s*(\{[^\n]*\})\]/gi;
const LEGACY_CODE_TAG_REGEX = /\[Código\s+([^\]]+)\]\s*/gi;
const PAYMENT_BOLETO_META_REGEX = /\n?\[MetaBoleto:\s*(\{[\s\S]*?\})\]/gi;
const PAYMENT_COBRANCA_B64_REGEX = /\n?\[MetaCobrancaB64:([A-Za-z0-9+/=]+)\]/gi;
const OWNER_META_B64_REGEX = /\n?\[MetaOwnerB64:([A-Za-z0-9+/=]+)\]/gi;

export interface PropertyFallbackMeta {
  code?: string;
  complement?: string;
  block?: string;
  condoName?: string;
}

/**
 * Remove tags internas ([Código ...] e [MetaImovel: {...}]) de qualquer texto de observação/descrição,
 * garantindo que descrições públicas e administrativas fiquem 100% limpas.
 */
export function cleanPropertyObservations(observations?: string | null): string {
  if (!observations) return '';
  return observations
    .replace(PROPERTY_META_REGEX, '')
    .replace(LEGACY_CODE_TAG_REGEX, '')
    .trim();
}

export function extractLegacyPropertyCode(observations?: string | null): string {
  if (!observations) return '';
  const match = /\[Código\s+([^\]]+)\]/i.exec(observations);
  return match?.[1]?.trim() || '';
}

export function embedPropertyMetaInObservations(
  observations: string | undefined | null,
  meta: PropertyFallbackMeta
): string {
  const clean = cleanPropertyObservations(observations);
  const payload: PropertyFallbackMeta = {};
  if (meta.code?.trim()) payload.code = meta.code.trim();
  if (meta.complement?.trim()) payload.complement = meta.complement.trim();
  if (meta.block?.trim()) payload.block = meta.block.trim();
  if (meta.condoName?.trim()) payload.condoName = meta.condoName.trim();

  if (Object.keys(payload).length === 0) return clean;
  const tag = `[MetaImovel: ${JSON.stringify(payload)}]`;
  return clean ? `${clean}\n${tag}` : tag;
}

/**
 * Hidrata um registro Property (vindo do Supabase client ou fetch SSR),
 * extraindo code/complement/block/condoName de tags legadas caso as colunas SQL ainda não existam,
 * e limpando completamente o campo observations.
 */
export function hydratePropertyRecord(prop: Property, stripInternalFields = false): Property {
  const rawObs = prop.observations || '';
  let parsedMeta: PropertyFallbackMeta = {};

  const metaMatches = Array.from(rawObs.matchAll(/\n?\[MetaImovel:\s*(\{[^\n]*\})\]/gi));
  if (metaMatches.length > 0) {
    const lastJson = metaMatches[metaMatches.length - 1][1];
    try {
      parsedMeta = JSON.parse(lastJson);
    } catch {
      parsedMeta = {};
    }
  }

  const legacyCode = extractLegacyPropertyCode(rawObs);
  const resolvedCode = (prop.code || parsedMeta.code || legacyCode || '').trim();
  const resolvedComplement = (prop.complement || parsedMeta.complement || '').trim();
  const resolvedBlock = (prop.block || parsedMeta.block || '').trim();
  const resolvedCondoName = (prop.condoName || parsedMeta.condoName || '').trim();
  const cleanedObs = cleanPropertyObservations(rawObs);

  if (stripInternalFields) {
    return {
      ...prop,
      ownerId: '',
      code: undefined,
      complement: resolvedComplement,
      block: resolvedBlock,
      condoName: resolvedCondoName,
      observations: cleanedObs,
    };
  }

  return {
    ...prop,
    code: resolvedCode || undefined,
    complement: resolvedComplement,
    block: resolvedBlock,
    condoName: resolvedCondoName,
    observations: cleanedObs,
  };
}

/**
 * Helpers para embutir/hidratar dados da Cobrança emitida dentro de Payment
 * caso a coluna JSONB boleto_details ainda não tenha sido criada no banco.
 */
function encodeUtf8Base64(str: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(str, 'utf-8').toString('base64');
  }
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach(b => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function decodeUtf8Base64(b64: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(b64, 'base64').toString('utf-8');
  }
  const binary = atob(b64);
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function cleanPaymentObservations(observations?: string | null): string {
  if (!observations) return '';
  return observations
    .replace(PAYMENT_COBRANCA_B64_REGEX, '')
    .replace(PAYMENT_BOLETO_META_REGEX, '')
    .trim();
}

export function embedBoletoMetaInObservations(
  observations: string | undefined | null,
  boleto?: BoletoDetails | null
): string {
  const clean = cleanPaymentObservations(observations);
  if (!boleto) return clean;
  const encoded = encodeUtf8Base64(JSON.stringify(boleto));
  const tag = `[MetaCobrancaB64:${encoded}]`;
  return clean ? `${clean}\n${tag}` : tag;
}

export function hydratePaymentRecord(payment: Payment): Payment {
  const rawObs = payment.observations || '';
  let parsedBoleto: BoletoDetails | undefined = payment.boletoDetails;

  if (!parsedBoleto) {
    const b64Matches = Array.from(
      rawObs.matchAll(/\n?\[MetaCobrancaB64:([A-Za-z0-9+/=]+)\]/gi)
    );
    if (b64Matches.length > 0) {
      try {
        const jsonStr = decodeUtf8Base64(b64Matches[b64Matches.length - 1][1]);
        parsedBoleto = JSON.parse(jsonStr);
      } catch {
        parsedBoleto = undefined;
      }
    }
  }

  if (!parsedBoleto) {
    const matches = Array.from(rawObs.matchAll(/\n?\[MetaBoleto:\s*(\{[\s\S]*?\})\]/gi));
    if (matches.length > 0) {
      try {
        parsedBoleto = JSON.parse(matches[matches.length - 1][1]);
      } catch {
        parsedBoleto = undefined;
      }
    }
  }

  return {
    ...payment,
    boletoDetails: parsedBoleto,
    observations: cleanPaymentObservations(rawObs),
  };
}

export interface OwnerFallbackMeta {
  isFreeFromContractFee?: boolean;
  repassCharges?: OwnerRepassCharges;
}

export function cleanOwnerObservations(observations?: string | null): string {
  if (!observations) return '';
  return observations.replace(OWNER_META_B64_REGEX, '').trim();
}

export function embedOwnerMetaInObservations(
  observations: string | undefined | null,
  meta?: OwnerFallbackMeta | null
): string {
  const clean = cleanOwnerObservations(observations);
  if (!meta) return clean;
  const hasAnyRepass =
    meta.repassCharges && Object.values(meta.repassCharges).some(Boolean);
  if (!meta.isFreeFromContractFee && !hasAnyRepass) {
    return clean;
  }
  const payload: OwnerFallbackMeta = {
    isFreeFromContractFee: Boolean(meta.isFreeFromContractFee),
    repassCharges: meta.repassCharges,
  };
  const encoded = encodeUtf8Base64(JSON.stringify(payload));
  const tag = `[MetaOwnerB64:${encoded}]`;
  return clean ? `${clean}\n${tag}` : tag;
}

export function hydrateOwnerRecord(owner: Owner): Owner {
  const rawObs = owner.observations || '';
  let parsedMeta: OwnerFallbackMeta | undefined;

  const b64Matches = Array.from(rawObs.matchAll(/\n?\[MetaOwnerB64:([A-Za-z0-9+/=]+)\]/gi));
  if (b64Matches.length > 0) {
    try {
      const jsonStr = decodeUtf8Base64(b64Matches[b64Matches.length - 1][1]);
      parsedMeta = JSON.parse(jsonStr);
    } catch {
      parsedMeta = undefined;
    }
  }

  return {
    ...owner,
    isFreeFromContractFee:
      owner.isFreeFromContractFee !== undefined
        ? Boolean(owner.isFreeFromContractFee)
        : Boolean(parsedMeta?.isFreeFromContractFee),
    repassCharges: owner.repassCharges ?? parsedMeta?.repassCharges ?? {},
    observations: cleanOwnerObservations(rawObs),
  };
}
