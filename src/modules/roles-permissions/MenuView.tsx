/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Plus, Edit2, Trash2, Search } from 'lucide-react';
import { useMasterStore } from '../../store/useMasterStore';
import { MenuItem } from '../../types';
import { alertConfirmDelete, alertSuccess, alertError } from '../../services/sweetalert';
import { Modal } from '../../components/common/Modal';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { Pagination } from '../../components/common/Pagination';
import { FormFieldError } from '../../components/common/FormFieldError';
import { getInputValidationClass } from '../../services/validation';
import { generateIdempotencyKey } from '../../services/security';

const AVAILABLE_ICONS = [
  'LayoutDashboard',
  'QrCode',
  'Users',
  'UserCheck',
  'Gift',
  'CalendarHeart',
  'Tag',
  'Building2',
  'Globe',
  'Palette',
  'ShieldCheck',
  'KeyRound',
  'MenuSquare',
  'UserCog',
  'Sheet',
  'History',
];

export const MenuView: React.FC = () => {
  const { menuItems, permissions, addMenuItem, updateMenuItem, deleteMenuItem } = useMasterStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  // Form states
  const [namaMenu, setNamaMenu] = useState('');
  const [path, setPath] = useState('');
  const [icon, setIcon] = useState('LayoutDashboard');
  const [urutan, setUrutan] = useState(1);
  const [isActive, setIsActive] = useState(true);
  const [requiredPermission, setRequiredPermission] = useState('dashboard.view');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Filter soft-deleted menu items
  const activeMenus = menuItems.filter((m) => (m as any).is_active !== false);

  const filteredMenus = activeMenus.filter((m) => {
    const q = searchQuery.toLowerCase();
    return (
      m.nama_menu.toLowerCase().includes(q) ||
      m.path.toLowerCase().includes(q) ||
      m.required_permission.toLowerCase().includes(q)
    );
  });

  const totalItems = filteredMenus.length;
  const paginatedMenus = filteredMenus.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const openAdd = () => {
    setEditingItem(null);
    setNamaMenu('');
    setPath('/menu-baru');
    setIcon('LayoutDashboard');
    setUrutan(menuItems.length + 1);
    setIsActive(true);
    setRequiredPermission('dashboard.view');
    setErrors({});
    setIsModalOpen(true);
  };

  const openEdit = (m: MenuItem) => {
    setEditingItem(m);
    setNamaMenu(m.nama_menu);
    setPath(m.path);
    setIcon(m.icon);
    setUrutan(m.urutan);
    setIsActive(m.is_active);
    setRequiredPermission(m.required_permission);
    setErrors({});
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!namaMenu.trim()) {
      newErrors.namaMenu = 'Nama menu di sidebar wajib diisi.';
    }

    if (!path.trim()) {
      newErrors.path = 'Route path URL wajib diisi (contoh: /dashboard).';
    } else if (!path.startsWith('/')) {
      newErrors.path = 'Route path harus diawali dengan karakter slash /';
    }

    if (urutan < 1) {
      newErrors.urutan = 'Nomor urutan minimal 1.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    if (editingItem) {
      updateMenuItem(editingItem.id, {
        nama_menu: namaMenu,
        path,
        icon,
        urutan,
        is_active: isActive,
        required_permission: requiredPermission,
      });
      alertSuccess('Menu Diperbarui', `Menu "${namaMenu}" berhasil diubah.`);
    } else {
      const idempotencyToken = generateIdempotencyKey('menu_add');
      try {
        addMenuItem({
          nama_menu: namaMenu,
          path,
          icon,
          parent_id: null,
          urutan,
          is_active: isActive,
          required_permission: requiredPermission,
        }, idempotencyToken);
        alertSuccess('Menu Ditambahkan', `Menu "${namaMenu}" berhasil muncul di Sidebar.`);
      } catch (err: unknown) {
        alertError('Gagal Menambahkan Menu', err instanceof Error ? err.message : 'Terjadi kegagalan transaksi.');
        return;
      }
    }

    setIsModalOpen(false);
  };

  const handleDelete = async (m: MenuItem) => {
    const confirmed = await alertConfirmDelete(
      m.nama_menu,
      'Menonaktifkan menu akan menghilangkannya dari bilah navigasi Sidebar seluruh pengguna.'
    );
    if (confirmed) {
      deleteMenuItem(m.id);
      alertSuccess('Dihapus (Soft Delete)', `Menu "${m.nama_menu}" telah dinonaktifkan.`);
    }
  };

  const activePermissions = permissions.filter((p) => (p as any).is_active !== false);

  const permissionOptions = activePermissions.map((p) => ({
    value: p.nama_permission,
    label: `${p.nama_permission} (${p.modul})`,
    sublabel: p.deskripsi || p.modul,
  }));

  const iconOptions = AVAILABLE_ICONS.map((ic) => ({
    value: ic,
    label: ic,
    sublabel: `Lucide Icon: ${ic}`,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 font-heading">
            Manajemen Menu Dinamis ({activeMenus.length})
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Konfigurasi daftar navigasi Sidebar secara dinamis sesuai hak akses permissions tiap role.
          </p>
        </div>

        <button
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Menu Baru</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-stone-200/80 shadow-xs flex items-center justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari nama menu, path, atau permission..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-rose-800"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden flex flex-col">
        <div className="table-scroll-container w-full">
          <table className="w-full text-left border-collapse text-sm min-w-[850px]">
          <thead>
            <tr className="bg-stone-50 text-stone-600 text-xs uppercase tracking-wider border-b border-stone-200">
              <th className="py-3.5 px-4 font-bold">Urutan</th>
              <th className="py-3.5 px-4 font-bold">Nama Menu</th>
              <th className="py-3.5 px-4 font-bold">Route Path</th>
              <th className="py-3.5 px-4 font-bold">Izin yang Dibutuhkan</th>
              <th className="py-3.5 px-4 font-bold">Status</th>
              <th className="py-3.5 px-4 font-bold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {paginatedMenus.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-stone-500 text-sm">
                  <div className="max-w-md mx-auto space-y-1.5">
                    <p className="font-bold text-stone-800 text-base">Belum Ada Data Menu Dinamis</p>
                    <p className="text-xs text-stone-500">
                      Data tidak lagi menggunakan .json lokal. Hubungkan Google Apps Script Anda pada menu <strong>Integrasi Apps Script</strong> lalu klik tombol <strong>"Tarik dari Sheet"</strong> di atas.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedMenus.map((m) => (
                <tr key={m.id} className="hover:bg-rose-50/30">
                  <td className="py-3.5 px-4 font-bold text-stone-500 w-16">#{m.urutan}</td>
                  <td className="py-3.5 px-4 font-bold text-stone-900">
                    <div className="flex items-center gap-2">
                      <span className="p-1 rounded-md bg-rose-50 text-rose-900 text-xs font-mono">
                        {m.icon}
                      </span>
                      <span>{m.nama_menu}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-rose-900 font-semibold">{m.path}</td>
                  <td className="py-3.5 px-4 font-mono text-xs text-stone-600">
                    {m.required_permission || 'Semua (Publik)'}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                        m.is_active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {m.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => openEdit(m)}
                        className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-950 border border-stone-300/80 shadow-2xs transition-colors cursor-pointer"
                        title="Edit Menu"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(m)}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs transition-colors cursor-pointer"
                        title="Hapus (Nonaktifkan)"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>

        {/* Pagination */}
        <Pagination
          currentPage={currentPage}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* Modal with scroll-lock */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Menu' : 'Tambah Menu Baru'}
        subtitle="Konfigurasi navigasi sidebar dinamis dan hak aksesnya"
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Nama Menu di Sidebar *
            </label>
            <input
              type="text"
              value={namaMenu}
              onChange={(e) => {
                setNamaMenu(e.target.value);
                if (errors.namaMenu) setErrors((prev) => ({ ...prev, namaMenu: '' }));
              }}
              placeholder="Contoh: Titip Kado, Data Tamu"
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                Boolean(errors.namaMenu)
              )}`}
            />
            <FormFieldError error={errors.namaMenu} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Route Path URL *
            </label>
            <input
              type="text"
              value={path}
              onChange={(e) => {
                setPath(e.target.value);
                if (errors.path) setErrors((prev) => ({ ...prev, path: '' }));
              }}
              placeholder="/nama-menu"
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono focus:outline-none ${getInputValidationClass(
                Boolean(errors.path)
              )}`}
            />
            <FormFieldError error={errors.path} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Pilih Icon Lucide
              </label>
              <SearchableSelect
                options={iconOptions}
                value={icon}
                onChange={setIcon}
                placeholder="Pilih Icon..."
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Nomor Urutan
              </label>
              <input
                type="number"
                value={urutan}
                onChange={(e) => {
                  setUrutan(parseInt(e.target.value, 10) || 1);
                  if (errors.urutan) setErrors((prev) => ({ ...prev, urutan: '' }));
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                  Boolean(errors.urutan)
                )}`}
              />
              <FormFieldError error={errors.urutan} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Required Permission (Izin Hak Akses)
            </label>
            <SearchableSelect
              options={permissionOptions}
              value={requiredPermission}
              onChange={setRequiredPermission}
              placeholder="Pilih Permission..."
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="menu_is_active"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 text-rose-900 rounded focus:ring-rose-800"
            />
            <label htmlFor="menu_is_active" className="text-xs font-semibold text-stone-700">
              Tampilkan Menu di Sidebar (Aktif)
            </label>
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-semibold text-sm hover:bg-stone-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm"
            >
              Simpan Menu
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
