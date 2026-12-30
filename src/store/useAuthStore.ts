/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, Role } from '../types';
import {
  ROLE_SUPER_ADMIN_ID,
  initialUsers,
  initialRoles,
  initialPermissions,
} from '../data/initialData';
import { logActivity, registerActivityLoggerStore } from '../services/activityLogger';
import { hashPassword, verifyPassword } from '../services/passwordService';
import {
  isConfiguredAppsScriptUrl,
  verifyLoginWithAppsScript,
} from '../services/appsScriptService';

const ROOT_SUPER_ADMIN_USER: User = initialUsers[0];
const ROOT_SUPER_ADMIN_ROLE: Role = initialRoles[0];
const DEFAULT_SUPER_ADMIN_PERMISSIONS: string[] = initialPermissions.map((p) => p.nama_permission);

const isSuperAdminRole = (role: Role): boolean =>
  role.id === ROLE_SUPER_ADMIN_ID || role.nama_role.toLowerCase().includes('super admin');

const stripPassword = (user: User): User => {
  const { password: _password, ...safeUser } = user;
  return safeUser;
};

const readMasterStorage = () => {
  let users: User[] = [];
  let roles: Role[] = [];
  let rolePermissions: { role_id: string; permission_id: string }[] = [];
  let permissions: { id: string; nama_permission: string }[] = [];

  try {
    const stored = localStorage.getItem('wedding_master_storage');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed?.state?.users) users = parsed.state.users;
      if (parsed?.state?.roles) roles = parsed.state.roles;
      if (parsed?.state?.rolePermissions) rolePermissions = parsed.state.rolePermissions;
      if (parsed?.state?.permissions) permissions = parsed.state.permissions;
    }
  } catch {
    // ignore storage parse failure
  }

  return { users, roles, rolePermissions, permissions };
};

const readAppsScriptConfig = (): { scriptUrl: string; spreadsheetId: string } => {
  try {
    const stored = localStorage.getItem('wedding_apps_script_storage');
    if (stored) {
      const parsed = JSON.parse(stored);
      const cfg = parsed?.state?.config;
      if (cfg) {
        return {
          scriptUrl: String(cfg.script_url || ''),
          spreadsheetId: String(cfg.spreadsheet_id || ''),
        };
      }
    }
  } catch {
    // ignore storage parse failure
  }
  return { scriptUrl: '', spreadsheetId: '' };
};

const updateUserPasswordInMasterStorage = (userId: string, hashedPassword: string) => {
  try {
    const stored = localStorage.getItem('wedding_master_storage');
    if (!stored) return;
    const parsed = JSON.parse(stored);
    if (parsed?.state?.users && Array.isArray(parsed.state.users)) {
      const now = new Date().toISOString();
      parsed.state.users = parsed.state.users.map((u: User) =>
        u.id === userId ? { ...u, password: hashedPassword, updated_at: now } : u
      );
      localStorage.setItem('wedding_master_storage', JSON.stringify(parsed));
    }
  } catch {
    // ignore storage write failure
  }
};

const resolveRolePermissions = (
  role: Role,
  rolePermissions: { role_id: string; permission_id: string }[],
  permissions: { id: string; nama_permission: string }[]
): string[] => {
  if (isSuperAdminRole(role)) {
    return DEFAULT_SUPER_ADMIN_PERMISSIONS;
  }
  const userPermIds = rolePermissions
    .filter((rp) => rp.role_id === role.id)
    .map((rp) => rp.permission_id);
  return permissions
    .filter((p) => userPermIds.includes(p.id))
    .map((p) => p.nama_permission);
};

