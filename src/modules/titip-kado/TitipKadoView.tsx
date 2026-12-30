/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Gift,
  Search,
  Plus,
  Trash2,
  Clock,
  PackageCheck,
  Camera,
  RotateCcw,
  FlipHorizontal,
  Upload,
  CheckCircle2,
  AlertCircle,
  Eye,
  X,
  HardDrive,
} from 'lucide-react';
import { useGuestStore } from '../../store/useGuestStore';
import { useEventStore } from '../../store/useEventStore';
import { useMasterStore } from '../../store/useMasterStore';
import { useAuthStore } from '../../store/useAuthStore';
import { StatusTitipKado, TitipKado } from '../../types';
import { generateIdempotencyKey } from '../../services/security';
import { alertConfirmDelete, alertSuccess, alertError } from '../../services/sweetalert';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/common/Modal';
import { FormFieldError } from '../../components/common/FormFieldError';
import { ExportButtons } from '../../components/common/ExportButtons';
import { exportToExcel, exportToPdf } from '../../services/exportService';
import { getInputValidationClass, validatePositiveNumber } from '../../services/validation';
import {
  captureAndCompressVideoFrame,
  compressImage,
  formatBytes,
  CompressedImageResult,
} from '../../services/imageCompressionService';

export const TitipKadoView: React.FC = () => {
  const { activeEventId, events } = useEventStore();
  const { users } = useMasterStore();
  const {
    titipKado,
    guests,
    checkins,
    titipKehadiran,
    addTitipKado,
    updateTitipKadoStatus,
    deleteTitipKado,
  } = useGuestStore();
  const { currentUser } = useAuthStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Form states
  const [selectedGuestId, setSelectedGuestId] = useState('');
  const [namaTamu, setNamaTamu] = useState('');
  const [namaKado, setNamaKado] = useState('');
  const [qty, setQty] = useState(1);
  const [keterangan, setKeterangan] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Camera & Image Compression states
  // Default camera mode: 'user' (kamera depan), can be toggled to 'environment' (kamera belakang)
  const [cameraFacingMode, setCameraFacingMode] = useState<'user' | 'environment'>('user');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [compressionResult, setCompressionResult] = useState<CompressedImageResult | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);

  // Lightbox preview modal for gift photo
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; title: string; sender: string } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Active event guests and gifts
  const currentEventGuests = guests.filter(
    (g) => g.event_id === activeEventId && g.is_active !== false
  );
  const currentEventKado = titipKado.filter(
    (k) => (!k.event_id || k.event_id === activeEventId) && k.is_active !== false
  );

  const filteredKado = currentEventKado.filter((item) => {
    const matchesSearch =
      (item.nama_kado && item.nama_kado.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.nama_tamu && item.nama_tamu.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.keterangan && item.keterangan.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = filterStatus === 'ALL' || item.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const paginatedKado = filteredKado.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  // Stop camera tracks cleanly
  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  // Start Camera with specified facingMode
  const startCamera = useCallback(
    async (mode: 'user' | 'environment') => {
      stopCameraStream();
      setIsStartingCamera(true);
      setCameraError(null);

      try {
        const constraints: MediaStreamConstraints = {
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setIsCameraActive(true);
        setCameraFacingMode(mode);
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'Tidak dapat mengakses perangkat kamera pada browser.';
        setCameraError(message);
        setIsCameraActive(false);
      } finally {
        setIsStartingCamera(false);
      }
    },
    [stopCameraStream]
  );

  // Toggle between front ('user') and back ('environment') camera
  const handleToggleCamera = () => {
    const nextMode = cameraFacingMode === 'user' ? 'environment' : 'user';
    setCameraFacingMode(nextMode);
    startCamera(nextMode);
  };

  // Capture photo from video stream and compress sekecil mungkin
  const handleCapturePhoto = async () => {
    if (!videoRef.current) return;

    try {
      setIsCompressing(true);
      const result = await captureAndCompressVideoFrame(videoRef.current, {
        maxWidth: 800,
        maxHeight: 800,
        quality: 0.65,
        format: 'image/webp',
        eventId: activeEventId || 'general',
        folder: 'kado',
      });

      setCapturedPhoto(result.dataUrl);
      setCompressionResult(result);
      stopCameraStream();
    } catch (err) {
      alertError('Gagal Mengambil Foto', 'Terjadi kesalahan saat memproses dan mengompres foto kado.');
    } finally {
      setIsCompressing(false);
    }
  };

  // Handle alternative file upload with compression
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsCompressing(true);
      const result = await compressImage(file, {
        maxWidth: 800,
        maxHeight: 800,
        quality: 0.65,
        format: 'image/webp',
        eventId: activeEventId || 'general',
        folder: 'kado',
      });

      setCapturedPhoto(result.dataUrl);
      setCompressionResult(result);
      stopCameraStream();
    } catch {
      alertError('Gagal Memproses Gambar', 'Format file tidak didukung atau terjadi kesalahan kompresi.');
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Retake photo: clear photo & reactivate camera
  const handleRetakePhoto = () => {
    setCapturedPhoto(null);
    setCompressionResult(null);
    startCamera(cameraFacingMode);
  };

  // Remove photo completely
  const handleRemovePhoto = () => {
    setCapturedPhoto(null);
    setCompressionResult(null);
    stopCameraStream();
  };

  // Cleanup camera stream when modal is closed or unmounted
  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  const handleGuestChange = (val: string) => {
    setSelectedGuestId(val);
    if (!val) {
      // Pilihan '-- Input Tamu Manual Bebas --'
      return;
    }

    // Jika memilih tamu yang di-input manual
    if (val.startsWith('MANUAL:')) {
      const manualName = val.replace('MANUAL:', '');
      setNamaTamu(manualName);
      if (errors.namaTamu) setErrors((prev) => ({ ...prev, namaTamu: '' }));
      return;
    }

    // Jika memilih tamu undangan terdaftar
    const g = guests.find((item) => item.id === val);
    if (g) {
      setNamaTamu(g.nama);
      if (errors.namaTamu) setErrors((prev) => ({ ...prev, namaTamu: '' }));
    }
  };

  const handleOpenModal = () => {
    setSelectedGuestId('');
    setNamaTamu('');
    setNamaKado('');
    setQty(1);
    setKeterangan('');
    setCapturedPhoto(null);
    setCompressionResult(null);
    setCameraError(null);
    setErrors({});
    setIsModalOpen(true);
    // Automatically start front camera ('user') when modal opens
    setTimeout(() => {
      startCamera('user');
    }, 150);
  };

  const handleCloseModal = () => {
    stopCameraStream();
    setIsModalOpen(false);
    setCapturedPhoto(null);
    setCompressionResult(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!namaTamu.trim()) {
      newErrors.namaTamu = 'Nama tamu pemberi kado wajib diisi.';
    }

    if (!namaKado.trim()) {
      newErrors.namaKado = 'Nama bingkisan / kado wajib diisi.';
    }

    const qtyError = validatePositiveNumber(qty, 'Qty (Jumlah)', 1);
    if (qtyError) {
      newErrors.qty = qtyError;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    if (!currentUser) return;

    setErrors({});
    const idempotencyToken = generateIdempotencyKey('kado_add');
    const now = new Date().toISOString();

    // Jika tamu dipilih dari daftar tamu manual, guest_id disimpan sebagai null
    const actualGuestId =
      selectedGuestId && !selectedGuestId.startsWith('MANUAL:')
        ? selectedGuestId
        : null;

    const created = addTitipKado(
      {
        event_id: activeEventId || '',
        guest_id: actualGuestId,
        nama_tamu: namaTamu.trim() || 'Anonim / Sahabat Mempelai',
        nama_kado: namaKado.trim(),
        qty: Number(qty) || 1,
        keterangan,
        foto: capturedPhoto || null,
        status: 'DITITIPKAN',
        petugas_id: currentUser.id,
        waktu_dititpkan: now,
        waktu_diterima_pengatin: null,
      },
      idempotencyToken
    );

    if (created) {
      const savedInfo = compressionResult
        ? `\nFoto terkompresi: ${formatBytes(compressionResult.compressedSizeBytes)} (Hemat ${compressionResult.compressionRatioPercent}% via S3 Neo Storage)`
        : '';
      alertSuccess('Kado Dicatat', `Kado "${namaKado}" berhasil didokumentasikan.${savedInfo}`);
      handleCloseModal();
    } else {
      alertError('Gagal', 'Terjadi duplikasi pengiriman.');
    }
  };

  const handleToggleStatus = (kadoId: string, current: StatusTitipKado) => {
    const nextStatus: StatusTitipKado =
      current === 'DITITIPKAN' ? 'SUDAH_DITERIMA_PENGANTIN' : 'DITITIPKAN';
    updateTitipKadoStatus(kadoId, nextStatus);
    alertSuccess(
      'Status Kado Diperbarui',
      nextStatus === 'SUDAH_DITERIMA_PENGANTIN'
        ? 'Kado telah diserahkan dan diterima oleh pihak pengantin.'
        : 'Status kado dikembalikan ke Dititipkan di Meja Penerima Tamu.'
    );
  };

  const handleDelete = async (item: TitipKado) => {
    const confirmed = await alertConfirmDelete(
      item.nama_kado,
      'Data titip kado fisik ini akan dinonaktifkan (soft delete).'
    );
    if (confirmed) {
      deleteTitipKado(item.id);
      alertSuccess('Dihapus', `Data kado "${item.nama_kado}" berhasil dinonaktifkan.`);
    }
  };

  // Gabungkan (Merge) data tamu undangan terdaftar dan tamu yang pernah di-input manual di meja resepsi
  const mergedGuestOptions = useMemo(() => {
    // 1. Data Tamu Terdaftar (Daftar Undangan Acara)
    const registeredOptions = currentEventGuests.map((g) => {
      const chk = checkins.find((c) => c.guest_id === g.id && c.event_id === activeEventId);
      const token = g.qr_token || g.qr_code || '-';
      let statusHadir = 'Undangan Terdaftar';
      if (chk) {
        statusHadir = chk.metode === 'MANUAL' ? 'Hadir (Check-in Manual Meja)' : 'Hadir (Scan QR)';
      }

      return {
        value: g.id,
        label: g.nama,
        sublabel: `[${statusHadir}] • Token: ${token} • ${g.relasi} (${g.pihak})`,
      };
    });

    // 2. Data Tamu Input Manual yang pernah tercatat di acara ini
    // (Dari titip kehadiran manual, titip kado manual sebelumnya, atau check-in manual)
    const registeredNamesSet = new Set(
      currentEventGuests.map((g) => g.nama.trim().toLowerCase())
    );

    const manualNamesMap = new Map<string, string>(); // lowercase -> nama asli

    // Kumpulkan dari data titip kehadiran manual
    titipKehadiran
      .filter((t) => (!t.event_id || t.event_id === activeEventId) && t.is_active !== false)
      .forEach((t) => {
        if (t.nama_tamu && t.nama_tamu.trim()) {
          const cleanName = t.nama_tamu.trim();
          if (!registeredNamesSet.has(cleanName.toLowerCase())) {
            manualNamesMap.set(cleanName.toLowerCase(), cleanName);
          }
        }
      });

    // Kumpulkan dari data titip kado manual sebelumnya
    titipKado
      .filter((k) => (!k.event_id || k.event_id === activeEventId) && k.is_active !== false)
      .forEach((k) => {
        if (k.nama_tamu && k.nama_tamu.trim()) {
          const cleanName = k.nama_tamu.trim();
          if (!registeredNamesSet.has(cleanName.toLowerCase())) {
            manualNamesMap.set(cleanName.toLowerCase(), cleanName);
          }
        }
      });

    const manualOptions = Array.from(manualNamesMap.values()).map((name) => ({
      value: `MANUAL:${name}`,
      label: name,
      sublabel: '[Tamu Input Manual] • Terdata di Meja Resepsi / Titip Hadir',
    }));

    return [
      {
        value: '',
        label: '-- Input Tamu Manual Bebas --',
        sublabel: 'Ketik nama tamu pemberi kado secara manual di kolom bawah',
      },
      ...registeredOptions,
      ...manualOptions,
    ];
  }, [currentEventGuests, checkins, titipKehadiran, titipKado, activeEventId]);

  const currentEvent = events.find((e) => e.id === activeEventId);
  const eventName = currentEvent ? currentEvent.nama_event : 'Resepsi Pernikahan';

  const handleExportExcel = () => {
    const rows = filteredKado.map((kado, index) => {
      const guest = guests.find((g) => g.id === kado.guest_id);
      const isRegistered = Boolean(guest);
      const officer = users.find((u) => u.id === kado.petugas_id);

      return [
        index + 1,
        kado.id.substring(0, 8).toUpperCase(),
        kado.nama_tamu,
        isRegistered ? 'Tamu Undangan Terdaftar' : 'Tamu Input Manual Bebas',
        kado.nama_kado,
        kado.qty,
        kado.status === 'SUDAH_DITERIMA_PENGANTIN' ? 'Diterima Pengantin' : 'Dititipkan di Meja Tamu',
        kado.waktu_dititpkan ? kado.waktu_dititpkan.replace('T', ' ').substring(0, 16) : '-',
        officer?.nama || 'Petugas Resepsi',
        kado.keterangan || '-',
      ];
    });

    exportToExcel({
      title: 'Daftar Titip Kado Pernikahan',
      subtitle: `Total: ${filteredKado.length} Kado/Bingkisan Fisik`,
      eventName,
      filename: `Titip_Kado_${eventName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`,
      headers: [
        'No',
        'Kode Kado',
        'Nama Tamu Pemberi',
        'Tipe Tamu',
        'Nama / Bentuk Kado',
        'Jumlah (Qty)',
        'Status Kado',
        'Waktu Diterima',
        'Penerima (Petugas)',
        'Keterangan',
      ],
      rows,
    });
  };

  const handleExportPdf = () => {
    const rows = filteredKado.map((kado, index) => {
      const guest = guests.find((g) => g.id === kado.guest_id);
      const isRegistered = Boolean(guest);
      return [
        index + 1,
        kado.id.substring(0, 8).toUpperCase(),
        kado.nama_tamu,
        isRegistered ? 'Terdaftar' : 'Manual',
        kado.nama_kado,
        kado.qty,
        kado.status === 'SUDAH_DITERIMA_PENGANTIN' ? 'Diterima' : 'Dititipkan',
        kado.waktu_dititpkan ? kado.waktu_dititpkan.split('T')[1]?.substring(0, 5) : '-',
      ];
    });

    exportToPdf({
      title: 'Laporan Titip Kado & Bingkisan',
      subtitle: `Total Kado: ${filteredKado.length} Barang Fisik`,
      eventName,
      filename: `Titip_Kado_${eventName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`,
      headers: [
        'No',
        'Kode',
        'Nama Pemberi',
        'Tipe',
        'Nama Kado',
        'Qty',
        'Status',
        'Jam',
      ],
      rows,
      orientation: 'portrait',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900 font-heading">
            Daftar Titip Kado ({currentEventKado.length})
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Pencatatan kado fisik, bingkisan, dan parcel dari tamu dengan kamera langsung dan kompresi S3 Neo Storage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          <ExportButtons
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
            disabled={filteredKado.length === 0}
          />

          <button
            onClick={handleOpenModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Terima Kado Baru</span>
          </button>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative w-full sm:w-80">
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
            placeholder="Cari nama kado, nama tamu pemberi..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-rose-800"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setCurrentPage(1);
            }}
            className="text-xs py-2 px-3 rounded-xl border border-stone-300 bg-stone-50 text-stone-700 font-medium focus:ring-1 focus:ring-rose-800"
          >
            <option value="ALL">Semua Status Kado</option>
            <option value="DITITIPKAN">Dititipkan di Meja</option>
            <option value="SUDAH_DITERIMA_PENGANTIN">Diterima Pengantin</option>
          </select>
        </div>
      </div>

      {/* Table of Gifts */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden flex flex-col">
        <div className="table-scroll-container w-full overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm min-w-[950px]">
            <thead>
              <tr className="bg-stone-50 text-stone-600 text-xs uppercase tracking-wider border-b border-stone-200">
                <th className="py-3.5 px-4 font-bold text-center w-16">Foto</th>
                <th className="py-3.5 px-4 font-bold">Nama Kado & Qty</th>
                <th className="py-3.5 px-4 font-bold">Tamu Pemberi</th>
                <th className="py-3.5 px-4 font-bold">Keterangan / Ciri</th>
                <th className="py-3.5 px-4 font-bold">Waktu Titip</th>
                <th className="py-3.5 px-4 font-bold">Status Serah Terima</th>
                <th className="py-3.5 px-4 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredKado.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center">
                    <div className="max-w-sm mx-auto text-stone-400 space-y-2">
                      <Gift className="w-10 h-10 mx-auto text-stone-300 mb-1" />
                      <p className="text-sm font-semibold text-stone-700">Belum ada data titip kado</p>
                      <p className="text-xs text-stone-400">
                        Klik tombol "Terima Kado Baru" di atas untuk mendokumentasikan kado fisik dengan kamera langsung.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedKado.map((kado) => {
                  const isReceived = kado.status === 'SUDAH_DITERIMA_PENGANTIN';
                  const registeredGuest = guests.find((g) => g.id === kado.guest_id);

                  return (
                    <tr
                      key={kado.id}
                      className={`hover:bg-rose-50/20 transition-colors ${
                        isReceived ? 'bg-emerald-50/15' : ''
                      }`}
                    >
                      {/* Foto Kado */}
                      <td className="py-3 px-4 text-center">
                        {kado.foto ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPhoto({
                                url: kado.foto!,
                                title: kado.nama_kado,
                                sender: kado.nama_tamu || 'Anonim',
                              })
                            }
                            className="group relative w-12 h-12 rounded-xl overflow-hidden border border-stone-200 bg-stone-100 shrink-0 cursor-pointer hover:border-rose-400 hover:ring-2 hover:ring-rose-800/20 transition-all inline-block shadow-2xs"
                            title="Klik untuk melihat foto kado"
                          >
                            <img
                              src={kado.foto}
                              alt={kado.nama_kado}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-200"
                            />
                            <div className="absolute inset-0 bg-stone-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                              <Eye className="w-3.5 h-3.5" />
                            </div>
                          </button>
                        ) : (
                          <div className="w-12 h-12 rounded-xl border border-dashed border-stone-200 bg-stone-50 flex items-center justify-center text-stone-300 mx-auto">
                            <Gift className="w-5 h-5 text-stone-300" />
                          </div>
                        )}
                      </td>

                      {/* Nama Kado & Qty */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-stone-900 text-sm flex items-center gap-2">
                          <span>{kado.nama_kado}</span>
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 text-rose-900 border border-rose-200/60">
                            {kado.qty} pcs
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-stone-400 block mt-0.5">
                          ID: {kado.id.substring(0, 8)}
                        </span>
                      </td>

                      {/* Tamu Pemberi */}
                      <td className="py-3 px-4">
                        <p className="text-sm font-semibold text-stone-900">
                          {kado.nama_tamu || 'Anonim'}
                        </p>
                        {registeredGuest ? (
                          <span className="text-[11px] text-stone-500 block mt-0.5">
                            Token: {registeredGuest.qr_token || registeredGuest.qr_code || '-'} • Pihak {registeredGuest.pihak}
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/60 inline-block mt-0.5">
                            Tamu Input Manual
                          </span>
                        )}
                      </td>

                      {/* Keterangan */}
                      <td className="py-3 px-4">
                        {kado.keterangan ? (
                          <p className="text-xs text-stone-600 line-clamp-2 max-w-xs">
                            {kado.keterangan}
                          </p>
                        ) : (
                          <span className="text-stone-300 text-xs italic">-</span>
                        )}
                      </td>

                      {/* Waktu Titip */}
                      <td className="py-3 px-4 whitespace-nowrap text-xs">
                        <div className="flex items-center gap-1 font-bold text-stone-900 font-mono">
                          <Clock className="w-3.5 h-3.5 text-rose-800 shrink-0" />
                          <span>{kado.waktu_dititpkan?.split('T')[1]?.substring(0, 5) || '10:00'} WIB</span>
                        </div>
                        <div className="text-[11px] text-stone-400 mt-0.5">
                          {kado.waktu_dititpkan?.split('T')[0] || '-'}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                            isReceived
                              ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                              : 'bg-rose-100 text-rose-950 border border-rose-200'
                          }`}
                        >
                          <PackageCheck className="w-3.5 h-3.5 shrink-0" />
                          <span>{isReceived ? 'Sudah Diterima' : 'Dititipkan di Meja'}</span>
                        </span>
                      </td>

                      {/* Aksi */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(kado.id, kado.status)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                              isReceived
                                ? 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                            }`}
                            title={
                              isReceived
                                ? 'Kembalikan status ke Dititipkan di Meja'
                                : 'Tandai kado sudah diterima pengantin'
                            }
                          >
                            <PackageCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>{isReceived ? 'Batal Terima' : 'Terima Pengantin'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(kado)}
                            title="Hapus Data Kado"
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs cursor-pointer transition-colors"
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

        {/* Pagination inside table card container */}
        <div className="p-3 border-t border-stone-100 bg-stone-50/50">
          <Pagination
            currentPage={currentPage}
            totalItems={filteredKado.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
          />
        </div>
      </div>

      {/* Modal Add with Live Camera and S3 Neo Compression */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title="Penerimaan Kado Fisik & Kamera"
        subtitle="Arahkan kamera langsung ke kado fisik tamu untuk dokumentasi serah terima"
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Guest Selector (Merged: Undangan & Input Manual) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                Pilih Tamu Pemberi (Opsional)
              </label>
              <span className="text-[10px] font-bold text-rose-900 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                Data Tergabung (Undangan + Manual)
              </span>
            </div>
            <SearchableSelect
              options={mergedGuestOptions}
              value={selectedGuestId}
              onChange={handleGuestChange}
              placeholder="Cari nama tamu undangan atau tamu input manual..."
            />
            <p className="text-[11px] text-stone-400 mt-1">
              Opsi memuat data gabungan tamu undangan terdaftar dan tamu yang pernah di-input manual di meja resepsi.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Nama Tamu Pemberi *
            </label>
            <input
              type="text"
              value={namaTamu}
              onChange={(e) => {
                setNamaTamu(e.target.value);
                if (errors.namaTamu) setErrors((prev) => ({ ...prev, namaTamu: '' }));
              }}
              placeholder="Nama pengirim kado..."
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                Boolean(errors.namaTamu)
              )}`}
            />
            <FormFieldError error={errors.namaTamu} />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Nama Kado / Bingkisan *
              </label>
              <input
                type="text"
                value={namaKado}
                onChange={(e) => {
                  setNamaKado(e.target.value);
                  if (errors.namaKado) setErrors((prev) => ({ ...prev, namaKado: '' }));
                }}
                placeholder="Contoh: Coffee Maker, Bed Cover, Amplop..."
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                  Boolean(errors.namaKado)
                )}`}
              />
              <FormFieldError error={errors.namaKado} />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Qty (Jumlah)
              </label>
              <input
                type="number"
                value={qty}
                onChange={(e) => {
                  setQty(parseInt(e.target.value, 10) || 1);
                  if (errors.qty) setErrors((prev) => ({ ...prev, qty: '' }));
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                  Boolean(errors.qty)
                )}`}
              />
              <FormFieldError error={errors.qty} />
            </div>
          </div>

          {/* Kamera Langsung & Kompresi Foto Kado */}
          <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/90 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <label className="block text-xs font-bold text-stone-800 uppercase tracking-wider">
                  Dokumentasi Foto Kado (Kamera Langsung)
                </label>
                <p className="text-[11px] text-stone-500">
                  Arahkan kamera ke bingkisan kado tamu. Otomatis dikompres WebP sekecil mungkin untuk S3 Neo Storage.
                </p>
              </div>

              {isCameraActive && (
                <button
                  type="button"
                  onClick={handleToggleCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-stone-700 hover:text-rose-900 text-xs font-semibold shadow-xs hover:border-rose-300 transition-all cursor-pointer"
                  title="Ganti antara Kamera Depan & Belakang"
                >
                  <FlipHorizontal className="w-3.5 h-3.5" />
                  <span>
                    {cameraFacingMode === 'user' ? 'Ganti ke Belakang' : 'Ganti ke Depan'}
                  </span>
                </button>
              )}
            </div>

            {/* Viewfinder: Live Video or Captured Photo */}
            <div className="relative rounded-xl overflow-hidden bg-stone-900 aspect-video max-h-72 flex items-center justify-center border border-stone-800 shadow-inner">
              {capturedPhoto ? (
                // Captured Photo View
                <div className="relative w-full h-full">
                  <img
                    src={capturedPhoto}
                    alt="Foto Kado Terambil"
                    className="w-full h-full object-contain bg-black"
                  />
                  <div className="absolute top-2 left-2 px-2.5 py-1 rounded-md bg-emerald-950/90 text-emerald-200 text-xs font-semibold border border-emerald-500/40 backdrop-blur-xs flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Foto Tersimpan</span>
                  </div>
                </div>
              ) : (
                // Live Camera Video
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${
                      cameraFacingMode === 'user' ? 'scale-x-[-1]' : ''
                    } ${isCameraActive ? 'block' : 'hidden'}`}
                  />

                  {/* Loading or Inactive state */}
                  {!isCameraActive && (
                    <div className="p-6 text-center text-stone-400 space-y-2">
                      {isStartingCamera ? (
                        <>
                          <div className="w-8 h-8 mx-auto border-2 border-rose-500 border-t-transparent rounded-lg animate-spin" />
                          <p className="text-xs">Mengaktifkan kamera...</p>
                        </>
                      ) : cameraError ? (
                        <>
                          <AlertCircle className="w-8 h-8 mx-auto text-amber-500" />
                          <p className="text-xs text-rose-300 font-medium">{cameraError}</p>
                          <button
                            type="button"
                            onClick={() => startCamera(cameraFacingMode)}
                            className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-800 text-white text-xs hover:bg-stone-700 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Coba Lagi</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <Camera className="w-8 h-8 mx-auto text-stone-500" />
                          <p className="text-xs">Kamera dinonaktifkan</p>
                          <button
                            type="button"
                            onClick={() => startCamera(cameraFacingMode)}
                            className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-900 text-white text-xs font-semibold hover:bg-rose-950 cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>Buka Kamera Kado</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* Camera overlay indicators */}
                  {isCameraActive && (
                    <div className="absolute top-2 left-2 flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-md bg-stone-900/80 text-rose-300 text-[11px] font-semibold border border-white/10 backdrop-blur-xs flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-xs bg-emerald-400 animate-pulse" />
                        <span>
                          {cameraFacingMode === 'user' ? 'Kamera Depan' : 'Kamera Belakang'}
                        </span>
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Action Bar Under Camera */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                {isCameraActive && !capturedPhoto && (
                  <button
                    type="button"
                    onClick={handleCapturePhoto}
                    disabled={isCompressing}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-900 hover:bg-rose-950 text-white text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{isCompressing ? 'Mengompres...' : 'Ambil Foto Kado'}</span>
                  </button>
                )}

                {capturedPhoto && (
                  <>
                    <button
                      type="button"
                      onClick={handleRetakePhoto}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition-all cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Foto Ulang</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-900 text-xs font-semibold transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Foto</span>
                    </button>
                  </>
                )}

                {/* Upload file fallback button */}
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-stone-600 hover:text-stone-900 hover:border-stone-300 text-xs font-medium cursor-pointer"
                  title="Pilih foto dari berkas galeri jika kamera tidak tersedia"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Pilih dari Galeri</span>
                </button>
              </div>

              {/* Facing mode toggle shortcut if camera is active */}
              {isCameraActive && !capturedPhoto && (
                <button
                  type="button"
                  onClick={handleToggleCamera}
                  className="text-xs text-rose-900 hover:underline flex items-center gap-1 cursor-pointer font-medium"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>
                    Beralih ke {cameraFacingMode === 'user' ? 'Kamera Belakang' : 'Kamera Depan'}
                  </span>
                </button>
              )}
            </div>

            {/* Compression Metrics Banner for S3 Neo Storage */}
            {compressionResult && (
              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200/80 text-xs text-stone-700 space-y-1.5">
                <div className="flex items-center justify-between font-semibold text-rose-950">
                  <span className="flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-rose-800" />
                    <span>Teroptimasi untuk S3 Neo Object Storage</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                    Hemat {compressionResult.compressionRatioPercent}%
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-600">
                  <span>
                    Ukuran Asli: <strong>{formatBytes(compressionResult.originalSizeBytes)}</strong>
                  </span>
                  <span>
                    Ukuran Kompres: <strong className="text-emerald-700">{formatBytes(compressionResult.compressedSizeBytes)}</strong>
                  </span>
                  <span>
                    Format: <strong>{compressionResult.mimeType.split('/')[1]?.toUpperCase() || 'WEBP'}</strong> ({compressionResult.width}x{compressionResult.height}px)
                  </span>
                </div>
                <p className="text-[10px] text-stone-400 font-mono truncate">
                  Key: {compressionResult.s3Metadata.s3Uri}
                </p>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Keterangan Tambahan / Ciri Khusus
            </label>
            <textarea
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              rows={2}
              placeholder="Bungkus kertas emas pita merah, titipan amplop tebal, kardus kado..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3 border-t border-stone-100">
            <button
              type="button"
              onClick={handleCloseModal}
              className="px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-semibold text-sm hover:bg-stone-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm cursor-pointer"
            >
              Simpan Titipan Kado
            </button>
          </div>
        </form>
      </Modal>

      {/* Lightbox Photo Preview Modal */}
      {previewPhoto && (
        <div
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-4 transition-all"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border border-stone-200"
          >
            <div className="p-4 border-b border-stone-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-stone-900 font-heading">
                  {previewPhoto.title}
                </h3>
                <p className="text-xs text-stone-500">
                  Dari: {previewPhoto.sender} • Dokumentasi Fisik
                </p>
              </div>
              <button
                onClick={() => setPreviewPhoto(null)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-stone-900 flex items-center justify-center min-h-[300px] max-h-[70vh]">
              <img
                src={previewPhoto.url}
                alt={previewPhoto.title}
                className="max-h-[65vh] w-auto object-contain rounded-lg"
              />
            </div>

            <div className="p-4 bg-stone-50 border-t border-stone-100 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="px-4 py-1.5 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold text-xs cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
