/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';
import {
  Role,
  Permission,
  RolePermission,
  MenuItem,
  User,
  Kategori,
  Cabang,
  LandingPageKategori,
  LandingPageTema,
  ActivityLog,
} from '../types';
import {
  initialRoles,
  initialPermissions,
  initialRolePermissions,
  initialMenuItems,
  initialUsers,
  initialKategori,
  initialCabang,
  initialLpKategori,
  initialLpTema,
  initialActivityLogs,
  ROLE_SUPER_ADMIN_ID,
  SEED_ADMIN_PASSWORD_HASH,
} from '../data/initialData';
import { isHashedPassword } from '../services/passwordService';
import { logActivity } from '../services/activityLogger';
import {
  fetchMasterDataFromAppsScript,
  isConfiguredAppsScriptUrl,
  pushMasterDataToAppsScript,
} from '../services/appsScriptService';
import { alertLoading, closeAlert, alertSuccess, alertError } from '../services/sweetalert';
import { useAppsScriptStore } from './useAppsScriptStore';
import {
  executeDbTransaction,
  executeAsyncDbTransaction,
  generateIdempotencyKey,
} from '../services/security';

interface MasterState {
  roles: Role[];
  permissions: Permission[];
  rolePermissions: RolePermission[];
  menuItems: MenuItem[];
  users: User[];
  kategori: Kategori[];
  cabang: Cabang[];
  lpKategori: LandingPageKategori[];
  lpTema: LandingPageTema[];
  activityLogs: ActivityLog[];

  // Google Apps Script & Google Spreadsheet Master Sync
  isSyncingSpreadsheet: boolean;
  lastMasterSync: string | null;
  masterSyncStatus: 'IDLE' | 'SUCCESS' | 'ERROR';
  masterSyncMessage: string;
  fetchFromSpreadsheet: () => Promise<boolean>;
  syncToSpreadsheet: () => Promise<boolean>;
  setMasterDataFromSpreadsheet: (data: {
    roles?: Role[];
    permissions?: Permission[];
    rolePermissions?: RolePermission[];
    menuItems?: MenuItem[];
    users?: User[];
  }) => void;

  // Role CRUD
  addRole: (nama_role: string, deskripsi?: string, idempotencyToken?: string) => Role;
  updateRole: (id: string, nama_role: string, deskripsi?: string) => void;
  deleteRole: (id: string) => boolean;

  // Permission CRUD
  addPermission: (nama_permission: string, modul: string, deskripsi?: string, idempotencyToken?: string) => Permission;
  updatePermission: (id: string, nama_permission: string, modul: string, deskripsi?: string) => void;
  deletePermission: (id: string) => void;

  // Role Permissions
  setRolePermissions: (roleId: string, permissionIds: string[]) => void;
  toggleRolePermission: (roleId: string, permissionId: string) => void;

  // Dynamic Menus CRUD
  addMenuItem: (menu: Omit<MenuItem, 'id' | 'created_at' | 'updated_at'>, idempotencyToken?: string) => MenuItem;
  updateMenuItem: (id: string, menu: Partial<MenuItem>) => void;
  deleteMenuItem: (id: string) => void;

  // Users CRUD
  addUser: (user: Omit<User, 'id' | 'created_at' | 'updated_at'>, idempotencyToken?: string) => User;
  updateUser: (id: string, user: Partial<User>) => void;
  deleteUser: (id: string) => boolean;
  toggleUserStatus: (id: string) => void;

  // Kategori CRUD
  addKategori: (nama_kategori: string, idempotencyToken?: string) => Kategori;
  updateKategori: (id: string, nama_kategori: string, is_active: boolean) => void;
  deleteKategori: (id: string) => void;

  // Cabang CRUD
  addCabang: (nama: string, kota: string, alamat: string, status?: 'AKTIF' | 'NONAKTIF', idempotencyToken?: string) => Cabang;
  updateCabang: (id: string, cabang: Partial<Cabang>) => void;
  deleteCabang: (id: string) => void;

  // Landing Page Kategori CRUD
  addLpKategori: (nama_kategori: string, slug: string, idempotencyToken?: string) => LandingPageKategori;
  updateLpKategori: (id: string, nama_kategori: string, slug: string, is_active: boolean) => void;
  deleteLpKategori: (id: string) => void;

