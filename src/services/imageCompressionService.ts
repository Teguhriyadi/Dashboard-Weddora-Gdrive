/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CompressionOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: 'image/webp' | 'image/jpeg';
  targetMaxSizeBytes?: number;
  eventId?: string;
  folder?: 'kado' | 'selfie' | 'undangan' | 'general';
}

interface NeoS3Metadata {
  bucket: string;
  key: string;
  s3Uri: string;
  publicUrl: string;
  contentType: string;
  uploadedAt: string;
  storageClass: 'STANDARD' | 'COLD';
}

export interface CompressedImageResult {
  dataUrl: string;
  blob: Blob;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  savedBytes: number;
  compressionRatioPercent: number;
  width: number;
  height: number;
  mimeType: string;
  s3Metadata: NeoS3Metadata;
}

const DEFAULT_OPTIONS: Required<Omit<CompressionOptions, 'eventId' | 'folder'>> = {
  maxWidth: 800,
  maxHeight: 800,
  quality: 0.65,
  format: 'image/webp',
  targetMaxSizeBytes: 75 * 1024,
};

export const formatBytes = (bytes: number, decimals: number = 1): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
};

const generateNeoS3Metadata = (
  folder: string,
  eventId: string = 'global',
  mimeType: string = 'image/webp'
): NeoS3Metadata => {
  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  const timestamp = Date.now();
  const randomStr = Math.random().toString(36).substring(2, 9);
  const key = `${folder}/${eventId}/${timestamp}_${randomStr}.${ext}`;
  const bucket = 'weddora-neo-storage';
  return {
    bucket,
    key,
    s3Uri: `s3://${bucket}/${key}`,
    publicUrl: `https://nos.jkt-1.neo.id/${bucket}/${key}`,
    contentType: mimeType,
    uploadedAt: new Date().toISOString(),
    storageClass: 'STANDARD',
  };
};

const calculateAspectRatioDimensions = (
  srcWidth: number,
  srcHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } => {
  let width = srcWidth;
  let height = srcHeight;

  if (width > maxWidth) {
    height = Math.round((height * maxWidth) / width);
    width = maxWidth;
  }

  if (height > maxHeight) {
    width = Math.round((width * maxHeight) / height);
    height = maxHeight;
  }

  return { width, height };
};

const loadImage = (src: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(new Error('Gagal memuat gambar untuk kompresi: ' + String(err)));
    img.src = src;
  });
};

const encodeCanvasToResult = async (
  source: HTMLImageElement | HTMLVideoElement,
  srcWidth: number,
  srcHeight: number,
  originalSizeBytes: number,
  options?: CompressionOptions,
  fillBackground = false
): Promise<CompressedImageResult> => {
  const mergedOptions = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const { width, height } = calculateAspectRatioDimensions(
    srcWidth,
    srcHeight,
    mergedOptions.maxWidth,
    mergedOptions.maxHeight
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });

  if (!ctx) {
    throw new Error('Canvas 2D context tidak tersedia pada browser.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (fillBackground) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(source, 0, 0, width, height);

  let targetFormat = mergedOptions.format;
  let compressedDataUrl = canvas.toDataURL(targetFormat, mergedOptions.quality);

  if (targetFormat === 'image/webp' && !compressedDataUrl.startsWith('data:image/webp')) {
    targetFormat = 'image/jpeg';
    compressedDataUrl = canvas.toDataURL('image/jpeg', mergedOptions.quality);
  }

  const blob = await (await fetch(compressedDataUrl)).blob();
  const compressedSizeBytes = blob.size;
  const savedBytes = Math.max(0, originalSizeBytes - compressedSizeBytes);
  const compressionRatioPercent =
    originalSizeBytes > 0 ? Math.round((savedBytes / originalSizeBytes) * 100) : 0;

  const s3Metadata = generateNeoS3Metadata(
    options?.folder || 'kado',
    options?.eventId || 'event',
    blob.type || targetFormat
  );

  return {
    dataUrl: compressedDataUrl,
    blob,
    originalSizeBytes,
    compressedSizeBytes,
    savedBytes,
    compressionRatioPercent: Math.max(0, compressionRatioPercent),
    width,
    height,
    mimeType: blob.type || targetFormat,
    s3Metadata,
  };
};

export const compressImage = async (
  input: string | File | Blob,
  options?: CompressionOptions
): Promise<CompressedImageResult> => {
  let sourceDataUrl: string;
  let originalSizeBytes = 0;

  if (typeof input === 'string') {
    sourceDataUrl = input;
    const base64Data = sourceDataUrl.split(',')[1] || sourceDataUrl;
    originalSizeBytes = Math.round((base64Data.length * 3) / 4);
  } else {
    originalSizeBytes = input.size;
    sourceDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(input);
    });
  }

  const img = await loadImage(sourceDataUrl);
  return encodeCanvasToResult(
    img,
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    originalSizeBytes,
    options,
    true
  );
};

export const captureAndCompressVideoFrame = async (
  videoElement: HTMLVideoElement,
  options?: CompressionOptions
): Promise<CompressedImageResult> => {
  const rawWidth = videoElement.videoWidth || 640;
  const rawHeight = videoElement.videoHeight || 480;
  const estimatedRawBytes =
    Math.min(rawWidth, options?.maxWidth ?? DEFAULT_OPTIONS.maxWidth) *
    Math.min(rawHeight, options?.maxHeight ?? DEFAULT_OPTIONS.maxHeight) *
    4;

  return encodeCanvasToResult(videoElement, rawWidth, rawHeight, estimatedRawBytes, options, false);
};
