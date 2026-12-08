import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileLayout from '../components/MobileLayout';
import {
  BookOpen,
  Users,
  Award,
  ArrowRight,
  ArrowLeft,
  Plus,
  Trash2,
  CheckCircle2,
  Check,
  X,
  Camera,
  RotateCcw,
  MoreVertical,
} from 'lucide-react';
import defaultLogo from '../assets/logo-mark.png';
import Carousel from '../components/Carousel';
import CountUp from '../components/CountUp';
import notify from '../lib/notify';

const DEFAULT_PROFIL_DATA = {
  logo_url: '',
  nama_lembaga: 'Rumah Alquran Babussalam',
  sub_lokasi: 'Karangsentul',
  deskripsi_profil:
    "Tempat belajar Al-Qur'an untuk anak hingga remaja, dengan jadwal terstruktur dalam 4 sesi (13.00, 14.00, 16.00, 19.30) bersama para ustadz pembimbing.",
  visi: 'Terwujudnya masjid sebagai pusat ibadah dan pembinaan Qur’ani yang berdaya untuk membangun kesejahteraan dan kemandirian ekonomi umat.',
  misi: [
    {
      judul: '1. Memakmurkan Masjid sebagai Rumah Allah (Baitullah)',
      poin: [
        'Menyelenggarakan ibadah yang khusyuk, teratur, dan sesuai tuntunan syariat.',
        'Meningkatkan kualitas pelayanan jamaah melalui kegiatan keagamaan yang ramah, tertib, dan inklusif.',
        'Membangun budaya masjid yang bersih, aman, dan nyaman bagi seluruh jamaah.',
      ],
    },
    {
      judul: "2. Menguatkan Pembinaan dan Pendidikan Qur'ani (Baitul Qur'an)",
      poin: [
        "Menyelenggarakan program tahsin, tahfiz, dan tadabbur Al-Qur'an untuk semua usia.",
        'Mengembangkan kegiatan belajar-mengajar keislaman yang sistematis, terstruktur, dan berkelanjutan.',
        "Memberdayakan guru/ustadz melalui pelatihan dan peningkatan kompetensi pengajar Qur'ani.",
      ],
    },
    {
      judul: '3. Mengoptimalkan Fungsi Sosial Masjid (Baitul Mal)',
      poin: [
        'Mengelola zakat, infak, sedekah, dan wakaf secara amanah, transparan, dan profesional.',
        'Menyalurkan dana sosial untuk mustahik dengan prinsip tepat sasaran dan memberdayakan.',
        'Menginisiasi program kepedulian sosial: santunan, layanan kesehatan, beasiswa, dan bantuan bagi masyarakat rentan.',
      ],
    },
    {
      judul: '4. Mengembangkan Fungsi Ekonomi Umat (Baitul Muamalah)',
      poin: [
        'Mendorong kemandirian ekonomi jamaah melalui pelatihan kewirausahaan, koperasi masjid, dan UMKM syariah.',
        'Menjalin kemitraan strategis dengan lembaga ekonomi syariah untuk pengembangan usaha umat.',
        'Mewujudkan ekosistem ekonomi masjid yang berprinsip keadilan, keberkahan, dan keberlanjutan.',
      ],
    },
    {
      judul: '5. Memperkuat Manajemen Masjid yang Profesional',
      poin: [
        'Mengembangkan tata kelola masjid yang transparan, akuntabel, dan berbasis partisipasi jamaah.',
        'Mengoptimalkan teknologi informasi untuk layanan administrasi, publikasi kegiatan, dan pelaporan keuangan.',
        'Membangun kolaborasi dengan pemerintah, lembaga pendidikan, dan komunitas masyarakat.',
      ],
    },
  ],
  struktur: [
    { jabatan: 'Pembina', nama: 'H. Ahmad Subagyo' },
    { jabatan: 'Ketua', nama: 'Pak Sae' },
    { jabatan: 'Sekretaris & Bendahara', nama: 'Ust. Sulaiman' },
    { jabatan: 'Koordinator Ustadz', nama: 'Ustadz Hasan' },
  ],
  filosofi_logo:
    "Tulisan Rumah Quran berwarna kuning memiliki makna optimis dalam menginisiasi dan dibukanya Rumah Qur'an. Tulisan Babussalam Karangsentul berwarna biru memiliki makna kedamaian dan memberikan rasa aman bagi yang belajar di dalamnya.",
};

