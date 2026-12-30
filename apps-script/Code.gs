const SPREADSHEET_ID = "MASUKKAN_SPREADSHEET_ID_DISINI";
const PASSWORD_HASH_PREFIX = "sha256$";
const SEED_ADMIN_PASSWORD_HASH = "sha256$wbseed2026$c847ea78251bac4f6365eff0376d7ddfec3097d0d2e056b66b32dc7efc67f460";

function setupAwalManual() {
  const ss = getSpreadsheet();
  const result = initAllSheetsIfMissing(ss);
  SpreadsheetApp.flush();
  Logger.log(
    "Setup selesai pada spreadsheet '" + ss.getName() + "'. Tab baru dibuat: " +
    (result.createdSheets.length > 0 ? result.createdSheets.join(", ") : "Tidak ada (semua tab sudah tersedia)") +
    ". Total tab sekarang: " + ss.getSheets().length
  );
}

function extractSpreadsheetId(rawValue) {
  const raw = String(rawValue || "").trim();
  if (!raw || raw === "MASUKKAN_SPREADSHEET_ID_DISINI") return "";
  const match = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return raw;
}

function getSpreadsheet(overrideId) {
  const candidateId = extractSpreadsheetId(overrideId) || extractSpreadsheetId(SPREADSHEET_ID);
  if (candidateId) {
    try {
      return SpreadsheetApp.openById(candidateId);
    } catch (e) {
      const active = SpreadsheetApp.getActiveSpreadsheet();
      if (active) return active;
      throw new Error("Spreadsheet ID tidak ditemukan atau tidak memiliki akses: " + candidateId);
    }
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  throw new Error(
    "Spreadsheet tidak ditemukan. Isi SPREADSHEET_ID pada baris pertama Code.gs atau buka skrip dari Google Sheets melalui menu Ekstensi > Apps Script."
  );
}

function sha256Hex(input) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(input),
    Utilities.Charset.UTF_8
  );
  return bytes.map(function (b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? "0" + v : v;
  }).join("");
}

