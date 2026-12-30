/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Menu as MenuIcon,
  CalendarHeart,
  ChevronDown,
  User as UserIcon,
  Lock,
  LogOut,
  Shield,
  Layers,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useEventStore } from '../../store/useEventStore';
import { ROLE_SUPER_ADMIN_ID } from '../../data/initialData';
import { alertConfirmLogout } from '../../services/sweetalert';

interface HeaderProps {
  onOpenSidebar: () => void;
  onNavigate: (path: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenSidebar, onNavigate }) => {
  const { currentUser, currentRole, logout } = useAuthStore();
  const { events, activeEventId, setActiveEventId, getActiveEvent, settingEventUsers } = useEventStore();

  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isEventSelectorOpen, setIsEventSelectorOpen] = useState(false);

  const isSuperAdmin =
    currentUser?.role_id === ROLE_SUPER_ADMIN_ID ||
    currentRole?.id === ROLE_SUPER_ADMIN_ID ||
    currentRole?.nama_role.toLowerCase().includes('super admin');

  // Filter events accessible by current user
  // Customer & Petugas ONLY get events assigned to their user ID
  const accessibleEvents = isSuperAdmin
    ? events.filter((e) => e.is_active !== false)
    : events.filter((ev) => {
        if (ev.is_active === false) return false;
        const assigned = settingEventUsers.some(
          (s) => s.event_id === ev.id && s.user_id === currentUser?.id
        );
        return assigned;
      });

  // Automatically enforce active event to user's assigned event if not Super Admin
  useEffect(() => {
    if (!isSuperAdmin && accessibleEvents.length > 0) {
      const isAssigned = accessibleEvents.some((ev) => ev.id === activeEventId);
      if (!isAssigned) {
        setActiveEventId(accessibleEvents[0].id);
      }
    }
  }, [isSuperAdmin, accessibleEvents, activeEventId, setActiveEventId]);

  const activeEvent = getActiveEvent();

  const handleLogoutClick = async () => {
    setIsProfileMenuOpen(false);
    const confirmed = await alertConfirmLogout();
    if (confirmed) {
      logout();
    }
  };

  const canSwitchEvents = isSuperAdmin && accessibleEvents.length > 1;

  return (
    <header className="sticky top-0 z-30 h-20 bg-white/95 backdrop-blur-md border-b border-stone-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between shadow-xs">
      {/* Left: Mobile Toggle & Event Indicator */}
      <div className="flex items-center gap-3 sm:gap-4">
        <button
          onClick={onOpenSidebar}
          className="p-2.5 rounded-xl text-stone-600 hover:text-stone-900 hover:bg-stone-100 lg:hidden border border-stone-200"
          aria-label="Buka menu navigasi"
        >
          <MenuIcon className="w-5 h-5" />
        </button>

        {/* Event Display: Dropdown for Super Admin with multiple events, or static badge for Customer/Petugas */}
        <div className="relative">
          {canSwitchEvents ? (
            <button
              onClick={() => setIsEventSelectorOpen(!isEventSelectorOpen)}
              className="flex items-center gap-2.5 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-rose-50/70 border border-rose-200/90 text-stone-800 hover:bg-rose-100/60 transition-colors text-left"
            >
              <div className="w-8 h-8 rounded-lg bg-rose-900 text-white flex items-center justify-center shrink-0">
                <CalendarHeart className="w-4 h-4" />
              </div>
              <div className="max-w-[140px] sm:max-w-xs truncate">
                <div className="text-[10px] font-semibold tracking-wider uppercase text-rose-800">
                  Pernikahan Aktif (Super Admin)
                </div>
                <div className="text-sm font-bold text-stone-900 truncate">
                  {activeEvent ? activeEvent.nama_event : 'Pilih Acara'}
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-stone-400 shrink-0 ml-1" />
            </button>
          ) : (
            <div className="flex items-center gap-2.5 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-rose-50/70 border border-rose-200/80 text-stone-800 text-left">
              <div className="w-8 h-8 rounded-lg bg-rose-900 text-white flex items-center justify-center shrink-0">
                <CalendarHeart className="w-4 h-4" />
              </div>
              <div className="max-w-[140px] sm:max-w-xs truncate">
                <div className="text-[10px] font-semibold tracking-wider uppercase text-rose-800">
                  Pernikahan Anda
                </div>
                <div className="text-sm font-bold text-stone-900 truncate">
                  {activeEvent ? activeEvent.nama_event : 'Acara Pernikahan'}
                </div>
              </div>
            </div>
          )}

          {/* Event Dropdown Menu (Super Admin only) */}
          {canSwitchEvents && isEventSelectorOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setIsEventSelectorOpen(false)}
              />
              <div className="absolute left-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white shadow-xl border border-stone-200 py-2 z-40 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-4 py-2 border-b border-stone-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
                    Ganti Acara Pernikahan
                  </span>
                  <span className="text-[10px] bg-rose-100 text-rose-900 px-2 py-0.5 rounded-md font-medium">
                    {accessibleEvents.length} Acara
                  </span>
                </div>
                <div className="max-h-64 overflow-y-auto p-1.5 space-y-1">
                  {accessibleEvents.map((ev) => (
                    <button
                      key={ev.id}
                      onClick={() => {
                        setActiveEventId(ev.id);
                        setIsEventSelectorOpen(false);
                      }}
                      className={`w-full text-left p-2.5 rounded-xl transition-all flex items-start gap-2.5 ${
                        ev.id === activeEventId
                          ? 'bg-rose-900 text-white font-medium shadow-sm'
                          : 'hover:bg-rose-50 text-stone-700'
                      }`}
                    >
                      <Layers
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          ev.id === activeEventId ? 'text-rose-200' : 'text-stone-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate leading-snug">{ev.nama_event}</p>
                        <p
                          className={`text-xs truncate ${
                            ev.id === activeEventId ? 'text-rose-200' : 'text-stone-500'
                          }`}
                        >
                          {ev.tanggal} • {ev.lokasi}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right: User Profile */}
      <div className="flex items-center gap-3">
        {/* User Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
            className="flex items-center gap-2.5 p-1.5 pr-3 rounded-xl hover:bg-stone-100 border border-stone-200 transition-colors"
          >
            <img
              src={
                currentUser?.avatar ||
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
              }
              alt={currentUser?.nama}
              className="w-8 h-8 rounded-lg object-cover border border-rose-300"
            />
            <div className="hidden md:block text-left">
              <p className="text-xs font-bold text-stone-900 leading-none">
                {currentUser?.nama.split(' ')[0]}
              </p>
              <span className="text-[10px] text-rose-800 font-semibold uppercase">
                {currentRole?.nama_role}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
          </button>

          {isProfileMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setIsProfileMenuOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white shadow-xl border border-stone-200 py-2 z-40 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-4 py-3 border-b border-stone-100">
                  <p className="text-sm font-bold text-stone-900">{currentUser?.nama}</p>
                  <p className="text-xs text-stone-500 truncate">{currentUser?.email}</p>
                  <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-900 text-[10px] font-semibold">
                    <Shield className="w-3 h-3 text-rose-700" />
                    <span>{currentRole?.nama_role}</span>
                  </div>
                </div>

                <div className="p-1 space-y-0.5">
                  <button
                    onClick={() => {
                      onNavigate('/profil');
                      setIsProfileMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-stone-700 hover:bg-rose-50 hover:text-rose-950 rounded-xl"
                  >
                    <UserIcon className="w-4 h-4 text-stone-400" />
                    <span>Profil Saya</span>
                  </button>
                  <button
                    onClick={() => {
                      onNavigate('/ubah-password');
                      setIsProfileMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-stone-700 hover:bg-rose-50 hover:text-rose-950 rounded-xl"
                  >
                    <Lock className="w-4 h-4 text-stone-400" />
                    <span>Ubah Password</span>
                  </button>
                </div>

                <div className="pt-1 mt-1 border-t border-stone-100 p-1">
                  <button
                    onClick={handleLogoutClick}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-rose-700 hover:bg-rose-50 rounded-xl font-medium cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-rose-700" />
                    <span>Keluar (Logout)</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