interface AuthState {
  currentUser: User | null;
  currentRole: Role | null;
  userPermissions: string[];
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<{ success: boolean; message: string }>;
  logout: () => void;
  updateProfile: (data: Partial<User>) => void;
  changePassword: (
    oldPassword: string,
    newPassword: string
  ) => Promise<{ success: boolean; message: string }>;
  hasPermission: (permissionCode: string) => boolean;
  switchRoleForTesting: (roleId: string) => void;
  refreshPermissions: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => {
      registerActivityLoggerStore(() => ({
        currentUser: get().currentUser,
        currentRole: get().currentRole,
        addActivityLog: (log) => {
          const event = new CustomEvent('app_activity_log', { detail: log });
          window.dispatchEvent(event);
        },
      }));

      return {
        // Default awal wajib halaman login (belum terautentikasi)
        currentUser: null,
        currentRole: null,
        userPermissions: [],
        isAuthenticated: false,

        login: async (username: string, password: string) => {
          const trimmedUsername = username.trim().toLowerCase();

          // 1. Jika Web App URL Apps Script asli sudah dikonfigurasi, verifikasi ke Spreadsheet dulu
          const { scriptUrl, spreadsheetId } = readAppsScriptConfig();
          const hasCustomScriptUrl = isConfiguredAppsScriptUrl(scriptUrl);

          if (hasCustomScriptUrl) {
            const remote = await verifyLoginWithAppsScript(
              scriptUrl,
              trimmedUsername,
              password,
              spreadsheetId
            );

            if (remote.reachable) {
              if (!remote.success || !remote.user) {
                return {
                  success: false,
                  message:
                    remote.message ||
                    'Username atau kata sandi yang Anda masukkan salah. Silakan periksa kembali.',
                };
              }

              const safeUser = stripPassword(remote.user);
              const role = remote.role || ROOT_SUPER_ADMIN_ROLE;
              const allowedCodes =
                remote.permissions && remote.permissions.length > 0
                  ? remote.permissions
                  : resolveRolePermissions(role, [], []);

              set({
                currentUser: safeUser,
                currentRole: role,
                userPermissions: allowedCodes,
                isAuthenticated: true,
              });

              logActivity(
                'Authentication',
                'LOGIN_SUCCESS',
                `User ${safeUser.nama} berhasil masuk via Google Apps Script.`
              );
              return { success: true, message: `Selamat datang kembali, ${safeUser.nama}!` };
            }
          }

          // 2. Verifikasi terhadap daftar user ber-hash di master storage (hasil sinkronisasi Sheet / seed awal)
          const {
            users: dynamicUsers,
            roles: dynamicRoles,
            rolePermissions: dynamicRolePerms,
            permissions: dynamicPerms,
          } = readMasterStorage();

          const candidateUsers =
            dynamicUsers.length > 0 ? dynamicUsers : [ROOT_SUPER_ADMIN_USER];

          let matchedUser = candidateUsers.find(
            (u) =>
              u.username.toLowerCase() === trimmedUsername ||
              u.email.toLowerCase() === trimmedUsername
          );

          // Pastikan root super admin seed tetap dikenali bila master storage belum memuatnya
          if (
            !matchedUser &&
            (trimmedUsername === ROOT_SUPER_ADMIN_USER.username.toLowerCase() ||
              trimmedUsername === ROOT_SUPER_ADMIN_USER.email.toLowerCase())
          ) {
            matchedUser = ROOT_SUPER_ADMIN_USER;
          }

          if (!matchedUser) {
            return {
              success: false,
              message: 'Username atau kata sandi yang Anda masukkan salah. Silakan periksa kembali.',
            };
          }

          const isPasswordValid = await verifyPassword(password, matchedUser.password);
          if (!isPasswordValid) {
            return {
              success: false,
              message: 'Username atau kata sandi yang Anda masukkan salah. Silakan periksa kembali.',
            };
          }

          if (!matchedUser.is_active) {
            return {
              success: false,
              message: 'Akun Anda dinonaktifkan oleh Administrator. Hubungi Super Admin.',
            };
          }

          const role =
            dynamicRoles.find((r) => r.id === matchedUser!.role_id) || ROOT_SUPER_ADMIN_ROLE;
          const allowedCodes = resolveRolePermissions(role, dynamicRolePerms, dynamicPerms);
          const safeUser = stripPassword(matchedUser);

          set({
            currentUser: safeUser,
            currentRole: role,
            userPermissions: allowedCodes,
            isAuthenticated: true,
          });

          logActivity('Authentication', 'LOGIN_SUCCESS', `User ${safeUser.nama} berhasil masuk.`);
          return { success: true, message: `Selamat datang kembali, ${safeUser.nama}!` };
        },

        logout: () => {
          const user = get().currentUser;
          if (user) {
            logActivity('Authentication', 'LOGOUT', `User ${user.nama} telah keluar.`);
          }
          set({
            currentUser: null,
            currentRole: null,
            userPermissions: [],
            isAuthenticated: false,
          });
        },

        updateProfile: (data: Partial<User>) => {
          const user = get().currentUser;
          if (!user) return;
          const { password: _ignored, ...safeData } = data;
          const updated = { ...user, ...safeData, updated_at: new Date().toISOString() };
          set({ currentUser: updated });
          logActivity('Profil Saya', 'UPDATE_PROFILE', 'Memperbarui informasi profil pengguna');
        },

        changePassword: async (oldPassword: string, newPassword: string) => {
          const user = get().currentUser;
          if (!user) return { success: false, message: 'Tidak ada sesi aktif.' };

          const { users } = readMasterStorage();
          const storedUser = users.find((u) => u.id === user.id);
          const currentHash =
            storedUser?.password ||
            (user.username.toLowerCase() === 'admin' ? ROOT_SUPER_ADMIN_USER.password : undefined);

          if (currentHash) {
            const validOld = await verifyPassword(oldPassword, currentHash);
            if (!validOld) {
              return { success: false, message: 'Kata sandi lama tidak cocok.' };
            }
          }

          if (newPassword.length < 6) {
            return { success: false, message: 'Kata sandi baru minimal 6 karakter.' };
          }

          const newHashedPassword = await hashPassword(newPassword);
          updateUserPasswordInMasterStorage(user.id, newHashedPassword);

          // Update zustand master store in memory as well if available
          window.dispatchEvent(
            new CustomEvent('app_user_password_updated', {
              detail: { userId: user.id, hashedPassword: newHashedPassword },
            })
          );

          set({
            currentUser: { ...user, updated_at: new Date().toISOString() },
          });
          logActivity('Ubah Password', 'CHANGE_PASSWORD', 'Kata sandi akun berhasil diganti (terenkripsi hash SHA-256).');

          return {
            success: true,
            message: 'Kata sandi berhasil diperbarui dan disimpan dalam bentuk hash SHA-256!',
          };
        },

        hasPermission: (permissionCode: string) => {
          const { currentRole, userPermissions } = get();
          if (!currentRole) return false;
          if (isSuperAdminRole(currentRole)) {
            return true;
          }
          return userPermissions.includes(permissionCode);
        },

        switchRoleForTesting: (roleId: string) => {
          const { roles, rolePermissions, permissions } = readMasterStorage();
          const roleList = roles.length > 0 ? roles : [ROOT_SUPER_ADMIN_ROLE];
          const role = roleList.find((r) => r.id === roleId);
          if (!role) return;

          const allowedCodes = resolveRolePermissions(role, rolePermissions, permissions);
          const currUser = get().currentUser;
          if (currUser) {
            set({
              currentUser: { ...currUser, role_id: role.id },
              currentRole: role,
              userPermissions: allowedCodes,
            });
            logActivity('RBAC', 'SWITCH_ROLE_PREVIEW', `Beralih peran tampilan ke ${role.nama_role}`);
          }
        },

        refreshPermissions: () => {
          const role = get().currentRole;
          if (!role) return;
          const { rolePermissions, permissions } = readMasterStorage();
          const codes = resolveRolePermissions(role, rolePermissions, permissions);
          set({ userPermissions: codes });
        },
      };
    },
    {
      name: 'wedding_auth_storage',
      version: 2,
      migrate: (persistedState: unknown, version: number) => {
        // Sesi lama versi < 2 otomatis masuk tanpa login; paksa mulai dari halaman login
        if (version < 2) {
          return {
            currentUser: null,
            currentRole: null,
            userPermissions: [],
            isAuthenticated: false,
          };
        }
        return persistedState as AuthState;
      },
    }
  )
);