export default function BerandaPublik() {
  const navigate = useNavigate();
  const fileLogoInputRef = useRef(null);

  const storedUser = (() => {
    try {
      const raw = localStorage.getItem('user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const isLoggedIn = Boolean(storedUser && storedUser.role);
  const isAdmin = storedUser?.role === 'admin';

  const dashboardPath =
    storedUser?.role === 'admin'
      ? '/admin'
      : storedUser?.role === 'ustadz'
      ? '/ustadz'
      : storedUser?.role === 'wali'
      ? '/wali'
      : '/login';

  const [profilData, setProfilData] = useState(DEFAULT_PROFIL_DATA);
  const [editingCard, setEditingCard] = useState(null);
  const [draft, setDraft] = useState(DEFAULT_PROFIL_DATA);
  const [jumlahKelas, setJumlahKelas] = useState(16);
  const [jumlahUstadz, setJumlahUstadz] = useState(4);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchSemuaData = async () => {
      try {
        const [resProfil, resKelas, resUstadz] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/profil`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kelas`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ustadz`),
        ]);
        const jsonProfil = await resProfil.json();
        const jsonKelas = await resKelas.json();
        const jsonUstadz = await resUstadz.json();

        if (jsonProfil.status === 'success' && jsonProfil.data) {
          setProfilData({ ...DEFAULT_PROFIL_DATA, ...jsonProfil.data });
        }
        if (jsonKelas.status === 'success' && jsonKelas.data.length > 0) {
          setJumlahKelas(jsonKelas.data.length);
        }
        if (jsonUstadz.status === 'success' && jsonUstadz.data.length > 0) {
          setJumlahUstadz(jsonUstadz.data.length);
        }
      } catch (err) {
        console.error('Gagal memuat data profil publik:', err);
      }
    };
    fetchSemuaData();
  }, []);

  // Hanya Admin yang dapat mengedit profil publik (via klik 2x maupun ikon titik 3)
  const mulaiEditCard = (cardName) => {
    if (!isAdmin || editingCard === cardName) return;
    setDraft(JSON.parse(JSON.stringify(profilData)));
    setEditingCard(cardName);
  };

  const batalEditCard = () => {
    setEditingCard(null);
  };

  const simpanEditCard = async () => {
    if (!isAdmin) return;
    setSaving(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/profil`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const json = await res.json();
      if (json.status === 'success') {
        setProfilData(draft);
        setEditingCard(null);
        notify.success('Perubahan profil berhasil disimpan ke database.');
      } else {
        notify.error(json.message || 'Gagal menyimpan perubahan profil.');
      }
    } catch (err) {
      notify.error('Gagal terhubung ke server backend. Pastikan server sudah berjalan.');
    } finally {
      setSaving(false);
    }
  };

  const handlePilihFileLogo = (e) => {
    const file = e.target.files?.[0];
    if (!file || !isAdmin) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        let width = img.width;
        let height = img.height;

        if (width > height && width > maxSide) {
          height = Math.round((height * maxSide) / width);
          width = maxSide;
        } else if (height > maxSide) {
          width = Math.round((width * maxSide) / height);
          height = maxSide;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const compressedBase64 = canvas.toDataURL('image/png', 0.9);
        setDraft((prev) => ({ ...prev, logo_url: compressedBase64 }));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const ubahStruktur = (idx, field, val) => {
    setDraft((prev) => ({
      ...prev,
      struktur: prev.struktur.map((item, i) => (i === idx ? { ...item, [field]: val } : item)),
    }));
  };

  const tambahStruktur = () => {
    setDraft((prev) => ({
      ...prev,
      struktur: [...prev.struktur, { jabatan: '', nama: '' }],
    }));
  };

  const hapusStruktur = (idx) => {
    setDraft((prev) => ({
      ...prev,
      struktur: prev.struktur.filter((_, i) => i !== idx),
    }));
  };

  const ubahJudulMisi = (misiIdx, val) => {
    setDraft((prev) => ({
      ...prev,
      misi: prev.misi.map((m, i) => (i === misiIdx ? { ...m, judul: val } : m)),
    }));
  };

  const ubahPoinMisi = (misiIdx, poinIdx, val) => {
    setDraft((prev) => ({
      ...prev,
      misi: prev.misi.map((m, i) =>
        i === misiIdx
          ? { ...m, poin: m.poin.map((p, j) => (j === poinIdx ? val : p)) }
          : m
      ),
    }));
  };

  const renderTombolAksiInline = () => (
    <div className="flex items-center justify-end gap-2 mt-3 pt-2.5 border-t border-gray-100">
      <button
        type="button"
        onClick={batalEditCard}
        disabled={saving}
        className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 text-[11px] font-semibold flex items-center gap-1"
      >
        <X size={13} />
        <span>Batal</span>
      </button>
      <button
        type="button"
        onClick={simpanEditCard}
        disabled={saving}
        className="px-3.5 py-1.5 rounded-xl bg-[#0B6E99] hover:bg-[#084B73] text-white text-[11px] font-semibold flex items-center gap-1 shadow-sm disabled:opacity-60"
      >
        <Check size={13} />
        <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
      </button>
    </div>
  );

  const renderTombolTitikTiga = (cardName, titleText) => {
    if (!isAdmin || editingCard === cardName) return null;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          mulaiEditCard(cardName);
        }}
        className="p-1.5 -mr-1.5 text-gray-400 hover:text-gray-700 rounded-lg transition-colors"
        title={titleText}
      >
        <MoreVertical size={17} />
      </button>
    );
  };

  const logoDitampilkan =
    editingCard === 'header'
      ? draft.logo_url || defaultLogo
      : profilData.logo_url || defaultLogo;

  return (
    <MobileLayout>
      {/* Header Hijau Gradasi */}
      <div
        onDoubleClick={() => mulaiEditCard('header')}
        title={isAdmin ? 'Klik 2x atau ketuk titik tiga untuk mengedit header lembaga' : undefined}
        className="app-header header-anim relative z-0 overflow-hidden text-white pt-8 pb-16 px-6 rounded-b-[36px] text-center shadow-[0_14px_30px_-12px_rgba(6,57,90,.65)] select-none"
      >
        <div className="absolute -top-12 -left-10 w-40 h-40 rounded-full bg-[#5FA3D3]/30 animate-headerFloat pointer-events-none" />
        <div className="absolute top-16 -right-10 w-32 h-32 rounded-full bg-[#F5B82E]/20 animate-headerFloat pointer-events-none" style={{ animationDelay: '-3s' }} />
        {isLoggedIn && (
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => navigate(dashboardPath)}
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
              title="Kembali ke Beranda"
            >
              <ArrowLeft size={16} />
            </button>
            {isAdmin && editingCard !== 'header' && (
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-emerald-100/90 bg-white/10 px-2.5 py-1 rounded-full">
                  Klik 2x / ⋮ untuk edit
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    mulaiEditCard('header');
                  }}
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
                  title="Edit Header & Logo Lembaga"
                >
                  <MoreVertical size={16} />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Kotak Logo */}
        <div className="relative w-24 h-24 mx-auto mb-3 animate-floaty">
          <div className="w-24 h-24 logo-tile rounded-[28px] p-2 flex items-center justify-center shadow-xl overflow-hidden animate-pulseRing">
            <img
              src={logoDitampilkan}
              alt="Logo Rumah Alquran Babussalam"
              className="w-full h-full object-contain block"
            />
          </div>

          {editingCard === 'header' && isAdmin && (
            <>
              <input
                ref={fileLogoInputRef}
                type="file"
                accept="image/png, image/jpeg, image/webp"
                onChange={handlePilihFileLogo}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileLogoInputRef.current?.click()}
                className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-white text-[#084B73] shadow-md flex items-center justify-center hover:bg-emerald-50 border border-emerald-200"
                title="Ganti Logo Lembaga"
              >
                <Camera size={14} />
              </button>
            </>
          )}
        </div>

        {editingCard === 'header' ? (
          <div className="max-w-[280px] mx-auto space-y-2 text-left">
            {isAdmin && (
              <div className="flex items-center justify-center gap-2 pb-1">
                <button
                  type="button"
                  onClick={() => fileLogoInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-[10px] font-semibold inline-flex items-center gap-1"
                >
                  <Camera size={11} />
                  <span>Ganti Logo</span>
                </button>
                {draft.logo_url && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, logo_url: '' })}
                    className="px-2.5 py-1 rounded-full bg-red-500/80 hover:bg-red-500 text-white text-[10px] font-semibold inline-flex items-center gap-1"
                  >
                    <RotateCcw size={11} />
                    <span>Default</span>
                  </button>
                )}
              </div>
            )}

            <input
              type="text"
              value={draft.nama_lembaga}
              onChange={(e) => setDraft({ ...draft, nama_lembaga: e.target.value })}
              className="w-full px-3 py-1.5 rounded-xl bg-white text-gray-800 text-sm font-bold text-center"
              autoFocus
            />
            <input
              type="text"
              value={draft.sub_lokasi}
              onChange={(e) => setDraft({ ...draft, sub_lokasi: e.target.value })}
              className="w-full px-3 py-1 rounded-xl bg-white/95 text-gray-700 text-xs text-center"
            />
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={batalEditCard}
                disabled={saving}
                className="px-3 py-1 rounded-lg bg-white/20 text-white text-[11px] font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={simpanEditCard}
                disabled={saving}
                className="px-3 py-1 rounded-lg bg-[#F5B82E] text-[#084B73] text-[11px] font-bold"
              >
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        ) : (
          <>
            <h1 className="relative text-xl font-extrabold leading-snug">{profilData.nama_lembaga}</h1>
            <p className="text-sm text-emerald-100 mt-0.5">{profilData.sub_lokasi}</p>
          </>
        )}
      </div>

      {/* Kontainer Kartu */}
      <div className="relative z-10 px-4 -mt-7 pb-8 space-y-4">
        {/* Statistik ringkas */}
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { n: jumlahKelas, label: 'Kelas' },
            { n: 4, label: 'Sesi / Hari' },
            { n: jumlahUstadz, label: 'Ustadz' },
          ].map((st) => (
            <div key={st.label} className="bg-white rounded-2xl py-3.5 text-center shadow-sm border border-gray-100">
              <div className="text-2xl font-extrabold text-[#0B6E99]"><CountUp to={st.n} /></div>
              <div className="text-[10px] font-semibold text-gray-500 mt-0.5">{st.label}</div>
            </div>
          ))}
        </div>

        {/* Kartu Profil */}
        <div
          onDoubleClick={() => mulaiEditCard('profil')}
          title={isAdmin ? 'Klik 2x atau ketuk titik tiga untuk mengedit profil' : undefined}
          className={`bg-white rounded-3xl p-5 shadow-sm border transition-colors ${
            editingCard === 'profil'
              ? 'border-[#0B6E99] ring-2 ring-[#0B6E99]/15'
              : 'border-gray-100'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <BookOpen size={18} className="text-[#0B6E99]" />
              <h2 className="text-sm font-bold text-gray-800">Profil</h2>
            </div>
            {renderTombolTitikTiga('profil', 'Edit Profil')}
          </div>

          {editingCard === 'profil' ? (
            <div>
              <textarea
                rows={4}
                value={draft.deskripsi_profil}
                onChange={(e) => setDraft({ ...draft, deskripsi_profil: e.target.value })}
                className="w-full p-3 rounded-2xl bg-gray-50 border border-gray-200 text-xs text-gray-700 leading-relaxed focus:outline-none focus:border-[#0B6E99]"
                autoFocus
              />
              {renderTombolAksiInline()}
            </div>
          ) : (
            <p className="text-xs text-gray-600 leading-relaxed">{profilData.deskripsi_profil}</p>
          )}

          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center gap-4 text-[11px] text-gray-500">
            <span>
              Total Kelas: <strong className="text-gray-800">{jumlahKelas} Kelas</strong>
            </span>
            <span>
              Pengajar Aktif: <strong className="text-[#0B6E99]">{jumlahUstadz} Ustadz</strong>
            </span>
          </div>
        </div>

        {/* Kartu Visi & Misi */}
        <div
          onDoubleClick={() => mulaiEditCard('visimisi')}
          title={isAdmin ? 'Klik 2x atau ketuk titik tiga untuk mengedit Visi & Misi' : undefined}
          className={`bg-white rounded-3xl p-5 shadow-sm border space-y-3 transition-colors ${
            editingCard === 'visimisi'
              ? 'border-[#0B6E99] ring-2 ring-[#0B6E99]/15'
              : 'border-gray-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-800">Visi &amp; Misi</h2>
            {renderTombolTitikTiga('visimisi', 'Edit Visi & Misi')}
          </div>

          {editingCard === 'visimisi' ? (
            <div className="space-y-3">
              <div className="bg-[#E3F1FB] rounded-2xl p-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B6E99] block mb-1">
                  Visi
                </span>
                <textarea
                  rows={3}
                  value={draft.visi}
                  onChange={(e) => setDraft({ ...draft, visi: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-white border border-emerald-200 text-xs text-gray-700 leading-relaxed focus:outline-none focus:border-[#0B6E99]"
                  autoFocus
                />
              </div>

              <div className="bg-gray-50 rounded-2xl p-3 space-y-2.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block">
                  Misi
                </span>
                {draft.misi.map((item, mIdx) => (
                  <div
                    key={mIdx}
                    className="bg-white rounded-xl p-3 border border-gray-200/80 space-y-2"
                  >
                    <input
                      type="text"
                      value={item.judul}
                      onChange={(e) => ubahJudulMisi(mIdx, e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-xs font-bold text-gray-800"
                    />
                    {item.poin.map((teks, pIdx) => (
                      <textarea
                        key={pIdx}
                        rows={2}
                        value={teks}
                        onChange={(e) => ubahPoinMisi(mIdx, pIdx, e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-[11px] text-gray-600 leading-relaxed"
                      />
                    ))}
                  </div>
                ))}
              </div>
              {renderTombolAksiInline()}
            </div>
          ) : (
            <>
              <div className="bg-[#E3F1FB] rounded-2xl p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B6E99]">
                  Visi
                </span>
                <p className="text-xs text-gray-700 mt-1 leading-relaxed">{profilData.visi}</p>
              </div>
              <div className="bg-gray-50 rounded-2xl p-3.5 space-y-2.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block">
                  Misi
                </span>
                <Carousel
                  interval={6500}
                  arrows
                  dotsClass="bg-[#0B6E99]"
                  slides={profilData.misi.map((item, mIdx) => (
                    <div
                      key={mIdx}
                      className="bg-white rounded-xl p-3 px-9 border border-gray-100 space-y-1.5 min-h-[190px]"
                    >
                      <h3 className="text-xs font-bold text-gray-800 leading-snug">{item.judul}</h3>
                      <ul className="list-disc pl-4 space-y-1 text-[11px] text-gray-600 leading-relaxed">
                        {item.poin.map((teks, idx) => (
                          <li key={idx}>{teks}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                />
              </div>
            </>
          )}
        </div>

        {/* Kartu Struktur Organisasi */}
        <div
          onDoubleClick={() => mulaiEditCard('struktur')}
          title={
            isAdmin ? 'Klik 2x atau ketuk titik tiga untuk mengedit Struktur Organisasi' : undefined
          }
          className={`bg-white rounded-3xl p-5 shadow-sm border transition-colors ${
            editingCard === 'struktur'
              ? 'border-[#0B6E99] ring-2 ring-[#0B6E99]/15'
              : 'border-gray-100'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Users size={18} className="text-[#0B6E99]" />
              <h2 className="text-sm font-bold text-gray-800">Struktur Organisasi</h2>
            </div>
            {editingCard === 'struktur' ? (
              <button
                type="button"
                onClick={tambahStruktur}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B6E99] hover:underline"
              >
                <Plus size={13} />
                <span>Tambah</span>
              </button>
            ) : (
              renderTombolTitikTiga('struktur', 'Edit Struktur Organisasi')
            )}
          </div>

          {editingCard === 'struktur' ? (
            <div className="space-y-2 text-xs">
              {draft.struktur.map((row, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="Jabatan"
                    value={row.jabatan}
                    onChange={(e) => ubahStruktur(idx, 'jabatan', e.target.value)}
                    className="w-1/2 px-2.5 py-2 rounded-xl bg-gray-50 border border-gray-200 text-gray-800"
                  />
                  <input
                    type="text"
                    placeholder="Nama"
                    value={row.nama}
                    onChange={(e) => ubahStruktur(idx, 'nama', e.target.value)}
                    className="w-1/2 px-2.5 py-2 rounded-xl bg-gray-50 border border-gray-200 text-gray-800"
                  />
                  <button
                    type="button"
                    onClick={() => hapusStruktur(idx)}
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg shrink-0"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              {renderTombolAksiInline()}
            </div>
          ) : (
            <div className="divide-y divide-gray-100 text-xs">
              {profilData.struktur.map((row, idx) => (
                <div key={idx} className="py-2.5 flex justify-between gap-3">
                  <span className="text-gray-500">{row.jabatan}</span>
                  <span className="font-semibold text-gray-800 text-right">{row.nama}</span>
                </div>
              ))}
              <div className="py-2.5 flex justify-between">
                <span className="text-gray-500">Ustadz/Ustadzah</span>
                <span className="font-semibold text-[#0B6E99]">{jumlahUstadz} Pengajar Aktif</span>
              </div>
            </div>
          )}
        </div>

        {/* Kartu Filosofi Logo */}
        <div
          onDoubleClick={() => mulaiEditCard('filosofi')}
          title={
            isAdmin ? 'Klik 2x atau ketuk titik tiga untuk mengedit Filosofi Logo' : undefined
          }
          className={`bg-white rounded-3xl p-5 shadow-sm border transition-colors ${
            editingCard === 'filosofi'
              ? 'border-[#0B6E99] ring-2 ring-[#0B6E99]/15'
              : 'border-gray-100'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Award size={18} className="text-[#F5B82E]" />
              <h2 className="text-sm font-bold text-gray-800">Filosofi Logo</h2>
            </div>
            {renderTombolTitikTiga('filosofi', 'Edit Filosofi Logo')}
          </div>

          {editingCard === 'filosofi' ? (
            <div>
              <textarea
                rows={4}
                value={draft.filosofi_logo}
                onChange={(e) => setDraft({ ...draft, filosofi_logo: e.target.value })}
                className="w-full p-3 rounded-2xl bg-gray-50 border border-gray-200 text-xs text-gray-700 leading-relaxed focus:outline-none focus:border-[#0B6E99]"
                autoFocus
              />
              {renderTombolAksiInline()}
            </div>
          ) : (
            <p className="text-xs text-gray-600 leading-relaxed">{profilData.filosofi_logo}</p>
          )}
        </div>

        {/* Tombol Bawah */}
        {isLoggedIn ? (
          <button
            type="button"
            onClick={() => navigate(dashboardPath)}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#0B6E99] hover:bg-[#084B73] text-white font-semibold text-sm shadow-md flex items-center justify-center gap-2 transition-colors"
          >
            <ArrowLeft size={18} />
            <span>Kembali ke Beranda</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#0B6E99] hover:bg-[#084B73] text-white font-semibold text-sm shadow-md flex items-center justify-center gap-2 transition-colors"
          >
            <span>Masuk ke Sistem</span>
            <ArrowRight size={18} />
          </button>
        )}
      </div>

    </MobileLayout>
  );
}