function timingSafeEqual(a, b) {
  const strA = String(a);
  const strB = String(b);
  if (strA.length !== strB.length) return false;
  let diff = 0;
  for (let i = 0; i < strA.length; i++) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

function generateSalt() {
  return Utilities.getUuid().replace(/-/g, "").substring(0, 16);
}

function isHashedPassword(value) {
  const v = String(value || "").trim();
  if (!v.startsWith(PASSWORD_HASH_PREFIX)) return false;
  const parts = v.split("$");
  return parts.length === 3 && parts[1].length > 0 && /^[a-f0-9]{64}$/i.test(parts[2]);
}

function isRawSha256Hex(value) {
  return /^[a-f0-9]{64}$/i.test(String(value || "").trim());
}

function hashPassword(plainPassword, customSalt) {
  const str = String(plainPassword || "");
  if (isHashedPassword(str)) return str;
  const salt = customSalt || generateSalt();
  const digest = sha256Hex(salt + ":" + str);
  return PASSWORD_HASH_PREFIX + salt + "$" + digest;
}

function verifyPassword(inputPassword, storedPasswordOrHash) {
  const input = String(inputPassword || "");
  const stored = String(storedPasswordOrHash || "").trim();
  if (!input || !stored) return false;

  if (isHashedPassword(stored)) {
    const parts = stored.split("$");
    const salt = parts[1];
    const expectedDigest = parts[2];
    const actualDigest = sha256Hex(salt + ":" + input);
    return timingSafeEqual(actualDigest.toLowerCase(), expectedDigest.toLowerCase());
  }

  if (isRawSha256Hex(stored)) {
    const actualDigest = sha256Hex(input);
    return timingSafeEqual(actualDigest.toLowerCase(), stored.toLowerCase());
  }

  return timingSafeEqual(input, stored);
}

function ensureUsersPasswordsHashed(sheetUsers) {
  if (!sheetUsers || sheetUsers.getLastRow() <= 1) return;
  const range = sheetUsers.getRange(2, 5, sheetUsers.getLastRow() - 1, 1);
  const values = range.getValues();
  let changed = false;
  for (let i = 0; i < values.length; i++) {
    const raw = String(values[i][0] || "").trim();
    if (raw && !isHashedPassword(raw) && !isRawSha256Hex(raw)) {
      values[i][0] = hashPassword(raw);
      changed = true;
    }
  }
  if (changed) {
    range.setValues(values);
  }
}

const SEED_DATA = {
  roles: [
    ["11111111-1111-4111-8111-111111111111", "Super Admin", "Akses penuh ke seluruh sistem, manajemen pengguna, konfigurasi Google Spreadsheet & Apps Script", "TRUE", "TRUE", "2026-01-01T08:00:00Z"],
    ["22222222-2222-4222-8222-222222222222", "Customer", "Akses dashboard khusus acara pengantin, melihat data tamu, titip kehadiran, dan titip kado", "TRUE", "TRUE", "2026-01-01T08:00:00Z"],
    ["33333333-3333-4333-8333-333333333333", "Petugas User", "Petugas registrasi check-in QR, input kehadiran manual di meja penerima tamu, dan titip kado", "TRUE", "TRUE", "2026-01-01T08:00:00Z"]
  ],
  permissions: [
    ["perm-dashboard", "dashboard.view", "Dashboard", "Melihat ringkasan data statistik", "TRUE"],
    ["perm-checkin-qr", "checkin.qr", "Check-in", "Melakukan pemindaian QR Check-in", "TRUE"],
    ["perm-tamu-manage", "tamu.manage", "Data Tamu", "Melihat, menambah, dan mengedit data tamu", "TRUE"],
    ["perm-titip-kehadiran", "titip_kehadiran.manage", "Titip Kehadiran", "Mencatat titip kehadiran tamu berhalangan", "TRUE"],
    ["perm-titip-kado", "titip_kado.manage", "Titip Kado", "Mencatat dan memproses kado fisik/amplop", "TRUE"],
    ["perm-master-event", "master_event.manage", "Master Event", "Kelola data pernikahan dan lokasi acara", "TRUE"],
    ["perm-kategori", "kategori.manage", "Kategori", "Kelola kategori tamu undangan", "TRUE"],
    ["perm-cabang", "cabang.manage", "Cabang", "Kelola cabang wedding organizer", "TRUE"],
    ["perm-landing-page", "landing_page.manage", "Landing Page", "Kelola kategori & tema landing page", "TRUE"],
    ["perm-roles", "roles.manage", "Hak Akses", "Kelola Role, Permission, dan Menu", "TRUE"],
    ["perm-users", "users.manage", "Users", "Kelola akun pengguna sistem", "TRUE"],
    ["perm-apps-script", "apps_script.manage", "Integrasi", "Sinkronisasi Google Spreadsheet & Apps Script", "TRUE"],
    ["perm-activity-logs", "activity_logs.view", "Activity Logs", "Melihat log rekam jejak aktivitas user", "TRUE"]
  ],
  rolePermissions: [
    ["rp-admin-1", "11111111-1111-4111-8111-111111111111", "perm-dashboard"],
    ["rp-admin-2", "11111111-1111-4111-8111-111111111111", "perm-checkin-qr"],
    ["rp-admin-3", "11111111-1111-4111-8111-111111111111", "perm-tamu-manage"],
    ["rp-admin-4", "11111111-1111-4111-8111-111111111111", "perm-titip-kehadiran"],
    ["rp-admin-5", "11111111-1111-4111-8111-111111111111", "perm-titip-kado"],
    ["rp-admin-6", "11111111-1111-4111-8111-111111111111", "perm-master-event"],
    ["rp-admin-7", "11111111-1111-4111-8111-111111111111", "perm-kategori"],
    ["rp-admin-8", "11111111-1111-4111-8111-111111111111", "perm-cabang"],
    ["rp-admin-9", "11111111-1111-4111-8111-111111111111", "perm-landing-page"],
    ["rp-admin-10", "11111111-1111-4111-8111-111111111111", "perm-roles"],
    ["rp-admin-11", "11111111-1111-4111-8111-111111111111", "perm-users"],
    ["rp-admin-12", "11111111-1111-4111-8111-111111111111", "perm-apps-script"],
    ["rp-admin-13", "11111111-1111-4111-8111-111111111111", "perm-activity-logs"],
    ["rp-cust-1", "22222222-2222-4222-8222-222222222222", "perm-dashboard"],
    ["rp-cust-2", "22222222-2222-4222-8222-222222222222", "perm-tamu-manage"],
    ["rp-cust-3", "22222222-2222-4222-8222-222222222222", "perm-titip-kehadiran"],
    ["rp-cust-4", "22222222-2222-4222-8222-222222222222", "perm-titip-kado"],
    ["rp-petugas-1", "33333333-3333-4333-8333-333333333333", "perm-dashboard"],
    ["rp-petugas-2", "33333333-3333-4333-8333-333333333333", "perm-checkin-qr"],
    ["rp-petugas-3", "33333333-3333-4333-8333-333333333333", "perm-tamu-manage"],
    ["rp-petugas-4", "33333333-3333-4333-8333-333333333333", "perm-titip-kehadiran"],
    ["rp-petugas-5", "33333333-3333-4333-8333-333333333333", "perm-titip-kado"]
  ],
  menus: [
    ["menu-1", "Dashboard Utama", "/dashboard", "LayoutDashboard", 1, "dashboard.view", "TRUE"],
    ["menu-2", "Check-in QR & Kamera", "/checkin-qr", "QrCode", 2, "checkin.qr", "TRUE"],
    ["menu-3", "Data Tamu & Manual", "/data-tamu", "Users", 3, "tamu.manage", "TRUE"],
    ["menu-4", "Riwayat Kehadiran", "/riwayat-kehadiran", "History", 4, "tamu.manage", "TRUE"],
    ["menu-5", "Titip Kehadiran", "/titip-kehadiran", "UserCheck", 5, "titip_kehadiran.manage", "TRUE"],
    ["menu-6", "Titip Kado", "/titip-kado", "Gift", 6, "titip_kado.manage", "TRUE"],
    ["menu-7", "Master Event", "/master-event", "CalendarHeart", 7, "master_event.manage", "TRUE"],
    ["menu-8", "Kategori Tamu", "/kategori", "Tag", 8, "kategori.manage", "TRUE"],
    ["menu-9", "Cabang Wedding", "/cabang", "Building2", 9, "cabang.manage", "TRUE"],
    ["menu-10", "Landing Page Kategori", "/landing-page-kategori", "Globe", 10, "landing_page.manage", "TRUE"],
    ["menu-11", "Landing Page Tema", "/landing-page-tema", "Palette", 11, "landing_page.manage", "TRUE"],
    ["menu-12", "Manajemen Role", "/roles", "ShieldCheck", 12, "roles.manage", "TRUE"],
    ["menu-13", "Hak Akses Permission", "/permissions", "KeyRound", 13, "roles.manage", "TRUE"],
    ["menu-14", "Menu Dinamis", "/menus", "MenuSquare", 14, "roles.manage", "TRUE"],
    ["menu-15", "Manajemen Users", "/users", "UserCog", 15, "users.manage", "TRUE"],
    ["menu-16", "Integrasi Apps Script", "/apps-script", "Sheet", 16, "apps_script.manage", "TRUE"],
    ["menu-17", "Activity Logs", "/activity-logs", "History", 17, "activity_logs.view", "TRUE"]
  ],
  users: [
    [
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      "M. Teguh Riyadi (Super Admin)",
      "admin",
      "admin@weddingbook.id",
      SEED_ADMIN_PASSWORD_HASH,
      "11111111-1111-4111-8111-111111111111",
      "081234567890",
      "TRUE"
    ]
  ]
};

function ensureSheetWithHeaders(ss, sheetName, headers, seedRows) {
  let sheet = ss.getSheetByName(sheetName);
  let created = false;
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    created = true;
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setBackground("#881337").setFontColor("#ffffff").setFontWeight("bold");
    if (seedRows && seedRows.length > 0) {
      sheet.getRange(2, 1, seedRows.length, seedRows[0].length).setValues(seedRows);
    }
    sheet.setFrozenRows(1);
    created = true;
  }
  return { sheet: sheet, created: created };
}

