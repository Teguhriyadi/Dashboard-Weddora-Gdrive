/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  Search,
  UserPlus,
  QrCode,
  CheckCircle2,
  Edit2,
  Trash2,
  Phone,
  Printer,
  Copy,
  Check,
  Download,
  RefreshCw,
  ExternalLink,
  UserCheck,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { useGuestStore } from '../../store/useGuestStore';
import { useEventStore } from '../../store/useEventStore';
import { useMasterStore } from '../../store/useMasterStore';
import { useAuthStore } from '../../store/useAuthStore';
import { GuestPublic, RelasiTamu, PihakPengantin } from '../../types';
import { generateIdempotencyKey } from '../../services/security';
import {
  alertConfirmDelete,
  alertConfirmCheckin,
  alertSuccess,
  alertError,
} from '../../services/sweetalert';
import { getQrServerUrl, getGuestToken, downloadQrCodeImage } from '../../services/qrService';
import {
  validateRequired,
  validateMinLength,
  getInputValidationClass,
} from '../../services/validation';
import { FormFieldError } from '../../components/common/FormFieldError';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/common/Modal';
import { ExportButtons } from '../../components/common/ExportButtons';
import { exportToExcel, exportToPdf } from '../../services/exportService';
import {
  ROLE_SUPER_ADMIN_ID,
  ROLE_CUSTOMER_ID,
  ROLE_PETUGAS_ID,
} from '../../data/initialData';

