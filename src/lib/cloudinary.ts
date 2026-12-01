/** Integração com o Cloudinary (upload unsigned). */
export const CLOUDINARY_CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ?? '').trim();
export const CLOUDINARY_UPLOAD_PRESET = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET ?? '').trim();

export const isCloudinaryConfigured = Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET);

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
  resourceType: string;
}

interface CloudinaryResponse {
  secure_url?: string;
  public_id?: string;
  resource_type?: string;
  error?: { message?: string };
}

/**
 * Envia um ficheiro para o Cloudinary via upload unsigned e devolve o `secure_url`.
 * Usa o endpoint "auto/upload", que deteta automaticamente o tipo de recurso
 * (imagem, vídeo/áudio, raw).
 */
export async function uploadToCloudinary(
  file: Blob,
  options: {
    publicId?: string;
    folder?: string;
    resourceType?: 'auto' | 'image' | 'video' | 'raw';
  } = {}
): Promise<CloudinaryUploadResult> {
  if (!isCloudinaryConfigured) {
    throw new Error('O Cloudinary não está configurado.');
  }

  const resourceType = options.resourceType ?? 'auto';
  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  if (options.folder) formData.append('folder', options.folder);
  if (options.publicId) formData.append('public_id', options.publicId);

  const response = await fetch(endpoint, { method: 'POST', body: formData });
  const json = (await response.json()) as CloudinaryResponse;

  if (!response.ok || !json.secure_url || !json.public_id) {
    throw new Error(
      json.error?.message ?? `Falha no upload para o Cloudinary (HTTP ${response.status}).`
    );
  }

  return {
    secureUrl: json.secure_url,
    publicId: json.public_id,
    resourceType: json.resource_type ?? resourceType,
  };
}