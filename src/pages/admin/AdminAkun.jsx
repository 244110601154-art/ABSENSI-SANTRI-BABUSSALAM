import React, { useState } from 'react';
import Alert from '../../components/Alert';
import notify, { errorTone } from '../../lib/notify';
import { useNavigate } from 'react-router-dom';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import { Lock, KeyRound, Bell, HelpCircle, LogOut, ChevronRight, X } from 'lucide-react';

export default function AdminAkun() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const namaAdmin = user.nama || user.username || 'Admin Pesantren';
  const emailAdmin = user.email || `${user.username || 'admin'}@pesantren.id`;
  const noHpAdmin = user.no_hp || '0812-3456-7890';
  const inisial = namaAdmin
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const tanggalHariIni = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const [showModalPass, setShowModalPass] = useState(false);
  const [passForm, setPassForm] = useState({ lama: '', baru: '', konfirmasi: '' });
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  // State Modal Reset Password Ustadz & Wali
  const [showModalReset, setShowModalReset] = useState(false);
  const [tabReset, setTabReset] = useState('ustadz');
  const [daftarAkun, setDaftarAkun] = useState({ ustadz: [], wali: [] });
  const [loadingAkun, setLoadingAkun] = useState(false);

  const bukaModalReset = async () => {
    setShowModalReset(true);
    setLoadingAkun(true);
    try {
      const [resUstadz, resWali] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ustadz`),
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/wali`),
      ]);
      const jsonUstadz = await resUstadz.json();
      const jsonWali = await resWali.json();
      setDaftarAkun({
        ustadz: jsonUstadz.status === 'success' ? jsonUstadz.data : [],
        wali: jsonWali.status === 'success' ? jsonWali.data : [],
      });
    } catch (err) {
      notify.error('Gagal memuat daftar akun.');
    } finally {
      setLoadingAkun(false);
    }
  };

  const handleResetPassword = async (role, id, nama) => {
    const lanjut = await notify.confirm({
      tone: 'warning',
      title: 'Reset kata sandi?',
      message: `Kata sandi "${nama}" akan dikembalikan ke default (123456).`,
      confirmText: 'Ya, reset',
    });
    if (!lanjut) return;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/admin/reset-password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, id }),
      });
      const json = await res.json();
      if (json.status === 'success') {
        notify.success(json.message || 'Kata sandi berhasil direset ke default.');
      } else {
        notify.error(json.message || 'Gagal mereset kata sandi.');
      }
    } catch (err) {
      notify.error('Gagal terhubung ke server backend.');
    }
  };

  const handleUbahPassword = async (e) => {
    e.preventDefault();
    if (!passForm.lama || !passForm.baru) {
      setStatusMsg({ type: 'error', text: 'Semua kolom kata sandi wajib diisi.' });
      return;
    }
    if (passForm.baru !== passForm.konfirmasi) {
      setStatusMsg({ type: 'error', text: 'Konfirmasi kata sandi baru tidak cocok.' });
      return;
    }

    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/users/password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'admin',
          id: user.id_user || user.id,
          username: user.username,
          password_lama: passForm.lama,
          password_baru: passForm.baru,
        }),
      });
      const json = await res.json();
      if (json.status === 'success') {
        setStatusMsg({ type: 'success', text: json.message });
        setPassForm({ lama: '', baru: '', konfirmasi: '' });
        setTimeout(() => {
          setShowModalPass(false);
          setStatusMsg({ type: '', text: '' });
        }, 1200);
      } else {
        setStatusMsg({ type: 'error', text: json.message || 'Gagal mengubah kata sandi.' });
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: 'Gagal terhubung ke server backend.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <MobileLayout bottomNav={<BottomNav role="admin" />}>
      <HeaderMosque showBack={true} backTo="/admin" center={true}>
        <div className="w-16 h-16 rounded-full bg-[#F5B82E] text-[#084B73] font-bold text-xl flex items-center justify-center mx-auto mb-2 shadow-md">
          {inisial || 'AD'}
        </div>
        <h1 className="text-base font-bold">{namaAdmin}</h1>
        <span className="inline-block mt-1 text-[10px] bg-white/20 px-3 py-0.5 rounded-full">
          Administrator · Aktif
        </span>
      </HeaderMosque>

      <div className="relative z-10 px-4 -mt-8 space-y-4">
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 divide-y divide-gray-100 text-xs">
          <div className="py-2.5 flex justify-between">
            <span className="text-gray-500">Email / Username</span>
            <span className="font-semibold text-gray-800">{emailAdmin}</span>
          </div>
          <div className="py-2.5 flex justify-between">
            <span className="text-gray-500">Nomor HP</span>
            <span className="font-semibold text-gray-800">{noHpAdmin}</span>
          </div>
          <div className="py-2.5 flex justify-between">
            <span className="text-gray-500">Terakhir masuk</span>
            <span className="font-semibold text-gray-800">{tanggalHariIni}</span>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-3 shadow-sm border border-gray-100 divide-y divide-gray-50 text-xs">
          <button
            onClick={() => {
              setStatusMsg({ type: '', text: '' });
              setShowModalPass(true);
            }}
            className="w-full p-3 flex items-center justify-between"
          >
            <span className="flex items-center gap-2.5 font-medium text-gray-700">
              <Lock size={16} className="text-[#0B6E99]" /> Ubah Kata Sandi Admin
            </span>
            <ChevronRight size={16} className="text-gray-400" />
          </button>
          <button
            onClick={bukaModalReset}
            className="w-full p-3 flex items-center justify-between"
          >
            <span className="flex items-center gap-2.5 font-medium text-gray-700">
              <KeyRound size={16} className="text-[#0B6E99]" /> Reset Sandi Ustadz &amp; Wali
            </span>
            <ChevronRight size={16} className="text-gray-400" />
          </button>
          <button onClick={() => notify.info('Pengaturan notifikasi aktif.')} className="w-full p-3 flex items-center justify-between">
            <span className="flex items-center gap-2.5 font-medium text-gray-700">
              <Bell size={16} className="text-[#0B6E99]" /> Notifikasi
            </span>
            <ChevronRight size={16} className="text-gray-400" />
          </button>
          <button onClick={() => notify.info('Panduan penggunaan sistem tersedia.')} className="w-full p-3 flex items-center justify-between">
            <span className="flex items-center gap-2.5 font-medium text-gray-700">
              <HelpCircle size={16} className="text-[#0B6E99]" /> Bantuan &amp; Panduan
            </span>
            <ChevronRight size={16} className="text-gray-400" />
          </button>
        </div>

        <button
          onClick={() => {
            localStorage.removeItem('user');
            navigate('/login', { replace: true });
          }}
          className="w-full py-3.5 rounded-2xl bg-red-50 text-red-600 font-semibold text-xs flex items-center justify-center gap-2"
        >
          <LogOut size={16} />
          <span>Keluar</span>
        </button>
      </div>

      {/* Modal Ubah Kata Sandi Admin */}
      {showModalPass && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-[390px] rounded-3xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-800">Ubah Kata Sandi</h3>
              <button onClick={() => setShowModalPass(false)} className="p-1 text-gray-400">
                <X size={18} />
              </button>
            </div>

            {statusMsg.text && (
  <Alert tone={statusMsg.type === 'success' ? 'success' : errorTone(statusMsg.text)}>{statusMsg.text}</Alert>
)}

            <form onSubmit={handleUbahPassword} className="space-y-3">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Kata Sandi Lama</label>
                <input
                  type="password"
                  value={passForm.lama}
                  onChange={(e) => setPassForm({ ...passForm, lama: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Kata Sandi Baru</label>
                <input
                  type="password"
                  value={passForm.baru}
                  onChange={(e) => setPassForm({ ...passForm, baru: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Konfirmasi Kata Sandi Baru</label>
                <input
                  type="password"
                  value={passForm.konfirmasi}
                  onChange={(e) => setPassForm({ ...passForm, konfirmasi: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-xl bg-[#0B6E99] text-white font-semibold disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan Kata Sandi'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reset Kata Sandi Ustadz & Wali */}
      {showModalReset && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-[390px] rounded-3xl p-5 space-y-3 text-xs max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-800">Reset Sandi ke Default (123456)</h3>
              <button onClick={() => setShowModalReset(false)} className="p-1 text-gray-400">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTabReset('ustadz')}
                className={`py-2 rounded-xl font-semibold border ${
                  tabReset === 'ustadz'
                    ? 'bg-[#E3F1FB] border-[#0B6E99] text-[#0B6E99]'
                    : 'bg-gray-50 border-gray-200 text-gray-600'
                }`}
              >
                Akun Ustadz ({daftarAkun.ustadz.length})
              </button>
              <button
                type="button"
                onClick={() => setTabReset('wali')}
                className={`py-2 rounded-xl font-semibold border ${
                  tabReset === 'wali'
                    ? 'bg-[#E3F1FB] border-[#0B6E99] text-[#0B6E99]'
                    : 'bg-gray-50 border-gray-200 text-gray-600'
                }`}
              >
                Akun Wali ({daftarAkun.wali.length})
              </button>
            </div>

            <div className="overflow-y-auto divide-y divide-gray-100 pr-1">
              {loadingAkun ? (
                <p className="text-center text-gray-400 py-6">Memuat daftar akun...</p>
              ) : tabReset === 'ustadz' ? (
                daftarAkun.ustadz.map((u) => (
                  <div key={u.id_ustadz} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-gray-800">{u.nama_ustadz}</p>
                      <p className="text-[11px] text-gray-500">HP: {u.no_hp}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetPassword('ustadz', u.id_ustadz, u.nama_ustadz)}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 font-semibold border border-amber-200"
                    >
                      Reset
                    </button>
                  </div>
                ))
              ) : (
                daftarAkun.wali.map((w) => (
                  <div key={w.id_wali} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-gray-800">{w.nama_wali}</p>
                      <p className="text-[11px] text-gray-500">
                        HP: {w.no_hp} {w.nama_anak ? `· Wali ${w.nama_anak}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetPassword('wali', w.id_wali, w.nama_wali)}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 font-semibold border border-amber-200"
                    >
                      Reset
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </MobileLayout>
  );
}