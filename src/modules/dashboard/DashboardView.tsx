/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  Users,
  QrCode,
  UserCheck,
  Gift,
  MapPin,
  Clock,
  ArrowRight,
  TrendingUp,
  Sheet,
  History,
  ChevronRight,
} from 'lucide-react';
import { useEventStore } from '../../store/useEventStore';
import { useGuestStore } from '../../store/useGuestStore';
import { useAuthStore } from '../../store/useAuthStore';
import { ROLE_SUPER_ADMIN_ID } from '../../data/initialData';

// Register ChartJS modules
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface DashboardViewProps {
  onNavigate: (path: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { getActiveEvent, activeEventId } = useEventStore();
  const { guests, checkins, titipKado, titipKehadiran } = useGuestStore();
  const { currentUser, currentRole } = useAuthStore();

  const activeEvent = getActiveEvent();

  // Filter data scoped to active event
  const eventGuests = guests.filter((g) => g.event_id === activeEventId);
  const eventCheckins = checkins.filter((c) => c.event_id === activeEventId);
  const eventKado = titipKado.filter((k) => k.event_id === activeEventId);
  const eventTitip = titipKehadiran.filter((t) => t.event_id === activeEventId);

  // Metrics
  const totalUndangan = eventGuests.length;
  const hadirQR = eventCheckins.filter((c) => c.metode === 'QR').length;
  const hadirManual = eventCheckins.filter((c) => c.metode === 'MANUAL').length;
  const totalHadir = eventCheckins.length;

  const totalPaxHadir = eventGuests
    .filter((g) => g.waktu_checkin !== null)
    .reduce((acc, curr) => acc + (curr.jumlah_kedatangan || 1), 0);

  const totalExpectedPax = eventGuests.reduce(
    (acc, curr) => acc + (curr.jumlah_kedatangan || 1),
    0
  );

  const totalTitipKehadiran = eventTitip.length;
  const totalKado = eventKado.length;
  const kadoDiterimaPengantin = eventKado.filter((k) => k.status === 'SUDAH_DITERIMA_PENGANTIN').length;
  const kadoDititipkan = eventKado.filter((k) => k.status === 'DITITIPKAN').length;
  const belumHadir = Math.max(0, totalUndangan - totalHadir - totalTitipKehadiran);

  const kehadiranPersen =
    totalUndangan > 0 ? Math.round((totalHadir / totalUndangan) * 100) : 0;

  // Chart 1: Hourly Distribution
  const hours = ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'];
  const hourlyDataCounts = hours.map((hour) => {
    const targetH = parseInt(hour.split(':')[0], 10);
    return eventCheckins.filter((c) => {
      if (!c.waktu_checkin) return false;
      const d = new Date(c.waktu_checkin);
      return d.getHours() === targetH;
    }).length;
  });

  const hourlyChartData = {
    labels: hours,
    datasets: [
      {
        label: 'Kedatangan Tamu',
        data: hourlyDataCounts,
        borderColor: '#881337',
        backgroundColor: 'rgba(136, 19, 55, 0.15)',
        tension: 0.35,
        fill: true,
        pointBackgroundColor: '#881337',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 5,
      },
    ],
  };

  // Chart 2: Pihak & Relasi Distribution
  const pihakCPP = eventGuests.filter((g) => g.pihak === 'CPP').length;
  const pihakCPW = eventGuests.filter((g) => g.pihak === 'CPW').length;

  const pihakChartData = {
    labels: ['Pihak Pria (CPP)', 'Pihak Wanita (CPW)'],
    datasets: [
      {
        data: [pihakCPP || 1, pihakCPW || 1],
        backgroundColor: ['#881337', '#be185d'],
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  // Chart 3: Status Kehadiran
  const statusKehadiranChartData = {
    labels: ['Check-in QR', 'Input Manual', 'Titip Doa/Hadir', 'Belum Hadir'],
    datasets: [
      {
        label: 'Jumlah Tamu',
        data: [hadirQR, hadirManual, totalTitipKehadiran, belumHadir],
        backgroundColor: ['#881337', '#9d174d', '#f59e0b', '#cbd5e1'],
        borderRadius: 8,
      },
    ],
  };

  const isSuperAdmin =
    currentUser?.role_id === ROLE_SUPER_ADMIN_ID ||
    currentRole?.id === ROLE_SUPER_ADMIN_ID ||
    currentRole?.nama_role.toLowerCase().includes('super admin');

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-stone-200/80">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 font-heading">
            {activeEvent ? activeEvent.nama_event : 'Dashboard Buku Tamu'}
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Ringkasan kehadiran, statistik tamu, dan akses cepat operasional resepsi pernikahan.
          </p>
        </div>
        {activeEvent && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-medium text-stone-700 shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-rose-800 shrink-0" />
              <span>{activeEvent.tanggal}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200/80 text-xs font-semibold text-rose-900">
              <MapPin className="w-3.5 h-3.5 text-rose-700 shrink-0" />
              <span className="max-w-[200px] truncate">{activeEvent.lokasi}</span>
            </span>
          </div>
        )}
      </div>

      {/* Symmetrical Quick Actions Grid (Clean, balanced, equal heights) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Action 1: Scanner QR Kamera */}
        <button
          type="button"
          onClick={() => onNavigate('/checkin-qr')}
          className="p-4 rounded-2xl bg-white border border-stone-200 hover:border-rose-400 hover:bg-rose-50/40 text-left shadow-xs hover:shadow-sm transition-all flex items-center justify-between group cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-900 text-white flex items-center justify-center shrink-0 shadow-xs">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <span className="text-sm font-bold text-stone-900 group-hover:text-rose-950 block">
                Scanner QR
              </span>
              <span className="text-xs text-stone-500 block">Kamera scan otomatis</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-stone-300 group-hover:text-rose-900 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        {/* Action 2: Data Tamu & Undangan */}
        <button
          type="button"
          onClick={() => onNavigate('/data-tamu')}
          className="p-4 rounded-2xl bg-white border border-stone-200 hover:border-rose-400 hover:bg-rose-50/40 text-left shadow-xs hover:shadow-sm transition-all flex items-center justify-between group cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-900 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <span className="text-sm font-bold text-stone-900 group-hover:text-rose-950 block">
                Data Tamu
              </span>
              <span className="text-xs text-stone-500 block">Kelola daftar undangan</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-stone-300 group-hover:text-rose-900 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        {/* Action 3: Riwayat Kehadiran */}
        <button
          type="button"
          onClick={() => onNavigate('/riwayat-kehadiran')}
          className="p-4 rounded-2xl bg-white border border-stone-200 hover:border-rose-400 hover:bg-rose-50/40 text-left shadow-xs hover:shadow-sm transition-all flex items-center justify-between group cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-900 text-white flex items-center justify-center shrink-0 shadow-xs">
              <History className="w-5 h-5" />
            </div>
            <div>
              <span className="text-sm font-bold text-stone-900 group-hover:text-rose-950 block">
                Riwayat Hadir
              </span>
              <span className="text-xs text-stone-500 block">{totalHadir} tamu hadir</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-stone-300 group-hover:text-rose-900 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        {/* Action 4: Google Sheets (Super Admin) or Titip Kado */}
        {isSuperAdmin ? (
          <button
            type="button"
            onClick={() => onNavigate('/apps-script')}
            className="p-4 rounded-2xl bg-white border border-stone-200 hover:border-rose-400 hover:bg-rose-50/40 text-left shadow-xs hover:shadow-sm transition-all flex items-center justify-between group cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-rose-900 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Sheet className="w-5 h-5" />
              </div>
              <div>
                <span className="text-sm font-bold text-stone-900 group-hover:text-rose-950 block">
                  Google Sheets
                </span>
                <span className="text-xs text-stone-500 block">Integrasi spreadsheet</span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-300 group-hover:text-rose-900 group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('/titip-kado')}
            className="p-4 rounded-2xl bg-white border border-stone-200 hover:border-rose-400 hover:bg-rose-50/40 text-left shadow-xs hover:shadow-sm transition-all flex items-center justify-between group cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-rose-900 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Gift className="w-5 h-5" />
              </div>
              <div>
                <span className="text-sm font-bold text-stone-900 group-hover:text-rose-950 block">
                  Titip Kado
                </span>
                <span className="text-xs text-stone-500 block">{totalKado} bingkisan tercatat</span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-300 group-hover:text-rose-900 group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>
        )}
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Undangan */}
        <div className="bg-white p-5 rounded-2xl border border-stone-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-stone-500 uppercase tracking-wider">Total Undangan</p>
            <h3 className="text-2xl font-extrabold text-stone-900 mt-1 font-heading">{totalUndangan}</h3>
            <p className="text-xs text-stone-400 mt-0.5">Estimasi {totalExpectedPax} pax tamu</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-900 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Tamu Hadir */}
        <div className="bg-white p-5 rounded-2xl border border-stone-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-stone-500 uppercase tracking-wider">Tamu Hadir</p>
            <h3 className="text-2xl font-extrabold text-rose-950 mt-1 font-heading">{totalHadir}</h3>
            <p className="text-xs text-emerald-600 font-semibold mt-0.5 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              {kehadiranPersen}% ({totalPaxHadir} Pax)
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <QrCode className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: Titip Kehadiran */}
        <div className="bg-white p-5 rounded-2xl border border-stone-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-stone-500 uppercase tracking-wider">Titip Kehadiran</p>
            <h3 className="text-2xl font-extrabold text-amber-700 mt-1 font-heading">{totalTitipKehadiran}</h3>
            <p className="text-xs text-stone-400 mt-0.5">Berhalangan hadir langsung</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <UserCheck className="w-6 h-6" />
          </div>
        </div>

        {/* Card 4: Titip Kado */}
        <div className="bg-white p-5 rounded-2xl border border-stone-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-stone-500 uppercase tracking-wider">Titip Kado Fisik</p>
            <h3 className="text-2xl font-extrabold text-rose-900 mt-1 font-heading">{totalKado}</h3>
            <p className="text-xs text-stone-400 mt-0.5">
              {kadoDiterimaPengantin} Diterima • {kadoDititipkan} Meja
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-900 flex items-center justify-center">
            <Gift className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Charts Section with Chart.js */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Hourly arrivals timeline */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-stone-900 font-heading">
                Kurva Kedatangan Tamu per Jam
              </h2>
              <p className="text-xs text-stone-500">
                Pemantauan kepadatan alur masuk tamu di pintu resepsi
              </p>
            </div>
            <span className="text-xs bg-rose-50 text-rose-900 px-2.5 py-1 rounded-lg font-semibold border border-rose-200">
              Real-time Checkin
            </span>
          </div>
          <div className="h-64 sm:h-72">
            <Line
              data={hourlyChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    backgroundColor: '#4c0519',
                    titleFont: { size: 12 },
                    bodyFont: { size: 12 },
                    padding: 10,
                  },
                },
                scales: {
                  y: {
                    beginAtZero: true,
                    ticks: { stepSize: 1 },
                    grid: { color: '#f3f4f6' },
                  },
                  x: {
                    grid: { display: false },
                  },
                },
              }}
            />
          </div>
        </div>

        {/* Chart 2: Pihak Pengantin Doughnut */}
        <div className="bg-white p-6 rounded-2xl border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-stone-900 font-heading">
              Komposisi Pihak Tamu
            </h2>
            <p className="text-xs text-stone-500 mb-4">
              Perbandingan tamu pihak Pria (CPP) & Wanita (CPW)
            </p>
          </div>
          <div className="h-52 flex items-center justify-center my-auto">
            <Doughnut
              data={pihakChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: 'bottom',
                    labels: { boxWidth: 12, font: { size: 11 } },
                  },
                },
                cutout: '70%',
              }}
            />
          </div>
          <div className="pt-3 border-t border-stone-100 grid grid-cols-2 text-center text-xs">
            <div>
              <span className="text-stone-400 block">Pria (CPP)</span>
              <strong className="text-stone-800 text-sm">{pihakCPP} Tamu</strong>
            </div>
            <div>
              <span className="text-stone-400 block">Wanita (CPW)</span>
              <strong className="text-stone-800 text-sm">{pihakCPW} Tamu</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Status Breakdown & Latest Check-ins */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Status Bar Chart */}
        <div className="bg-white p-6 rounded-2xl border border-stone-200/80 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 font-heading mb-1">
            Status Kehadiran Tamu
          </h2>
          <p className="text-xs text-stone-500 mb-4">
            Rincian metode check-in vs tamu belum hadir
          </p>
          <div className="h-60">
            <Bar
              data={statusKehadiranChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                },
                scales: {
                  y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#f3f4f6' } },
                  x: { grid: { display: false } },
                },
              }}
            />
          </div>
        </div>

        {/* Latest Check-in Activity Feed */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-stone-900 font-heading">
                Riwayat Tamu Masuk Terkini
              </h2>
              <p className="text-xs text-stone-500">
                Log check-in tamu yang baru tiba di lokasi resepsi
              </p>
            </div>
            <button
              onClick={() => onNavigate('/riwayat-kehadiran')}
              className="text-xs font-semibold text-rose-900 hover:text-rose-950 flex items-center gap-1"
            >
              <span>Lihat Riwayat Lengkap</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-stone-100">
            {eventCheckins.length === 0 ? (
              <div className="py-8 text-center text-stone-400 text-sm">
                Belum ada tamu yang check-in pada acara ini.
              </div>
            ) : (
              eventCheckins.slice(0, 5).map((chk) => {
                const guest = guests.find((g) => g.id === chk.guest_id);
                return (
                  <div key={chk.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-900 font-bold flex items-center justify-center shrink-0 border border-rose-200 text-sm">
                        {guest ? guest.nama.charAt(0) : 'T'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-stone-900 truncate">
                          {guest?.nama || 'Tamu Undangan'}
                        </p>
                        <p className="text-xs text-stone-500 truncate">
                          {guest?.relasi} • Pihak {guest?.pihak} • {guest?.jumlah_kedatangan || 1} Pax
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-13 sm:pl-0">
                      <span
                        className={`inline-block px-2.5 py-0.5 text-[11px] rounded-md font-semibold ${
                          chk.metode === 'QR'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-900'
                        }`}
                      >
                        {chk.metode === 'QR' ? 'QR Code' : 'Manual'}
                      </span>
                      <p className="text-[11px] text-stone-400">
                        {chk.waktu_checkin?.split('T')[1]?.substring(0, 5) || '10:00'} WIB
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
  );
};
