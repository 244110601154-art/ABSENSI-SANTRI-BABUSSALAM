import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import { X, Lock, History } from 'lucide-react';

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNamaHariIni() {
  const daftar = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return daftar[new Date().getDay()] || '';
}

function toLocalISODate(val) {
  if (!val) return '';
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTanggalPendek(isoDate) {
  const clean = toLocalISODate(isoDate);
  if (!clean) return '';
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const parts = clean.split('-');
  if (parts.length !== 3) return clean;
  return `${Number(parts[2])} ${bulan[Number(parts[1]) - 1]}`;
}

function parseJamKeMenit(jamStr) {
  if (!jamStr) return null;
  const bersih = String(jamStr).trim().replace('.', ':');
  const [jam, menit] = bersih.split(':').map(Number);
  if (Number.isNaN(jam) || Number.isNaN(menit)) return null;
  return jam * 60 + menit;
}

const URUTAN_HARI = {
  senin: 1,
  selasa: 2,
  rabu: 3,
  kamis: 4,
  jumat: 5,
  sabtu: 6,
  minggu: 7,
};

export default function UstadzJadwal() {
  const navigate = useNavigate();
  const [selectedPengganti, setSelectedPengganti] = useState(null);
  const [progresKelas, setProgresKelas] = useState(null);
  const [loadingProgres, setLoadingProgres] = useState(false);
  const [jadwalList, setJadwalList] = useState([]);
  const [absensiRows, setAbsensiRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const namaUstadz = user.nama_ustadz || user.nama || 'Ustadz';
  const todayISO = getTodayISO();
  const namaHariIni = getNamaHariIni();

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const fetchJadwal = async () => {
      try {
        setLoading(true);
        const [resJadwal, resAbsensi] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/absensi?tanggal=${todayISO}`),
        ]);
        const json = await resJadwal.json();
        const jsonAbsensi = await resAbsensi.json();

        if (json.status === 'success') {
          setJadwalList(json.data);
        }
        if (jsonAbsensi.status === 'success' && Array.isArray(jsonAbsensi.data)) {
          setAbsensiRows(jsonAbsensi.data);
        }
      } catch (err) {
        console.error('Gagal memuat jadwal ustadz:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchJadwal();
  }, [todayISO]);

  const cekSudahDiabsenHariIni = (tglAsal, idKelas, idJadwal) => {
    if (toLocalISODate(tglAsal) !== todayISO) return false;
    return absensiRows.some(
      (a) =>
        Number(a.id_kelas) === Number(idKelas) &&
        Number(a.id_jadwal) === Number(idJadwal)
    );
  };

  const isUstadzSaya = (idUst, namaUst) => {
    if (user.id_ustadz && idUst) {
      return Number(idUst) === Number(user.id_ustadz);
    }
    return String(namaUst || '').trim().toLowerCase() === String(namaUstadz).trim().toLowerCase();
  };

  const jadwalMengajarSaya = jadwalList
    .filter((j) => isUstadzSaya(j.id_ustadz, j.nama_ustadz))
    .sort((a, b) => {
      const hA = URUTAN_HARI[String(a.hari || '').trim().toLowerCase()] || 99;
      const hB = URUTAN_HARI[String(b.hari || '').trim().toLowerCase()] || 99;
      if (hA !== hB) return hA - hB;
      return String(a.jam_mulai || '').localeCompare(String(b.jam_mulai || ''));
    });

  const menitSekarang = now.getHours() * 60 + now.getMinutes();
  const idJadwalBerikutnya = (() => {
    const kandidatHariIni = jadwalMengajarSaya.filter((j) => {
      const isHariIni =
        String(j.hari || '').trim().toLowerCase() === namaHariIni.toLowerCase();
      const digantikan =
        j.id_perubahan &&
        j.jenis_perubahan === 'ganti_ustadz' &&
        toLocalISODate(j.tanggal_asal) === todayISO;
      const sudahAbsen = cekSudahDiabsenHariIni(todayISO, j.id_kelas, j.id_jadwal);
      const mSelesai = parseJamKeMenit(j.jam_selesai);
      const sudahLewat = mSelesai !== null && menitSekarang > mSelesai + 120;
      return isHariIni && !digantikan && !sudahAbsen && !sudahLewat;
    });

    return kandidatHariIni[0]?.id_jadwal ?? null;
  })();

  const jadwalMenggantikanSaya = jadwalList.filter(
    (j) =>
      j.id_perubahan &&
      j.jenis_perubahan === 'ganti_ustadz' &&
      isUstadzSaya(j.id_ustadz_pengganti, j.nama_ustadz_pengganti) &&
      toLocalISODate(j.tanggal_asal) >= todayISO
  );

  const totalSantriAsuhan = jadwalMengajarSaya.reduce(
    (sum, item) => sum + Number(item.jumlah_santri || 0),
    0
  );

  const handleBukaProgres = async (jadwalItem) => {
    if (cekSudahDiabsenHariIni(jadwalItem.tanggal_asal, jadwalItem.id_kelas, jadwalItem.id_jadwal)) {
      return;
    }
    setSelectedPengganti(jadwalItem);
    setProgresKelas(null);
    try {
      setLoadingProgres(true);
      const [resRps, resKabar] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/rps`),
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kabar`),
      ]);

      const jsonRps = await resRps.json();
      const jsonKabar = await resKabar.json();

      const namaKelasTarget = String(jadwalItem.nama_kelas || '')
        .trim()
        .toLowerCase();
      const bulanTarget = toLocalISODate(jadwalItem.tanggal_asal).slice(0, 7);

      const rpsKelasIni = (jsonRps.status === 'success' ? jsonRps.data : [])
        .filter((r) => {
          const cocokKelas =
            String(r.nama_kelas || '').trim().toLowerCase() === namaKelasTarget;
          const bulanRps = r.tanggal ? toLocalISODate(r.tanggal).slice(0, 7) : '';
          const cocokBulan = !bulanTarget || !bulanRps || bulanRps === bulanTarget;
          return cocokKelas && cocokBulan;
        })
        .sort((a, b) => {
          const tglA = a.tanggal ? toLocalISODate(a.tanggal) : '9999-12-31';
          const tglB = b.tanggal ? toLocalISODate(b.tanggal) : '9999-12-31';
          if (tglA !== tglB) return tglA.localeCompare(tglB);
          return Number(a.pertemuan) - Number(b.pertemuan);
        });

      const kabarKelasIni = (
        jsonKabar.status === 'success' ? jsonKabar.data : []
      ).filter((k) => {
        const j = String(k.judul || '').toLowerCase();
        return (
          j.includes('laporan pertemuan') &&
          (j.includes(namaKelasTarget) ||
            Number(k.id_kelas) === Number(jadwalItem.id_kelas))
        );
      });

      const pertemuanSelesaiList = rpsKelasIni.filter((r) =>
        kabarKelasIni.some((k) =>
          String(k.judul || '')
            .toLowerCase()
            .includes(`laporan pertemuan ${r.pertemuan}`)
        )
      );

      const rpsTerakhir =
        pertemuanSelesaiList[pertemuanSelesaiList.length - 1] ||
        rpsKelasIni[0] ||
        null;

      const kabarTerakhir = rpsTerakhir
        ? kabarKelasIni.find((k) =>
            String(k.judul || '')
              .toLowerCase()
              .includes(`laporan pertemuan ${rpsTerakhir.pertemuan}`)
          )
        : null;

      setProgresKelas({
        pertemuan: rpsTerakhir
          ? `Ke-${rpsTerakhir.pertemuan} dari ${rpsKelasIni.length}`
          : `0 dari ${rpsKelasIni.length}`,
        status_pertemuan:
          pertemuanSelesaiList.length > 0 ? 'Selesai' : 'Belum Dimulai',
        materi: rpsTerakhir
          ? `Pertemuan ${rpsTerakhir.pertemuan}: ${rpsTerakhir.materi}`
          : `${jadwalItem.nama_kelas} · ${jadwalItem.kegiatan}`,
        metode: rpsTerakhir?.metode || '-',
        catatan:
          kabarTerakhir?.isi ||
          'Belum ada catatan khusus dari pengajar sebelumnya',
        status_catatan: kabarTerakhir?.isi ? 'Catatan Terakhir' : 'Normal',
      });
    } catch (err) {
      console.error('Gagal memuat progres kelas:', err);
    } finally {
      setLoadingProgres(false);
    }
  };

  const tglSesiSelected = selectedPengganti
    ? toLocalISODate(selectedPengganti.tanggal_asal)
    : '';
  const isSesiPenggantiHariIni = tglSesiSelected === todayISO;
  const isSesiPenggantiSudahAbsen = selectedPengganti
    ? cekSudahDiabsenHariIni(
        selectedPengganti.tanggal_asal,
        selectedPengganti.id_kelas,
        selectedPengganti.id_jadwal
      )
    : false;

  return (
    <MobileLayout bottomNav={<BottomNav role="ustadz" />}>
      <HeaderMosque
        title="Jadwal Saya"
        subtitle={`Ustadz ${namaUstadz} · jadwal tetap`}
        showBack={true}
        backTo="/ustadz"
      />

      <div className="relative z-10 px-4 -mt-8 pb-6 space-y-4">
        {/* 3 Card Ringkasan Statistik di Atas */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-white rounded-2xl p-3.5 shadow-sm border border-gray-100 text-center">
            <p className="text-lg font-extrabold text-[#0B6E99]">
              {loading ? '-' : jadwalMengajarSaya.length}
            </p>
            <p className="text-[10px] font-semibold text-gray-500 mt-0.5">Sesi / Pekan</p>
          </div>

          <div className="bg-white rounded-2xl p-3.5 shadow-sm border border-gray-100 text-center">
            <p className="text-lg font-extrabold text-gray-800">
              {loading ? '-' : totalSantriAsuhan}
            </p>
            <p className="text-[10px] font-semibold text-gray-500 mt-0.5">Total Santri</p>
          </div>

          <div className="bg-white rounded-2xl p-3.5 shadow-sm border border-gray-100 text-center">
            <p className="text-lg font-extrabold text-amber-600">
              {loading ? '-' : jadwalMenggantikanSaya.length}
            </p>
            <p className="text-[10px] font-semibold text-gray-500 mt-0.5">Pengganti</p>
          </div>
        </div>

        {/* Card Utama: Jadwal Tetap (Model List Garis Pemisah Tipis) */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
          <h2 className="text-[15px] font-bold text-gray-800 mb-1">Jadwal Tetap</h2>

          {loading ? (
            <p className="text-xs text-gray-400 py-6 text-center">
              Memuat jadwal dari database...
            </p>
          ) : jadwalMengajarSaya.length === 0 ? (
            <p className="text-xs text-gray-400 py-6 text-center">
              Belum ada jadwal tetap untuk Anda.
            </p>
          ) : (
            <div className="divide-y divide-gray-100">
              {jadwalMengajarSaya.map((j) => {
                const adaPerubahan = Boolean(j.id_perubahan);
                const digantikan = adaPerubahan && j.jenis_perubahan === 'ganti_ustadz';
                const digeser = adaPerubahan && j.jenis_perubahan === 'geser_waktu';
                const isHariIni =
                  String(j.hari || '').trim().toLowerCase() === namaHariIni.toLowerCase();
                const sudahDiabsenHariIni =
                  isHariIni && cekSudahDiabsenHariIni(todayISO, j.id_kelas, j.id_jadwal);
                const isBerikutnya = j.id_jadwal === idJadwalBerikutnya;

                let badgeLabel = 'Terjadwal';
                let badgeClass = 'bg-white border border-gray-200 text-gray-600';

                if (digantikan) {
                  if (sudahDiabsenHariIni) {
                    badgeLabel = 'Selesai';
                    badgeClass = 'bg-emerald-50 text-[#0B6E99]';
                  } else {
                    badgeLabel = 'Digantikan';
                    badgeClass = 'bg-gray-100 text-gray-600';
                  }
                } else if (digeser) {
                  badgeLabel = 'Digeser';
                  badgeClass = 'bg-amber-50 text-amber-700';
                } else if (sudahDiabsenHariIni) {
                  badgeLabel = 'Selesai';
                  badgeClass = 'bg-emerald-50 text-[#0B6E99]';
                } else if (isBerikutnya) {
                  badgeLabel = 'Berikutnya';
                  badgeClass = 'bg-blue-50 text-blue-600';
                }

                return (
                  <div key={j.id_jadwal} className="py-3.5 first:pt-2.5 last:pb-1">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-gray-800 capitalize truncate">
                          {j.hari} · {j.jam_mulai} · {j.nama_kelas}
                        </p>
                        <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                          {j.keterangan || j.kegiatan} · {j.jumlah_santri ?? 0} santri
                        </p>
                      </div>

                      <span
                        className={`text-[11px] font-semibold px-3.5 py-1 rounded-full shrink-0 ${badgeClass}`}
                      >
                        {badgeLabel}
                      </span>
                    </div>

                    {digantikan && (
                      <p className="text-[11px] text-gray-500 mt-1.5">
                        {sudahDiabsenHariIni
                          ? `Sementara (${formatTanggalPendek(j.tanggal_asal)}): Sudah diabsen Ust. ${j.nama_ustadz_pengganti}`
                          : `Sementara (${formatTanggalPendek(j.tanggal_asal)}): Ganti Ustadz ${j.nama_ustadz_pengganti}`}
                      </p>
                    )}

                    {digeser && (
                      <p className="text-[11px] text-amber-700 mt-1.5">
                        Sementara ({formatTanggalPendek(j.tanggal_asal)}): Digeser ke{' '}
                        {formatTanggalPendek(j.tanggal_pengganti)} · {j.jam_mulai_pengganti}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Card Menggantikan (Jika Ada Amanah Pengganti) */}
        {!loading && jadwalMenggantikanSaya.length > 0 && (
          <div className="space-y-3">
            {jadwalMenggantikanSaya.map((item) => {
              const tglAsalClean = toLocalISODate(item.tanggal_asal);
              const sudahDiabsenPengganti = cekSudahDiabsenHariIni(
                item.tanggal_asal,
                item.id_kelas,
                item.id_jadwal
              );

              return (
                <div
                  key={`pengganti-${item.id_perubahan || item.id_jadwal}`}
                  className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-4"
                >
                  <div className="space-y-2.5">
                    <h2 className="text-[15px] font-bold text-gray-800">Menggantikan</h2>

                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-gray-800 capitalize truncate">
                          {item.hari} · {item.jam_mulai} · {item.nama_kelas}
                        </p>
                        <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                          Ganti Ustadz {item.nama_ustadz}
                        </p>
                      </div>

                      {sudahDiabsenPengganti ? (
                        <span className="text-[11px] font-semibold px-3.5 py-1 rounded-full bg-emerald-50 text-[#0B6E99] shrink-0">
                          Selesai
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold px-3.5 py-1 rounded-full bg-amber-50 text-amber-600 shrink-0">
                          Pengganti
                        </span>
                      )}
                    </div>
                  </div>

                  {sudahDiabsenPengganti ? (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/ustadz/absensi?mode=riwayat&id_kelas=${item.id_kelas}&id_jadwal=${item.id_jadwal}&tanggal=${tglAsalClean}`,
                          {
                            state: {
                              mode: 'riwayat',
                              id_kelas: String(item.id_kelas),
                              id_jadwal: String(item.id_jadwal),
                              nama_kelas: item.nama_kelas,
                              tanggal: tglAsalClean,
                            },
                          }
                        )
                      }
                      className="w-full py-3 rounded-2xl bg-white hover:bg-emerald-50/60 text-[#0B6E99] font-semibold text-xs border border-[#0B6E99]/40 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <History size={14} />
                      <span>Lihat Riwayat Absensi ({formatTanggalPendek(tglAsalClean)})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleBukaProgres(item)}
                      className="w-full py-3 rounded-2xl bg-white hover:bg-emerald-50/60 text-[#0B6E99] font-semibold text-xs border border-[#0B6E99]/40 transition-colors"
                    >
                      Lihat Progres Kelas
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Detail Progres Kelas */}
      {selectedPengganti && (
        <div
          onClick={() => setSelectedPengganti(null)}
          className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-[390px] rounded-3xl p-5 max-h-[88vh] flex flex-col shadow-xl"
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-gray-100 shrink-0">
              <div>
                <h2 className="text-[15px] font-bold text-gray-900 leading-snug">
                  Progres Kelas
                </h2>
                <p className="text-[11px] text-gray-400 mt-0.5 capitalize">
                  {selectedPengganti.hari} {selectedPengganti.jam_mulai} ·{' '}
                  {selectedPengganti.nama_kelas} ({formatTanggalPendek(selectedPengganti.tanggal_asal)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPengganti(null)}
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="overflow-y-auto pt-3.5 space-y-3.5 text-xs">
              <div>
                <h3 className="text-[13px] font-bold text-gray-900">
                  Progres Kelas (Laporan Ustadz {selectedPengganti.nama_ustadz})
                </h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Wajib dibaca ustadz pengganti sebelum kelas dimulai
                </p>

                {loadingProgres ? (
                  <p className="text-[11px] text-gray-400 py-5 text-center">
                    Memuat progres kelas...
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100 mt-2 bg-gray-50/70 rounded-2xl px-3.5 py-1 border border-gray-100">
                    <div className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-gray-800">Pertemuan terakhir</p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          {progresKelas?.pertemuan || 'Ke-1 dari 4'}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-semibold shrink-0">
                        {progresKelas?.status_pertemuan || 'Selesai'}
                      </span>
                    </div>

                    <div className="py-3">
                      <p className="text-xs font-bold text-gray-800">Materi terakhir</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {progresKelas?.materi ||
                          `${selectedPengganti.nama_kelas || ''} · ${
                            selectedPengganti.kegiatan || ''
                          }`}
                      </p>
                    </div>

                    {progresKelas?.metode && progresKelas.metode !== '-' && (
                      <div className="py-3">
                        <p className="text-xs font-bold text-gray-800">Metode pembelajaran</p>
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          {progresKelas.metode}
                        </p>
                      </div>
                    )}

                    <div className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-gray-800">Catatan</p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          {progresKelas?.catatan ||
                            'Belum ada catatan khusus dari pengajar sebelumnya'}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-[10px] font-semibold shrink-0">
                        {progresKelas?.status_catatan || 'Normal'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="alert-card alert-warning">
                Pengganti harus membuka progres ini sebelum kelas dimulai.
              </div>

              {!isSesiPenggantiHariIni ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-3 rounded-xl bg-gray-100 text-gray-400 font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
                >
                  <Lock size={13} />
                  <span>
                    Absensi Dibuka {selectedPengganti.hari},{' '}
                    {formatTanggalPendek(selectedPengganti.tanggal_asal)} ·{' '}
                    {selectedPengganti.jam_mulai} WIB
                  </span>
                </button>
              ) : isSesiPenggantiSudahAbsen ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-3 rounded-xl bg-emerald-50 text-[#0B6E99] font-semibold cursor-not-allowed"
                >
                  Absensi Sesi Ini Sudah Selesai
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const targetKelas = selectedPengganti.id_kelas;
                    const targetJadwal = selectedPengganti.id_jadwal;
                    const targetTanggal = tglSesiSelected || todayISO;
                    const targetNamaKelas = selectedPengganti.nama_kelas;
                    const targetJam = `${selectedPengganti.jam_mulai} - ${selectedPengganti.jam_selesai}`;
                    setSelectedPengganti(null);
                    navigate(
                      `/ustadz/absensi?id_kelas=${targetKelas}&id_jadwal=${targetJadwal}&tanggal=${targetTanggal}`,
                      {
                        state: {
                          mode: 'absen',
                          id_kelas: String(targetKelas),
                          id_jadwal: String(targetJadwal),
                          nama_kelas: targetNamaKelas,
                          tanggal: targetTanggal,
                          jam: targetJam,
                        },
                      }
                    );
                  }}
                  className="w-full py-3 rounded-xl bg-[#0B6E99] hover:bg-[#095C82] text-white font-semibold shadow-sm"
                >
                  Mulai Sesi &amp; Absen Santri
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </MobileLayout>
  );
}