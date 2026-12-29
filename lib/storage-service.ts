import { getSupabase } from './supabase';

/**
 * Redimensiona e comprime imagem no navegador (WebP leve) antes do upload,
 * acelerando o envio e o carregamento das páginas públicas.
 */
async function compressImage(
  file: File,
  maxWidth = 1400,
  quality = 0.82
): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Não foi possível inicializar compressor de imagem.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/webp', Math.min(quality, 0.72));
        canvas.toBlob(
          blob => {
            if (!blob) {
              reject(new Error('Falha ao comprimir imagem.'));
              return;
            }
            resolve({ blob, dataUrl });
          },
          'image/webp',
          quality
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Faz upload de múltiplas imagens para o bucket público `Fotos` do Supabase Storage.
 * Caso políticas RLS de Storage ainda não tenham sido aplicadas no projeto Supabase,
 * utiliza fallback automático comprimido para não interromper o cadastro.
 */
export async function uploadMultipleImages(
  files: FileList | File[],
  folder: 'imoveis' | 'vistorias' = 'imoveis'
): Promise<{ urls: string[]; usedFallback: boolean }> {
  const fileArray = Array.from(files).filter(f => f.type.startsWith('image/'));
  if (fileArray.length === 0) {
    return { urls: [], usedFallback: false };
  }

  const supabase = getSupabase();
  const urls: string[] = [];
  let usedFallback = false;

  for (const file of fileArray) {
    const { blob, dataUrl } = await compressImage(file);
    const safeBase = file.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 32);
    const uniquePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeBase}.webp`;

    if (supabase) {
      const { error } = await supabase.storage.from('Fotos').upload(uniquePath, blob, {
        contentType: 'image/webp',
        cacheControl: '31536000',
        upsert: false,
      });

      if (!error) {
        const { data } = supabase.storage.from('Fotos').getPublicUrl(uniquePath);
        if (data?.publicUrl) {
          urls.push(data.publicUrl);
          continue;
        }
      } else {
        console.warn('Upload Storage Fotos caiu em fallback local:', error.message);
      }
    }

    // Fallback comprimido caso o bucket ainda não tenha política INSERT liberada
    usedFallback = true;
    urls.push(dataUrl);
  }

  return { urls, usedFallback };
}
