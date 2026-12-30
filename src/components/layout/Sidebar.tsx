/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  LayoutDashboard,
  QrCode,
  Users,
  UserCheck,
  Gift,
  CalendarHeart,
  Tag,
  Building2,
  Globe,
  Palette,
  ShieldCheck,
  KeyRound,
  MenuSquare,
  UserCog,
  Sheet,
  History,
  User as UserIcon,
  Lock,
  LogOut,
  X,
  ChevronRight,
} from 'lucide-react';
import { useMasterStore } from '../../store/useMasterStore';
import { useAuthStore } from '../../store/useAuthStore';
import { alertConfirmLogout } from '../../services/sweetalert';

interface SidebarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

// Icon mapping function
const renderIcon = (name: string, className = 'w-5 h-5') => {
  switch (name) {
    case 'LayoutDashboard': return <LayoutDashboard className={className} />;
    case 'QrCode': return <QrCode className={className} />;
    case 'Users': return <Users className={className} />;
    case 'UserCheck': return <UserCheck className={className} />;
    case 'Gift': return <Gift className={className} />;
    case 'CalendarHeart': return <CalendarHeart className={className} />;
    case 'Tag': return <Tag className={className} />;
    case 'Building2': return <Building2 className={className} />;
    case 'Globe': return <Globe className={className} />;
    case 'Palette': return <Palette className={className} />;
    case 'ShieldCheck': return <ShieldCheck className={className} />;
    case 'KeyRound': return <KeyRound className={className} />;
    case 'MenuSquare': return <MenuSquare className={className} />;
    case 'UserCog': return <UserCog className={className} />;
    case 'Sheet': return <Sheet className={className} />;
    case 'History': return <History className={className} />;
    case 'User': return <UserIcon className={className} />;
    case 'Lock': return <Lock className={className} />;
    default: return <ChevronRight className={className} />;
  }
};

