import type { Metadata } from 'next';
import Link from 'next/link';
import PropertyPublicPageClient from '@/components/PropertyPublicPageClient';
import { AppSettings, Property } from '@/lib/types';
import { hydratePropertyRecord } from '@/lib/property-meta';

const DEFAULT_SETTINGS: AppSettings = {
  name: 'Michelle Machado',
  cnpj: '922.419.050-20',
  creci: '58340 F',
  phone: '(53) 99165-1608',
  email: 'michellecorretoradeimoveis@gmail.com',
  logo: '',
  pixKey: '922.419.050-20',
  darkMode: true,
};

async function fetchPublicPropertyServer(id: string): Promise<Property | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  try {
    const res = await fetch(
      `${url}/rest/v1/properties?id=eq.${encodeURIComponent(id)}&is_public=eq.true&select=*`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    const raw = rows?.[0];
    if (!raw) return null;

    return hydratePropertyRecord(
      {
        id: raw.id,
        ownerId: '',
        type: raw.type,
        address: raw.address,
        houseNumber: raw.house_number,
        complement: raw.complement,
        block: raw.block,
        condoName: raw.condo_name,
        neighborhood: raw.neighborhood,
        city: raw.city,
        state: raw.state,
        zipCode: raw.zip_code,
        area: Number(raw.area || 0),
        bedrooms: Number(raw.bedrooms || 0),
        bathrooms: Number(raw.bathrooms || 0),
        parkingSpots: Number(raw.parking_spots || 0),
        rentValue: Number(raw.rent_value || 0),
        adjustedRentValue: raw.adjusted_rent_value ? Number(raw.adjusted_rent_value) : undefined,
        lastAdjustmentDate: raw.last_adjustment_date,
        iptuValue: Number(raw.iptu_value || 0),
        condoValue: Number(raw.condo_value || 0),
        status: raw.status,
        observations: raw.observations,
        externalLink: raw.external_link,
        videoLink: raw.video_link,
        isPublic: Boolean(raw.is_public),
        purpose: raw.purpose,
        saleValue: raw.sale_value ? Number(raw.sale_value) : undefined,
        photos: Array.isArray(raw.photos) ? raw.photos : [],
        mainPhotoUrl: raw.main_photo_url,
      },
      true
    );
  } catch {
    return null;
  }
}

async function fetchSettingsServer(): Promise<AppSettings> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return DEFAULT_SETTINGS;

  try {
    const res = await fetch(`${url}/rest/v1/app_settings?select=*&limit=1`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      next: { revalidate: 60 },
    });
    if (!res.ok) return DEFAULT_SETTINGS;
    const rows = await res.json();
    const raw = rows?.[0];
    if (!raw) return DEFAULT_SETTINGS;
    return {
      id: raw.id,
      name: raw.name || DEFAULT_SETTINGS.name,
      cnpj: raw.cnpj || '',
      creci: raw.creci || DEFAULT_SETTINGS.creci,
      phone: raw.phone || DEFAULT_SETTINGS.phone,
      email: raw.email || DEFAULT_SETTINGS.email,
      logo: raw.logo || '',
      pixKey: raw.pix_key || '',
      darkMode: raw.dark_mode !== false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const [property, settings] = await Promise.all([
    fetchPublicPropertyServer(id),
    fetchSettingsServer(),
  ]);

  if (!property) {
    return {
      title: `Imóvel não encontrado | ${settings.name}`,
    };
  }

  const price =
    property.purpose === 'Venda'
      ? `R$ ${(property.saleValue || 0).toLocaleString('pt-BR')}`
      : `R$ ${(property.adjustedRentValue || property.rentValue).toLocaleString('pt-BR')}/mês`;

  const title = `${property.type} em ${property.neighborhood} (${property.purpose}) - ${price} | ${settings.name}`;
  const description =
    property.observations?.slice(0, 160) ||
    `${property.type} para ${property.purpose} no bairro ${property.neighborhood}, ${property.city}/${property.state}. ${property.bedrooms} quarto(s), ${property.bathrooms} banheiro(s), ${property.parkingSpots} vaga(s).`;

  const coverImage =
    (property.mainPhotoUrl && !property.mainPhotoUrl.startsWith('data:')
      ? property.mainPhotoUrl
      : undefined) ||
    property.photos?.find(p => p && !p.startsWith('data:')) ||
    `https://picsum.photos/seed/${property.id}/800/600`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      locale: 'pt_BR',
      images: [{ url: coverImage, alt: property.address }],
    },
  };
}

export default async function ImovelPublicPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [property, settings] = await Promise.all([
    fetchPublicPropertyServer(id),
    fetchSettingsServer(),
  ]);

  if (!property) {
    return (
      <div className="min-h-screen bg-bg text-text flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-black mb-2">Imóvel indisponível ou não encontrado</h1>
        <p className="text-sm text-text-muted mb-6">
          Este imóvel pode ter sido alugado/vendido recentemente ou não está mais publicado.
        </p>
        <Link
          href="/"
          className="px-6 py-3 bg-primary text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all"
        >
          Ver todos os imóveis disponíveis
        </Link>
      </div>
    );
  }

  return <PropertyPublicPageClient property={property} settings={settings} />;
}
