/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Role,
  Permission,
  RolePermission,
  MenuItem,
  User,
  Cabang,
  Kategori,
  MasterEvent,
  SettingEventUser,
  LandingPageKategori,
  LandingPageTema,
  GuestPublic,
  GuestCheckin,
  TitipKado,
  TitipKehadiran,
  ActivityLog,
  AppsScriptConfig,
} from '../types';

// Pre-defined UUIDs for clean relational mapping
export const ROLE_SUPER_ADMIN_ID = '11111111-1111-4111-8111-111111111111';
export const ROLE_CUSTOMER_ID = '22222222-2222-4222-8222-222222222222';
export const ROLE_PETUGAS_ID = '33333333-3333-4333-8333-333333333333';

export const USER_ADMIN_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
// SHA-256 salted hash for initial Super Admin account (generated with salt "wbseed2026")
export const SEED_ADMIN_PASSWORD_HASH =
  'sha256$wbseed2026$c847ea78251bac4f6365eff0376d7ddfec3097d0d2e056b66b32dc7efc67f460';


/**
 * COMPLETE DUMMY SEED MASTER DATA
 * Disediakan lengkap untuk modul-modul sistem:
 * 1. Manajemen Role
 * 2. Hak Akses Permission
 * 3. Menu Dinamis
 * 4. Manajemen Users
 *
 * Sehingga saat pengguna membuka aplikasi atau Google Spreadsheet / Apps Script,
 * mereka dapat langsung klik "Simpan / Kirim ke Spreadsheet" dan seluruh data master ini tersimpan ke sheet!
 */
