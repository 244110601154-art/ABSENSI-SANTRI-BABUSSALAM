import React, { useState } from 'react';
import Alert from '../components/Alert';
import notify, { errorTone } from '../lib/notify';
import { useNavigate } from 'react-router-dom';
import MobileLayout from '../components/MobileLayout';
import Carousel from '../components/Carousel';
import { ClipboardCheck, BookOpenCheck, BellRing, ShieldCheck, LogIn } from 'lucide-react';
import logoMark from '../assets/logo-mark.png';

const ROUTE_BY_ROLE = {
  admin: '/admin',
  ustadz: '/ustadz',
  wali: '/wali',
};

const AKUN_DB_CONTOH = {
  admin: {
    id: 'admin',
    password: '123',
    label: 'Admin DB: admin (jika sandi lama beda, reset di bawah)',
  },
  ustadz: {
    id: '08647628643',
    password: 'yusuffff',
    label: 'Ustadz DB: Yusuf (08647628643 / yusuffff)',
  },
  wali: {
    id: '08292637482',
    password: 'rarararara',
    label: 'Wali DB: Rara (08292637482 / rarararara)',
  },
};

export default function Login() {
  const [role, setRole] = useState('wali'); // 'admin' | 'wali' | 'ustadz'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    const inputId = identifier.trim();
    const inputPass = password.trim();

    if (!inputId || !inputPass) {
      setError('Nomor HP/Username dan Kata sandi wajib diisi.');
      return;
    }

    setLoading(true);
    setError('');

    const rawBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
    const apiBase = rawBase.endsWith('/api') ? rawBase.slice(0, -4) : rawBase;
    const endpoint = `${apiBase}/api/login`;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: role,
          username: inputId,
          password: inputPass,
        }),
      });

      const result = await response.json();

      if (response.ok && result.status === 'success') {
        localStorage.setItem('user', JSON.stringify(result.user));
        navigate(ROUTE_BY_ROLE[role]);
      } else {
        setError(result.message || 'Akun tidak ditemukan atau kata sandi salah.');
      }
    } catch (err) {
      setError(`Gagal terhubung ke server backend (${endpoint}).`);
    } finally {
      setLoading(false);
    }
  };

  const isiOtomatis = () => {
    const akun = AKUN_DB_CONTOH[role];
    setIdentifier(akun.id);
    setPassword(akun.password);
    setError('');
  };

  const slides = [
    { icon: null, title: 'Sistem Absensi Santri', desc: 'Rumah Alquran Babussalam Karangsentul' },
    { icon: ClipboardCheck, title: 'Absensi Praktis', desc: 'Ustadz mencatat kehadiran santri langsung dari ponsel.' },
    { icon: BookOpenCheck, title: 'Pantau Progres Hafalan', desc: 'Wali santri melihat perkembangan belajar setiap hari.' },
    { icon: BellRing, title: 'Kabar & Nilai Terkini', desc: 'Informasi kegiatan dan nilai langsung sampai ke wali.' },
  ].map((sl, i) => (
    <div key={i} className="text-center px-4 min-h-[190px] flex flex-col items-center justify-center">
      {sl.icon ? (
        <div className="w-24 h-24 rounded-[28px] bg-white/15 border border-white/25 backdrop-blur flex items-center justify-center mb-4 animate-floaty">
          <sl.icon size={44} className="text-[#F5B82E]" strokeWidth={1.8} />
        </div>
      ) : (
        <div className="w-24 h-24 rounded-[28px] logo-tile shadow-xl flex items-center justify-center mb-4 p-2 animate-floaty animate-pulseRing">
          <img src={logoMark} alt="Logo Rumah Qur'an Babussalam" className="w-full h-full object-contain" />
        </div>
      )}
      <h1 className="text-xl font-extrabold tracking-tight">{sl.title}</h1>
      <p className="text-xs text-sky-100 mt-1.5 max-w-[260px] leading-relaxed">{sl.desc}</p>
    </div>
  ));

  return (
    <MobileLayout>
      {/* Header biru dengan slider */}
      <div className="header-anim relative overflow-hidden text-white pt-10 pb-16 px-5 rounded-b-[40px] shadow-[0_18px_40px_-14px_rgba(6,57,90,.7)]">
        <div className="absolute -top-14 -left-10 w-44 h-44 rounded-full bg-[#5FA3D3]/30 animate-headerFloat pointer-events-none" />
        <div className="absolute top-20 -right-10 w-32 h-32 rounded-full bg-[#F5B82E]/20 animate-headerFloat pointer-events-none" style={{ animationDelay: '-3s' }} />
        <div className="relative z-10">
          <Carousel slides={slides} interval={4200} />
        </div>
      </div>

      {/* Form Card */}
      <div className="px-5 -mt-8 relative z-10">
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
          <label className="block text-xs font-semibold text-gray-500 mb-2">Masuk sebagai</label>
          <div className="grid grid-cols-3 gap-1.5 mb-5 p-1 rounded-2xl bg-gray-100">
            {[
              { id: 'wali', label: 'Wali Santri' },
              { id: 'ustadz', label: 'Ustadz' },
              { id: 'admin', label: 'Admin' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setRole(item.id);
                  setIdentifier('');
                  setPassword('');
                  setError('');
                }}
                className={`py-2 px-2 rounded-xl text-xs font-bold ${
                  role === item.id
                    ? 'bg-gradient-to-b from-[#3A89BC] to-[#0B6E99] text-white shadow-md'
                    : 'text-gray-500 hover:text-[#0B6E99]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {error && <Alert tone={errorTone(error)}>{error}</Alert>}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                {role === 'admin' ? 'Username Admin' : 'Nomor HP'}
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={role === 'admin' ? 'Contoh: admin' : 'Contoh: 08292637482'}
                className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#0B6E99]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Kata sandi</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:border-[#0B6E99]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-shine w-full py-3.5 rounded-xl bg-gradient-to-r from-[#0B6E99] to-[#3A89BC] disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-sky-900/30 mt-2 flex items-center justify-center gap-2"
            >
              <LogIn size={16} />
              {loading ? 'Memeriksa akun...' : 'Masuk'}
            </button>
          </form>

          {/* Bantuan Akun DB Cepat */}
          <div className="mt-4 p-3 rounded-2xl alert-card alert-info !flex-col !items-center text-center !pl-3">
            <p className="text-[11px] font-medium">{AKUN_DB_CONTOH[role].label}</p>
            <button
              type="button"
              onClick={isiOtomatis}
              className="mt-1.5 text-[11px] font-bold text-[#0B6E99] underline"
            >
              Klik untuk isi otomatis dari DB
            </button>
          </div>

          <p className="text-center text-xs text-gray-500 mt-4">
            Lupa kata sandi?{' '}
            <button
              type="button"
              onClick={() => notify.info('Silakan hubungi Admin Rumah Alquran Babussalam (0812-3456-7890) untuk reset kata sandi.')}
              className="text-[#0B6E99] font-semibold hover:underline"
            >
              Hubungi admin.
            </button>
          </p>
        </div>

        <button
          onClick={() => navigate('/profil')}
          className="w-full mt-4 py-3 text-xs font-bold text-white bg-white/15 hover:bg-white/25 backdrop-blur rounded-2xl border border-white/30 flex items-center justify-center gap-2"
        >
          <ShieldCheck size={15} />
          Lihat Profil &amp; Struktur Rumah Alquran
        </button>
      </div>
    </MobileLayout>
  );
}