/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * QR Service integrating with api.qrserver.com
 * Handles unique guest token generation, QR code image generation via api.qrserver.com,
 * and utilities for copying and downloading.
 */

export interface QrServerOptions {
  size?: number | string; // e.g. 250 or "250x250"
  colorHex?: string; // hex color without # (e.g. "881337" for maroon rose)
  bgHex?: string; // background hex without # (e.g. "ffffff")
  margin?: number; // quiet zone border margin
  format?: 'png' | 'svg' | 'eps';
}

/**
 * Generates a unique, human-readable yet collision-resistant guest token.
 * Example output: "WDR-9X4K-7M2Q" or "WDR-DION-K8B3"
 */
export const generateUniqueGuestToken = (eventSlugOrPrefix?: string): string => {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // exclude easily confused chars (0, O, 1, I)
  const getRandomChunk = (len: number) => {
    let res = '';
    for (let i = 0; i < len; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return res;
  };

  const timestampPart = Date.now().toString(36).toUpperCase().slice(-3);
  const randomPart1 = getRandomChunk(4);
  const randomPart2 = getRandomChunk(3) + timestampPart.slice(-1);

  if (eventSlugOrPrefix && eventSlugOrPrefix.trim().length > 0) {
    const cleanPrefix = eventSlugOrPrefix
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 5);
    return `WDR-${cleanPrefix}-${randomPart1}`;
  }

  return `WDR-${randomPart1}-${randomPart2}`;
};

/**
 * Constructs the api.qrserver.com URL for creating QR codes.
 * Documentation: https://goqr.me/api/doc/create-qr-code/
 */
export const getQrServerUrl = (data: string, options?: QrServerOptions): string => {
  if (!data) return '';

  const rawSize = options?.size ?? 250;
  const sizeParam = typeof rawSize === 'number' ? `${rawSize}x${rawSize}` : rawSize;
  const color = (options?.colorHex ?? '881337').replace('#', '');
  const bgcolor = (options?.bgHex ?? 'ffffff').replace('#', '');
  const margin = options?.margin ?? 1;
  const format = options?.format ?? 'png';

  const encodedData = encodeURIComponent(data.trim());

  return `https://api.qrserver.com/v1/create-qr-code/?size=${sizeParam}&data=${encodedData}&color=${color}&bgcolor=${bgcolor}&qzone=${margin}&format=${format}`;
};

/**
 * Safely extracts or falls back to a guest's unique token.
 */
export const getGuestToken = (guest: {
  qr_token?: string;
  qr_code?: string;
  id?: string;
}): string => {
  if (guest.qr_token && guest.qr_token.trim().length > 0) {
    return guest.qr_token.trim();
  }
  if (guest.qr_code && guest.qr_code.trim().length > 0) {
    return guest.qr_code.trim();
  }
  if (guest.id) {
    return `WDR-${guest.id.substring(0, 8).toUpperCase()}`;
  }
  return generateUniqueGuestToken();
};

/**
 * Downloads the QR code PNG image from api.qrserver.com to the user's computer.
 */
export const downloadQrCodeImage = async (
  token: string,
  guestName: string,
  options?: QrServerOptions
): Promise<boolean> => {
  try {
    const qrUrl = getQrServerUrl(token, {
      size: options?.size ?? 400,
      colorHex: options?.colorHex ?? '881337',
      bgHex: options?.bgHex ?? 'ffffff',
      margin: 2,
      format: 'png',
    });

    const response = await fetch(qrUrl);
    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);

    const safeName = guestName.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase() || 'tamu';
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `QR-Undangan-${safeName}-${token}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
    return true;
  } catch (err) {
    console.error('Failed to download QR code image:', err);
    // Fallback: open image in new tab if direct download was blocked
    const fallbackUrl = getQrServerUrl(token, options);
    window.open(fallbackUrl, '_blank');
    return false;
  }
};
