/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Swal, { SweetAlertOptions, SweetAlertResult } from 'sweetalert2';

const baseOptions: SweetAlertOptions = {
  customClass: {
    popup: 'wedding-swal',
    confirmButton: 'wedding-swal-confirm',
    cancelButton: 'wedding-swal-cancel',
  },
  buttonsStyling: true,
  confirmButtonColor: '#881337', // Maroon
  cancelButtonColor: '#64748b', // Slate
};

export const alertSuccess = (title: string, text?: string): Promise<SweetAlertResult> => {
  return Swal.fire({
    ...baseOptions,
    icon: 'success',
    title,
    text,
    timer: 2500,
    timerProgressBar: true,
    showConfirmButton: false,
  });
};

export const alertError = (title: string, text?: string): Promise<SweetAlertResult> => {
  return Swal.fire({
    ...baseOptions,
    icon: 'error',
    title,
    text: text || 'Terjadi kesalahan sistem. Silakan coba lagi.',
    confirmButtonText: 'Tutup',
  });
};

export const alertWarning = (title: string, text?: string): Promise<SweetAlertResult> => {
  return Swal.fire({
    ...baseOptions,
    icon: 'warning',
    title,
    text,
    confirmButtonText: 'Mengerti',
  });
};

/**
 * SweetAlert confirmation dialog for delete buttons as required by user
 */
export const alertConfirmDelete = async (
  itemName: string,
  extraMessage?: string
): Promise<boolean> => {
  const result = await Swal.fire({
    ...baseOptions,
    icon: 'warning',
    title: 'Konfirmasi Penghapusan',
    html: `Apakah Anda yakin ingin menghapus <strong>"${itemName}"</strong>?<br/><span class="text-xs text-rose-700 mt-2 block">${
      extraMessage || 'Data akan dinonaktifkan (soft delete) dari tampilan aktif.'
    }</span>`,
    showCancelButton: true,
    confirmButtonText: 'Ya, Hapus Sekarang',
    cancelButtonText: 'Batal',
    confirmButtonColor: '#be123c', // Crimson Red
    cancelButtonColor: '#94a3b8',
    reverseButtons: true,
    focusCancel: true,
  });

  return result.isConfirmed;
};

/**
 * SweetAlert confirmation dialog for logout
 */
export const alertConfirmLogout = async (): Promise<boolean> => {
  const result = await Swal.fire({
    ...baseOptions,
    icon: 'question',
    title: 'Konfirmasi Keluar',
    text: 'Apakah Anda yakin ingin keluar dari sistem Weddora?',
    showCancelButton: true,
    confirmButtonText: 'Ya, Keluar',
    cancelButtonText: 'Tetap di Sini',
    confirmButtonColor: '#be123c',
    cancelButtonColor: '#64748b',
    reverseButtons: true,
    focusCancel: true,
  });

  return result.isConfirmed;
};

/**
 * SweetAlert confirmation dialog for manual guest check-in
 */
export const alertConfirmCheckin = async (
  guestName: string,
  extraDetails?: {
    pax?: number | string | null;
    meja?: string | null;
    pihak?: string;
    relasi?: string;
    phone?: string;
    pic?: string;
  }
): Promise<boolean> => {
  const detailsList: string[] = [];
  if (extraDetails?.pihak) detailsList.push(`<div><strong>Pihak:</strong> Pihak ${extraDetails.pihak} (${extraDetails.relasi || '-'})</div>`);
  if (extraDetails?.pax !== undefined && extraDetails?.pax !== null && extraDetails?.pax !== '') {
    detailsList.push(`<div><strong>Estimasi Pax:</strong> ${extraDetails.pax} Orang</div>`);
  } else {
    detailsList.push(`<div><strong>Estimasi Pax:</strong> -</div>`);
  }
  if (extraDetails?.meja) {
    detailsList.push(`<div><strong>Nomor / Meja:</strong> ${extraDetails.meja}</div>`);
  }
  if (extraDetails?.phone) detailsList.push(`<div><strong>No. HP:</strong> ${extraDetails.phone}</div>`);
  if (extraDetails?.pic) detailsList.push(`<div><strong>Konfirmasi PIC:</strong> ${extraDetails.pic}</div>`);

  const detailsHtml = detailsList.length > 0
    ? `<div class="mt-3 p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-700 text-left space-y-1">${detailsList.join('')}</div>`
    : '';

  const result = await Swal.fire({
    ...baseOptions,
    icon: 'question',
    title: 'Konfirmasi Check-in Tamu',
    html: `
      <div class="text-stone-800 text-sm">
        <p>Apakah Anda yakin ingin melakukan check-in untuk tamu ini?</p>
        <p class="font-bold text-base text-rose-950 mt-2">${guestName}</p>
        ${detailsHtml}
        <p class="text-xs text-stone-500 mt-3 italic">
          Pastikan tamu yang hadir di meja resepsi sesuai dengan data ini untuk menghindari kesalahan orang.
        </p>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: 'Ya, Benar (Check-in)',
    cancelButtonText: 'Batal / Cek Lagi',
    confirmButtonColor: '#059669', // Emerald
    cancelButtonColor: '#64748b',
    reverseButtons: true,
    focusConfirm: true,
  });

  return result.isConfirmed;
};

/**
 * Loading overlay with message (essential for Google Apps Script sync feedback)
 */
export const alertLoading = (title: string, message?: string) => {
  Swal.fire({
    ...baseOptions,
    title,
    html: `
      <div class="flex flex-col items-center justify-center p-4">
        <div class="animate-spin rounded-xl h-12 w-12 border-4 border-rose-900 border-t-transparent mb-3"></div>
        <p class="text-sm text-stone-600">${message || 'Sedang memproses permintaan...'}</p>
      </div>
    `,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
  });
};

export const closeAlert = () => {
  Swal.close();
};

export default {
  alertSuccess,
  alertError,
  alertWarning,
  alertConfirmDelete,
  alertConfirmLogout,
  alertConfirmCheckin,
  alertLoading,
  closeAlert,
};
