/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UUID = string;

export type EventStatus = 'DRAFT' | 'AKTIF' | 'SELESAI';
export type CheckinMetode = 'QR' | 'MANUAL';
export type RelasiTamu = 
  | 'SAUDARA' 
  | 'TEMAN KERJA' 
  | 'ATASAN' 
  | 'RELASI ORTU' 
  | 'TEMAN SEKOLAH' 
  | 'TEMAN KULIAH';
export type PihakPengantin = 'CPP' | 'CPW';
export type JabatanEventUser = 'CUSTOMER' | 'PJ' | 'PETUGAS';
export type AlasanTidakHadir = 
  | 'Jarak Jauh' 
  | 'Ada Keperluan' 
  | 'Jadwal Padat' 
  | 'Sedang Sakit' 
  | 'Lainnya';
export type StatusTitipKado = 'DITITIPKAN' | 'SUDAH_DITERIMA_PENGANTIN';

// Role Master
export interface Role {
  id: UUID;
  nama_role: string;
  deskripsi?: string;
  is_system?: boolean;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

// Permission Master
export interface Permission {
  id: UUID;
  nama_permission: string;
  modul: string;
  deskripsi?: string;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

// Role Permission Relation
export interface RolePermission {
  id: UUID;
  role_id: UUID;
  permission_id: UUID;
}

// Dynamic Menu Model
export interface MenuItem {
  id: UUID;
  nama_menu: string;
  path: string;
  icon: string;
  parent_id: UUID | null;
  urutan: number;
  is_active: boolean;
  required_permission: string; // e.g. "dashboard.view", "checkin.qr", etc.
  created_at: string;
  updated_at: string;
}

// Users
export interface User {
  id: UUID;
  nama: string;
  username: string;
  email: string;
  password?: string;
  role_id: UUID;
  is_active: boolean;
  avatar?: string;
  telepon?: string;
  created_at: string;
  updated_at: string;
}

// Kategori Tamu
export interface Kategori {
  id: UUID;
  nama_kategori: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// Cabang Wedding Organizer / Venue
export interface Cabang {
  id: UUID;
  nama: string;
  kota: string;
  alamat: string;
  status: 'AKTIF' | 'NONAKTIF';
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

// Landing Page Kategori
export interface LandingPageKategori {
  id: UUID;
  nama_kategori: string;
  slug: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// Landing Page Tema
export interface LandingPageTema {
  id: UUID;
  nama: string;
  subtitle: string;
  deskripsi: string;
  badge: string;
  lp_kategori_id: UUID;
  img_bg: string;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

// Master Event (Wedding)
export interface MasterEvent {
  id: UUID;
  cabang_id: UUID;
  nama_cpp: string; // Calon Pengantin Pria
  nama_cpw: string; // Calon Pengantin Wanita
  nama_event: string;
  slug: string;
  tanggal: string; // YYYY-MM-DD
  waktu_mulai?: string; // HH:mm
  waktu_selesai?: string; // HH:mm
  lokasi: string;
  status: EventStatus;
  is_active: boolean;
  cover_image?: string;
  created_at: string;
  updated_at: string;
}

// Setting Event Users (Relation between User and Event)
export interface SettingEventUser {
  id: UUID;
  event_id: UUID;
  user_id: UUID;
  jabatan: JabatanEventUser;
  created_at: string;
  updated_at: string;
}

// Guest Public (Daftar Tamu Undangan)
export interface GuestPublic {
  id: UUID;
  event_id: UUID;
  nama: string;
  nomor_handphone: string;
  pekerjaan: string;
  alamat: string;
  nomor_meja?: string | null; // Nomor / Nama Meja tempat duduk (Opsional)
  waktu_checkin: string | null;
  jumlah_kedatangan: number | null; // Estimasi Pax kedatangan (Opsional, null jika tidak diisi)
  users_id: UUID; // Yang menginput / mendaftarkan
  relasi: RelasiTamu;
  pihak: PihakPengantin; // CPP atau CPW
  kategori_id?: UUID;
  keterangan: string;
  selfie_path: string | null;
  qr_code?: string;
  qr_token?: string; // Unique registration token for QR checkin
  is_manual?: boolean; // Tamu input manual di lokasi meja resepsi
  pic_konfirmasi?: string; // Nama PIC / WO / Keluarga yang mengonfirmasi kehadiran manual
  is_active?: boolean; // soft-delete flag
  created_at: string;
  updated_at: string;
}

// Guest Checkin Records
export interface GuestCheckin {
  id: UUID;
  event_id: UUID;
  guest_id: UUID;
  metode: CheckinMetode;
  waktu_checkin: string;
  users_id: UUID; // Petugas yang melakukan checkin
  selfie_path: string | null;
  created_at: string;
  updated_at: string;
}

// Titip Kehadiran
export interface TitipKehadiran {
  id: UUID;
  event_id: UUID;
  wakil_id: UUID | null; // ambil dari tabel guest jika diwakilkan tamu lain
  wakil_guest_public_id: UUID | null;
  guest_id: UUID | null;
  nama_tamu: string | null;
  alasan_tidak_hadir: AlasanTidakHadir;
  catatan: string;
  waktu_kehadiran: string;
  petugas_id: UUID; // ambil dari users
  is_active?: boolean; // soft-delete flag
  created_at?: string;
  updated_at?: string;
}

// Titip Kado
export interface TitipKado {
  id: UUID;
  event_id: UUID;
  guest_id: UUID | null;
  nama_tamu: string | null;
  nama_kado: string;
  qty: number;
  keterangan: string;
  foto: string | null;
  status: StatusTitipKado;
  petugas_id: UUID;
  waktu_dititpkan: string;
  waktu_diterima_pengatin: string | null;
  is_active?: boolean; // soft-delete flag
  created_at?: string;
  updated_at?: string;
}

// Activity Logs
export interface ActivityLog {
  id: UUID;
  users_id: UUID;
  user_nama: string;
  role_nama: string;
  module: string;
  action: string;
  ip: string;
  browser: string;
  user_agent: string;
  details?: string;
  logged_at: string;
  created_at: string;
  updated_at: string;
}

// Google Apps Script & Sheets Integration Config
export interface AppsScriptConfig {
  script_url: string; // Apps Script Web App Deployment URL
  spreadsheet_id: string; // Google Spreadsheet ID
  sheet_name_guests: string;
  sheet_name_checkin: string;
  sheet_name_kado: string;
  sheet_name_titip: string;
  auto_sync: boolean;
  last_synced_at: string | null;
  sync_status: 'IDLE' | 'SYNCING' | 'SUCCESS' | 'ERROR';
  sync_message?: string;
}
