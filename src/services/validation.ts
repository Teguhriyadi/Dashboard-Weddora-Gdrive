/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Custom Validation Service for Weddora Digital Guestbook
 * Replaces native browser/HTML5 validation with customized,
 * friendly Indonesian validation rules and error messages.
 */

export const validateRequired = (
  value: string | number | null | undefined,
  fieldName: string
): string | null => {
  if (value === null || value === undefined) {
    return `${fieldName} wajib diisi.`;
  }
  if (typeof value === 'string' && value.trim().length === 0) {
    return `${fieldName} tidak boleh kosong.`;
  }
  return null;
};

export const validateMinLength = (
  value: string,
  min: number,
  fieldName: string
): string | null => {
  if (!value || value.trim().length < min) {
    return `${fieldName} minimal ${min} karakter.`;
  }
  return null;
};

export const validateEmail = (value: string, fieldName = 'Email'): string | null => {
  if (!value || value.trim().length === 0) {
    return `${fieldName} wajib diisi.`;
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(value.trim())) {
    return `Format ${fieldName} tidak valid (contoh: nama@domain.com).`;
  }
  return null;
};

export const validatePositiveNumber = (
  value: number | string,
  fieldName: string,
  min = 1,
  max = 9999
): string | null => {
  const num = typeof value === 'string' ? parseInt(value, 10) : value;
  if (isNaN(num)) {
    return `${fieldName} harus berupa angka yang valid.`;
  }
  if (num < min) {
    return `${fieldName} minimal bernilai ${min}.`;
  }
  if (num > max) {
    return `${fieldName} maksimal bernilai ${max}.`;
  }
  return null;
};

export const validateUrl = (
  value: string,
  fieldName = 'Tautan / URL',
  required = false
): string | null => {
  if (!value || value.trim().length === 0) {
    return required ? `${fieldName} wajib diisi.` : null;
  }
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) {
      return `${fieldName} harus diawali http:// atau https://`;
    }
    return null;
  } catch {
    return `${fieldName} tidak valid (contoh: https://contoh.com/path).`;
  }
};

export const validateDate = (value: string, fieldName = 'Tanggal'): string | null => {
  if (!value || value.trim().length === 0) {
    return `${fieldName} wajib dipilih.`;
  }
  const d = new Date(value);
  if (isNaN(d.getTime())) {
    return `${fieldName} tidak valid.`;
  }
  return null;
};

export const validatePassword = (
  value: string,
  minLength = 6,
  fieldName = 'Kata sandi'
): string | null => {
  if (!value || value.trim().length === 0) {
    return `${fieldName} wajib diisi.`;
  }
  return value.length < minLength ? `${fieldName} minimal ${minLength} karakter.` : null;
};

export const validatePasswordConfirmation = (
  password: string,
  confirmation: string,
  fieldName = 'Konfirmasi kata sandi'
): string | null => {
  if (!confirmation || confirmation.trim().length === 0) {
    return `${fieldName} wajib diisi.`;
  }
  if (password !== confirmation) {
    return `${fieldName} tidak cocok dengan kata sandi baru.`;
  }
  return null;
};

/**
 * Returns Tailwind classNames for inputs based on error state.
 */
export const getInputValidationClass = (
  hasError: boolean,
  baseClasses = 'w-full px-3.5 py-2.5 rounded-xl text-sm transition-all'
): string => {
  if (hasError) {
    return `${baseClasses} is-invalid border-2 border-rose-500 bg-rose-50/20 text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-600`;
  }
  return `${baseClasses} border border-stone-300 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-800/20 focus:border-rose-800`;
};