export const APPS_SCRIPT_SEED_MASTER_DATA = {
  roles: [
    {
      id: ROLE_SUPER_ADMIN_ID,
      nama_role: 'Super Admin',
      deskripsi: 'Akses penuh ke seluruh sistem, manajemen pengguna, konfigurasi Google Spreadsheet & Apps Script',
      is_system: true,
      is_active: true,
      created_at: '2026-01-01T08:00:00.000Z',
      updated_at: '2026-01-01T08:00:00.000Z',
    },
    {
      id: ROLE_CUSTOMER_ID,
      nama_role: 'Customer',
      deskripsi: 'Akses dashboard khusus acara pengantin, melihat data tamu, titip kehadiran, dan titip kado',
      is_system: true,
      is_active: true,
      created_at: '2026-01-01T08:00:00.000Z',
      updated_at: '2026-01-01T08:00:00.000Z',
    },
    {
      id: ROLE_PETUGAS_ID,
      nama_role: 'Petugas User',
      deskripsi: 'Petugas registrasi check-in QR, input kehadiran manual di meja penerima tamu, dan titip kado',
      is_system: true,
      is_active: true,
      created_at: '2026-01-01T08:00:00.000Z',
      updated_at: '2026-01-01T08:00:00.000Z',
    },
  ] as Role[],
  permissions: [
    { id: 'perm-dashboard', nama_permission: 'dashboard.view', modul: 'Dashboard', deskripsi: 'Melihat ringkasan data statistik', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'perm-checkin-qr', nama_permission: 'checkin.qr', modul: 'Check-in', deskripsi: 'Melakukan pemindaian QR Check-in', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'perm-tamu-manage', nama_permission: 'tamu.manage', modul: 'Data Tamu', deskripsi: 'Melihat, menambah, dan mengedit data tamu', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'perm-titip-kehadiran', nama_permission: 'titip_kehadiran.manage', modul: 'Titip Kehadiran', deskripsi: 'Mencatat titip kehadiran tamu berhalangan', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'perm-titip-kado', nama_permission: 'titip_kado.manage', modul: 'Titip Kado', deskripsi: 'Mencatat dan memproses kado fisik/amplop', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'perm-master-event', nama_permission: 'master_event.manage', modul: 'Master Event', deskripsi: 'Kelola data pernikahan dan lokasi acara', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'perm-kategori', nama_permission: 'kategori.manage', modul: 'Kategori', deskripsi: 'Kelola kategori tamu undangan', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'perm-cabang', nama_permission: 'cabang.manage', modul: 'Cabang', deskripsi: 'Kelola cabang wedding organizer', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'perm-landing-page', nama_permission: 'landing_page.manage', modul: 'Landing Page', deskripsi: 'Kelola kategori & tema landing page', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'perm-roles', nama_permission: 'roles.manage', modul: 'Hak Akses', deskripsi: 'Kelola Role, Permission, dan Menu', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'perm-users', nama_permission: 'users.manage', modul: 'Users', deskripsi: 'Kelola akun pengguna sistem', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'perm-apps-script', nama_permission: 'apps_script.manage', modul: 'Integrasi', deskripsi: 'Sinkronisasi Google Spreadsheet & Apps Script', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'perm-activity-logs', nama_permission: 'activity_logs.view', modul: 'Activity Logs', deskripsi: 'Melihat log rekam jejak aktivitas user', is_active: true, created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
  ] as Permission[],
  rolePermissions: [
    // Super Admin gets all permissions
    { id: 'rp-admin-1', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-dashboard' },
    { id: 'rp-admin-2', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-checkin-qr' },
    { id: 'rp-admin-3', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-tamu-manage' },
    { id: 'rp-admin-4', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-titip-kehadiran' },
    { id: 'rp-admin-5', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-titip-kado' },
    { id: 'rp-admin-6', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-master-event' },
    { id: 'rp-admin-7', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-kategori' },
    { id: 'rp-admin-8', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-cabang' },
    { id: 'rp-admin-9', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-landing-page' },
    { id: 'rp-admin-10', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-roles' },
    { id: 'rp-admin-11', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-users' },
    { id: 'rp-admin-12', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-apps-script' },
    { id: 'rp-admin-13', role_id: ROLE_SUPER_ADMIN_ID, permission_id: 'perm-activity-logs' },
    // Customer
    { id: 'rp-cust-1', role_id: ROLE_CUSTOMER_ID, permission_id: 'perm-dashboard' },
    { id: 'rp-cust-2', role_id: ROLE_CUSTOMER_ID, permission_id: 'perm-tamu-manage' },
    { id: 'rp-cust-3', role_id: ROLE_CUSTOMER_ID, permission_id: 'perm-titip-kehadiran' },
    { id: 'rp-cust-4', role_id: ROLE_CUSTOMER_ID, permission_id: 'perm-titip-kado' },
    // Petugas User
    { id: 'rp-petugas-1', role_id: ROLE_PETUGAS_ID, permission_id: 'perm-dashboard' },
    { id: 'rp-petugas-2', role_id: ROLE_PETUGAS_ID, permission_id: 'perm-checkin-qr' },
    { id: 'rp-petugas-3', role_id: ROLE_PETUGAS_ID, permission_id: 'perm-tamu-manage' },
    { id: 'rp-petugas-4', role_id: ROLE_PETUGAS_ID, permission_id: 'perm-titip-kehadiran' },
    { id: 'rp-petugas-5', role_id: ROLE_PETUGAS_ID, permission_id: 'perm-titip-kado' },
  ] as RolePermission[],
  menuItems: [
    { id: 'menu-1', nama_menu: 'Dashboard Utama', path: '/dashboard', icon: 'LayoutDashboard', parent_id: null, urutan: 1, is_active: true, required_permission: 'dashboard.view', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-2', nama_menu: 'Check-in QR & Kamera', path: '/checkin-qr', icon: 'QrCode', parent_id: null, urutan: 2, is_active: true, required_permission: 'checkin.qr', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-3', nama_menu: 'Data Tamu & Manual', path: '/data-tamu', icon: 'Users', parent_id: null, urutan: 3, is_active: true, required_permission: 'tamu.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-4', nama_menu: 'Riwayat Kehadiran', path: '/riwayat-kehadiran', icon: 'History', parent_id: null, urutan: 4, is_active: true, required_permission: 'tamu.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-5', nama_menu: 'Titip Kehadiran', path: '/titip-kehadiran', icon: 'UserCheck', parent_id: null, urutan: 5, is_active: true, required_permission: 'titip_kehadiran.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-6', nama_menu: 'Titip Kado', path: '/titip-kado', icon: 'Gift', parent_id: null, urutan: 6, is_active: true, required_permission: 'titip_kado.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-7', nama_menu: 'Master Event', path: '/master-event', icon: 'CalendarHeart', parent_id: null, urutan: 7, is_active: true, required_permission: 'master_event.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-8', nama_menu: 'Kategori Tamu', path: '/kategori', icon: 'Tag', parent_id: null, urutan: 8, is_active: true, required_permission: 'kategori.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-9', nama_menu: 'Cabang Wedding', path: '/cabang', icon: 'Building2', parent_id: null, urutan: 9, is_active: true, required_permission: 'cabang.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-10', nama_menu: 'Landing Page Kategori', path: '/landing-page-kategori', icon: 'Globe', parent_id: null, urutan: 10, is_active: true, required_permission: 'landing_page.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-11', nama_menu: 'Landing Page Tema', path: '/landing-page-tema', icon: 'Palette', parent_id: null, urutan: 11, is_active: true, required_permission: 'landing_page.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-12', nama_menu: 'Manajemen Role', path: '/roles', icon: 'ShieldCheck', parent_id: null, urutan: 12, is_active: true, required_permission: 'roles.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-13', nama_menu: 'Hak Akses Permission', path: '/permissions', icon: 'KeyRound', parent_id: null, urutan: 13, is_active: true, required_permission: 'roles.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-14', nama_menu: 'Menu Dinamis', path: '/menus', icon: 'MenuSquare', parent_id: null, urutan: 14, is_active: true, required_permission: 'roles.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-15', nama_menu: 'Manajemen Users', path: '/users', icon: 'UserCog', parent_id: null, urutan: 15, is_active: true, required_permission: 'users.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-16', nama_menu: 'Integrasi Apps Script', path: '/apps-script', icon: 'Sheet', parent_id: null, urutan: 16, is_active: true, required_permission: 'apps_script.manage', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
    { id: 'menu-17', nama_menu: 'Activity Logs', path: '/activity-logs', icon: 'History', parent_id: null, urutan: 17, is_active: true, required_permission: 'activity_logs.view', created_at: '2026-01-01T08:00:00Z', updated_at: '2026-01-01T08:00:00Z' },
  ] as MenuItem[],
  users: [
    {
      id: USER_ADMIN_ID,
      nama: 'M. Teguh Riyadi (Super Admin)',
      username: 'admin',
      email: 'admin@weddingbook.id',
      password: SEED_ADMIN_PASSWORD_HASH,
      role_id: ROLE_SUPER_ADMIN_ID,
      is_active: true,
      telepon: '081234567890',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      created_at: '2026-01-01T08:00:00Z',
      updated_at: '2026-01-01T08:00:00Z',
    },
  ] as User[],
};

// =========================================================================
// 1. DATA DUMMY SEED MASTER SISTEM (Menu Dinamis, Role, Permission, Users)
// =========================================================================
export const initialRoles: Role[] = [...APPS_SCRIPT_SEED_MASTER_DATA.roles];
export const initialPermissions: Permission[] = [...APPS_SCRIPT_SEED_MASTER_DATA.permissions];
export const initialRolePermissions: RolePermission[] = [...APPS_SCRIPT_SEED_MASTER_DATA.rolePermissions];
export const initialMenuItems: MenuItem[] = [...APPS_SCRIPT_SEED_MASTER_DATA.menuItems];
export const initialUsers: User[] = [...APPS_SCRIPT_SEED_MASTER_DATA.users];

// =========================================================================
// 2. LANDING PAGE TEMA KE ATAS (SECARA KESELURUHAN BERSIH DARI DATA DUMMY .JSON)
// =========================================================================
// Sesuai permintaan user: Landing Page Tema ke atas tidak lagi mengonsumsi data local dummy .json
// Semua data di bawah ini dimulai dari array kosong ([]) dan langsung bersumber dari Google Spreadsheet / Apps Script atau input user.

// Cabang Wedding
export const initialCabang: Cabang[] = [];

// Kategori Tamu
export const initialKategori: Kategori[] = [];

// Master Events
export const initialEvents: MasterEvent[] = [];

// Setting Event Users
export const initialSettingEventUsers: SettingEventUser[] = [];

// Landing Page Kategori
export const initialLpKategori: LandingPageKategori[] = [];

// Landing Page Tema
export const initialLpTema: LandingPageTema[] = [];

// Initial Guests (Data Tamu Undangan & Manual)
export const initialGuests: GuestPublic[] = [];

// History Checkin records
export const initialCheckins: GuestCheckin[] = [];

// Titip Kehadiran
export const initialTitipKehadiran: TitipKehadiran[] = [];

// Titip Kado
export const initialTitipKado: TitipKado[] = [];

// Activity Logs
export const initialActivityLogs: ActivityLog[] = [];

// Apps Script Config (Pengaturan koneksi)
export const initialAppsScriptConfig: AppsScriptConfig = {
  script_url: 'https://script.google.com/macros/s/AKfycbz_SAMPLE_WEDDING_GUESTBOOK_SYNC_ID/exec',
  spreadsheet_id: '1aB2cD3eF4gH5iJ6kL7mN8oP9qR0sT1uV2wX3yZ4_wedding',
  sheet_name_guests: 'Daftar_Tamu',
  sheet_name_checkin: 'History_Checkin',
  sheet_name_kado: 'Titip_Kado',
  sheet_name_titip: 'Titip_Kehadiran',
  auto_sync: false,
  last_synced_at: null,
  sync_status: 'IDLE',
  sync_message: 'Siap dihubungkan ke Google Spreadsheet & Apps Script.',
};
