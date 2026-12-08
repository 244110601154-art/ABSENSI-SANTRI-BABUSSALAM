import React, { useState, useEffect } from 'react';
import Alert from '../../components/Alert';
import notify, { errorTone } from '../../lib/notify';
import { useNavigate } from 'react-router-dom';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import { Lock, LogOut, ChevronRight, X } from 'lucide-react';

export default function UstadzAkun() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const [idUstadz, setIdUstadz] = useState(user.id_ustadz || user.id);
  const [namaUstadz, setNamaUstadz] = useState(user.nama || user.username || 'Ustadz Pengajar');
  const [noHp, setNoHp] = useState(user.no_hp || '-');
  const [kelasDiampu, setKelasDiampu] = useState('Memuat kelas...');

  const [showModalPass, setShowModalPass] = useState(false);
  const [passForm, setPassForm] = useState({ lama: '', baru: '', konfirmasi: '' });
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchProfilUstadz = async () => {
      try {
        const [resUstadz, resJadwal] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ustadz`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal`),
        ]);

        const jsonUstadz = await resUstadz.json();
        const jsonJadwal = await resJadwal.json();

        let idAktif = user.id_ustadz || user.id;

        if (jsonUstadz.status === 'success' && jsonUstadz.data.length > 0) {
          const kataKunci = (user.nama || user.username || '').toLowerCase().trim();

          const profil =
            jsonUstadz.data.find((u) => Number(u.id_ustadz) === Number(idAktif)) ||
            jsonUstadz.data.find(
              (u) => kataKunci && u.nama_ustadz && u.nama_ustadz.toLowerCase().trim() === kataKunci
            ) ||
            jsonUstadz.data.find(
              (u) => kataKunci && u.nama_ustadz && u.nama_ustadz.toLowerCase().includes(kataKunci)
            ) ||
            jsonUstadz.data[0];

          if (profil) {
            idAktif = profil.id_ustadz;
            setIdUstadz(profil.id_ustadz);
            setNamaUstadz(
              profil.nama_ustadz.toLowerCase().startsWith('ustadz')
                ? profil.nama_ustadz
                : `Ustadz ${profil.nama_ustadz}`
            );
            setNoHp(profil.no_hp || '-');
          }
        }

        if (jsonJadwal.status === 'success') {
          const jadwalSaya = jsonJadwal.data.filter(
            (j) => Number(j.id_ustadz) === Number(idAktif)
          );
          const daftarKelasUnik = [...new Set(jadwalSaya.map((j) => j.nama_kelas).filter(Boolean))];
          setKelasDiampu(
            daftarKelasUnik.length > 0 ? daftarKelasUnik.join(', ') : 'Belum ada jadwal kelas'
          );
        }
      } catch (err) {
        console.error('Gagal memuat profil ustadz:', err);
        setKelasDiampu('-');
      }
    };

    fetchProfilUstadz();
  }, [user.id_ustadz, user.id, user.nama, user.username]);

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
          role: 'ustadz',
          id: idUstadz,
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

  const inisial = namaUstadz
    .replace(/^ustadz\s+/i, '')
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

  return (
    <MobileLayout bottomNav={<BottomNav role="ustadz" />}>
      <HeaderMosque showBack={true} backTo="/ustadz" center={true}>
        <div className="w-16 h-16 rounded-full bg-[#F5B82E] text-[#084B73] font-bold text-xl flex items-center justify-center mx-auto mb-2 shadow-md">
          {inisial || 'US'}
        </div>
        <h1 className="text-base font-bold">{namaUstadz}</h1>
        <span className="inline-block mt-1 text-[10px] bg-white/20 px-3 py-0.5 rounded-full">
          Pengajar · Aktif
        </span>
      </HeaderMosque>

      <div className="relative z-10 px-4 -mt-8 space-y-4">
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 divide-y divide-gray-100 text-xs">
          <div className="py-2.5 flex justify-between gap-4">
            <span className="text-gray-500 shrink-0">Nomor HP (Login)</span>
            <span className="font-semibold text-gray-800 text-right">{noHp}</span>
          </div>
          <div className="py-2.5 flex justify-between gap-4">
            <span className="text-gray-500 shrink-0">Kelas diampu</span>
            <span className="font-semibold text-gray-800 text-right">{kelasDiampu}</span>
          </div>
          <div className="py-2.5 flex justify-between gap-4">
            <span className="text-gray-500 shrink-0">Terakhir masuk</span>
            <span className="font-semibold text-gray-800 text-right">{tanggalHariIni}</span>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-3 shadow-sm border border-gray-100 text-xs">
          <button
            onClick={() => {
              setStatusMsg({ type: '', text: '' });
              setShowModalPass(true);
            }}
            className="w-full p-3 flex items-center justify-between"
          >
            <span className="flex items-center gap-2.5 font-medium text-gray-700">
              <Lock size={16} className="text-[#0B6E99]" /> Ubah Kata Sandi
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

      {showModalPass && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-[390px] rounded-3xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-800">Ubah Kata Sandi Ustadz</h3>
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
    </MobileLayout>
  );
}