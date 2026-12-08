import React, { useEffect, useState } from 'react';
import Splash from './components/Splash';
import NotificationHost from './components/NotificationHost';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import BerandaPublik from './pages/BerandaPublik';
import Login from './pages/Login';

// Admin
import AdminDashboard from './pages/admin/AdminDashboard';
import DataSantri from './pages/admin/DataSantri';
import JadwalAdmin from './pages/admin/JadwalAdmin';
import RekapAdmin from './pages/admin/RekapAdmin';
import AdminAkun from './pages/admin/AdminAkun';

// Ustadz
import UstadzBeranda from './pages/ustadz/UstadzBeranda';
import UstadzJadwal from './pages/ustadz/UstadzJadwal';
import AbsensiKelas from './pages/ustadz/AbsensiKelas';
import RpsPertemuan from './pages/ustadz/RpsPertemuan';
import RekapNilai from './pages/ustadz/RekapNilai';
import LatihanSoal from './pages/ustadz/LatihanSoal';
import UstadzAkun from './pages/ustadz/UstadzAkun';

// Wali Santri
import WaliBeranda from './pages/wali/WaliBeranda';
import WaliProgres from './pages/wali/WaliProgres';
import WaliNilai from './pages/wali/WaliNilai';
import WaliKabar from './pages/wali/WaliKabar';
import WaliAkun from './pages/wali/WaliAkun';

export default function App() {
  // Splash logo tampil sekali setiap sistem dibuka (per tab/sesi), sebelum halaman login
  const sudahTampil = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('splash-shown') === '1';
  const [phase, setPhase] = useState(sudahTampil ? 'done' : 'show'); // show -> leaving -> done

  useEffect(() => {
    if (phase === 'done') return undefined;
    const t1 = setTimeout(() => setPhase('leaving'), 3200);
    const t2 = setTimeout(() => {
      sessionStorage.setItem('splash-shown', '1');
      setPhase('done');
    }, 3900);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [phase]);

  return (
    <>
      {phase !== 'done' && <Splash leaving={phase === 'leaving'} />}
      {phase !== 'show' && <AppRoutes />}
      <NotificationHost />
    </>
  );
}

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />
        <Route path="/profil" element={<BerandaPublik />} />

        {/* Rute Peran Admin */}
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/santri" element={<DataSantri />} />
        <Route path="/admin/jadwal" element={<JadwalAdmin />} />
        <Route path="/admin/rekap" element={<RekapAdmin />} />
        <Route path="/admin/akun" element={<AdminAkun />} />

        {/* Rute Peran Ustadz */}
        <Route path="/ustadz" element={<UstadzBeranda />} />
        <Route path="/ustadz/jadwal" element={<UstadzJadwal />} />
        <Route path="/ustadz/absensi" element={<AbsensiKelas />} />
        <Route path="/ustadz/rps" element={<RpsPertemuan />} />
        <Route path="/ustadz/nilai" element={<RekapNilai />} />
        <Route path="/ustadz/soal" element={<LatihanSoal />} />
        <Route path="/ustadz/akun" element={<UstadzAkun />} />

        {/* Rute Peran Wali Santri */}
        <Route path="/wali" element={<WaliBeranda />} />
        <Route path="/wali/progres" element={<WaliProgres />} />
        <Route path="/wali/nilai" element={<WaliNilai />} />
        <Route path="/wali/kabar" element={<WaliKabar />} />
        <Route path="/wali/akun" element={<WaliAkun />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}