  // Landing Page Tema CRUD
  addLpTema: (tema: Omit<LandingPageTema, 'id' | 'created_at' | 'updated_at'>, idempotencyToken?: string) => LandingPageTema;
  updateLpTema: (id: string, tema: Partial<LandingPageTema>) => void;
  deleteLpTema: (id: string) => void;

  // Activity Logs
  addActivityLog: (log: ActivityLog) => void;
  clearActivityLogs: () => void;
}

export const useMasterStore = create<MasterState>()(
  persist(
    (set, get) => {
      // Listen to system activity log & password update events
      if (typeof window !== 'undefined') {
        window.addEventListener('app_activity_log', (e: Event) => {
          const custom = e as CustomEvent<ActivityLog>;
          if (custom.detail) {
            get().addActivityLog(custom.detail);
          }
        });
        window.addEventListener('app_user_password_updated', (e: Event) => {
          const custom = e as CustomEvent<{ userId: string; hashedPassword: string }>;
          if (custom.detail?.userId && custom.detail?.hashedPassword) {
            get().updateUser(custom.detail.userId, { password: custom.detail.hashedPassword });
          }
        });
      }

      let autoSyncTimer: ReturnType<typeof setTimeout> | null = null;
      const scheduleAutoSync = () => {
        const appsScriptConfig = useAppsScriptStore.getState().config;
        if (!isConfiguredAppsScriptUrl(appsScriptConfig.script_url)) return;

        if (autoSyncTimer) {
          clearTimeout(autoSyncTimer);
        }

        autoSyncTimer = setTimeout(async () => {
          const cfg = useAppsScriptStore.getState().config;
          if (!isConfiguredAppsScriptUrl(cfg.script_url)) return;
          const { roles, permissions, rolePermissions, menuItems, users } = get();
          set({
            isSyncingSpreadsheet: true,
            masterSyncMessage: 'Menyimpan perubahan terbaru ke Google Spreadsheet...',
          });

          const result = await pushMasterDataToAppsScript(cfg.script_url, {
            action: 'save_master_data',
            roles,
            permissions,
            rolePermissions,
            menuItems,
            users,
            synced_by: 'Auto Sync',
            spreadsheet_id: cfg.spreadsheet_id,
            timestamp: new Date().toISOString(),
          });

          if (result.success) {
            set({
              isSyncingSpreadsheet: false,
              masterSyncStatus: 'SUCCESS',
              masterSyncMessage: result.message,
              lastMasterSync: new Date().toISOString(),
            });
          } else {
            set({
              isSyncingSpreadsheet: false,
              masterSyncStatus: 'ERROR',
              masterSyncMessage: result.message,
            });
          }
        }, 250);
      };

      return {
        roles: initialRoles,
        permissions: initialPermissions,
        rolePermissions: initialRolePermissions,
        menuItems: initialMenuItems,
        users: initialUsers,
        kategori: initialKategori,
        cabang: initialCabang,
        lpKategori: initialLpKategori,
        lpTema: initialLpTema,
        activityLogs: initialActivityLogs,

        // Google Apps Script & Google Spreadsheet Master Sync state
        isSyncingSpreadsheet: false,
        lastMasterSync: null,
        masterSyncStatus: 'IDLE',
        masterSyncMessage: 'Siap terhubung dengan Google Apps Script & Spreadsheet',

        // Role CRUD
        addRole: (nama_role, deskripsi, idempotencyToken) => {
          const prevRoles = get().roles;
          const tx = executeDbTransaction(
            'addRole',
            () => {
              const now = new Date().toISOString();
              const newRole: Role = {
                id: uuidv4(),
                nama_role,
                deskripsi,
                is_system: false,
                is_active: true,
                created_at: now,
                updated_at: now,
              };
              set((state) => ({ roles: [...state.roles, newRole] }));
              logActivity('Manajemen Role', 'CREATE_ROLE', `Menambahkan role baru: ${nama_role}`);
              scheduleAutoSync();
              return newRole;
            },
            {
              idempotencyKey: idempotencyToken,
              onRollback: () => set({ roles: prevRoles }),
            }
          );
          if (!tx.success || !tx.data) {
            throw new Error(tx.error || 'Gagal menambahkan role');
          }
          return tx.data;
        },

        updateRole: (id, nama_role, deskripsi) => {
          const prevRoles = get().roles;
          executeDbTransaction(
            'updateRole',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                roles: state.roles.map((r) =>
                  r.id === id ? { ...r, nama_role, deskripsi, updated_at: now } : r
                ),
              }));
              logActivity('Manajemen Role', 'UPDATE_ROLE', `Mengubah data role id: ${id}`);
              scheduleAutoSync();
            },
            {
              onRollback: () => set({ roles: prevRoles }),
            }
          );
        },

        // Soft delete: is_active set to false
        deleteRole: (id) => {
          const prevRoles = get().roles;
          const role = prevRoles.find((r) => r.id === id);
          if (role?.is_system || id === ROLE_SUPER_ADMIN_ID) {
            return false;
          }
          const tx = executeDbTransaction(
            'deleteRole',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                roles: state.roles.map((r) => (r.id === id ? { ...r, is_active: false, updated_at: now } : r)),
              }));
              logActivity('Manajemen Role', 'DELETE_ROLE', `Menonaktifkan (soft delete) role: ${role?.nama_role || id}`);
              scheduleAutoSync();
              return true;
            },
            {
              onRollback: () => set({ roles: prevRoles }),
            }
          );
          return tx.data ?? false;
        },

        // Permission CRUD
        addPermission: (nama_permission, modul, deskripsi, idempotencyToken) => {
          const prevPerms = get().permissions;
          const tx = executeDbTransaction(
            'addPermission',
            () => {
              const now = new Date().toISOString();
              const newPerm: Permission = {
                id: uuidv4(),
                nama_permission,
                modul,
                deskripsi,
                is_active: true,
                created_at: now,
                updated_at: now,
              };
              set((state) => ({ permissions: [...state.permissions, newPerm] }));
              logActivity('Manajemen Permission', 'CREATE_PERMISSION', `Menambahkan permission: ${nama_permission}`);
              scheduleAutoSync();
              return newPerm;
            },
            {
              idempotencyKey: idempotencyToken,
              onRollback: () => set({ permissions: prevPerms }),
            }
          );
          if (!tx.success || !tx.data) {
            throw new Error(tx.error || 'Gagal menambahkan permission');
          }
          return tx.data;
        },

        updatePermission: (id, nama_permission, modul, deskripsi) => {
          const prevPerms = get().permissions;
          executeDbTransaction(
            'updatePermission',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                permissions: state.permissions.map((p) =>
                  p.id === id ? { ...p, nama_permission, modul, deskripsi, updated_at: now } : p
                ),
              }));
              logActivity('Manajemen Permission', 'UPDATE_PERMISSION', `Mengubah permission id: ${id}`);
              scheduleAutoSync();
            },
            {
              onRollback: () => set({ permissions: prevPerms }),
            }
          );
        },

        // Soft delete: is_active set to false
        deletePermission: (id) => {
          const prevPerms = get().permissions;
          executeDbTransaction(
            'deletePermission',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                permissions: state.permissions.map((p) =>
                  p.id === id ? { ...p, is_active: false, updated_at: now } : p
                ),
              }));
              logActivity('Manajemen Permission', 'DELETE_PERMISSION', `Menonaktifkan (soft delete) permission id: ${id}`);
              scheduleAutoSync();
            },
            {
              onRollback: () => set({ permissions: prevPerms }),
            }
          );
        },

        // Role Permissions
        setRolePermissions: (roleId, permissionIds) => {
          const prevRolePerms = get().rolePermissions;
          executeDbTransaction(
            'setRolePermissions',
            () => {
              const newMappings: RolePermission[] = permissionIds.map((pid) => ({
                id: uuidv4(),
                role_id: roleId,
                permission_id: pid,
              }));

              set((state) => ({
                rolePermissions: [
                  ...state.rolePermissions.filter((rp) => rp.role_id !== roleId),
                  ...newMappings,
                ],
              }));
              logActivity('Manajemen Role', 'UPDATE_ROLE_PERMISSIONS', `Memperbarui daftar permission untuk role id: ${roleId}`);
              scheduleAutoSync();
            },
            {
              onRollback: () => set({ rolePermissions: prevRolePerms }),
            }
          );
        },

        toggleRolePermission: (roleId, permissionId) => {
          const current = get().rolePermissions;
          executeDbTransaction(
            'toggleRolePermission',
            () => {
              const exists = current.find(
                (rp) => rp.role_id === roleId && rp.permission_id === permissionId
              );

              if (exists) {
                set((state) => ({
                  rolePermissions: state.rolePermissions.filter((rp) => rp.id !== exists.id),
                }));
              } else {
                const newRelation: RolePermission = {
                  id: uuidv4(),
                  role_id: roleId,
                  permission_id: permissionId,
                };
                set((state) => ({
                  rolePermissions: [...state.rolePermissions, newRelation],
                }));
              }
              scheduleAutoSync();
            },
            {
              onRollback: () => set({ rolePermissions: current }),
            }
          );
        },

        // Dynamic Menus
        addMenuItem: (menu, idempotencyToken) => {
          const prevMenus = get().menuItems;
          const tx = executeDbTransaction(
            'addMenuItem',
            () => {
              const now = new Date().toISOString();
              const newItem: MenuItem = {
                ...menu,
                id: uuidv4(),
                created_at: now,
                updated_at: now,
              };
              set((state) => ({
                menuItems: [...state.menuItems, newItem].sort((a, b) => a.urutan - b.urutan),
              }));
              logActivity('Menu Dinamis', 'CREATE_MENU', `Menambahkan menu: ${menu.nama_menu}`);
              scheduleAutoSync();
              return newItem;
            },
            {
              idempotencyKey: idempotencyToken,
              onRollback: () => set({ menuItems: prevMenus }),
            }
          );
          if (!tx.success || !tx.data) {
            throw new Error(tx.error || 'Gagal menambahkan menu');
          }
          return tx.data;
        },

        updateMenuItem: (id, updatedFields) => {
          const prevMenus = get().menuItems;
          executeDbTransaction(
            'updateMenuItem',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                menuItems: state.menuItems
                  .map((m) => (m.id === id ? { ...m, ...updatedFields, updated_at: now } : m))
                  .sort((a, b) => a.urutan - b.urutan),
              }));
              logActivity('Menu Dinamis', 'UPDATE_MENU', `Memperbarui menu id: ${id}`);
              scheduleAutoSync();
            },
            {
              onRollback: () => set({ menuItems: prevMenus }),
            }
          );
        },

        // Soft delete menu: is_active set to false
        deleteMenuItem: (id) => {
          const prevMenus = get().menuItems;
          const item = prevMenus.find((m) => m.id === id);
          executeDbTransaction(
            'deleteMenuItem',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                menuItems: state.menuItems.map((m) =>
                  m.id === id ? { ...m, is_active: false, updated_at: now } : m
                ),
              }));
              logActivity('Menu Dinamis', 'DELETE_MENU', `Menonaktifkan (soft delete) menu: ${item?.nama_menu || id}`);
              scheduleAutoSync();
            },
            {
              onRollback: () => set({ menuItems: prevMenus }),
            }
          );
        },

        // Users CRUD
        addUser: (userData, idempotencyToken) => {
          const prevUsers = get().users;
          const tx = executeDbTransaction(
            'addUser',
            () => {
              const now = new Date().toISOString();
              const newUser: User = {
                ...userData,
                id: uuidv4(),
                is_active: true,
                created_at: now,
                updated_at: now,
              };
              set((state) => ({ users: [newUser, ...state.users] }));
              logActivity('Manajemen User', 'CREATE_USER', `Mendaftarkan pengguna baru: ${userData.nama} (@${userData.username})`);
              scheduleAutoSync();
              return newUser;
            },
            {
              idempotencyKey: idempotencyToken,
              onRollback: () => set({ users: prevUsers }),
            }
          );
          if (!tx.success || !tx.data) {
            throw new Error(tx.error || 'Gagal menambahkan user');
          }
          return tx.data;
        },

        updateUser: (id, userData) => {
          const prevUsers = get().users;
          executeDbTransaction(
            'updateUser',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                users: state.users.map((u) => (u.id === id ? { ...u, ...userData, updated_at: now } : u)),
              }));
              logActivity('Manajemen User', 'UPDATE_USER', `Memperbarui data user: ${id}`);
              scheduleAutoSync();
            },
            {
              onRollback: () => set({ users: prevUsers }),
            }
          );
        },

        // Soft delete user: is_active set to false
        deleteUser: (id) => {
          const prevUsers = get().users;
          const u = prevUsers.find((user) => user.id === id);
          if (u?.username === 'admin') return false;
          const tx = executeDbTransaction(
            'deleteUser',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                users: state.users.map((user) =>
                  user.id === id ? { ...user, is_active: false, updated_at: now } : user
                ),
              }));
              logActivity('Manajemen User', 'DELETE_USER', `Menonaktifkan (soft delete) user: ${u?.nama || id}`);
              scheduleAutoSync();
              return true;
            },
            {
              onRollback: () => set({ users: prevUsers }),
            }
          );
          return tx.data ?? false;
        },

        toggleUserStatus: (id) => {
          const prevUsers = get().users;
          executeDbTransaction(
            'toggleUserStatus',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                users: state.users.map((u) => (u.id === id ? { ...u, is_active: !u.is_active, updated_at: now } : u)),
              }));
              logActivity('Manajemen User', 'TOGGLE_USER_STATUS', `Mengubah status aktif user id: ${id}`);
              scheduleAutoSync();
            },
            {
              onRollback: () => set({ users: prevUsers }),
            }
          );
        },

        // Kategori CRUD
        addKategori: (nama_kategori, idempotencyToken) => {
          const prevKat = get().kategori;
          const tx = executeDbTransaction(
            'addKategori',
            () => {
              const now = new Date().toISOString();
              const newKategori: Kategori = {
                id: uuidv4(),
                nama_kategori,
                is_active: true,
                created_at: now,
                updated_at: now,
              };
              set((state) => ({ kategori: [...state.kategori, newKategori] }));
              logActivity('Kategori Tamu', 'CREATE_KATEGORI', `Membuat kategori tamu: ${nama_kategori}`);
              return newKategori;
            },
            {
              idempotencyKey: idempotencyToken,
              onRollback: () => set({ kategori: prevKat }),
            }
          );
          if (!tx.success || !tx.data) {
            throw new Error(tx.error || 'Gagal menambahkan kategori');
          }
          return tx.data;
        },

        updateKategori: (id, nama_kategori, is_active) => {
          const prevKat = get().kategori;
          executeDbTransaction(
            'updateKategori',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                kategori: state.kategori.map((k) =>
                  k.id === id ? { ...k, nama_kategori, is_active, updated_at: now } : k
                ),
              }));
              logActivity('Kategori Tamu', 'UPDATE_KATEGORI', `Mengubah kategori tamu id: ${id}`);
            },
            {
              onRollback: () => set({ kategori: prevKat }),
            }
          );
        },

        // Soft delete kategori
        deleteKategori: (id) => {
          const prevKat = get().kategori;
          const k = prevKat.find((item) => item.id === id);
          executeDbTransaction(
            'deleteKategori',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                kategori: state.kategori.map((item) =>
                  item.id === id ? { ...item, is_active: false, updated_at: now } : item
                ),
              }));
              logActivity('Kategori Tamu', 'DELETE_KATEGORI', `Menonaktifkan (soft delete) kategori: ${k?.nama_kategori || id}`);
            },
            {
              onRollback: () => set({ kategori: prevKat }),
            }
          );
        },

        // Cabang CRUD
        addCabang: (nama, kota, alamat, status = 'AKTIF', idempotencyToken) => {
          const prevCabang = get().cabang;
          const tx = executeDbTransaction(
            'addCabang',
            () => {
              const now = new Date().toISOString();
              const newCabang: Cabang = {
                id: uuidv4(),
                nama,
                kota,
                alamat,
                status,
                is_active: true,
                created_at: now,
                updated_at: now,
              };
              set((state) => ({ cabang: [...state.cabang, newCabang] }));
              logActivity('Cabang Wedding', 'CREATE_CABANG', `Membuat cabang baru: ${nama} (${kota})`);
              return newCabang;
            },
            {
              idempotencyKey: idempotencyToken,
              onRollback: () => set({ cabang: prevCabang }),
            }
          );
          if (!tx.success || !tx.data) {
            throw new Error(tx.error || 'Gagal menambahkan cabang');
          }
          return tx.data;
        },

        updateCabang: (id, data) => {
          const prevCabang = get().cabang;
          executeDbTransaction(
            'updateCabang',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                cabang: state.cabang.map((c) => (c.id === id ? { ...c, ...data, updated_at: now } : c)),
              }));
              logActivity('Cabang Wedding', 'UPDATE_CABANG', `Memperbarui cabang id: ${id}`);
            },
            {
              onRollback: () => set({ cabang: prevCabang }),
            }
          );
        },

        // Soft delete cabang
        deleteCabang: (id) => {
          const prevCabang = get().cabang;
          const c = prevCabang.find((item) => item.id === id);
          executeDbTransaction(
            'deleteCabang',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                cabang: state.cabang.map((item) =>
                  item.id === id ? { ...item, status: 'NONAKTIF', is_active: false, updated_at: now } : item
                ),
              }));
              logActivity('Cabang Wedding', 'DELETE_CABANG', `Menonaktifkan (soft delete) cabang: ${c?.nama || id}`);
            },
            {
              onRollback: () => set({ cabang: prevCabang }),
            }
          );
        },

        // Landing Page Kategori
        addLpKategori: (nama_kategori, slug, idempotencyToken) => {
          const prevLpKat = get().lpKategori;
          const tx = executeDbTransaction(
            'addLpKategori',
            () => {
              const now = new Date().toISOString();
              const newItem: LandingPageKategori = {
                id: uuidv4(),
                nama_kategori,
                slug,
                is_active: true,
                created_at: now,
                updated_at: now,
              };
              set((state) => ({ lpKategori: [...state.lpKategori, newItem] }));
              logActivity('Landing Page Kategori', 'CREATE_LP_KATEGORI', `Membuat LP Kategori: ${nama_kategori}`);
              return newItem;
            },
            {
              idempotencyKey: idempotencyToken,
              onRollback: () => set({ lpKategori: prevLpKat }),
            }
          );
          if (!tx.success || !tx.data) {
            throw new Error(tx.error || 'Gagal menambahkan LP Kategori');
          }
          return tx.data;
        },

        updateLpKategori: (id, nama_kategori, slug, is_active) => {
          const prevLpKat = get().lpKategori;
          executeDbTransaction(
            'updateLpKategori',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                lpKategori: state.lpKategori.map((k) =>
                  k.id === id ? { ...k, nama_kategori, slug, is_active, updated_at: now } : k
                ),
              }));
              logActivity('Landing Page Kategori', 'UPDATE_LP_KATEGORI', `Mengubah LP Kategori id: ${id}`);
            },
            {
              onRollback: () => set({ lpKategori: prevLpKat }),
            }
          );
        },

        // Soft delete LP Kategori
        deleteLpKategori: (id) => {
          const prevLpKat = get().lpKategori;
          executeDbTransaction(
            'deleteLpKategori',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                lpKategori: state.lpKategori.map((k) =>
                  k.id === id ? { ...k, is_active: false, updated_at: now } : k
                ),
              }));
              logActivity('Landing Page Kategori', 'DELETE_LP_KATEGORI', `Menonaktifkan (soft delete) LP Kategori id: ${id}`);
            },
            {
              onRollback: () => set({ lpKategori: prevLpKat }),
            }
          );
        },

        // Landing Page Tema
        addLpTema: (tema, idempotencyToken) => {
          const prevLpTema = get().lpTema;
          const tx = executeDbTransaction(
            'addLpTema',
            () => {
              const now = new Date().toISOString();
              const newItem: LandingPageTema = {
                ...tema,
                id: uuidv4(),
                is_active: true,
                created_at: now,
                updated_at: now,
              };
              set((state) => ({ lpTema: [...state.lpTema, newItem] }));
              logActivity('Landing Page Tema', 'CREATE_LP_TEMA', `Menambahkan LP Tema: ${tema.nama}`);
              return newItem;
            },
            {
              idempotencyKey: idempotencyToken,
              onRollback: () => set({ lpTema: prevLpTema }),
            }
          );
          if (!tx.success || !tx.data) {
            throw new Error(tx.error || 'Gagal menambahkan tema');
          }
          return tx.data;
        },

        updateLpTema: (id, tema) => {
          const prevLpTema = get().lpTema;
          executeDbTransaction(
            'updateLpTema',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                lpTema: state.lpTema.map((t) => (t.id === id ? { ...t, ...tema, updated_at: now } : t)),
              }));
              logActivity('Landing Page Tema', 'UPDATE_LP_TEMA', `Mengubah LP Tema id: ${id}`);
            },
            {
              onRollback: () => set({ lpTema: prevLpTema }),
            }
          );
        },

        // Soft delete LP Tema
        deleteLpTema: (id) => {
          const prevLpTema = get().lpTema;
          executeDbTransaction(
            'deleteLpTema',
            () => {
              const now = new Date().toISOString();
              set((state) => ({
                lpTema: state.lpTema.map((t) =>
                  t.id === id ? { ...t, is_active: false, updated_at: now } : t
                ),
              }));
              logActivity('Landing Page Tema', 'DELETE_LP_TEMA', `Menonaktifkan (soft delete) LP Tema id: ${id}`);
            },
            {
              onRollback: () => set({ lpTema: prevLpTema }),
            }
          );
        },

        // Activity Logs
        addActivityLog: (log) => {
          set((state) => ({
            activityLogs: [log, ...state.activityLogs].slice(0, 500),
          }));
        },

        clearActivityLogs: () => {
          set({ activityLogs: [] });
          logActivity('Activity Logs', 'CLEAR_LOGS', 'Membersihkan riwayat log aktivitas');
        },

        // Set master data directly from Google Apps Script / Spreadsheet
        setMasterDataFromSpreadsheet: (data) => {
          set((state) => ({
            roles: data.roles && data.roles.length > 0 ? data.roles : state.roles,
            permissions: data.permissions && data.permissions.length > 0 ? data.permissions : state.permissions,
            rolePermissions: data.rolePermissions && data.rolePermissions.length > 0 ? data.rolePermissions : state.rolePermissions,
            menuItems: data.menuItems && data.menuItems.length > 0 ? data.menuItems.sort((a, b) => a.urutan - b.urutan) : state.menuItems,
            users: data.users && data.users.length > 0 ? data.users : state.users,
            lastMasterSync: new Date().toISOString(),
            masterSyncStatus: 'SUCCESS',
            masterSyncMessage: 'Data master berhasil disinkronkan dengan Google Spreadsheet',
          }));
        },

        // Fetch master data from Google Apps Script with async DB transaction & mutex lock
        fetchFromSpreadsheet: async () => {
          if (get().isSyncingSpreadsheet) {
            console.warn('Sync is already in progress');
            return false;
          }

          const syncToken = generateIdempotencyKey('fetch_master_sync');

          const tx = await executeAsyncDbTransaction(
            'fetchFromSpreadsheet',
            async () => {
              set({ isSyncingSpreadsheet: true });
              alertLoading(
                'Memuat Data dari Google Spreadsheet...',
                'Menghubungi Google Apps Script untuk mengambil data Menu, Role, Permission, dan Users...'
              );

              const appsScriptConfig = useAppsScriptStore.getState().config;
              const result = await fetchMasterDataFromAppsScript(
                appsScriptConfig.script_url,
                appsScriptConfig.spreadsheet_id
              );

              await new Promise((resolve) => setTimeout(resolve, 600));
              closeAlert();

              if (result.success && result.data) {
                get().setMasterDataFromSpreadsheet(result.data);
                set({
                  isSyncingSpreadsheet: false,
                  masterSyncStatus: 'SUCCESS',
                  masterSyncMessage: result.message,
                  lastMasterSync: new Date().toISOString(),
                });
                alertSuccess('Data Master Diperbarui', result.message);
                logActivity(
                  'Integrasi Google Spreadsheet',
                  'FETCH_MASTER_SUCCESS',
                  'Berhasil memuat data Menu, Role, Permission, dan Users dari Google Spreadsheet'
                );
                return true;
              } else {
                set({
                  isSyncingSpreadsheet: false,
                  masterSyncStatus: 'ERROR',
                  masterSyncMessage: result.message,
                });
                alertError('Gagal Memuat Data', result.message);
                return false;
              }
            },
            {
              idempotencyKey: syncToken,
              onRollback: () => {
                closeAlert();
                set({ isSyncingSpreadsheet: false });
              },
            }
          );

          if (!tx.success) {
            closeAlert();
            set({
              isSyncingSpreadsheet: false,
              masterSyncStatus: 'ERROR',
              masterSyncMessage: tx.error || 'Terjadi kesalahan saat memuat data master.',
            });
            alertError('Koneksi Gagal', tx.error || 'Terjadi kesalahan saat memuat data master.');
            return false;
          }

          return tx.data ?? false;
        },

        // Sync local changes to Google Spreadsheet with async DB transaction & mutex lock
        syncToSpreadsheet: async () => {
          if (get().isSyncingSpreadsheet) {
            console.warn('Sync is already in progress');
            return false;
          }

          const syncToken = generateIdempotencyKey('sync_master_sheet');

          const tx = await executeAsyncDbTransaction(
            'syncToSpreadsheet',
            async () => {
              set({ isSyncingSpreadsheet: true });
              alertLoading(
                'Menyimpan ke Google Spreadsheet...',
                'Mengirim seluruh data Menu Dinamis, Manajemen Role, Hak Akses, dan Manajemen Users ke Google Sheets...'
              );

              const appsScriptConfig = useAppsScriptStore.getState().config;
              const { roles, permissions, rolePermissions, menuItems, users } = get();

              const result = await pushMasterDataToAppsScript(appsScriptConfig.script_url, {
                action: 'save_master_data',
                roles,
                permissions,
                rolePermissions,
                menuItems,
                users,
                synced_by: 'Super Admin',
                spreadsheet_id: appsScriptConfig.spreadsheet_id,
                timestamp: new Date().toISOString(),
              });

              await new Promise((resolve) => setTimeout(resolve, 700));
              closeAlert();

              if (result.success) {
                const now = new Date().toISOString();
                set({
                  isSyncingSpreadsheet: false,
                  masterSyncStatus: 'SUCCESS',
                  masterSyncMessage: result.message,
                  lastMasterSync: now,
                });
                alertSuccess('Berhasil Tersimpan!', result.message);
                logActivity(
                  'Integrasi Google Spreadsheet',
                  'SYNC_MASTER_SUCCESS',
                  `Berhasil menyimpan master data ke Google Spreadsheet (${menuItems.length} menu, ${roles.length} role, ${users.length} user)`
                );
                return true;
              } else {
                set({
                  isSyncingSpreadsheet: false,
                  masterSyncStatus: 'ERROR',
                  masterSyncMessage: result.message,
                });
                alertError('Gagal Menyimpan ke Spreadsheet', result.message);
                return false;
              }
            },
            {
              idempotencyKey: syncToken,
              onRollback: () => {
                closeAlert();
                set({ isSyncingSpreadsheet: false });
              },
            }
          );

          if (!tx.success) {
            closeAlert();
            set({
              isSyncingSpreadsheet: false,
              masterSyncStatus: 'ERROR',
              masterSyncMessage: tx.error || 'Terjadi kegagalan saat sinkronisasi master data.',
            });
            alertError('Gagal Sinkronisasi Master', tx.error || 'Terjadi kegagalan saat sinkronisasi master data.');
            return false;
          }

          return tx.data ?? false;
        },
      };
    },
    {
      name: 'wedding_master_storage',
      onRehydrateStorage: () => (state) => {
        if (state) {
          // 1. Pastikan data dummy seed untuk Manajemen Master (Roles, Permissions, RolePermissions, Menu Dinamis, Users)
          // selalu tersedia sehingga user dapat langsung melihat dan mengklik "Simpan ke Sheet" ke Google Spreadsheet
          if (!state.roles || state.roles.length === 0) {
            state.roles = [...initialRoles];
          }
          if (!state.permissions || state.permissions.length === 0) {
            state.permissions = [...initialPermissions];
          }
          if (!state.rolePermissions || state.rolePermissions.length === 0) {
            state.rolePermissions = [...initialRolePermissions];
          }
          if (!state.menuItems || state.menuItems.length === 0) {
            state.menuItems = [...initialMenuItems];
          }
          if (!state.users || state.users.length === 0) {
            state.users = [...initialUsers];
          } else {
            // Migrasi otomatis user seed lama yang masih plaintext menjadi 1 Super Admin ber-hash SHA-256
            const hasOldPlaintextSeed =
              !state.lastMasterSync &&
              state.users.some((u) => u.password === 'password123' && !isHashedPassword(u.password));
            if (hasOldPlaintextSeed) {
              state.users = [...initialUsers];
            } else {
              state.users = state.users.map((u) =>
                u.username.toLowerCase() === 'admin' && u.password === 'password123'
                  ? { ...u, password: SEED_ADMIN_PASSWORD_HASH }
                  : u
              );
            }
          }

          // 2. Bersihkan seluruh cache data dummy lama untuk modul Landing Page Tema ke atas
          // (Cabang, Kategori Tamu, Landing Page Kategori, Landing Page Tema)
          const hasOldDummyCabang = state.cabang && state.cabang.some((c) => c.id.startsWith('cb00000'));
          const hasOldDummyKategori = state.kategori && state.kategori.some((k) => k.id.startsWith('kt00000'));
          const hasOldDummyLpKategori = state.lpKategori && state.lpKategori.some((l) => l.id.startsWith('lpk-'));
          const hasOldDummyLpTema = state.lpTema && state.lpTema.some((t) => t.id.startsWith('lpt-'));

          if (hasOldDummyCabang) state.cabang = [];
          if (hasOldDummyKategori) state.kategori = [];
          if (hasOldDummyLpKategori) state.lpKategori = [];
          if (hasOldDummyLpTema) state.lpTema = [];
        }
      },
    }
  )
);