function initAllSheetsIfMissing(ss) {
  const createdSheets = [];
  const definitions = [
    {
      name: "Manajemen_Role",
      headers: ["ID Role", "Nama Role", "Deskripsi", "Is System", "Is Active", "Created At"],
      seed: SEED_DATA.roles
    },
    {
      name: "Hak_Akses_Permissions",
      headers: ["ID Permission", "Nama Permission", "Modul", "Deskripsi", "Is Active"],
      seed: SEED_DATA.permissions
    },
    {
      name: "Role_Permissions",
      headers: ["ID Relasi", "ID Role", "ID Permission"],
      seed: SEED_DATA.rolePermissions
    },
    {
      name: "Menu_Dinamis",
      headers: ["ID Menu", "Nama Menu", "Path URL", "Icon", "Urutan", "Required Permission", "Is Active"],
      seed: SEED_DATA.menus
    },
    {
      name: "Manajemen_Users",
      headers: ["ID User", "Nama Lengkap", "Username", "Email", "Password (SHA-256 Hash)", "ID Role", "Nomor Telepon", "Is Active"],
      seed: SEED_DATA.users
    },
    {
      name: "Daftar_Tamu",
      headers: [
        "ID Tamu", "Nama Tamu", "Nomor Handphone", "Pekerjaan", "Alamat",
        "Relasi", "Pihak", "Jumlah Kedatangan", "Waktu Check-in", "Keterangan", "Didaftarkan Oleh"
      ],
      seed: null
    },
    {
      name: "History_Checkin",
      headers: ["ID Checkin", "ID Acara", "ID Tamu", "Metode", "Waktu Checkin", "ID Petugas"],
      seed: null
    },
    {
      name: "Titip_Kado",
      headers: ["ID Kado", "Nama Tamu", "Nama Kado", "Jumlah (Qty)", "Status", "Keterangan", "Waktu Dititipkan", "Waktu Diterima Pengantin"],
      seed: null
    },
    {
      name: "Titip_Kehadiran",
      headers: ["ID Titip", "Nama Tamu", "Alasan Tidak Hadir", "Catatan Doa & Ucapan", "Waktu"],
      seed: null
    }
  ];

  for (let i = 0; i < definitions.length; i++) {
    const def = definitions[i];
    const res = ensureSheetWithHeaders(ss, def.name, def.headers, def.seed);
    if (res.created) {
      createdSheets.push(def.name);
    }
    if (def.name === "Manajemen_Users" && !res.created) {
      ensureUsersPasswordsHashed(res.sheet);
    }
  }

  return { createdSheets: createdSheets };
}

