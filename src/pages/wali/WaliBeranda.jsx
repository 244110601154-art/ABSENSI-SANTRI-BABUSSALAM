import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import { ChevronRight, FileText, Download } from 'lucide-react';

function formatNamaUstadz(nama) {
  if (!nama) return '';
  const bersih = String(nama).trim();
  if (!bersih) return '';
  return /^ust(adz|adzah)?\.?\s/i.test(bersih) ? bersih : `Ust. ${bersih}`;
}

export default function WaliBeranda() {
  const navigate = useNavigate();
  const [selectedDay, setSelectedDay] = useState(() => new Date().getDate());
  const [waliData, setWaliData] = useState(null);
  const [santriList, setSantriList] = useState([]);
  const [selectedSantriId, setSelectedSantriId] = useState(null);
  const [absensiList, setAbsensiList] = useState([]);
  const [tugasList, setTugasList] = useState([]);
  const [downloadedIds, setDownloadedIds] = useState(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
      const idWali = storedUser.id_wali || storedUser.id || 'guest';
      const saved = JSON.parse(
        localStorage.getItem(`downloaded_tugas_wali_${idWali}`) || '[]'
      );
      return Array.isArray(saved) ? saved.map(Number) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(true);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const namaBulan = now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const namaBulanPendek = now.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay(); // 0 = Min, 1 = Sen, 2 = Sel, dst.

  useEffect(() => {
    const fetchWaliDashboard = async () => {
      try {
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        const idWali = storedUser.id_wali || storedUser.id;

        if (!idWali) {
          setLoading(false);
          return;
        }

        const [resWali, resUjian] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ustadz`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/wali/${idWali}`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ujian`),
        ]);

        const jsonWali = await resWali.json();
        const jsonUjian = await resUjian.json();

        if (jsonWali.status === 'success') {
          setWaliData(jsonWali.wali);
          setSantriList(jsonWali.santriList);
          setAbsensiList(jsonWali.absensi);
          if (jsonWali.santriList.length > 0) {
            setSelectedSantriId(jsonWali.santriList[0].id_santri);
          }
        }

        if (jsonUjian.status === 'success') {
          const terbitDenganPdf = jsonUjian.data.filter(
            (u) => u.status === 'aktif' && u.file_pdf
          );
          setTugasList(terbitDenganPdf);
        }
      } catch (err) {
        console.error('Gagal memuat dashboard wali:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchWaliDashboard();
  }, []);

  const santriAktif = santriList.find((s) => s.id_santri === selectedSantriId);
  const ustadzKelasTampil = formatNamaUstadz(santriAktif?.nama_ustadz);

  // Filter tugas hanya untuk kelas yang diikuti santri aktif DAN belum diunduh
  const tugasUntukSantri = tugasList.filter(
    (t) =>
      santriAktif?.id_kelas &&
      Number(t.id_kelas) === Number(santriAktif.id_kelas) &&
      !downloadedIds.includes(Number(t.id_ujian))
  );

  const handleUnduhPdf = (tgs) => {
    if (!tgs.file_pdf) return;
    const link = document.createElement('a');
    link.href = tgs.file_pdf;
    link.download = tgs.nama_pdf || `${tgs.judul_ujian || 'tugas-santri'}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    const idUjianNum = Number(tgs.id_ujian);
    setDownloadedIds((prev) => {
      if (prev.includes(idUjianNum)) return prev;
      const updated = [...prev, idUjianNum];
      try {
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        const idWali = storedUser.id_wali || storedUser.id || 'guest';
        localStorage.setItem(
          `downloaded_tugas_wali_${idWali}`,
          JSON.stringify(updated)
        );
      } catch (e) {
        console.error('Gagal menyimpan status unduhan:', e);
      }
      return updated;
    });
  };

  // Filter absensi hanya untuk anak yang sedang dipilih & di bulan/tahun berjalan
  const absensiAnakBulanIni = absensiList.filter((a) => {
    if (a.id_santri !== selectedSantriId) return false;
    const d = new Date(a.tanggal);
    return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
  });

  // Hitung statistik H, I, S, A
  const countHadir = absensiAnakBulanIni.filter((a) => a.status === 'hadir').length;
  const countIzin = absensiAnakBulanIni.filter((a) => a.status === 'izin').length;
  const countSakit = absensiAnakBulanIni.filter((a) => a.status === 'sakit').length;
  const countAlpa = absensiAnakBulanIni.filter((a) => a.status === 'alpha').length;
  const totalPertemuan = countHadir + countIzin + countSakit + countAlpa;
  const persenHadir = totalPertemuan > 0 ? Math.round((countHadir / totalPertemuan) * 100) : 0;

  const dbToKode = { hadir: 'H', izin: 'I', sakit: 'S', alpha: 'A' };

  // Susun kalender bulan ini dari data absensi DB
  const kalenderBulanIni = Array.from({ length: daysInMonth }, (_, idx) => {
    const tgl = idx + 1;
    const dateObj = new Date(currentYear, currentMonth, tgl);
    const isMinggu = dateObj.getDay() === 0;

    const record = absensiAnakBulanIni.find((a) => new Date(a.tanggal).getDate() === tgl);

    let status = '-';
    if (record) {
      status = dbToKode[record.status] || '-';
    } else if (isMinggu) {
      status = 'L';
    }

    return { tgl, status, keterangan: record?.keterangan };
  });

  const badgeStyle = {
    H: 'bg-emerald-100 text-emerald-700 font-bold',
    I: 'bg-blue-100 text-blue-700 font-bold',
    S: 'bg-amber-100 text-amber-700 font-bold',
    A: 'bg-red-100 text-red-700 font-bold',
    L: 'bg-gray-100 text-gray-400',
    '-': 'bg-white text-gray-500 border border-gray-100',
  };

  const labelStatus = {
    H: 'Hadir (Tercatat oleh Ustadz)',
    I: 'Izin',
    S: 'Sakit',
    A: 'Alpa (Tanpa Keterangan)',
    L: 'Hari Libur Pekan',
    '-': 'Belum Ada Catatan Absensi',
  };

  const dayInfo = kalenderBulanIni.find((d) => d.tgl === selectedDay);

  return (
    <MobileLayout bottomNav={<BottomNav role="wali" />}>
      <HeaderMosque
        title={`Assalamu'alaikum, ${waliData?.nama_wali || 'Wali Santri'}`}
        subtitle={
          santriAktif
            ? `Wali dari ${santriAktif.nama_santri} · ${santriAktif.nama_kelas || 'Kelas'}${
                ustadzKelasTampil ? ` (${ustadzKelasTampil})` : ''
              }`
            : 'Belum ada data santri terhubung'
        }
        showBack={false}
      />

      <div className="relative z-10 px-4 -mt-8 pb-6 space-y-4">
        {/* Pilihan Anak (Jika Wali memiliki lebih dari 1 anak) */}
        {santriList.length > 1 && (
          <div className="bg-white rounded-2xl p-2 shadow-sm border border-gray-100 flex gap-2">
            {santriList.map((s) => (
              <button
                key={s.id_santri}
                type="button"
                onClick={() => setSelectedSantriId(s.id_santri)}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                  selectedSantriId === s.id_santri
                    ? 'bg-[#0B6E99] text-white'
                    : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                }`}
              >
                {s.nama_santri}
              </button>
            ))}
          </div>
        )}

        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
          <div className="flex justify-between items-center mb-3">
            <div>
              <h2 className="text-sm font-bold text-gray-800 capitalize">Kehadiran {namaBulan}</h2>
              <p className="text-[11px] text-gray-500 capitalize">
                Kelas {santriAktif?.nama_kelas || '-'}
                {ustadzKelasTampil ? ` · ${ustadzKelasTampil}` : ''} · {totalPertemuan} pertemuan tercatat
              </p>
            </div>
            <span className="text-xs font-bold bg-[#E3F1FB] text-[#0B6E99] px-2.5 py-1 rounded-full">
              {persenHadir}% Hadir
            </span>
          </div>

          {loading ? (
            <p className="text-center text-xs text-gray-400 py-4">Memuat data kehadiran...</p>
          ) : (
            <div className="grid grid-cols-4 gap-2 text-center pt-1">
              <div className="st-chip st-hadir p-2.5 rounded-2xl">
                <p className="text-base font-bold">{countHadir}</p>
                <p className="text-[10px] font-semibold opacity-80">Hadir</p>
              </div>
              <div className="st-chip st-izin p-2.5 rounded-2xl">
                <p className="text-base font-bold">{countIzin}</p>
                <p className="text-[10px] font-semibold opacity-80">Izin</p>
              </div>
              <div className="st-chip st-sakit p-2.5 rounded-2xl">
                <p className="text-base font-bold">{countSakit}</p>
                <p className="text-[10px] font-semibold opacity-80">Sakit</p>
              </div>
              <div className="st-chip st-alpa p-2.5 rounded-2xl">
                <p className="text-base font-bold">{countAlpa}</p>
                <p className="text-[10px] font-semibold opacity-80">Alpa</p>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-3">
          <h3 className="text-sm font-bold text-gray-800">Kalender Absensi</h3>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold text-gray-400">
            <span>Min</span><span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-8" />
            ))}
            {kalenderBulanIni.map((d) => (
              <button
                key={d.tgl}
                type="button"
                onClick={() => setSelectedDay(d.tgl)}
                className={`h-8 rounded-xl text-[11px] flex items-center justify-center transition-all ${
                  badgeStyle[d.status]
                } ${selectedDay === d.tgl ? 'ring-2 ring-[#0B6E99] scale-105' : ''}`}
              >
                {d.tgl}
              </button>
            ))}
          </div>

          <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-between text-xs">
            <span className="font-bold text-gray-700">
              {selectedDay} {namaBulanPendek}
            </span>
            <span className="text-[#0B6E99] font-semibold">
              {labelStatus[dayInfo?.status || '-']}
            </span>
          </div>
        </div>

        <button
          onClick={() => navigate('/wali/progres')}
          className="w-full bg-white p-4 rounded-2xl shadow-sm border border-emerald-100 flex items-center justify-between text-left"
        >
          <div>
            <span className="text-[10px] font-bold text-[#0B6E99] uppercase">Catatan Terbaru Ustadz</span>
            <p className="text-xs font-bold text-gray-800 mt-0.5">
              Perkembangan Bacaan · {santriAktif?.nama_santri || 'Ananda'}
            </p>
            <p className="text-[11px] text-gray-500">
              {ustadzKelasTampil
                ? `Evaluasi & nilai hafalan oleh ${ustadzKelasTampil}`
                : 'Lihat evaluasi & nilai hafalan ananda'}
            </p>
          </div>
          <ChevronRight size={18} className="text-gray-400 shrink-0" />
        </button>

        {/* Bagian Tugas / Latihan Soal PDF dari Ustadz */}
        {tugasUntukSantri.length > 0 && (
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold tracking-wider uppercase text-gray-400">
                Tugas dari Ustadz
              </p>
              <span className="text-[10px] font-semibold text-[#0B6E99]">
                {tugasUntukSantri.length} Tugas
              </span>
            </div>

            <div className="divide-y divide-gray-100">
              {tugasUntukSantri.map((tgs) => {
                const pengunggahTampil = formatNamaUstadz(
                  tgs.nama_ustadz || santriAktif?.nama_ustadz
                );
                const kategoriLabel =
                  tgs.jenis_ujian === 'uts'
                    ? 'UTS'
                    : tgs.jenis_ujian === 'uas'
                      ? 'UAS'
                      : 'Latihan';

                return (
                  <div
                    key={tgs.id_ujian}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-[#E3F1FB] text-[#0B6E99] flex items-center justify-center shrink-0 mt-0.5">
                        <FileText size={15} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-800 truncate">{tgs.judul_ujian}</p>
                        <p className="text-[11px] text-gray-500 truncate">
                          {kategoriLabel} · {tgs.nama_kelas || santriAktif?.nama_kelas || 'Kelas'}
                          {pengunggahTampil ? ` · ${pengunggahTampil}` : ''}
                        </p>
                        <p className="text-[10px] text-gray-400 truncate mt-0.5">
                          {tgs.nama_pdf || 'Lampiran Soal.pdf'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleUnduhPdf(tgs)}
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0B6E99] hover:bg-[#095C82] active:scale-[0.98] text-white text-[11px] font-semibold transition cursor-pointer"
                    >
                      <Download size={13} />
                      <span>Unduh PDF</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </MobileLayout>
  );
}