export const Sidebar: React.FC<SidebarProps> = ({ currentPath, onNavigate, isOpen, onClose }) => {
  const { menuItems } = useMasterStore();
  const { currentRole, currentUser, hasPermission, logout } = useAuthStore();

  // Dynamic menus loaded from Google Spreadsheet
  const visibleMenus = menuItems
    .filter((menu) => menu.is_active)
    .filter((menu) => {
      if (!menu.required_permission) return true;
      return hasPermission(menu.required_permission);
    })
    .sort((a, b) => a.urutan - b.urutan);

  // App navigation shell routes (ensures sidebar remains clickable if dynamic master data has not yet been fetched from spreadsheet)
  const effectiveMenus = visibleMenus.length > 0 ? visibleMenus : [
    { id: 'nav-dashboard', nama_menu: 'Dashboard Utama', path: '/dashboard', icon: 'LayoutDashboard', urutan: 1, is_active: true },
    { id: 'nav-checkin-qr', nama_menu: 'Check-in QR & Kamera', path: '/checkin-qr', icon: 'QrCode', urutan: 2, is_active: true },
    { id: 'nav-data-tamu', nama_menu: 'Data Tamu & Manual', path: '/data-tamu', icon: 'Users', urutan: 3, is_active: true },
    { id: 'nav-riwayat-kehadiran', nama_menu: 'Riwayat Kehadiran', path: '/riwayat-kehadiran', icon: 'History', urutan: 4, is_active: true },
    { id: 'nav-titip-kehadiran', nama_menu: 'Titip Kehadiran', path: '/titip-kehadiran', icon: 'UserCheck', urutan: 5, is_active: true },
    { id: 'nav-titip-kado', nama_menu: 'Titip Kado', path: '/titip-kado', icon: 'Gift', urutan: 6, is_active: true },
    { id: 'nav-master-event', nama_menu: 'Master Event', path: '/master-event', icon: 'CalendarHeart', urutan: 7, is_active: true },
    { id: 'nav-kategori', nama_menu: 'Kategori Tamu', path: '/kategori', icon: 'Tag', urutan: 8, is_active: true },
    { id: 'nav-cabang', nama_menu: 'Cabang Wedding', path: '/cabang', icon: 'Building2', urutan: 9, is_active: true },
    { id: 'nav-lp-kategori', nama_menu: 'Landing Page Kategori', path: '/landing-page-kategori', icon: 'Globe', urutan: 10, is_active: true },
    { id: 'nav-lp-tema', nama_menu: 'Landing Page Tema', path: '/landing-page-tema', icon: 'Palette', urutan: 11, is_active: true },
    { id: 'nav-roles', nama_menu: 'Manajemen Role', path: '/roles', icon: 'ShieldCheck', urutan: 12, is_active: true },
    { id: 'nav-permissions', nama_menu: 'Hak Akses Permission', path: '/permissions', icon: 'KeyRound', urutan: 13, is_active: true },
    { id: 'nav-menus', nama_menu: 'Menu Dinamis', path: '/menus', icon: 'MenuSquare', urutan: 14, is_active: true },
    { id: 'nav-users', nama_menu: 'Manajemen Users', path: '/users', icon: 'UserCog', urutan: 15, is_active: true },
    { id: 'nav-apps-script', nama_menu: 'Integrasi Apps Script', path: '/apps-script', icon: 'Sheet', urutan: 16, is_active: true },
    { id: 'nav-activity-logs', nama_menu: 'Activity Logs', path: '/activity-logs', icon: 'History', urutan: 17, is_active: true },
  ];

  // Group menus logically
  const weddingMenus = effectiveMenus.filter((m) =>
    ['/dashboard', '/checkin-qr', '/data-tamu', '/riwayat-kehadiran', '/titip-kehadiran', '/titip-kado'].includes(m.path)
  );

  const masterMenus = effectiveMenus.filter((m) =>
    ['/master-event', '/kategori', '/cabang', '/landing-page-kategori', '/landing-page-tema'].includes(m.path)
  );

  const systemMenus = effectiveMenus.filter((m) =>
    ['/roles', '/permissions', '/menus', '/users', '/apps-script', '/activity-logs'].includes(m.path)
  );

  const handleItemClick = (path: string) => {
    onNavigate(path);
    if (window.innerWidth < 1024) {
      onClose();
    }
  };

  const handleLogoutClick = async () => {
    const confirmed = await alertConfirmLogout();
    if (confirmed) {
      logout();
    }
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-stone-900/60 z-40 lg:hidden backdrop-blur-xs transition-opacity"
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-gradient-to-b from-[#4c0519] via-[#701a75] to-[#4c0519] text-rose-50 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 shadow-2xl border-r border-rose-950/40 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-20 px-6 flex items-center justify-between border-b border-rose-900/40 bg-rose-950/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-800/80 border border-rose-600/40 flex items-center justify-center text-rose-100 shadow-inner">
              <CalendarHeart className="w-6 h-6 text-rose-200" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white font-heading">
                Weddora
              </h1>
              <p className="text-xs text-rose-300 font-medium">Sistem Buku Tamu Digital</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-rose-900/50 text-rose-300 lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>



        {/* Scrollable Navigation */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
          {/* Group 1: Resepsi & Tamu */}
          {weddingMenus.length > 0 && (
            <div>
              <div className="px-3 mb-2 text-xs font-semibold uppercase tracking-wider text-rose-300/80">
                Resepsi & Kehadiran
              </div>
              <div className="space-y-1">
                {weddingMenus.map((item) => {
                  const isActive = currentPath === item.path;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item.path)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-rose-900/90 text-white shadow-md shadow-rose-950/40 border-l-4 border-rose-400 font-semibold'
                          : 'text-rose-200/90 hover:bg-rose-900/40 hover:text-white'
                      }`}
                    >
                      <span className={isActive ? 'text-rose-200' : 'text-rose-300/70'}>
                        {renderIcon(item.icon)}
                      </span>
                      <span>{item.nama_menu}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Group 2: Master Wedding */}
          {masterMenus.length > 0 && (
            <div>
              <div className="px-3 mb-2 text-xs font-semibold uppercase tracking-wider text-rose-300/80">
                Master Data Acara
              </div>
              <div className="space-y-1">
                {masterMenus.map((item) => {
                  const isActive = currentPath === item.path;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item.path)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-rose-900/90 text-white shadow-md shadow-rose-950/40 border-l-4 border-rose-400 font-semibold'
                          : 'text-rose-200/90 hover:bg-rose-900/40 hover:text-white'
                      }`}
                    >
                      <span className={isActive ? 'text-rose-200' : 'text-rose-300/70'}>
                        {renderIcon(item.icon)}
                      </span>
                      <span>{item.nama_menu}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Group 3: Pengaturan & Hak Akses */}
          {systemMenus.length > 0 && (
            <div>
              <div className="px-3 mb-2 text-xs font-semibold uppercase tracking-wider text-rose-300/80">
                Sistem & Integrasi
              </div>
              <div className="space-y-1">
                {systemMenus.map((item) => {
                  const isActive = currentPath === item.path;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item.path)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-rose-900/90 text-white shadow-md shadow-rose-950/40 border-l-4 border-rose-400 font-semibold'
                          : 'text-rose-200/90 hover:bg-rose-900/40 hover:text-white'
                      }`}
                    >
                      <span className={isActive ? 'text-rose-200' : 'text-rose-300/70'}>
                        {renderIcon(item.icon)}
                      </span>
                      <span>{item.nama_menu}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Akun & Keamanan */}
          <div>
            <div className="px-3 mb-2 text-xs font-semibold uppercase tracking-wider text-rose-300/80">
              Akun Anda
            </div>
            <div className="space-y-1">
              <button
                onClick={() => handleItemClick('/profil')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                  currentPath === '/profil'
                    ? 'bg-rose-900/90 text-white border-l-4 border-rose-400 font-semibold'
                    : 'text-rose-200/90 hover:bg-rose-900/40 hover:text-white'
                }`}
              >
                <UserIcon className="w-5 h-5 text-rose-300/70" />
                <span>Profil Saya</span>
              </button>
              <button
                onClick={() => handleItemClick('/ubah-password')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                  currentPath === '/ubah-password'
                    ? 'bg-rose-900/90 text-white border-l-4 border-rose-400 font-semibold'
                    : 'text-rose-200/90 hover:bg-rose-900/40 hover:text-white'
                }`}
              >
                <Lock className="w-5 h-5 text-rose-300/70" />
                <span>Ubah Password</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer User Info */}
        <div className="p-4 border-t border-rose-900/50 bg-rose-950/60 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={
                currentUser?.avatar ||
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
              }
              alt={currentUser?.nama}
              className="w-10 h-10 rounded-xl object-cover border-2 border-rose-500/50 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{currentUser?.nama}</p>
              <span className="inline-block px-2 py-0.5 text-[10px] rounded-md bg-rose-900 text-rose-200 font-medium">
                {currentRole?.nama_role || 'User'}
              </span>
            </div>
          </div>

          <button
            onClick={handleLogoutClick}
            title="Keluar dari Aplikasi"
            className="p-2 rounded-xl text-rose-300 hover:text-rose-100 hover:bg-rose-900/50 transition-colors cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </aside>
    </>
  );
};
