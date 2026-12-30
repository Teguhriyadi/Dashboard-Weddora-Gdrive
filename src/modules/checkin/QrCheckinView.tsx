/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  QrCode,
  Camera,
  CheckCircle2,
  UserCheck,
  RefreshCw,
  RotateCcw,
  AlertTriangle,
  X,
  Volume2,
} from 'lucide-react';
import jsQR from 'jsqr';
import { useEventStore } from '../../store/useEventStore';
import { useGuestStore } from '../../store/useGuestStore';
import { useAuthStore } from '../../store/useAuthStore';
import { generateIdempotencyKey } from '../../services/security';
import { alertSuccess, alertError } from '../../services/sweetalert';
import { getQrServerUrl, getGuestToken } from '../../services/qrService';
import { captureAndCompressVideoFrame } from '../../services/imageCompressionService';
import { GuestPublic } from '../../types';

export const QrCheckinView: React.FC = () => {
  const { activeEventId, getActiveEvent } = useEventStore();
  const { guests, checkins, checkinGuest } = useGuestStore();
  const { currentUser } = useAuthStore();

  const [selectedGuest, setSelectedGuest] = useState<GuestPublic | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Camera states
  const [cameraMode, setCameraMode] = useState<'OFF' | 'SCAN_QR' | 'SELFIE'>('SCAN_QR');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);

  // Selfie choice: 'UNSELECTED' | 'NO_SELFIE' | 'WITH_SELFIE'
  const [selfieChoice, setSelfieChoice] = useState<'UNSELECTED' | 'NO_SELFIE' | 'WITH_SELFIE'>('UNSELECTED');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastScannedRef = useRef<string | null>(null);
  const lastScanTimeRef = useRef<number>(0);

  const activeEvent = getActiveEvent();
  const currentEventGuests = guests.filter((g) => g.event_id === activeEventId && g.is_active !== false);
  const currentEventCheckins = checkins.filter((c) => c.event_id === activeEventId);

  // Audio beep feedback using Web Audio API
  const playScannerBeep = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.16);
    } catch {
      // Audio not permitted or supported
    }
  }, []);

  // Stop camera tracks cleanly
  const stopCameraStream = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Helper to match guest from raw scanned string
  const findGuest = useCallback(
    (rawQuery: string): GuestPublic | null => {
      const query = rawQuery.trim();
      if (!query) return null;

      // Extract token pattern (e.g. WDR-XXXX-XXXX or WDR-XXXX)
      const tokenMatch = query.match(/WDR-[A-Z0-9-]+/i);
      const extractedToken = tokenMatch ? tokenMatch[0].toLowerCase() : query.toLowerCase();

      return (
        currentEventGuests.find((g) => {
          const token = getGuestToken(g).toLowerCase();
          const code = (g.qr_code || '').toLowerCase();
          const id = g.id.toLowerCase();
          const phone = g.nomor_handphone.replace(/\D/g, '');
          const queryDigits = query.replace(/\D/g, '');

          return (
            token === extractedToken ||
            token === query.toLowerCase() ||
            code === query.toLowerCase() ||
            id === query.toLowerCase() ||
            (queryDigits.length >= 4 && phone.includes(queryDigits)) ||
            g.nama.toLowerCase().includes(query.toLowerCase())
          );
        }) || null
      );
    },
    [currentEventGuests]
  );

  // QR Scanning Loop using live video frames and jsQR
  const scanVideoFrame = useCallback(() => {
    if (!videoRef.current) return;

    if (videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const qrCode = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });

        if (qrCode && qrCode.data) {
          const now = Date.now();
          // Debounce same QR reading within 1.5 seconds
          if (qrCode.data !== lastScannedRef.current || now - lastScanTimeRef.current > 1500) {
            lastScannedRef.current = qrCode.data;
            lastScanTimeRef.current = now;

            const found = findGuest(qrCode.data);
            if (found) {
              playScannerBeep();
              setSelectedGuest(found);
              setSelfieChoice('UNSELECTED');
              setCapturedPhoto(null);
              setCameraMode('OFF');
              stopCameraStream();
              return; // stop scanning loop
            }
          }
        }
      }
    }

    animationFrameRef.current = requestAnimationFrame(scanVideoFrame);
  }, [findGuest, playScannerBeep, stopCameraStream]);

  // Start Camera with specific target mode: SCAN_QR (environment/user) or SELFIE (user)
  const startCamera = useCallback(
    async (mode: 'SCAN_QR' | 'SELFIE') => {
      stopCameraStream();
      setCameraError(null);

      try {
        const constraints: MediaStreamConstraints = {
          audio: false,
          video: {
            facingMode: mode === 'SELFIE' ? 'user' : { ideal: 'environment' },
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;
        setCameraMode(mode);

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        if (mode === 'SCAN_QR') {
          animationFrameRef.current = requestAnimationFrame(scanVideoFrame);
        }
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : 'Kamera tidak dapat diakses';
        setCameraError(errorMsg);
        setCameraMode('OFF');
      }
    },
    [scanVideoFrame, stopCameraStream]
  );

  // Auto-start QR Camera on initial mount and when returning to scan view
  useEffect(() => {
    if (!selectedGuest) {
      startCamera('SCAN_QR');
    }

    return () => {
      stopCameraStream();
    };
  }, [selectedGuest, startCamera, stopCameraStream]);

  // Capture Selfie Photo from video with compression for S3 Neo Storage
  const takeSelfie = async () => {
    if (!videoRef.current) return;
    try {
      const result = await captureAndCompressVideoFrame(videoRef.current, {
        maxWidth: 720,
        maxHeight: 720,
        quality: 0.65,
        format: 'image/webp',
        eventId: activeEventId || 'general',
        folder: 'selfie',
      });
      setCapturedPhoto(result.dataUrl);
      stopCameraStream();
      setCameraMode('OFF');
    } catch {
      // Fallback in case of canvas failure
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 480;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setCapturedPhoto(dataUrl);
        stopCameraStream();
        setCameraMode('OFF');
      }
    }
  };

  // Reset to continue scanning next guest
  const handleResetScan = () => {
    setSelectedGuest(null);
    setCapturedPhoto(null);
    setSelfieChoice('UNSELECTED');
    setCameraMode('SCAN_QR');
    startCamera('SCAN_QR');
  };

  // Confirm Check-in (with or without selfie)
  const handleConfirmCheckin = () => {
    if (!selectedGuest || !activeEventId || !currentUser) return;

    setIsProcessing(true);
    const idempotencyToken = generateIdempotencyKey('chk_qr');

    const result = checkinGuest(
      activeEventId,
      selectedGuest.id,
      'QR',
      currentUser.id,
      capturedPhoto || null,
      idempotencyToken
    );

    setIsProcessing(false);

    if (result.success) {
      const paxText = selectedGuest.jumlah_kedatangan ? ` (${selectedGuest.jumlah_kedatangan} pax)` : '';
      alertSuccess(
        'Check-in Berhasil!',
        `Tamu "${selectedGuest.nama}"${paxText} telah tercatat hadir.`
      );
      handleResetScan();
    } else {
      alertError('Gagal Check-in', result.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-stone-900 font-heading">
          Registrasi Check-in QR & Kamera
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          Kamera pemindai QR aktif otomatis untuk membaca kode QR undangan tamu seketika, dengan opsi dokumentasi selfie.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Scanner & Verification (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Main Scanner Card */}
          {!selectedGuest && (
            <div className="bg-white rounded-3xl border border-stone-200/90 shadow-xs p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-rose-900 text-white flex items-center justify-center shadow-xs shrink-0">
                    <QrCode className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-stone-900 font-heading">
                      Pemindai QR Kamera Otomatis
                    </h2>
                    <p className="text-xs text-stone-400">
                      Arahkan QR Code tamu langsung ke lensa kamera
                    </p>
                  </div>
                </div>
                <span className="text-[11px] bg-rose-100 text-rose-900 px-2.5 py-0.5 rounded-md font-semibold self-start sm:self-auto">
                  {activeEvent?.nama_event || 'Event Aktif'}
                </span>
              </div>

              {/* Live QR Camera Viewfinder */}
              <div className="relative rounded-2xl overflow-hidden bg-stone-950 aspect-video sm:aspect-4/3 max-h-80 flex items-center justify-center shadow-inner">
                {cameraMode === 'SCAN_QR' ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />

                    {/* Viewfinder Target Framing Overlay */}
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      <div className="relative w-56 h-56 border-2 border-rose-400/70 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
                        {/* Target corners */}
                        <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-rose-400 rounded-tl-lg" />
                        <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-rose-400 rounded-tr-lg" />
                        <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-rose-400 rounded-bl-lg" />
                        <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-rose-400 rounded-br-lg" />

                        {/* Animated Laser Scanning Line */}
                        <div className="absolute inset-x-2 h-0.5 bg-gradient-to-r from-transparent via-rose-400 to-transparent animate-pulse shadow-sm shadow-rose-400" />
                      </div>
                    </div>

                    <div className="absolute bottom-3 px-3 py-1.5 rounded-md bg-stone-900/80 backdrop-blur-xs text-[11px] text-rose-200 font-medium flex items-center gap-1.5 border border-rose-900/40">
                      <Volume2 className="w-3.5 h-3.5 text-rose-300" />
                      <span>Kamera Aktif • Menunggu QR Code...</span>
                    </div>
                  </>
                ) : (
                  <div className="text-center p-6 text-stone-300 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-stone-800 text-stone-400 flex items-center justify-center mx-auto">
                      <Camera className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-stone-200">Kamera Sedang Tidak Aktif</p>
                      {cameraError && (
                        <p className="text-xs text-rose-400 mt-1 max-w-sm mx-auto">
                          {cameraError}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => startCamera('SCAN_QR')}
                      className="px-4 py-2 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-xs transition-colors cursor-pointer"
                    >
                      Nyalakan Ulang Kamera
                    </button>
                  </div>
                )}
              </div>

              {/* Scanning helper & refresh */}
              <div className="flex flex-col sm:flex-row items-center justify-between text-xs text-stone-500 pt-1 gap-2">
                <span>Posisikan QR code tamu sejajar tepat di dalam kotak penargetan kamera.</span>
                <button
                  type="button"
                  onClick={() => startCamera('SCAN_QR')}
                  className="inline-flex items-center gap-1 font-semibold text-rose-900 hover:text-rose-950 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-xl border border-rose-200 transition-colors cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh Kamera</span>
                </button>
              </div>
            </div>
          )}

          {/* Guest Verification Detail & Selfie Flow */}
          {selectedGuest && (
            <div className="bg-white rounded-3xl border-2 border-rose-900 shadow-xl p-6 sm:p-7 space-y-6 animate-in fade-in duration-200">
              {/* Header result */}
              <div className="flex items-start justify-between pb-4 border-b border-stone-100">
                <div>
                  <span className="text-[10px] font-bold tracking-wider uppercase bg-rose-100 text-rose-950 px-2.5 py-0.5 rounded-lg inline-block">
                    ✓ QR Cocok — Data Tamu Terverifikasi
                  </span>
                  <h3 className="text-2xl font-bold text-stone-900 font-heading mt-2">
                    {selectedGuest.nama}
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {selectedGuest.pekerjaan || 'Tamu Undangan'} • {selectedGuest.relasi}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-xs text-stone-400 block font-medium">Jumlah Rombongan</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-rose-900">
                    {selectedGuest.jumlah_kedatangan ? (
                      <>
                        {selectedGuest.jumlah_kedatangan} <span className="text-sm font-bold">Orang</span>
                      </>
                    ) : (
                      '-'
                    )}
                  </span>
                  {selectedGuest.nomor_meja && (
                    <span className="block text-xs font-semibold text-stone-600 mt-0.5">
                      Meja: {selectedGuest.nomor_meja}
                    </span>
                  )}
                </div>
              </div>

              {/* Guest metadata cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                  <span className="text-[11px] text-stone-400 block font-medium">Pihak Mempelai</span>
                  <strong className="text-sm text-stone-800">
                    {selectedGuest.pihak === 'CPP' ? 'Pria (CPP)' : 'Wanita (CPW)'}
                  </strong>
                </div>
                <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                  <span className="text-[11px] text-stone-400 block font-medium">Relasi</span>
                  <strong className="text-sm text-stone-800">{selectedGuest.relasi}</strong>
                </div>
                <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                  <span className="text-[11px] text-stone-400 block font-medium">Nomor Kontak</span>
                  <strong className="text-sm text-stone-800">{selectedGuest.nomor_handphone || '-'}</strong>
                </div>
                <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
                  <span className="text-[11px] text-stone-400 block font-medium">Status Hadir</span>
                  {selectedGuest.waktu_checkin ? (
                    <strong className="text-xs text-emerald-700 flex items-center gap-1 mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Sudah Check-in
                    </strong>
                  ) : (
                    <strong className="text-xs text-amber-700 block mt-0.5">Belum Hadir</strong>
                  )}
                </div>
              </div>

              {/* QR Token Preview */}
              {(() => {
                const token = getGuestToken(selectedGuest);
                const qrUrl = getQrServerUrl(token, {
                  size: 140,
                  colorHex: '881337',
                  bgHex: 'ffffff',
                  margin: 1,
                });
                return (
                  <div className="flex items-center gap-3.5 bg-rose-50/70 p-3 rounded-2xl border border-rose-200">
                    <img
                      src={qrUrl}
                      alt="QR Tamu"
                      className="w-14 h-14 rounded-xl bg-white p-1 border border-rose-300 object-contain shadow-xs shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] uppercase font-bold text-rose-800 tracking-wider block">
                        Token Undangan
                      </span>
                      <span className="font-mono font-bold text-sm text-stone-900 block tracking-wider">
                        {token}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Already Checked in Notice */}
              {selectedGuest.waktu_checkin ? (
                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-900 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-bold block text-sm">Tamu Sudah Pernah Check-in</strong>
                    <p className="mt-0.5">
                      Tamu ini telah tercatat hadir pada{' '}
                      {new Date(selectedGuest.waktu_checkin).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      WIB. Sistem mencegah terjadinya check-in duplikat.
                    </p>
                    <button
                      type="button"
                      onClick={handleResetScan}
                      className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-800 text-white font-bold text-xs hover:bg-amber-900 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Scan QR Tamu Berikutnya</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Interactive Selfie Selection Flow */
                <div className="space-y-4 pt-1">
                  <div className="border-t border-stone-100 pt-4">
                    <label className="block text-xs font-bold text-stone-800 uppercase tracking-wider mb-2">
                      Dokumentasi Foto Selfie Tamu:
                    </label>

                    {/* Step 1: Petugas chooses whether to take selfie or not */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Option A: Tanpa Foto Selfie */}
                      <button
                        type="button"
                        onClick={() => {
                          setSelfieChoice('NO_SELFIE');
                          setCapturedPhoto(null);
                          stopCameraStream();
                          setCameraMode('OFF');
                        }}
                        className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-start gap-3 ${
                          selfieChoice === 'NO_SELFIE'
                            ? 'bg-rose-50/80 border-rose-900 shadow-sm'
                            : 'bg-stone-50 border-stone-200 hover:bg-stone-100/80'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            selfieChoice === 'NO_SELFIE'
                              ? 'bg-rose-900 text-white'
                              : 'bg-stone-200 text-stone-600'
                          }`}
                        >
                          <UserCheck className="w-5 h-5" />
                        </div>
                        <div>
                          <strong className="text-sm font-bold text-stone-900 block">
                            Tanpa Foto Selfie
                          </strong>
                          <p className="text-xs text-stone-500 mt-0.5">
                            Langsung konfirmasi check-in kehadiran tanpa dokumentasi foto
                          </p>
                        </div>
                      </button>

                      {/* Option B: Ambil Foto Selfie */}
                      <button
                        type="button"
                        onClick={() => {
                          setSelfieChoice('WITH_SELFIE');
                          setCapturedPhoto(null);
                          startCamera('SELFIE');
                        }}
                        className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-start gap-3 ${
                          selfieChoice === 'WITH_SELFIE'
                            ? 'bg-rose-50/80 border-rose-900 shadow-sm'
                            : 'bg-stone-50 border-stone-200 hover:bg-stone-100/80'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            selfieChoice === 'WITH_SELFIE'
                              ? 'bg-rose-900 text-white'
                              : 'bg-stone-200 text-stone-600'
                          }`}
                        >
                          <Camera className="w-5 h-5" />
                        </div>
                        <div>
                          <strong className="text-sm font-bold text-stone-900 block">
                            Ambil Foto Selfie
                          </strong>
                          <p className="text-xs text-stone-500 mt-0.5">
                            Nyalakan kamera selfie untuk mengambil foto dokumentasi wajah tamu
                          </p>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Step 2: Live Selfie Camera Viewfinder (if WITH_SELFIE chosen and no photo yet) */}
                  {selfieChoice === 'WITH_SELFIE' && !capturedPhoto && (
                    <div className="relative rounded-2xl overflow-hidden bg-stone-950 aspect-video sm:aspect-4/3 max-h-72 flex items-center justify-center border-2 border-rose-800 shadow-md">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        className="w-full h-full object-cover scale-x-[-1]" // mirror selfie
                      />

                      {/* Selfie Face Silhouette Guide */}
                      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                        <div className="w-44 h-56 border-2 border-dashed border-white/60 rounded-3xl" />
                      </div>

                      {/* Capture Shutter Button */}
                      <button
                        type="button"
                        onClick={takeSelfie}
                        className="absolute bottom-4 px-6 py-2.5 rounded-xl bg-white hover:bg-stone-100 text-rose-950 font-bold text-sm shadow-xl flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
                      >
                        <Camera className="w-4 h-4 text-rose-900" />
                        <span>Ambil Foto Selfie</span>
                      </button>
                    </div>
                  )}

                  {/* Step 3: Photo Preview (if photo taken) */}
                  {selfieChoice === 'WITH_SELFIE' && capturedPhoto && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={capturedPhoto}
                          alt="Foto Selfie Tamu"
                          className="w-16 h-16 rounded-xl object-cover border-2 border-rose-300 shadow-xs"
                        />
                        <div>
                          <span className="text-xs font-bold text-stone-900 block">
                            Foto Selfie Berhasil Diambil
                          </span>
                          <span className="text-[11px] text-stone-500 block">
                            Foto siap dilampirkan ke sistem riwayat check-in.
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setCapturedPhoto(null);
                          startCamera('SELFIE');
                        }}
                        className="px-3.5 py-1.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Foto Ulang</span>
                      </button>
                    </div>
                  )}

                  {/* Final Action Buttons */}
                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleConfirmCheckin}
                      disabled={isProcessing || (selfieChoice === 'WITH_SELFIE' && !capturedPhoto)}
                      className={`flex-1 py-3 px-5 rounded-2xl bg-gradient-to-r from-rose-900 to-[#800020] hover:from-rose-950 hover:to-[#650019] text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      {isProcessing ? (
                        <RefreshCw className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          <UserCheck className="w-5 h-5" />
                          <span>
                            {selfieChoice === 'WITH_SELFIE'
                              ? `Konfirmasi Check-in + Foto${selectedGuest.jumlah_kedatangan ? ` (${selectedGuest.jumlah_kedatangan} Pax)` : ''}`
                              : `Konfirmasi Check-in${selectedGuest.jumlah_kedatangan ? ` (${selectedGuest.jumlah_kedatangan} Pax)` : ''}`}
                          </span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleResetScan}
                      className="px-5 py-3 rounded-2xl border border-stone-300 text-stone-700 text-sm font-semibold hover:bg-stone-100 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <X className="w-4 h-4 text-stone-500" />
                      <span>Batal / Scan Ulang</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Live Arrival History Stream (5 Cols) */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-3xl border border-stone-200/80 shadow-xs p-5">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <div>
                <h2 className="text-base font-bold text-stone-900 font-heading">
                  Riwayat Check-in Acara Ini
                </h2>
                <p className="text-xs text-stone-400">
                  {currentEventCheckins.length} tamu terverifikasi masuk
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  window.history.pushState({}, '', '/riwayat-kehadiran');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
                className="text-xs font-semibold text-rose-900 hover:text-rose-950 flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                title="Buka Halaman Riwayat Kehadiran Lengkap"
              >
                <span>Lihat Semua</span>
                <span className="w-2 h-2 rounded-xs bg-emerald-500 animate-pulse" />
              </button>
            </div>

            <div className="max-h-[580px] overflow-y-auto space-y-3 pr-1">
              {currentEventCheckins.length === 0 ? (
                <div className="py-16 text-center text-stone-400 text-xs">
                  Belum ada tamu yang check-in pada acara ini.
                </div>
              ) : (
                currentEventCheckins.map((chk) => {
                  const g = guests.find((item) => item.id === chk.guest_id);
                  return (
                    <div
                      key={chk.id}
                      className="p-3 rounded-2xl bg-stone-50 border border-stone-200/90 flex items-start justify-between gap-3 transition-colors hover:bg-rose-50/20"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {chk.selfie_path ? (
                          <img
                            src={chk.selfie_path}
                            alt="Selfie"
                            className="w-10 h-10 rounded-xl object-cover border border-rose-300 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-900 font-bold flex items-center justify-center text-sm shrink-0">
                            {g ? g.nama.charAt(0) : 'T'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-stone-900 truncate">
                            {g?.nama || 'Tamu Undangan'}
                          </p>
                          <p className="text-xs text-stone-500 truncate">
                            {g?.relasi} • Pihak {g?.pihak}
                            {g?.jumlah_kedatangan ? ` • ${g.jumlah_kedatangan} Pax` : ''}
                            {g?.nomor_meja ? ` • Meja ${g.nomor_meja}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="inline-block px-2 py-0.5 text-[10px] rounded-md bg-emerald-100 text-emerald-800 font-semibold">
                          {chk.metode}
                        </span>
                        <p className="text-[10px] text-stone-400 mt-0.5">
                          {chk.waktu_checkin.split('T')[1]?.substring(0, 5)} WIB
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