export const DataTamuView: React.FC = () => {
  const { activeEventId, events } = useEventStore();
  const { guests, addGuest, updateGuest, deleteGuest, checkinGuest, regenerateGuestToken } = useGuestStore();
  const { kategori } = useMasterStore();
  const { currentUser, currentRole } = useAuthStore();

  // Role detection
  const isSuperAdmin = Boolean(
    currentUser?.role_id === ROLE_SUPER_ADMIN_ID ||
    currentRole?.id === ROLE_SUPER_ADMIN_ID ||
    currentRole?.nama_role.toLowerCase().includes('super admin')
  );

  const isPetugas = !isSuperAdmin && Boolean(
    currentUser?.role_id === ROLE_PETUGAS_ID ||
    currentRole?.id === ROLE_PETUGAS_ID ||
    currentRole?.nama_role.toLowerCase().includes('petugas')
  );

  const isCustomer = !isSuperAdmin && Boolean(
    currentUser?.role_id === ROLE_CUSTOMER_ID ||
    currentRole?.id === ROLE_CUSTOMER_ID ||
    currentRole?.nama_role.toLowerCase().includes('customer')
  );

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPihak, setFilterPihak] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [customerTab, setCustomerTab] = useState<'ALL' | 'OFFICIAL' | 'MANUAL'>('ALL');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isManualPicModalOpen, setIsManualPicModalOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState<GuestPublic | null>(null);
  const [qrModalGuest, setQrModalGuest] = useState<GuestPublic | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  // Standard Form Fields (Invitation Management)
  const [nama, setNama] = useState('');
  const [nomorHandphone, setNomorHandphone] = useState('');
  const [pekerjaan, setPekerjaan] = useState('');
  const [alamat, setAlamat] = useState('');
  const [jumlahKedatangan, setJumlahKedatangan] = useState<number | ''>('');
  const [nomorMeja, setNomorMeja] = useState('');
  const [relasi, setRelasi] = useState<RelasiTamu>('TEMAN KERJA');
  const [pihak, setPihak] = useState<PihakPengantin>('CPP');
  const [kategoriId, setKategoriId] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Manual Input Fields (Receptionist Desk PIC Confirmation)
  const [manualNama, setManualNama] = useState('');
  const [manualNomorHp, setManualNomorHp] = useState('');
  const [manualPax, setManualPax] = useState<number | ''>('');
  const [manualMeja, setManualMeja] = useState('');
  const [manualPihak, setManualPihak] = useState<PihakPengantin>('CPP');
  const [manualRelasi, setManualRelasi] = useState<RelasiTamu>('TEMAN KERJA');
  const [manualPicKonfirmasi, setManualPicKonfirmasi] = useState('');
  const [manualLangsungCheckin, setManualLangsungCheckin] = useState(true);
  const [manualKeterangan, setManualKeterangan] = useState('');
  const [manualErrors, setManualErrors] = useState<Record<string, string>>({});

  // Active event guests, filter out soft-deleted
  const eventGuests = useMemo(() => {
    return guests.filter((g) => g.event_id === activeEventId && g.is_active !== false);
  }, [guests, activeEventId]);

  const officialGuestsCount = useMemo(() => {
    return eventGuests.filter((g) => !g.is_manual).length;
  }, [eventGuests]);

  const manualGuestsCount = useMemo(() => {
    return eventGuests.filter((g) => g.is_manual).length;
  }, [eventGuests]);

  // Filtered guests based on perspective and filters
  const filteredGuests = useMemo(() => {
    return eventGuests.filter((g) => {
      const token = getGuestToken(g).toLowerCase();
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !query ||
        g.nama.toLowerCase().includes(query) ||
        (g.nomor_handphone && g.nomor_handphone.includes(query)) ||
        token.includes(query) ||
        (g.alamat && g.alamat.toLowerCase().includes(query)) ||
        (g.pic_konfirmasi && g.pic_konfirmasi.toLowerCase().includes(query));

      const matchesPihak = filterPihak === 'ALL' || g.pihak === filterPihak;
      const matchesStatus =
        filterStatus === 'ALL' ||
        (filterStatus === 'HADIR' && g.waktu_checkin !== null) ||
        (filterStatus === 'BELUM' && g.waktu_checkin === null);

      let matchesCustomerTab = true;
      if (!isPetugas) {
        if (customerTab === 'OFFICIAL') matchesCustomerTab = !g.is_manual;
        if (customerTab === 'MANUAL') matchesCustomerTab = Boolean(g.is_manual);
      }

      return matchesSearch && matchesPihak && matchesStatus && matchesCustomerTab;
    });
  }, [eventGuests, searchQuery, filterPihak, filterStatus, isPetugas, customerTab]);

  // Paginated items
  const paginatedGuests = useMemo(() => {
    return filteredGuests.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  }, [filteredGuests, currentPage, pageSize]);

  // Copy handlers
  const handleCopyToken = (token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2500);
  };

  const handleCopyQrUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    alertSuccess('URL Berhasil Disalin', 'Tautan API QR Server siap dibagikan atau digunakan.');
  };

  const handleRegenerateToken = (guest: GuestPublic) => {
    const newToken = regenerateGuestToken(guest.id);
    const updated = { ...guest, qr_token: newToken, qr_code: newToken };
    setQrModalGuest(updated);
    alertSuccess('Token Diperbarui', `Token registrasi QR baru: ${newToken}`);
  };

  // Open Standard Modal (Add / Edit)
  const openAddModal = () => {
    setEditingGuest(null);
    setNama('');
    setNomorHandphone('');
    setPekerjaan('');
    setAlamat('');
    setJumlahKedatangan('');
    setNomorMeja('');
    setRelasi('TEMAN KERJA');
    setPihak('CPP');
    setKategoriId(kategori.length > 0 ? kategori[0].id : '');
    setKeterangan('');
    setFormErrors({});
    setIsFormModalOpen(true);
  };

  const openEditModal = (guest: GuestPublic) => {
    setEditingGuest(guest);
    setNama(guest.nama);
    setNomorHandphone(guest.nomor_handphone || '');
    setPekerjaan(guest.pekerjaan || '');
    setAlamat(guest.alamat || '');
    setJumlahKedatangan(
      guest.jumlah_kedatangan !== null && guest.jumlah_kedatangan !== undefined
        ? guest.jumlah_kedatangan
        : ''
    );
    setNomorMeja(guest.nomor_meja || '');
    setRelasi(guest.relasi);
    setPihak(guest.pihak);
    setKategoriId(guest.kategori_id || '');
    setKeterangan(guest.keterangan || '');
    setFormErrors({});
    setIsFormModalOpen(true);
  };

  // Open Manual PIC Modal
  const openManualPicModal = (defaultName = '') => {
    setManualNama(defaultName);
    setManualNomorHp('');
    setManualPax('');
    setManualMeja('');
    setManualPihak('CPP');
    setManualRelasi('TEMAN KERJA');
    setManualPicKonfirmasi('');
    setManualLangsungCheckin(true);
    setManualKeterangan('');
    setManualErrors({});
    setIsManualPicModalOpen(true);
  };

  // Validation for Standard Guest Form
  const validateGuestForm = (): boolean => {
    const errs: Record<string, string> = {};

    const namaErr =
      validateRequired(nama, 'Nama lengkap tamu') ||
      validateMinLength(nama, 2, 'Nama lengkap tamu');
    if (namaErr) errs.nama = namaErr;

    // Pax bersifat opsional, hanya divalidasi jika diisi
    if (jumlahKedatangan !== '' && jumlahKedatangan !== undefined && jumlahKedatangan !== null) {
      const num = Number(jumlahKedatangan);
      if (isNaN(num) || num < 1 || num > 50) {
        errs.jumlahKedatangan = 'Jika diisi, estimasi pax minimal 1 dan maksimal 50 orang.';
      }
    }

    if (nomorHandphone.trim()) {
      const cleanPhone = nomorHandphone.replace(/\D/g, '');
      if (cleanPhone.length < 8 || cleanPhone.length > 15) {
        errs.nomorHandphone = 'Nomor handphone tidak valid (minimal 8-15 digit angka).';
      }
    }

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Submit Standard Guest Form
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateGuestForm()) {
      return;
    }

    if (!activeEventId || !currentUser) {
      alertError('Gagal', 'Acara aktif atau sesi user tidak ditemukan.');
      return;
    }

    const paxValue =
      jumlahKedatangan !== '' && jumlahKedatangan !== undefined && jumlahKedatangan !== null
        ? Number(jumlahKedatangan)
        : null;
    const mejaValue = nomorMeja.trim() || null;

    if (editingGuest) {
      updateGuest(editingGuest.id, {
        nama,
        nomor_handphone: nomorHandphone,
        pekerjaan,
        alamat,
        nomor_meja: mejaValue,
        jumlah_kedatangan: paxValue,
        relasi,
        pihak,
        kategori_id: kategoriId || undefined,
        keterangan,
      });
      alertSuccess('Data Diperbarui', `Perubahan data tamu "${nama}" berhasil disimpan.`);
    } else {
      const idempotencyToken = generateIdempotencyKey('gst_add');
      const created = addGuest(
        {
          event_id: activeEventId,
          nama,
          nomor_handphone: nomorHandphone,
          pekerjaan,
          alamat,
          nomor_meja: mejaValue,
          waktu_checkin: null,
          jumlah_kedatangan: paxValue,
          users_id: currentUser.id,
          relasi,
          pihak,
          kategori_id: kategoriId || undefined,
          keterangan,
          selfie_path: null,
          is_manual: false,
          is_active: true,
        },
        idempotencyToken
      );

      if (created) {
        alertSuccess('Tamu Ditambahkan', `Tamu "${nama}" berhasil didaftarkan ke daftar undangan.`);
      } else {
        alertError('Gagal Menambahkan', 'Terjadi duplikasi pengiriman data.');
      }
    }

    setIsFormModalOpen(false);
  };

  // Submit Manual PIC Guest Form (Receptionist Desk)
  const handleManualPicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!manualNama.trim()) {
      errs.nama = 'Nama lengkap tamu wajib diisi.';
    }
    if (!manualPicKonfirmasi.trim()) {
      errs.picKonfirmasi = 'Nama PIC / Keluarga / WO yang mengonfirmasi wajib diisi.';
    }
    // Pax opsional untuk tamu manual
    if (manualPax !== '' && manualPax !== undefined && manualPax !== null) {
      const num = Number(manualPax);
      if (isNaN(num) || num < 1 || num > 50) {
        errs.pax = 'Jika diisi, jumlah kedatangan minimal 1 dan maksimal 50 pax.';
      }
    }

    setManualErrors(errs);
    if (Object.keys(errs).length > 0) return;

    if (!activeEventId || !currentUser) {
      alertError('Gagal', 'Acara aktif atau sesi user tidak ditemukan.');
      return;
    }

    const manualPaxValue =
      manualPax !== '' && manualPax !== undefined && manualPax !== null
        ? Number(manualPax)
        : null;
    const manualMejaValue = manualMeja.trim() || null;

    const idempotencyToken = generateIdempotencyKey('gst_man_pic');
    const created = addGuest(
      {
        event_id: activeEventId,
        nama: manualNama.trim(),
        nomor_handphone: manualNomorHp.trim(),
        pekerjaan: 'Tamu Hadir Langsung',
        alamat: 'Input Manual Meja Resepsi',
        nomor_meja: manualMejaValue,
        waktu_checkin: null,
        jumlah_kedatangan: manualPaxValue,
        users_id: currentUser.id,
        relasi: manualRelasi,
        pihak: manualPihak,
        keterangan: manualKeterangan.trim()
          ? `${manualKeterangan.trim()} (Konfirmasi PIC: ${manualPicKonfirmasi.trim()})`
          : `Konfirmasi PIC: ${manualPicKonfirmasi.trim()}`,
        selfie_path: null,
        is_manual: true,
        pic_konfirmasi: manualPicKonfirmasi.trim(),
        is_active: true,
      },
      idempotencyToken
    );

    if (created) {
      if (manualLangsungCheckin) {
        const chkToken = generateIdempotencyKey('chk_man_pic');
        checkinGuest(activeEventId, created.id, 'MANUAL', currentUser.id, null, chkToken);
        alertSuccess(
          'Tamu Terdata & Hadir!',
          `Tamu "${manualNama}" telah tercatat dengan konfirmasi PIC "${manualPicKonfirmasi}" dan status kehadiran langsung aktif.`
        );
      } else {
        alertSuccess(
          'Tamu Manual Terdaftar',
          `Tamu "${manualNama}" telah ditambahkan ke sistem dengan persetujuan PIC: "${manualPicKonfirmasi}".`
        );
      }
      setIsManualPicModalOpen(false);
    } else {
      alertError('Gagal Menambahkan', 'Terjadi kegagalan saat menyimpan data tamu.');
    }
  };

  // Delete Guest (Soft Delete)
  const handleDelete = async (guest: GuestPublic) => {
    const confirmed = await alertConfirmDelete(
      guest.nama,
      'Data tamu akan dinonaktifkan (soft delete) tanpa menghapus rekaman riwayat permanen.'
    );

    if (confirmed) {
      deleteGuest(guest.id);
      alertSuccess('Dinonaktifkan', `Data tamu "${guest.nama}" berhasil dinonaktifkan.`);
    }
  };

  // Manual Check-in Click with Swal confirmation
  const handleManualCheckin = async (guest: GuestPublic) => {
    if (!activeEventId || !currentUser) return;

    const confirmed = await alertConfirmCheckin(guest.nama, {
      pax:
        guest.jumlah_kedatangan !== null && guest.jumlah_kedatangan !== undefined
          ? guest.jumlah_kedatangan
          : '-',
      meja: guest.nomor_meja || '-',
      pihak: guest.pihak,
      relasi: guest.relasi,
      phone: guest.nomor_handphone,
      pic: guest.pic_konfirmasi,
    });

    if (!confirmed) return;

    const idempotencyToken = generateIdempotencyKey('chk_manual');

    const result = checkinGuest(
      activeEventId,
      guest.id,
      'MANUAL',
      currentUser.id,
      null,
      idempotencyToken
    );

    if (result.success) {
      alertSuccess('Check-in Berhasil!', result.message);
    } else {
      alertError('Gagal Check-in', result.message);
    }
  };

  // Options for SearchableSelect
  const pihakOptions = [
    { value: 'CPP', label: 'Pihak Pria (CPP)' },
    { value: 'CPW', label: 'Pihak Wanita (CPW)' },
  ];

  const relasiOptions: { value: RelasiTamu; label: string }[] = [
    { value: 'SAUDARA', label: 'SAUDARA' },
    { value: 'TEMAN KERJA', label: 'TEMAN KERJA' },
    { value: 'ATASAN', label: 'ATASAN' },
    { value: 'RELASI ORTU', label: 'RELASI ORTU' },
    { value: 'TEMAN SEKOLAH', label: 'TEMAN SEKOLAH' },
    { value: 'TEMAN KULIAH', label: 'TEMAN KULIAH' },
  ];

  const kategoriOptions = [
    { value: '', label: '-- Tanpa Kategori Khusus --' },
    ...kategori
      .filter((k) => k.is_active !== false)
      .map((k) => ({ value: k.id, label: k.nama_kategori })),
  ];

  const currentEvent = events.find((e) => e.id === activeEventId);
  const eventName = currentEvent ? currentEvent.nama_event : 'Resepsi Pernikahan';

  const handleExportExcel = () => {
    const rows = filteredGuests.map((g, index) => {
      const kat = kategori.find((k) => k.id === g.kategori_id);
      return [
        index + 1,
        g.nama,
        g.is_manual ? 'Tamu Manual di Lokasi (Tak Diundang)' : 'Daftar Tamu Resmi (Undangan Terdaftar)',
        kat?.nama_kategori || 'Reguler',
        `Pihak ${g.pihak}`,
        g.relasi,
        g.jumlah_kedatangan !== null && g.jumlah_kedatangan !== undefined ? g.jumlah_kedatangan : '-',
        g.nomor_meja || '-',
        g.waktu_checkin ? 'Sudah Hadir' : 'Belum Hadir',
        g.waktu_checkin ? g.waktu_checkin.split('T')[1]?.substring(0, 5) + ' WIB' : '-',
        g.nomor_handphone || '-',
        g.alamat || '-',
        g.is_manual ? `Konfirmasi PIC: ${g.pic_konfirmasi || 'Disetujui'}` : (g.keterangan || '-'),
      ];
    });

    exportToExcel({
      title: 'Daftar Tamu Undangan & Tamu Manual',
      subtitle: `Status: ${officialGuestsCount} Undangan Resmi, ${manualGuestsCount} Tamu Manual (Tak Diundang / Izin PIC)`,
      eventName,
      filename: `Data_Tamu_${eventName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`,
      headers: [
        'No',
        'Nama Tamu',
        'Status Undangan',
        'Kategori',
        'Pihak',
        'Relasi',
        'Pax',
        'Meja',
        'Status Hadir',
        'Waktu Check-in',
        'No. HP',
        'Alamat',
        'Keterangan / PIC',
      ],
      rows,
    });
  };

  const handleExportPdf = () => {
    const rows = filteredGuests.map((g, index) => {
      const kat = kategori.find((k) => k.id === g.kategori_id);
      return [
        index + 1,
        g.nama,
        g.is_manual ? 'Manual' : 'Resmi',
        kat?.nama_kategori || 'Reguler',
        `Pihak ${g.pihak} (${g.relasi})`,
        g.jumlah_kedatangan !== null && g.jumlah_kedatangan !== undefined ? `${g.jumlah_kedatangan}` : '-',
        g.nomor_meja || '-',
        g.waktu_checkin ? 'Hadir' : 'Belum',
        g.waktu_checkin ? g.waktu_checkin.split('T')[1]?.substring(0, 5) : '-',
        g.nomor_handphone || '-',
        g.is_manual ? `PIC: ${g.pic_konfirmasi || '-'}` : (g.keterangan || '-'),
      ];
    });

    exportToPdf({
      title: 'Laporan Data Tamu Undangan & Manual',
      subtitle: `Total: ${filteredGuests.length} Tamu (${officialGuestsCount} Resmi, ${manualGuestsCount} Tamu Manual di Lokasi)`,
      eventName,
      filename: `Data_Tamu_${eventName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`,
      headers: [
        'No',
        'Nama Tamu',
        'Status',
        'Kategori',
        'Pihak (Relasi)',
        'Pax',
        'Meja',
        'Hadir',
        'Jam',
        'No. HP',
        'Keterangan / PIC',
      ],
      rows,
      orientation: 'landscape',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header section based directly on actual role */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-xl sm:text-2xl font-bold text-stone-900 font-heading">
              {isPetugas
                ? 'Pencarian & Check-in Tamu (Meja Resepsi)'
                : isCustomer
                ? `Data Tamu Undangan (${eventGuests.length})`
                : `Data Tamu & Undangan Manual (${eventGuests.length})`}
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border ${
                isPetugas
                  ? 'bg-rose-50 text-rose-900 border-rose-200'
                  : isCustomer
                  ? 'bg-pink-50 text-pink-900 border-pink-200'
                  : 'bg-amber-50 text-amber-900 border-amber-200'
              }`}
            >
              {isPetugas ? 'Penerima Tamu (Petugas)' : isCustomer ? 'Customer / Pengantin' : 'Super Admin'}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-stone-500">
            {isPetugas
              ? 'Cari nama tamu undangan yang tidak membawa QR. Jika tidak terdata dalam daftar resmi dan telah dikonfirmasi oleh PIC, gunakan tombol Input Tamu Manual.'
              : isCustomer
              ? 'Kelola daftar undangan resepsi pernikahan Anda, relasi, kuota kedatangan (pax), serta pantau tamu yang diinput manual oleh petugas meja resepsi.'
              : 'Kelola seluruh data tamu undangan resmi, nomor kontak, relasi, kuota pax, serta tamu yang diinput secara manual oleh petugas meja resepsi.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* Export Dropdown Button */}
          <ExportButtons
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
            disabled={filteredGuests.length === 0}
          />

          {/* Action buttons based on logged-in role */}
          {isPetugas ? (
            <button
              type="button"
              onClick={() => openManualPicModal()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Input Tamu Manual (Konfirmasi PIC)</span>
            </button>
          ) : isCustomer ? (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Tambah Tamu Undangan</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => openManualPicModal()}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs shadow-2xs transition-all cursor-pointer"
                title="Input tamu hadir tanpa undangan resmi yang telah dikonfirmasi PIC"
              >
                <UserPlus className="w-4 h-4 text-amber-700" />
                <span>Input Tamu Manual</span>
              </button>
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Tambah Undangan</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filter Tabs for Customer and Super Admin (flex-wrap ensures they stack downwards if space is insufficient) */}
      {!isPetugas && (
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 pb-2 text-xs font-semibold">
          <button
            onClick={() => {
              setCustomerTab('ALL');
              setCurrentPage(1);
            }}
            className={`px-3.5 py-2 rounded-xl transition-colors cursor-pointer ${
              customerTab === 'ALL'
                ? 'bg-rose-900 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            Semua Tamu ({eventGuests.length})
          </button>
          <button
            onClick={() => {
              setCustomerTab('OFFICIAL');
              setCurrentPage(1);
            }}
            className={`px-3.5 py-2 rounded-xl transition-colors cursor-pointer ${
              customerTab === 'OFFICIAL'
                ? 'bg-rose-900 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            Undangan Resmi ({officialGuestsCount})
          </button>
          <button
            onClick={() => {
              setCustomerTab('MANUAL');
              setCurrentPage(1);
            }}
            className={`px-3.5 py-2 rounded-xl transition-colors cursor-pointer ${
              customerTab === 'MANUAL'
                ? 'bg-rose-900 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            Tamu Input Manual PIC ({manualGuestsCount})
          </button>
        </div>
      )}

      {/* Filter and Search Bar (Responsive stacking on tablet & phone) */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative w-full lg:w-96">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder={
              isPetugas
                ? 'Cari nama tamu (tanpa bawa QR), no HP, PIC...'
                : 'Cari nama tamu, nomor HP, atau PIC...'
            }
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-rose-800"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* Filter Pihak */}
          <select
            value={filterPihak}
            onChange={(e) => {
              setFilterPihak(e.target.value);
              setCurrentPage(1);
            }}
            className="flex-1 sm:flex-none text-xs py-2 px-3 rounded-xl border border-stone-300 bg-stone-50 text-stone-700 font-medium focus:ring-1 focus:ring-rose-800"
          >
            <option value="ALL">Semua Pihak (CPP & CPW)</option>
            <option value="CPP">Pihak Pria (CPP)</option>
            <option value="CPW">Pihak Wanita (CPW)</option>
          </select>

          {/* Filter Status */}
          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setCurrentPage(1);
            }}
            className="flex-1 sm:flex-none text-xs py-2 px-3 rounded-xl border border-stone-300 bg-stone-50 text-stone-700 font-medium focus:ring-1 focus:ring-rose-800"
          >
            <option value="ALL">Semua Status Hadir</option>
            <option value="HADIR">Sudah Check-in</option>
            <option value="BELUM">Belum Hadir</option>
          </select>
        </div>
      </div>

      {/* Reception Desk Helper: When guest is NOT found in search query */}
      {(isPetugas || isSuperAdmin) && searchQuery.trim().length > 0 && filteredGuests.length === 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200/90 text-amber-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">
                Tamu "{searchQuery}" tidak ditemukan dalam daftar undangan!
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Jika tamu ini hadir langsung tanpa undangan terdaftar dan sudah dikonfirmasi oleh PIC / Keluarga / WO, Anda dapat langsung menginputkannya.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openManualPicModal(searchQuery.trim())}
            className="px-3.5 py-2 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-xs shrink-0 transition-colors shadow-2xs cursor-pointer"
          >
            Input Manual: "{searchQuery.trim()}"
          </button>
        </div>
      )}

      {/* Table of Guests */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden flex flex-col">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse text-sm min-w-[1100px]">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200/90 text-stone-600 text-xs font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4 font-bold">Nama Tamu</th>
                <th className="py-3.5 px-4 font-bold">Kategori</th>
                <th className="py-3.5 px-4 font-bold">Pihak</th>
                <th className="py-3.5 px-4 font-bold">Relasi</th>
                <th className="py-3.5 px-4 font-bold">Nomor Handphone</th>
                <th className="py-3.5 px-4 font-bold text-center">Pax / Meja</th>
                {!isPetugas && (
                  <th className="py-3.5 px-4 font-bold">Token QR Registrasi</th>
                )}
                <th className="py-3.5 px-4 font-bold text-center">Status Kehadiran</th>
                <th className="py-3.5 px-4 font-bold text-right">
                  {isPetugas ? 'Aksi Meja Tamu' : 'Aksi'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredGuests.length === 0 ? (
                <tr>
                  <td
                    colSpan={!isPetugas ? 9 : 8}
                    className="py-12 text-center text-stone-400"
                  >
                    Tidak ditemukan data tamu yang sesuai.
                  </td>
                </tr>
              ) : (
                paginatedGuests.map((guest) => {
                  const kat = kategori.find((k) => k.id === guest.kategori_id);
                  const isCheckedIn = guest.waktu_checkin !== null;
                  const token = getGuestToken(guest);

                  return (
                    <tr key={guest.id} className="hover:bg-rose-50/20 transition-colors">
                      {/* Nama Tamu */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-stone-900 text-sm">{guest.nama}</div>
                        <div className="mt-1">
                          {guest.is_manual ? (
                            <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                              Manual PIC: {guest.pic_konfirmasi || 'Dikonfirmasi'}
                            </span>
                          ) : (
                            <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-medium bg-stone-100 text-stone-600 border border-stone-200">
                              Undangan Resmi
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Kategori */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-900 border border-rose-200/70">
                          {kat?.nama_kategori || 'Reguler'}
                        </span>
                      </td>

                      {/* Pihak */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${
                            guest.pihak === 'CPP'
                              ? 'bg-rose-100 text-rose-900 border border-rose-200'
                              : 'bg-pink-100 text-pink-900 border border-pink-200'
                          }`}
                        >
                          Pihak {guest.pihak}
                        </span>
                      </td>

                      {/* Relasi */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-medium bg-stone-100 text-stone-700 border border-stone-200/80">
                          {guest.relasi}
                        </span>
                      </td>

                      {/* Nomor Handphone */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                        {guest.nomor_handphone ? (
                          <div className="flex items-center gap-1.5 text-stone-800 font-mono">
                            <Phone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                            <span>{guest.nomor_handphone}</span>
                          </div>
                        ) : (
                          <span className="text-stone-300 italic">-</span>
                        )}
                      </td>

                      {/* Pax / Meja */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {guest.jumlah_kedatangan !== null && guest.jumlah_kedatangan !== undefined ? (
                          <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-bold bg-stone-100 text-stone-800">
                            {guest.jumlah_kedatangan} Pax
                          </span>
                        ) : (
                          <span className="text-stone-300 font-mono text-xs">-</span>
                        )}
                        {guest.nomor_meja && (
                          <div className="text-[11px] text-stone-600 font-semibold mt-0.5">
                            Meja: {guest.nomor_meja}
                          </div>
                        )}
                      </td>

                      {!isPetugas && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-950 font-mono text-xs font-bold shadow-2xs">
                            <span>{token}</span>
                            <button
                              type="button"
                              onClick={() => handleCopyToken(token)}
                              title="Salin Token"
                              className="p-0.5 rounded text-rose-600 hover:text-rose-950 hover:bg-rose-100 transition-colors cursor-pointer"
                            >
                              {copiedToken === token ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      )}

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {isCheckedIn ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Hadir ({guest.waktu_checkin?.split('T')[1]?.substring(0, 5)})</span>
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            Belum Hadir
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {/* Check-in action */}
                          {!isCheckedIn ? (
                            <button
                              type="button"
                              onClick={() => handleManualCheckin(guest)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs inline-flex items-center gap-1"
                              title="Check-in Sekarang"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Check-in</span>
                            </button>
                          ) : (
                            <span className="text-xs text-emerald-700 font-semibold px-2 py-1 bg-emerald-50 rounded-lg">
                              ✓ Tercatat
                            </span>
                          )}

                          {/* QR Code button */}
                          <button
                            type="button"
                            onClick={() => setQrModalGuest(guest)}
                            title="Tampilkan QR Code Undangan"
                            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 hover:text-emerald-950 border border-emerald-200 shadow-2xs transition-colors cursor-pointer"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>

                          {/* Edit button */}
                          <button
                            type="button"
                            onClick={() => openEditModal(guest)}
                            title="Edit Tamu"
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-950 border border-stone-300/80 shadow-2xs transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          {/* Delete button */}
                          <button
                            type="button"
                            onClick={() => handleDelete(guest)}
                            title="Hapus Tamu"
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination in Card Footer */}
        <div className="p-4 border-t border-stone-100 bg-stone-50/50">
          <Pagination
            currentPage={currentPage}
            totalItems={filteredGuests.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
          />
        </div>
      </div>

      {/* Manual Input Modal for Receptionist (with PIC Confirmation) */}
      <Modal
        isOpen={isManualPicModalOpen}
        onClose={() => setIsManualPicModalOpen(false)}
        title="Input Tamu Manual (Meja Resepsi)"
        subtitle="Pendaftaran tamu hadir langsung tanpa QR yang telah dikonfirmasi oleh PIC"
        maxWidth="lg"
      >
        <form onSubmit={handleManualPicSubmit} noValidate className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200/90 text-amber-950 text-xs">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
              <span>
                <strong>Aturan Meja Penerima Tamu:</strong> Tamu hadir langsung tanpa undangan terdaftar hanya boleh diinputkan setelah mendapatkan izin atau konfirmasi dari PIC (Keluarga, Pengantin, atau WO).
              </span>
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Nama Lengkap Tamu *
              </label>
              <input
                type="text"
                value={manualNama}
                onChange={(e) => {
                  setManualNama(e.target.value);
                  if (manualErrors.nama) {
                    setManualErrors((prev) => {
                      const c = { ...prev };
                      delete c.nama;
                      return c;
                    });
                  }
                }}
                placeholder="Contoh: Bpk. H. Ahmad Farhan & Istri"
                className={getInputValidationClass(Boolean(manualErrors.nama))}
              />
              <FormFieldError error={manualErrors.nama} />
            </div>

            <div className="p-3 rounded-xl bg-rose-50/50 border border-rose-200/80 space-y-2">
              <label className="block text-xs font-bold text-rose-950 uppercase tracking-wider">
                Nama PIC / Keluarga / WO yang Mengonfirmasi *
              </label>
              <input
                type="text"
                value={manualPicKonfirmasi}
                onChange={(e) => {
                  setManualPicKonfirmasi(e.target.value);
                  if (manualErrors.picKonfirmasi) {
                    setManualErrors((prev) => {
                      const c = { ...prev };
                      delete c.picKonfirmasi;
                      return c;
                    });
                  }
                }}
                placeholder="Contoh: Ibu Sarah (Keluarga CPW) / Pak Budi (WO)"
                className={getInputValidationClass(Boolean(manualErrors.picKonfirmasi))}
              />
              <FormFieldError error={manualErrors.picKonfirmasi} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Pihak Mempelai *
                </label>
                <SearchableSelect
                  options={pihakOptions}
                  value={manualPihak}
                  onChange={(val) => setManualPihak(val as PihakPengantin)}
                  placeholder="Pilih Pihak"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Relasi Hubungan *
                </label>
                <SearchableSelect
                  options={relasiOptions}
                  value={manualRelasi}
                  onChange={(val) => setManualRelasi(val as RelasiTamu)}
                  placeholder="Pilih Relasi"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Jumlah Pax (Opsional)
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={manualPax}
                  onChange={(e) => {
                    const v = e.target.value;
                    setManualPax(v === '' ? '' : parseInt(v, 10));
                    if (manualErrors.pax) {
                      setManualErrors((prev) => {
                        const c = { ...prev };
                        delete c.pax;
                        return c;
                      });
                    }
                  }}
                  placeholder="Kosongkan jika tidak ada (-)"
                  className={`w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none ${getInputValidationClass(
                    Boolean(manualErrors.pax)
                  )}`}
                />
                <FormFieldError error={manualErrors.pax} />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Nomor / Nama Meja (Opsional)
                </label>
                <input
                  type="text"
                  value={manualMeja}
                  onChange={(e) => setManualMeja(e.target.value)}
                  placeholder="Contoh: Meja 12, VIP A (-)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Nomor HP (Opsional)
                </label>
                <input
                  type="text"
                  value={manualNomorHp}
                  onChange={(e) => setManualNomorHp(e.target.value)}
                  placeholder="0812..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Keterangan Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  value={manualKeterangan}
                  onChange={(e) => setManualKeterangan(e.target.value)}
                  placeholder="Contoh: Rekan kantor ayah, dll."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2">
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <input
                  type="checkbox"
                  checked={manualLangsungCheckin}
                  onChange={(e) => setManualLangsungCheckin(e.target.checked)}
                  className="rounded text-emerald-700 focus:ring-emerald-600"
                />
                <span className="text-xs text-emerald-950 font-bold">
                  Langsung Check-in Hadir Sekarang di Meja Tamu
                </span>
              </label>
            </div>
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setIsManualPicModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-semibold text-sm hover:bg-stone-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm cursor-pointer"
            >
              Simpan & Check-in Tamu Manual
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Standard Guest Modal (Invitation Management) */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={editingGuest ? 'Ubah Data Tamu' : 'Tambah Tamu Undangan Baru'}
        subtitle="Data tamu akan terhubung dengan QR scanner dan sistem check-in"
        maxWidth="xl"
      >
        <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Nama Lengkap Tamu *
              </label>
              <input
                type="text"
                value={nama}
                onChange={(e) => {
                  setNama(e.target.value);
                  if (formErrors.nama) {
                    setFormErrors((prev) => {
                      const c = { ...prev };
                      delete c.nama;
                      return c;
                    });
                  }
                }}
                placeholder="Contoh: Bpk. Bambang Soeprapto & Istri"
                className={getInputValidationClass(Boolean(formErrors.nama))}
              />
              <FormFieldError error={formErrors.nama} />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Nomor WhatsApp / HP
              </label>
              <input
                type="text"
                value={nomorHandphone}
                onChange={(e) => {
                  setNomorHandphone(e.target.value);
                  if (formErrors.nomorHandphone) {
                    setFormErrors((prev) => {
                      const c = { ...prev };
                      delete c.nomorHandphone;
                      return c;
                    });
                  }
                }}
                placeholder="081234..."
                className={getInputValidationClass(Boolean(formErrors.nomorHandphone))}
              />
              <FormFieldError error={formErrors.nomorHandphone} />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Pekerjaan / Instansi
              </label>
              <input
                type="text"
                value={pekerjaan}
                onChange={(e) => setPekerjaan(e.target.value)}
                placeholder="Dokter, Wiraswasta, etc."
                className={getInputValidationClass(false)}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Pihak Mempelai *
              </label>
              <SearchableSelect
                options={pihakOptions}
                value={pihak}
                onChange={(val) => setPihak(val as PihakPengantin)}
                placeholder="Pilih Pihak Mempelai"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Relasi Hubungan *
              </label>
              <SearchableSelect
                options={relasiOptions}
                value={relasi}
                onChange={(val) => setRelasi(val as RelasiTamu)}
                placeholder="Pilih Relasi"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Kategori Tamu
              </label>
              <SearchableSelect
                options={kategoriOptions}
                value={kategoriId}
                onChange={setKategoriId}
                placeholder="Pilih Kategori Tamu"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Jumlah Estimasi Pax (Opsional)
              </label>
              <input
                type="number"
                min="1"
                max="50"
                value={jumlahKedatangan}
                onChange={(e) => {
                  const v = e.target.value;
                  setJumlahKedatangan(v === '' ? '' : parseInt(v, 10));
                  if (formErrors.jumlahKedatangan) {
                    setFormErrors((prev) => {
                      const c = { ...prev };
                      delete c.jumlahKedatangan;
                      return c;
                    });
                  }
                }}
                placeholder="Kosongkan jika tidak ada (-)"
                className={getInputValidationClass(Boolean(formErrors.jumlahKedatangan))}
              />
              <FormFieldError error={formErrors.jumlahKedatangan} />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Nomor / Nama Meja (Opsional)
              </label>
              <input
                type="text"
                value={nomorMeja}
                onChange={(e) => setNomorMeja(e.target.value)}
                placeholder="Contoh: Meja 5, VIP A, Sakura (-)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Alamat Domisili
              </label>
              <input
                type="text"
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                placeholder="Kota / Alamat lengkap"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Keterangan Tambahan (Opsional)
              </label>
              <input
                type="text"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Contoh: Titip salam orang tua, dll."
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setIsFormModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-semibold text-sm hover:bg-stone-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm cursor-pointer"
            >
              {editingGuest ? 'Simpan Perubahan' : 'Tambahkan Tamu'}
            </button>
          </div>
        </form>
      </Modal>

      {/* QR Code Modal */}
      <Modal
        isOpen={Boolean(qrModalGuest)}
        onClose={() => setQrModalGuest(null)}
        title="QR Code Registrasi Undangan"
        subtitle={qrModalGuest ? `${qrModalGuest.nama} • Token Unik Kehadiran` : ''}
        maxWidth="md"
      >
        {qrModalGuest && (() => {
          const token = getGuestToken(qrModalGuest);
          const qrUrl = getQrServerUrl(token, {
            size: 260,
            colorHex: '881337',
            bgHex: 'ffffff',
            margin: 1,
            format: 'png',
          });

          return (
            <div className="space-y-4">
              <div className="bg-stone-50 p-5 rounded-2xl border border-stone-200/80 text-center">
                {/* QR Image */}
                <div className="p-3 bg-white rounded-2xl border-2 border-dashed border-rose-300 inline-block mx-auto mb-3 shadow-sm relative group">
                  <img
                    src={qrUrl}
                    alt={`QR Code Registrasi - ${qrModalGuest.nama}`}
                    className="w-48 h-48 mx-auto object-contain transition-transform group-hover:scale-102"
                    loading="eager"
                  />
                  <div className="text-[10px] text-stone-400 mt-1 font-mono tracking-tight">
                    Generator: api.qrserver.com
                  </div>
                </div>

                <h3 className="text-lg font-bold text-stone-900 font-heading">
                  {qrModalGuest.nama}
                </h3>

                {/* Unique Token Box */}
                <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1.5 bg-white rounded-xl border border-rose-200 shadow-2xs">
                  <span className="text-xs text-stone-500 font-medium">Token Registrasi:</span>
                  <span className="font-mono font-bold text-sm text-rose-950 tracking-wider">
                    {token}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyToken(token)}
                    className="p-1 rounded-lg text-rose-800 hover:bg-rose-100 transition-colors cursor-pointer"
                    title="Salin Token Registrasi"
                  >
                    {copiedToken === token ? (
                      <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Tersalin
                      </span>
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs text-rose-900">
                  {qrModalGuest.jumlah_kedatangan ? (
                    <span className="px-2.5 py-0.5 rounded-lg bg-rose-100 text-rose-900 font-semibold border border-rose-200">
                      {qrModalGuest.jumlah_kedatangan} Pax
                    </span>
                  ) : null}
                  {qrModalGuest.nomor_meja ? (
                    <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-900 font-semibold border border-amber-200">
                      Meja {qrModalGuest.nomor_meja}
                    </span>
                  ) : null}
                  <span className="px-2.5 py-0.5 rounded-lg bg-pink-100 text-pink-900 font-semibold border border-pink-200">
                    Pihak {qrModalGuest.pihak}
                  </span>
                  <span>•</span>
                  <span className="font-medium text-stone-600">
                    {qrModalGuest.relasi}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => downloadQrCodeImage(token, qrModalGuest.nama)}
                  className="py-2.5 px-3 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh QR (PNG)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyQrUrl(qrUrl)}
                  className="py-2.5 px-3 rounded-xl border border-rose-300 text-rose-900 font-bold hover:bg-rose-50 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Salin URL QR API</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRegenerateToken(qrModalGuest)}
                  className="py-2.5 px-3 rounded-xl border border-stone-300 text-stone-700 font-semibold hover:bg-stone-50 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-stone-500" />
                  <span>Token Baru</span>
                </button>
              </div>

              <div className="pt-3 flex items-center justify-between border-t border-stone-100 text-xs">
                <div className="flex items-center gap-1.5 text-stone-500 text-[11px]">
                  <span className="w-2 h-2 rounded-xs bg-emerald-500 inline-block"></span>
                  <span>Integrasi: api.qrserver.com (Aktif)</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="py-1.5 px-3 rounded-xl border border-stone-300 text-stone-700 text-xs font-semibold hover:bg-stone-50 flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak Label</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrModalGuest(null)}
                    className="py-1.5 px-4 rounded-xl bg-rose-900 text-white text-xs font-semibold hover:bg-rose-950 cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};
