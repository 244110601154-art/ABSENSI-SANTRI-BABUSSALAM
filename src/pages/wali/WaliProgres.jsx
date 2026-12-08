import React, { useState, useEffect } from 'react';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import {
  ChevronDown,
  ChevronRight,
  X,
  BookOpen,
  UserCheck,
  Calendar,
} from 'lucide-react';

export default function WaliProgres() {
  const [santriList, setSantriList] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedBulan, setSelectedBulan] = useState('ALL');
  const [riwayatPertemuan, setRiwayatPertemuan] = useState([]);
  const [totalPertemuanTarget, setTotalPertemuanTarget] = useState(24);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const idWali = user.id_wali || user.id || null;

  useEffect(() => {
    const fetchProgres = async () => {
      try {
        setLoading(true);
        const [resWali, resKabar, resAbsensi, resRps] = await Promise.all([
          idWali
            ? fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/wali/${idWali}`)
            : fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/santri`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kabar`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/absensi`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/rps`),
        ]);

        const jsonWali = await resWali.json();
        const jsonKabar = await resKabar.json();
        const jsonAbsensi = await resAbsensi.json();
        const jsonRps = await resRps.json();

        let listAnak = [];
        if (jsonWali.status === 'success') {
          listAnak = jsonWali.santriList || jsonWali.data || [];
          setSantriList(listAnak);
        }

        const anakAktif = listAnak[selectedIndex] || listAnak[0] || null;
        if (!anakAktif) {
          setRiwayatPertemuan([]);
          setLoading(false);
          return;
        }

        const kelasAnakLower = String(anakAktif.nama_kelas || '')
          .trim()
          .toLowerCase();
        const namaAnakLower = String(anakAktif.nama_santri || '')
          .trim()
          .toLowerCase();
        const idKelasAnak = anakAktif.id_kelas
          ? Number(anakAktif.id_kelas)
          : null;
        const idSantriAnak = anakAktif.id_santri
          ? Number(anakAktif.id_santri)
          : null;

        // Hitung target pertemuan RPS khusus kelas anak ini
        const allRps = jsonRps.status === 'success' ? jsonRps.data : [];
        const rpsKelasAnak = allRps.filter(
          (r) =>
            String(r.nama_kelas || '').trim().toLowerCase() === kelasAnakLower
        );
        if (rpsKelasAnak.length > 0) {
          setTotalPertemuanTarget(Math.max(rpsKelasAnak.length, 24));
        }

        const allAbsensi =
          jsonAbsensi.status === 'success' ? jsonAbsensi.data : [];
        const absensiAnak = allAbsensi.filter(
          (a) =>
            (idSantriAnak && Number(a.id_santri) === idSantriAnak) ||
            String(a.nama_santri || '').trim().toLowerCase() === namaAnakLower
        );

        const allKabar = jsonKabar.status === 'success' ? jsonKabar.data : [];

        // Filter ketat laporan kelas milik anak ini
        const laporanKelas = allKabar.filter((k) => {
          const j = String(k.judul || '').toLowerCase();
          if (!j.includes('laporan pertemuan')) return false;
          if (idKelasAnak && k.id_kelas) {
            return Number(k.id_kelas) === idKelasAnak;
          }
          return j.includes(kelasAnakLower);
        });

        // Filter ketat evaluasi khusus milik anak ini
        const evaluasiSantri = allKabar.filter((k) => {
          const j = String(k.judul || '').toLowerCase();
          if (!j.includes('evaluasi khusus pertemuan')) return false;
          if (idSantriAnak && k.id_santri) {
            return Number(k.id_santri) === idSantriAnak;
          }
          return j.includes(namaAnakLower);
        });

        // Gabungkan berdasarkan nomor pertemuan
        const mapPertemuan = new Map();

        laporanKelas.forEach((k) => {
          const matchNo = String(k.judul || '').match(/pertemuan\s+(\d+)/i);
          const noPertemuan = matchNo ? Number(matchNo[1]) : 0;
          const matchMateri = String(k.judul || '').match(/\(([^)]+)\)/);
          const materiJudul = matchMateri ? matchMateri[1] : '';

          const rpsMatch = rpsKelasAnak.find(
            (r) => Number(r.pertemuan) === noPertemuan
          );
          const tglRaw =
            rpsMatch?.tanggal || k.tanggal_publikasi || new Date().toISOString();
          const tglStr = String(tglRaw).slice(0, 10);

          const absenHariItu = absensiAnak.find(
            (a) => String(a.tanggal || '').slice(0, 10) === tglStr
          );

          mapPertemuan.set(noPertemuan, {
            pertemuan: noPertemuan,
            tanggalRaw: tglStr,
            ym: tglStr.slice(0, 7),
            materi: rpsMatch?.materi || materiJudul || anakAktif.nama_kelas,
            catatanUmum: k.isi,
            catatanKhusus: null,
            namaUstadz: k.nama_ustadz || anakAktif.nama_ustadz || 'Pengajar',
            namaKelas: anakAktif.nama_kelas,
            statusHadir: absenHariItu?.status || 'Hadir',
          });
        });

        evaluasiSantri.forEach((k) => {
          const matchNo = String(k.judul || '').match(/pertemuan\s+(\d+)/i);
          const noPertemuan = matchNo ? Number(matchNo[1]) : 0;
          if (mapPertemuan.has(noPertemuan)) {
            const existing = mapPertemuan.get(noPertemuan);
            existing.catatanKhusus = k.isi;
          } else {
            const rpsMatch = rpsKelasAnak.find(
              (r) => Number(r.pertemuan) === noPertemuan
            );
            const tglRaw =
              rpsMatch?.tanggal ||
              k.tanggal_publikasi ||
              new Date().toISOString();
            const tglStr = String(tglRaw).slice(0, 10);

            mapPertemuan.set(noPertemuan, {
              pertemuan: noPertemuan,
              tanggalRaw: tglStr,
              ym: tglStr.slice(0, 7),
              materi: rpsMatch?.materi || anakAktif.nama_kelas,
              catatanUmum: null,
              catatanKhusus: k.isi,
              namaUstadz: k.nama_ustadz || anakAktif.nama_ustadz || 'Pengajar',
              namaKelas: anakAktif.nama_kelas,
              statusHadir: 'Hadir',
            });
          }
        });

        const hasilSorted = Array.from(mapPertemuan.values()).sort(
          (a, b) => b.pertemuan - a.pertemuan
        );
        setRiwayatPertemuan(hasilSorted);
      } catch (err) {
        console.error('Gagal memuat progres santri:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProgres();
  }, [idWali, selectedIndex]);

  const anakAktif = santriList[selectedIndex] || santriList[0] || null;

  const daftarBulan = Array.from(
    new Set(riwayatPertemuan.map((r) => r.ym).filter(Boolean))
  ).sort((a, b) => b.localeCompare(a));

  const formatNamaBulan = (ym) => {
    if (!ym || ym === 'ALL') return 'Semua Bulan';
    const [y, m] = ym.split('-');
    const date = new Date(Number(y), Number(m) - 1, 1);
    return date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  };

  const formatTanggalPendek = (tglStr) => {
    if (!tglStr) return '';
    return new Date(tglStr).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
    });
  };

  const formatTanggalLengkap = (tglStr) => {
    if (!tglStr) return '';
    return new Date(tglStr).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const pertemuanFiltered =
    selectedBulan === 'ALL'
      ? riwayatPertemuan
      : riwayatPertemuan.filter((r) => r.ym === selectedBulan);

  const jumlahSelesai = riwayatPertemuan.length;
  const persenCapaian = Math.min(
    100,
    Math.round((jumlahSelesai / totalPertemuanTarget) * 100)
  );

  return (
    <MobileLayout bottomNav={<BottomNav role="wali" />}>
      <HeaderMosque
        title="Progres Ananda"
        subtitle={
          anakAktif
            ? `${anakAktif.nama_santri} · ${anakAktif.nama_kelas}`
            : 'Memuat data ananda...'
        }
        showBack={true}
        backTo="/wali"
      />

      <div className="relative z-10 px-4 -mt-8 space-y-4 pb-8">
        {/* Jika Wali memiliki lebih dari 1 anak */}
        {santriList.length > 1 && (
          <div className="bg-white p-1 rounded-2xl shadow-sm border border-gray-100 flex gap-1 text-xs overflow-x-auto">
            {santriList.map((s, idx) => (
              <button
                key={s.id_santri}
                onClick={() => {
                  setSelectedIndex(idx);
                  setSelectedBulan('ALL');
                }}
                className={`flex-1 py-2 px-3 rounded-xl font-bold whitespace-nowrap transition-all ${
                  selectedIndex === idx
                    ? 'bg-[#0B6E99] text-white'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                {s.nama_santri} ({s.nama_kelas})
              </button>
            ))}
          </div>
        )}

        {/* Kartu Per Pertemuan */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-gray-900">
              Per Pertemuan
            </h2>

            <div className="relative">
              <select
                value={selectedBulan}
                onChange={(e) => setSelectedBulan(e.target.value)}
                className="appearance-none bg-white border border-gray-200 rounded-full pl-3.5 pr-8 py-1.5 text-xs font-semibold text-gray-700 focus:outline-none cursor-pointer"
              >
                <option value="ALL">Semua Bulan</option>
                {daftarBulan.map((bln) => (
                  <option key={bln} value={bln}>
                    {formatNamaBulan(bln)}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-gray-400 text-center py-6">
              Memuat progres pembelajaran...
            </p>
          ) : pertemuanFiltered.length === 0 ? (
            <div className="text-center py-6 space-y-1">
              <p className="text-xs font-semibold text-gray-600">
                Belum ada catatan pertemuan
              </p>
              <p className="text-[11px] text-gray-400">
                Catatan pembelajaran untuk kelas {anakAktif?.nama_kelas || ''}{' '}
                akan tampil otomatis di sini.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {pertemuanFiltered.map((item) => (
                <div
                  key={item.pertemuan}
                  onClick={() => setSelectedDetail(item)}
                  className="py-3.5 first:pt-1 last:pb-1 cursor-pointer hover:bg-gray-50/70 rounded-xl px-1 transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-gray-900">
                      Pertemuan {item.pertemuan}{' '}
                      <span className="font-normal text-gray-400">
                        · {formatTanggalPendek(item.tanggalRaw)}
                      </span>
                    </p>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E3F1FB] text-[#0B6E99]">
                      {item.statusHadir}
                    </span>
                  </div>

                  <p className="text-xs text-gray-500 line-clamp-1">
                    {item.materi}. {item.catatanUmum || item.catatanKhusus}
                  </p>

                  <div className="flex items-center justify-between pt-0.5 text-[11px] font-semibold text-[#0B6E99]">
                    <span>Ketuk untuk detail catatan Ustadz</span>
                    <ChevronRight size={14} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Kartu Capaian */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-3">
          <h2 className="text-[15px] font-bold text-gray-900">Capaian</h2>
          <p className="text-xs text-gray-600">
            {anakAktif?.nama_kelas || 'Kelas'} · {jumlahSelesai} dari{' '}
            {totalPertemuanTarget} pertemuan
          </p>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0B6E99] rounded-full transition-all duration-500"
                style={{ width: `${persenCapaian}%` }}
              />
            </div>
            <span className="text-xs font-bold text-gray-800">
              {persenCapaian}%
            </span>
          </div>
        </div>
      </div>

      {/* Modal Detail Catatan Ustadz */}
      {selectedDetail && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-[390px] rounded-3xl p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-[15px] font-bold text-gray-900">
                  Detail Pertemuan {selectedDetail.pertemuan}
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-1">
                  <Calendar size={12} />
                  <span>{formatTanggalLengkap(selectedDetail.tanggalRaw)} ·</span>
                  <span className="text-[#0B6E99] font-semibold">
                    Ustadz {selectedDetail.namaUstadz}
                  </span>
                </p>
              </div>
              <button
                onClick={() => setSelectedDetail(null)}
                className="p-1.5 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200"
              >
                <X size={16} />
              </button>
            </div>

            {selectedDetail.catatanUmum && (
              <div className="p-4 rounded-2xl border border-gray-100 bg-gray-50/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                    <BookOpen size={13} className="text-[#0B6E99]" />
                    CATATAN KELAS (UMUM)
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E3F1FB] text-[#0B6E99]">
                    {selectedDetail.namaKelas}
                  </span>
                </div>
                <p className="font-bold text-gray-900">{selectedDetail.materi}</p>
                <div className="p-3 rounded-xl bg-white border border-gray-100 text-gray-600 leading-relaxed">
                  “{selectedDetail.catatanUmum}”
                </div>
              </div>
            )}

            {selectedDetail.catatanKhusus && (
              <div className="p-4 rounded-2xl border border-amber-100 bg-amber-50/50 space-y-2">
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-amber-700 uppercase tracking-wider">
                  <UserCheck size={13} />
                  EVALUASI KHUSUS ANANDA ({anakAktif?.nama_santri})
                </span>
                <div className="p-3 rounded-xl bg-white border border-amber-100 text-gray-700 leading-relaxed">
                  “{selectedDetail.catatanKhusus}”
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </MobileLayout>
  );
}