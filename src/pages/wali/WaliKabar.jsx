import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import {
  BookOpen,
  Award,
  CheckCircle2,
  FileText,
  Download,
  Bell,
  ChevronRight,
} from 'lucide-react';

export default function WaliKabar() {
  const navigate = useNavigate();
  const [daftarKabar, setDaftarKabar] = useState([]);
  const [daftarTugas, setDaftarTugas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [namaUstadzKelas, setNamaUstadzKelas] = useState('Ustadz');

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const idWali = user.id_wali || user.id || 'guest';
  const dismissedKey = `wali_dismissed_notif_${idWali}`;

  const getDismissed = () => {
    try {
      return JSON.parse(
        localStorage.getItem(dismissedKey) || '{"kabar":[],"ujian":[]}'
      );
    } catch {
      return { kabar: [], ujian: [] };
    }
  };

  const markAsDismissed = (type, id) => {
    const current = getDismissed();
    const numId = Number(id);
    if (type === 'kabar' && !current.kabar.includes(numId)) {
      current.kabar.push(numId);
    } else if (type === 'ujian' && !current.ujian.includes(numId)) {
      current.ujian.push(numId);
    }
    localStorage.setItem(dismissedKey, JSON.stringify(current));
  };

  useEffect(() => {
    const fetchKabarDanTugas = async () => {
      try {
        setLoading(true);
        const [resKabar, resUjian, resWali] = await Promise.all([
          fetch(
            idWali !== 'guest'
              ? `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kabar?id_wali=${idWali}`
              : `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kabar`
          ),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ujian`),
          idWali !== 'guest'
            ? fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/wali/${idWali}`)
            : fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/santri`),
        ]);

        const jsonKabar = await resKabar.json();
        const jsonUjian = await resUjian.json();
        const jsonWali = await resWali.json();

        let kelasAnakIds = [];
        if (jsonWali.status === 'success') {
          const listSantri = jsonWali.santriList || jsonWali.data || [];
          kelasAnakIds = listSantri
            .map((s) => Number(s.id_kelas))
            .filter(Boolean);
          if (listSantri[0]?.nama_ustadz) {
            setNamaUstadzKelas(`Ust. ${listSantri[0].nama_ustadz}`);
          }
        }

        const dismissed = getDismissed();

        if (jsonUjian.status === 'success' && Array.isArray(jsonUjian.data)) {
          const tugasAktif = jsonUjian.data.filter(
            (u) =>
              u.status === 'aktif' &&
              u.file_pdf &&
              kelasAnakIds.includes(Number(u.id_kelas)) &&
              !dismissed.ujian.includes(Number(u.id_ujian))
          );
          setDaftarTugas(tugasAktif);
        }

        if (jsonKabar.status === 'success' && Array.isArray(jsonKabar.data)) {
          const kabarAktif = jsonKabar.data.filter(
            (k) => !dismissed.kabar.includes(Number(k.id_kabar))
          );
          setDaftarKabar(kabarAktif);
        }
      } catch (err) {
        console.error('Gagal memuat kabar & notifikasi:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchKabarDanTugas();
  }, [idWali]);

  // Menentukan tujuan halaman berdasarkan jenis notifikasi
  const getTujuanHalaman = (judul = '') => {
    const j = judul.toLowerCase();
    if (
      j.includes('laporan pertemuan') ||
      j.includes('evaluasi khusus pertemuan') ||
      j.includes('rps')
    ) {
      return '/wali/progres';
    }
    if (j.includes('nilai')) {
      return '/wali/nilai';
    }
    if (j.includes('kehadiran') || j.includes('absensi')) {
      return '/wali';
    }
    return '/wali';
  };

  // Saat card kabar diklik: hapus dari list & arahkan ke halaman tujuan
  const handleKlikKabar = (item) => {
    markAsDismissed('kabar', item.id_kabar);
    setDaftarKabar((prev) =>
      prev.filter((k) => Number(k.id_kabar) !== Number(item.id_kabar))
    );
    const tujuan = getTujuanHalaman(item.judul);
    navigate(tujuan);
  };

  // Saat card tugas PDF diklik/diunduh: hapus dari list & unduh PDF
  const handleKlikTugas = (tugas) => {
    markAsDismissed('ujian', tugas.id_ujian);
    setDaftarTugas((prev) =>
      prev.filter((t) => Number(t.id_ujian) !== Number(tugas.id_ujian))
    );

    if (tugas.file_pdf) {
      const link = document.createElement('a');
      link.href = tugas.file_pdf;
      link.download = tugas.nama_pdf || `${tugas.judul_ujian}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const renderIconKabar = (judul = '') => {
    const j = judul.toLowerCase();
    if (j.includes('nilai')) {
      return (
        <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
          <Award size={19} />
        </div>
      );
    }
    if (j.includes('kehadiran') || j.includes('absensi')) {
      return (
        <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-[#0B6E99] flex items-center justify-center shrink-0">
          <CheckCircle2 size={19} />
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
        <BookOpen size={19} />
      </div>
    );
  };

  const formatWaktuKabar = (tglStr) => {
    if (!tglStr) return '';
    const d = new Date(tglStr);
    if (Number.isNaN(d.getTime())) return tglStr;
    const tgl = d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const jam = d
      .toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      .replace(':', '.');
    return `${tgl}, ${jam}`;
  };

  const totalNotif = daftarTugas.length + daftarKabar.length;

  return (
    <MobileLayout bottomNav={<BottomNav role="wali" />}>
      <HeaderMosque
        title="Kabar & Notifikasi"
        subtitle={`Informasi terkini ananda · ${namaUstadzKelas}`}
        showBack={true}
        backTo="/wali"
      />

      <div className="relative z-10 px-4 -mt-8 pb-8">
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
          {loading ? (
            <p className="text-xs text-gray-400 text-center py-8">
              Memuat kabar &amp; notifikasi...
            </p>
          ) : totalNotif === 0 ? (
            <div className="text-center py-10 space-y-2">
              <div className="w-12 h-12 rounded-full bg-gray-50 text-gray-400 flex items-center justify-center mx-auto">
                <Bell size={20} />
              </div>
              <p className="text-xs font-semibold text-gray-700">
                Tidak ada notifikasi baru
              </p>
              <p className="text-[11px] text-gray-400">
                Semua pembaruan pembelajaran ananda sudah Anda baca.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {/* Daftar Tugas / Soal PDF Baru */}
              {daftarTugas.map((t) => {
                const labelJenis =
                  String(t.jenis_ujian || '').toLowerCase() === 'uts'
                    ? 'UTS'
                    : String(t.jenis_ujian || '').toLowerCase() === 'uas'
                    ? 'UAS'
                    : 'Latihan';

                return (
                  <div
                    key={`tugas-${t.id_ujian}`}
                    onClick={() => handleKlikTugas(t)}
                    className="py-4 first:pt-1 last:pb-1 flex items-start gap-3 cursor-pointer hover:bg-gray-50/80 rounded-2xl px-1.5 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-2xl bg-[#E3F1FB] text-[#0B6E99] flex items-center justify-center shrink-0 mt-0.5">
                      <FileText size={19} />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold bg-[#E3F1FB] text-[#0B6E99] px-2.5 py-0.5 rounded-full">
                          Tugas Baru ({labelJenis})
                        </span>
                        <span className="text-[11px] text-gray-400">
                          {t.nama_kelas || 'Kelas'} · Ust.{' '}
                          {t.nama_ustadz || 'Pengajar'}
                        </span>
                      </div>

                      <p className="text-[13px] font-bold text-gray-900">
                        {t.judul_ujian}
                      </p>

                      <p className="text-xs text-gray-500 leading-relaxed">
                        Ust. {t.nama_ustadz || 'Pengajar'} mengunggah lembar{' '}
                        {String(t.jenis_ujian || 'latihan').toLowerCase()} (
                        {t.nama_pdf || 'soal.pdf'}). Silakan unduh untuk
                        dipelajari bersama ananda.
                      </p>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleKlikTugas(t);
                        }}
                        className="mt-1 inline-flex items-center gap-1.5 bg-[#0B6E99] hover:bg-[#0a724d] text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-colors"
                      >
                        <Download size={13} />
                        <span>Unduh PDF</span>
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Daftar Notifikasi Kabar (Progres, Nilai, Kehadiran) */}
              {daftarKabar.map((k) => (
                <div
                  key={`kabar-${k.id_kabar}`}
                  onClick={() => handleKlikKabar(k)}
                  className="py-4 first:pt-1 last:pb-1 flex items-start gap-3 cursor-pointer hover:bg-gray-50/80 rounded-2xl px-1.5 transition-colors group"
                >
                  <div className="mt-0.5">{renderIconKabar(k.judul)}</div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] font-bold text-gray-900 group-hover:text-[#0B6E99] transition-colors">
                        {k.judul}
                      </p>
                      <ChevronRight
                        size={15}
                        className="text-gray-300 group-hover:text-[#0B6E99] shrink-0 mt-0.5"
                      />
                    </div>

                    <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                      {k.isi}
                    </p>

                    <p className="text-[11px] text-gray-400 pt-0.5">
                      {k.nama_ustadz ? `Ust. ${k.nama_ustadz} · ` : ''}
                      {formatWaktuKabar(k.tanggal_publikasi)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </MobileLayout>
  );
}