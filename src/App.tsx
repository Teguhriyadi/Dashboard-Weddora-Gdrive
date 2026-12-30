/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { useAuthStore } from './store/useAuthStore';
import { useRouter } from './hooks/useRouter';
import { AppLayout } from './components/layout/AppLayout';
import { Login } from './modules/auth/Login';
import { ProfileView } from './modules/auth/Profile';
import { ChangePasswordView } from './modules/auth/ChangePassword';
import { DashboardView } from './modules/dashboard/DashboardView';
import { QrCheckinView } from './modules/checkin/QrCheckinView';
import { DataTamuView } from './modules/checkin/DataTamuView';
import { RiwayatKehadiranView } from './modules/checkin/RiwayatKehadiranView';
import { TitipKehadiranView } from './modules/titip-kehadiran/TitipKehadiranView';
import { TitipKadoView } from './modules/titip-kado/TitipKadoView';
import { MasterEventView } from './modules/master-event/MasterEventView';
import { KategoriView } from './modules/kategori/KategoriView';
import { CabangView } from './modules/cabang/CabangView';
import { LandingPageKategoriView } from './modules/landing-page/LandingPageKategoriView';
import { LandingPageTemaView } from './modules/landing-page/LandingPageTemaView';
import { RoleView } from './modules/roles-permissions/RoleView';
import { PermissionView } from './modules/roles-permissions/PermissionView';
import { MenuView } from './modules/roles-permissions/MenuView';
import { UsersView } from './modules/users/UsersView';
import { AppsScriptConfigView } from './modules/apps-script/AppsScriptConfigView';
import { AppsScriptSetupView } from './modules/apps-script/AppsScriptSetupView';
import { ActivityLogsView } from './modules/activity-logs/ActivityLogsView';
import { logActivity } from './services/activityLogger';

const PUBLIC_SETUP_PATH = '/setup-apps-script';

export default function App() {
  const { isAuthenticated } = useAuthStore();
  const { currentPath, navigate } = useRouter();

  // Route guarding
  useEffect(() => {
    if (currentPath === PUBLIC_SETUP_PATH) {
      return;
    }
    if (!isAuthenticated && currentPath !== '/login') {
      navigate('/login', true);
    } else if (isAuthenticated && (currentPath === '/login' || currentPath === '/')) {
      navigate('/dashboard', true);
    }
  }, [isAuthenticated, currentPath, navigate]);

  // Log module views for Activity Logs
  useEffect(() => {
    if (isAuthenticated && currentPath !== '/login' && currentPath !== PUBLIC_SETUP_PATH) {
      logActivity(currentPath.replace('/', '') || 'Dashboard', 'VIEW_PAGE', `Mengakses halaman ${currentPath}`);
    }
  }, [currentPath, isAuthenticated]);

  // Public direct setup page for configuring Google Apps Script /exec URL without login
  if (currentPath === PUBLIC_SETUP_PATH) {
    return (
      <AppsScriptSetupView
        onGoToLogin={() => navigate(isAuthenticated ? '/dashboard' : '/login', true)}
      />
    );
  }

  // Render Login page if unauthenticated
  if (!isAuthenticated || currentPath === '/login') {
    return <Login onLoginSuccess={() => navigate('/dashboard', true)} />;
  }

  // Determine active view component based on route path
  const renderActiveView = () => {
    switch (currentPath) {
      case '/dashboard':
        return <DashboardView onNavigate={navigate} />;
      case '/checkin-qr':
        return <QrCheckinView />;
      case '/data-tamu':
        return <DataTamuView />;
      case '/riwayat-kehadiran':
        return <RiwayatKehadiranView />;
      case '/titip-kehadiran':
        return <TitipKehadiranView />;
      case '/titip-kado':
        return <TitipKadoView />;
      case '/master-event':
        return <MasterEventView />;
      case '/kategori':
        return <KategoriView />;
      case '/cabang':
        return <CabangView />;
      case '/landing-page-kategori':
        return <LandingPageKategoriView />;
      case '/landing-page-tema':
        return <LandingPageTemaView />;
      case '/roles':
        return <RoleView />;
      case '/permissions':
        return <PermissionView />;
      case '/menus':
        return <MenuView />;
      case '/users':
        return <UsersView />;
      case '/apps-script':
        return <AppsScriptConfigView />;
      case '/activity-logs':
        return <ActivityLogsView />;
      case '/profil':
        return <ProfileView />;
      case '/ubah-password':
        return <ChangePasswordView />;
      default:
        return <DashboardView onNavigate={navigate} />;
    }
  };

  return (
    <AppLayout currentPath={currentPath} onNavigate={navigate}>
      {renderActiveView()}
    </AppLayout>
  );
}