function mapRoleRow(r) {
  const ts = r[5] ? new Date(r[5]).toISOString() : new Date().toISOString();
  return {
    id: String(r[0]),
    nama_role: String(r[1]),
    deskripsi: String(r[2] || ""),
    is_system: String(r[3]).toUpperCase() === "TRUE",
    is_active: String(r[4]).toUpperCase() !== "FALSE",
    created_at: ts,
    updated_at: ts
  };
}

function replaceSheetRows(sheet, rows) {
  if (!sheet || !rows || rows.length === 0) return;
  if (sheet.getLastRow() > 1) {
    sheet.deleteRows(2, sheet.getLastRow() - 1);
  }
  sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || "ping";
    const overrideId = e && e.parameter ? (e.parameter.spreadsheetId || e.parameter.spreadsheet_id) : "";
    const ss = getSpreadsheet(overrideId);
    const initResult = initAllSheetsIfMissing(ss);

    if (action === "init_seed") {
      SpreadsheetApp.flush();
      return jsonResponse({
        status: "success",
        message: "Seluruh 9 tab worksheet dan 1 akun Super Admin ber-hash SHA-256 berhasil diinisialisasi.",
        createdSheets: initResult.createdSheets,
        timestamp: new Date().toISOString()
      });
    }

    if (action === "fetch_master_data") {
      const sheetRole = ss.getSheetByName("Manajemen_Role");
      const roleRows = sheetRole.getDataRange().getValues().slice(1);
      const roles = roleRows.filter(function (r) { return r[0]; }).map(mapRoleRow);

      const sheetPerm = ss.getSheetByName("Hak_Akses_Permissions");
      const permRows = sheetPerm.getDataRange().getValues().slice(1);
      const permissions = permRows.filter(function (p) { return p[0]; }).map(function (p) {
        return {
          id: String(p[0]),
          nama_permission: String(p[1]),
          modul: String(p[2]),
          deskripsi: String(p[3] || ""),
          is_active: String(p[4]).toUpperCase() !== "FALSE",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
      });

      const sheetRolePerm = ss.getSheetByName("Role_Permissions");
      const rpRows = sheetRolePerm.getDataRange().getValues().slice(1);
      const rolePermissions = rpRows.filter(function (rp) { return rp[0]; }).map(function (rp) {
        return {
          id: String(rp[0]),
          role_id: String(rp[1]),
          permission_id: String(rp[2])
        };
      });

      const sheetMenu = ss.getSheetByName("Menu_Dinamis");
      const menuRows = sheetMenu.getDataRange().getValues().slice(1);
      const menuItems = menuRows.filter(function (m) { return m[0]; }).map(function (m) {
        return {
          id: String(m[0]),
          nama_menu: String(m[1]),
          path: String(m[2]),
          icon: String(m[3] || "LayoutDashboard"),
          parent_id: null,
          urutan: Number(m[4]) || 1,
          required_permission: String(m[5]),
          is_active: String(m[6]).toUpperCase() !== "FALSE",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
      }).sort(function (a, b) { return a.urutan - b.urutan; });

      const sheetUsers = ss.getSheetByName("Manajemen_Users");
      ensureUsersPasswordsHashed(sheetUsers);
      const userRows = sheetUsers.getDataRange().getValues().slice(1);
      const users = userRows.filter(function (u) { return u[0]; }).map(function (u) {
        return {
          id: String(u[0]),
          nama: String(u[1]),
          username: String(u[2]),
          email: String(u[3]),
          password: String(u[4]),
          role_id: String(u[5]),
          telepon: String(u[6] || "-"),
          is_active: String(u[7]).toUpperCase() !== "FALSE",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
      });

      return jsonResponse({
        status: "success",
        source: "google_spreadsheet",
        data: { roles: roles, permissions: permissions, rolePermissions: rolePermissions, menuItems: menuItems, users: users },
        timestamp: new Date().toISOString()
      });
    }

    return jsonResponse({
      status: "ok",
      service: "Weddora Wedding Guestbook API",
      spreadsheet: ss.getName(),
      createdSheets: initResult.createdSheets,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return jsonResponse({
      status: "error",
      message: err.toString()
    });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const rawData = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const data = JSON.parse(rawData);
    const overrideId = data.spreadsheet_id || data.spreadsheetId || "";
    const ss = getSpreadsheet(overrideId);
    initAllSheetsIfMissing(ss);

    if (data.action === "verify_login") {
      const loginId = String(data.username || "").trim().toLowerCase();
      const inputPassword = String(data.password || "");
      if (!loginId || !inputPassword) {
        return jsonResponse({ status: "error", message: "Username dan kata sandi wajib diisi." });
      }

      const sheetUsers = ss.getSheetByName("Manajemen_Users");
      ensureUsersPasswordsHashed(sheetUsers);
      const userRows = sheetUsers.getDataRange().getValues().slice(1);
      const foundRow = userRows.find(function (u) {
        return (
          String(u[2] || "").trim().toLowerCase() === loginId ||
          String(u[3] || "").trim().toLowerCase() === loginId
        );
      });

      if (!foundRow) {
        return jsonResponse({ status: "error", message: "Username atau kata sandi salah." });
      }

      const storedHash = String(foundRow[4] || "");
      if (!verifyPassword(inputPassword, storedHash)) {
        return jsonResponse({ status: "error", message: "Username atau kata sandi salah." });
      }

      const isActive = String(foundRow[7]).toUpperCase() !== "FALSE";
      if (!isActive) {
        return jsonResponse({ status: "error", message: "Akun Anda dinonaktifkan oleh Administrator." });
      }

      const roleId = String(foundRow[5]);
      const roleRows = ss.getSheetByName("Manajemen_Role").getDataRange().getValues().slice(1);
      const matchedRoleRow = roleRows.find(function (r) { return String(r[0]) === roleId; });
      const roleObj = matchedRoleRow ? mapRoleRow(matchedRoleRow) : {
        id: roleId,
        nama_role: "Super Admin",
        deskripsi: "",
        is_system: true,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const rpRows = ss.getSheetByName("Role_Permissions").getDataRange().getValues().slice(1);
      const permRows = ss.getSheetByName("Hak_Akses_Permissions").getDataRange().getValues().slice(1);
      const allowedPermIds = rpRows
        .filter(function (rp) { return String(rp[1]) === roleId; })
        .map(function (rp) { return String(rp[2]); });
      const allowedCodes = permRows
        .filter(function (p) { return allowedPermIds.indexOf(String(p[0])) !== -1; })
        .map(function (p) { return String(p[1]); });

      return jsonResponse({
        status: "success",
        message: "Login berhasil.",
        data: {
          user: {
            id: String(foundRow[0]),
            nama: String(foundRow[1]),
            username: String(foundRow[2]),
            email: String(foundRow[3]),
            role_id: roleId,
            telepon: String(foundRow[6] || "-"),
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          },
          role: roleObj,
          permissions: allowedCodes
        }
      });
    }

    if (data.action === "save_master_data") {
      if (data.roles && data.roles.length > 0) {
        replaceSheetRows(ss.getSheetByName("Manajemen_Role"), data.roles.map(function (r) {
          return [r.id, r.nama_role, r.deskripsi || "-", r.is_system ? "TRUE" : "FALSE", r.is_active !== false ? "TRUE" : "FALSE", r.created_at || new Date().toISOString()];
        }));
      }

      if (data.permissions && data.permissions.length > 0) {
        replaceSheetRows(ss.getSheetByName("Hak_Akses_Permissions"), data.permissions.map(function (p) {
          return [p.id, p.nama_permission, p.modul, p.deskripsi || "-", p.is_active !== false ? "TRUE" : "FALSE"];
        }));
      }

      if (data.rolePermissions && data.rolePermissions.length > 0) {
        replaceSheetRows(ss.getSheetByName("Role_Permissions"), data.rolePermissions.map(function (rp) {
          return [rp.id, rp.role_id, rp.permission_id];
        }));
      }

      if (data.menuItems && data.menuItems.length > 0) {
        replaceSheetRows(ss.getSheetByName("Menu_Dinamis"), data.menuItems.map(function (m) {
          return [m.id, m.nama_menu, m.path, m.icon, m.urutan, m.required_permission, m.is_active !== false ? "TRUE" : "FALSE"];
        }));
      }

      if (data.users && data.users.length > 0) {
        replaceSheetRows(ss.getSheetByName("Manajemen_Users"), data.users.map(function (u) {
          const safeHash = isHashedPassword(u.password) || isRawSha256Hex(u.password)
            ? String(u.password)
            : hashPassword(u.password || "");
          return [u.id, u.nama, u.username, u.email, safeHash, u.role_id, u.telepon || "-", u.is_active !== false ? "TRUE" : "FALSE"];
        }));
      }

      SpreadsheetApp.flush();
      return jsonResponse({
        status: "success",
        message: "Data Master (Menu, Role, Permission, Users ber-hash SHA-256) berhasil disimpan ke Google Sheets!",
        timestamp: new Date().toISOString()
      });
    }

    if (data.guests && data.guests.length > 0) {
      replaceSheetRows(ss.getSheetByName("Daftar_Tamu"), data.guests.map(function (g) {
        return [
          g.id, g.nama, g.nomor_handphone || "-", g.pekerjaan || "-", g.alamat || "-",
          g.relasi, g.pihak, g.jumlah_kedatangan !== null && g.jumlah_kedatangan !== undefined ? g.jumlah_kedatangan : "-",
          g.waktu_checkin || "Belum Hadir", g.keterangan || "-", g.users_id
        ];
      }));
    }

    if (data.checkins && data.checkins.length > 0) {
      replaceSheetRows(ss.getSheetByName("History_Checkin"), data.checkins.map(function (c) {
        return [c.id, c.event_id, c.guest_id, c.metode, c.waktu_checkin, c.users_id];
      }));
    }

    if (data.titipKado && data.titipKado.length > 0) {
      replaceSheetRows(ss.getSheetByName("Titip_Kado"), data.titipKado.map(function (k) {
        return [k.id, k.nama_tamu, k.nama_kado, k.qty, k.status, k.keterangan, k.waktu_dititpkan, k.waktu_diterima_pengatin || "-"];
      }));
    }

    if (data.titipKehadiran && data.titipKehadiran.length > 0) {
      replaceSheetRows(ss.getSheetByName("Titip_Kehadiran"), data.titipKehadiran.map(function (t) {
        return [t.id, t.nama_tamu, t.alasan_tidak_hadir, t.catatan, t.waktu_kehadiran];
      }));
    }

    SpreadsheetApp.flush();
    return jsonResponse({
      status: "success",
      message: "Data buku tamu berhasil diupdate ke Google Sheets!",
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    return jsonResponse({
      status: "error",
      message: error.toString()
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (ignored) {}
  }
}
