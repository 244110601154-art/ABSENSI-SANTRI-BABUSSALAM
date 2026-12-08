import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import {
  BookOpen,
  FileText,
  Award,
  Play,
  CalendarOff,
  Lock,
  CheckCircle2,
  History,
  BellRing,
  UserCheck,
  ChevronRight,
} from 'lucide-react';

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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

function getNamaHariIndo(dateObj) {
  const daftar = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return daftar[dateObj.getDay()] || '';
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

function cekStatusWaktuSesi(jamMulai, jamSelesai, nowDate) {
  const menitSekarang = nowDate.getHours() * 60 + nowDate.getMinutes();
  const menitMulai = parseJamKeMenit(jamMulai);
  const menitSelesai = parseJamKeMenit(jamSelesai);

  if (menitMulai === null || menitSelesai === null) return 'aktif';
  if (menitSekarang < menitMulai) return 'belum_mulai';
  if (menitSekarang > menitSelesai + 120) return 'lewat';
  return 'aktif';
}

function hitungJarakHariKeDepan(hariTarget, nowDate) {
  const urutan = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const idxSekarang = nowDate.getDay();
  const idxTarget = urutan.findIndex(
    (h) => h.toLowerCase() === String(hariTarget || '').trim().toLowerCase()
  );
  if (idxTarget === -1) return 7;
  const selisih = (idxTarget - idxSekarang + 7) % 7;
  return selisih === 0 ? 7 : selisih;
}

export default function UstadzBeranda() {
  const navigate = useNavigate();
  const [hariLibur, setHariLibur] = useState(false);
  const [namaUstadz, setNamaUstadz] = useState('Ustadz');
  const [jadwalHariIni, setJadwalHariIni] = useState([]);
  const [jadwalMendatang, setJadwalMendatang] = useState(null);
  const [infoPenggantiList, setInfoPenggantiList] = useState([]);
  const [infoDigantikanList, setInfoDigantikanList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const todayISO = getTodayISO();
  const namaHariIni = getNamaHariIndo(now);

  const tanggalHariIni = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  useEffect(() => {
    const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
    const namaAktif = storedUser.nama_ustadz || storedUser.nama || 'Ustadz';
    setNamaUstadz(namaAktif);

    const isUstadzSaya = (idUst, namaUst) => {
      if (storedUser.id_ustadz && idUst) {
        return Number(idUst) === Number(storedUser.id_ustadz);
      }
      return String(namaUst || '').trim().toLowerCase() === String(namaAktif).trim().toLowerCase();
    };

    const fetchBerandaUstadz = async () => {
      try {
        setLoading(true);
        const [resJadwal, resAbsensi] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/absensi?tanggal=${todayISO}`),
        ]);
        const json = await resJadwal.json();
        const jsonAbsensi = await resAbsensi.json();

        const absensiRows =
          jsonAbsensi.status === 'success' && Array.isArray(jsonAbsensi.data)
            ? jsonAbsensi.data
            : [];

        // Wajib cocokkan id_kelas DAN id_jadwal secara ketat agar data lama/sesi lain tidak bentrok
        const cekSudahDiabsen = (idKelas, idJadwal) =>
          absensiRows.some(
            (a) =>
              Number(a.id_kelas) === Number(idKelas) &&
              Number(a.id_jadwal) === Number(idJadwal)
          );

        if (json.status === 'success') {
          const daftar = [];
          const calonJadwalBerikutnya = [];
          const daftarAmanahPengganti = [];
          const daftarJadwalDigantikan = [];

          json.data.forEach((j) => {
            const milikSaya = isUstadzSaya(j.id_ustadz, j.nama_ustadz);
            const penggantiSaya =
              j.id_perubahan &&
              j.jenis_perubahan === 'ganti_ustadz' &&
              isUstadzSaya(j.id_ustadz_pengganti, j.nama_ustadz_pengganti);

            const tglAsal = toLocalISODate(j.tanggal_asal);
            const tglPengganti = toLocalISODate(j.tanggal_pengganti);
            const sudahDiabsen = cekSudahDiabsen(j.id_kelas, j.id_jadwal);
            const sudahDiabsenTglAsal = tglAsal === todayISO && sudahDiabsen;

            if (penggantiSaya && tglAsal >= todayISO && !sudahDiabsenTglAsal) {
              daftarAmanahPengganti.push({
                id_jadwal: j.id_jadwal,
                id_kelas: j.id_kelas,
                kelas: j.nama_kelas,
                hari: j.hari,
                tanggal: tglAsal,
                jam: `${j.jam_mulai} - ${j.jam_selesai}`,
                namaAsal: j.nama_ustadz,
              });
            }

            if (
              milikSaya &&
              j.id_perubahan &&
              j.jenis_perubahan === 'ganti_ustadz' &&
              tglAsal >= todayISO &&
              !sudahDiabsenTglAsal
            ) {
              daftarJadwalDigantikan.push({
                id_jadwal: j.id_jadwal,
                kelas: j.nama_kelas,
                hari: j.hari,
                tanggal: tglAsal,
                jam: `${j.jam_mulai} - ${j.jam_selesai}`,
                namaPengganti: j.nama_ustadz_pengganti,
                sudahDiabsen: sudahDiabsenTglAsal,
              });
            }

            if (milikSaya) {
              const jarakHari = hitungJarakHariKeDepan(j.hari, now);
              calonJadwalBerikutnya.push({
                jarakHari,
                hari: j.hari,
                kelas: j.nama_kelas,
                jam: `${j.jam_mulai} - ${j.jam_selesai}`,
                jamSort: j.jam_mulai || '00:00',
                santri: j.jumlah_santri ?? 0,
              });
            }

            // 1. Ustadz bertindak sebagai PENGGANTI pada tanggal hari ini
            if (penggantiSaya && tglAsal === todayISO) {
              const statusWaktu = cekStatusWaktuSesi(j.jam_mulai, j.jam_selesai, now);
              const sudahLewat = !sudahDiabsen && statusWaktu === 'lewat';
              daftar.push({
                id_jadwal: j.id_jadwal,
                id_kelas: j.id_kelas,
                kelas: j.nama_kelas,
                jamMulai: j.jam_mulai,
                jamSelesai: j.jam_selesai,
                jam: `${j.jam_mulai} - ${j.jam_selesai}`,
                jamSort: j.jam_mulai || '00:00',
                santri: j.jumlah_santri ?? 0,
                keterangan: sudahDiabsen
                  ? `Selesai (Menggantikan Ust. ${j.nama_ustadz})`
                  : sudahLewat
                  ? `Waktu sesi pengganti berakhir`
                  : `Menggantikan Ust. ${j.nama_ustadz}`,
                status: sudahDiabsen ? 'Selesai' : sudahLewat ? 'Terlewat' : 'Pengganti',
                badge: sudahDiabsen
                  ? 'bg-emerald-100 text-emerald-700'
                  : sudahLewat
                  ? 'bg-red-100 text-red-700'
                  : 'bg-amber-100 text-amber-800',
                bisaAbsen: !sudahDiabsen && !sudahLewat,
                sudahAbsen: sudahDiabsen,
              });
              return;
            }

            // 2. Jadwal milik ustadz sendiri yang DIGESER ke tanggal hari ini
            if (
              milikSaya &&
              j.id_perubahan &&
              j.jenis_perubahan === 'geser_waktu' &&
              tglPengganti === todayISO
            ) {
              const statusWaktu = cekStatusWaktuSesi(
                j.jam_mulai_pengganti,
                j.jam_selesai_pengganti,
                now
              );
              const sudahLewat = !sudahDiabsen && statusWaktu === 'lewat';
              const infoAsal =
                tglAsal === todayISO
                  ? `Jadwal awal: ${j.jam_mulai} - ${j.jam_selesai}`
                  : `Jadwal awal: ${j.hari} (${formatTanggalPendek(tglAsal)}) · ${j.jam_mulai} - ${j.jam_selesai}`;

              daftar.push({
                id_jadwal: j.id_jadwal,
                id_kelas: j.id_kelas,
                kelas: j.nama_kelas,
                jamMulai: j.jam_mulai_pengganti,
                jamSelesai: j.jam_selesai_pengganti,
                jam: `${j.jam_mulai_pengganti} - ${j.jam_selesai_pengganti}`,
                jamSort: j.jam_mulai_pengganti || '00:00',
                santri: j.jumlah_santri ?? 0,
                keterangan: sudahDiabsen
                  ? 'Absensi hari ini sudah tercatat'
                  : sudahLewat
                  ? 'Waktu sesi telah berakhir'
                  : infoAsal,
                status: sudahDiabsen ? 'Selesai' : sudahLewat ? 'Terlewat' : 'Digeser',
                badge: sudahDiabsen
                  ? 'bg-emerald-100 text-emerald-700'
                  : sudahLewat
                  ? 'bg-red-100 text-red-700'
                  : 'bg-amber-100 text-amber-800',
                bisaAbsen: !sudahDiabsen && !sudahLewat,
                sudahAbsen: sudahDiabsen,
              });
              return;
            }

            // 3. Jadwal reguler ustadz pada hari ini
            if (
              milikSaya &&
              String(j.hari || '').toLowerCase() === namaHariIni.toLowerCase()
            ) {
              if (j.id_perubahan && j.jenis_perubahan === 'ganti_ustadz' && tglAsal === todayISO) {
                daftar.push({
                  id_jadwal: j.id_jadwal,
                  id_kelas: j.id_kelas,
                  kelas: j.nama_kelas,
                  jamMulai: j.jam_mulai,
                  jamSelesai: j.jam_selesai,
                  jam: `${j.jam_mulai} - ${j.jam_selesai}`,
                  jamSort: j.jam_mulai || '00:00',
                  santri: j.jumlah_santri ?? 0,
                  namaPengganti: j.nama_ustadz_pengganti,
                  keterangan: sudahDiabsen
                    ? `Sudah diabsen oleh Ust. ${j.nama_ustadz_pengganti}`
                    : `Dialihkan ke Ust. ${j.nama_ustadz_pengganti}`,
                  status: sudahDiabsen ? 'Selesai' : 'Digantikan',
                  badge: sudahDiabsen
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-gray-100 text-gray-600',
                  bisaAbsen: false,
                  sudahAbsen: sudahDiabsen,
                });
                return;
              }

              if (
                j.id_perubahan &&
                j.jenis_perubahan === 'geser_waktu' &&
                tglAsal === todayISO &&
                tglPengganti !== todayISO
              ) {
                daftar.push({
                  id_jadwal: j.id_jadwal,
                  id_kelas: j.id_kelas,
                  kelas: j.nama_kelas,
                  jamMulai: j.jam_mulai,
                  jamSelesai: j.jam_selesai,
                  jam: `${j.jam_mulai} - ${j.jam_selesai}`,
                  jamSort: j.jam_mulai || '00:00',
                  santri: j.jumlah_santri ?? 0,
                  keterangan: `Digeser ke ${formatTanggalPendek(tglPengganti)} · ${j.jam_mulai_pengganti} - ${j.jam_selesai_pengganti}`,
                  status: 'Digeser',
                  badge: 'bg-amber-100 text-amber-800',
                  bisaAbsen: false,
                  sudahAbsen: false,
                });
                return;
              }

              const statusWaktuReguler = cekStatusWaktuSesi(j.jam_mulai, j.jam_selesai, now);
              const sudahLewat = !sudahDiabsen && statusWaktuReguler === 'lewat';

              daftar.push({
                id_jadwal: j.id_jadwal,
                id_kelas: j.id_kelas,
                kelas: j.nama_kelas,
                jamMulai: j.jam_mulai,
                jamSelesai: j.jam_selesai,
                jam: `${j.jam_mulai} - ${j.jam_selesai}`,
                jamSort: j.jam_mulai || '00:00',
                santri: j.jumlah_santri ?? 0,
                keterangan: sudahDiabsen
                  ? 'Absensi hari ini sudah tercatat'
                  : sudahLewat
                  ? 'Waktu sesi telah berakhir'
                  : j.kegiatan || 'Pembelajaran Reguler',
                status: sudahDiabsen ? 'Selesai' : sudahLewat ? 'Terlewat' : 'Terjadwal',
                badge: sudahDiabsen
                  ? 'bg-emerald-100 text-emerald-700'
                  : sudahLewat
                  ? 'bg-red-100 text-red-700'
                  : 'bg-emerald-100 text-emerald-700',
                bisaAbsen: !sudahDiabsen && !sudahLewat,
                sudahAbsen: sudahDiabsen,
              });
            }
          });

          daftar.sort((a, b) => String(a.jamSort).localeCompare(String(b.jamSort)));
          setJadwalHariIni(daftar);
          setInfoPenggantiList(daftarAmanahPengganti);
          setInfoDigantikanList(daftarJadwalDigantikan);

          calonJadwalBerikutnya.sort((a, b) => {
            if (a.jarakHari !== b.jarakHari) return a.jarakHari - b.jarakHari;
            return String(a.jamSort).localeCompare(String(b.jamSort));
          });
          setJadwalMendatang(calonJadwalBerikutnya[0] || null);
        }
      } catch (err) {
        console.error('Gagal memuat beranda ustadz:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchBerandaUstadz();
  }, [namaHariIni, todayISO]);

  const kelasSedangAktif = jadwalHariIni.find(
    (k) => k.bisaAbsen && cekStatusWaktuSesi(k.jamMulai, k.jamSelesai, now) === 'aktif'
  );
  const kelasAkanDatang = jadwalHariIni.find(
    (k) => k.bisaAbsen && cekStatusWaktuSesi(k.jamMulai, k.jamSelesai, now) === 'belum_mulai'
  );
  const kelasBelumAbsenLain = jadwalHariIni.find((k) => k.bisaAbsen);

  const kelasTanggungJawab =
    kelasSedangAktif || kelasAkanDatang || kelasBelumAbsenLain;

  const statusWaktuUtama = kelasTanggungJawab
    ? cekStatusWaktuSesi(kelasTanggungJawab.jamMulai, kelasTanggungJawab.jamSelesai, now)
    : null;

  const jadwalDialihkanBelumSelesai = jadwalHariIni.find(
    (k) => !k.bisaAbsen && !k.sudahAbsen && k.status !== 'Terlewat'
  );

  const semuaSesiHariIniSelesai =
    jadwalHariIni.length > 0 &&
    !kelasTanggungJawab &&
    !jadwalDialihkanBelumSelesai &&
    jadwalHariIni.every((k) => k.sudahAbsen || k.status === 'Terlewat');

  const semuaNonaktif =
    jadwalHariIni.length > 0 && jadwalHariIni.every((k) => !k.bisaAbsen);

  const bukaHalamanAbsensi = (item, mode = 'absen') => {
    const queryMode = mode === 'riwayat' ? 'mode=riwayat&' : '';
    if (!item) {
      navigate(`/ustadz/absensi${mode === 'riwayat' ? '?mode=riwayat' : ''}`);
      return;
    }
    navigate(
      `/ustadz/absensi?${queryMode}id_kelas=${item.id_kelas}&id_jadwal=${item.id_jadwal}&tanggal=${todayISO}`,
      {
        state: {
          mode,
          id_kelas: String(item.id_kelas),
          id_jadwal: String(item.id_jadwal),
          nama_kelas: item.kelas,
          tanggal: todayISO,
          jam: item.jam,
        },
      }
    );
  };

  return (
    <MobileLayout
      bottomNav={<BottomNav role="ustadz" hasJadwalNotif={infoPenggantiList.length > 0} />}
    >
      <HeaderMosque
        title={`Assalamu'alaikum, ustadz ${namaUstadz}`}
        subtitle={tanggalHariIni}
        showBack={false}
        rightElement={
          <button
            type="button"
            onClick={() => setHariLibur(!hariLibur)}
            className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-[10px] font-semibold text-white"
          >
            {hariLibur ? 'Mode Mengajar' : 'Simulasi Libur'}
          </button>
        }
      />

      <div className="relative z-10 px-4 -mt-8 pb-6 space-y-4">
        {!hariLibur ? (
          <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
            {kelasTanggungJawab ? (
              <>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[11px] font-semibold text-gray-400">
                    {statusWaktuUtama === 'aktif'
                      ? 'Kelas Sedang Berlangsung'
                      : 'Kelas Berikutnya Hari Ini'}
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E3F1FB] text-[#0B6E99]">
                    {kelasTanggungJawab.jam} WIB
                  </span>
                </div>

                <h2 className="text-lg font-bold text-gray-800 capitalize">
                  {loading ? 'Memuat...' : `Kelas ${kelasTanggungJawab.kelas}`}
                </h2>

                <p className="text-xs text-gray-500 mt-0.5 mb-4">
                  {kelasTanggungJawab.santri} santri terdaftar · {kelasTanggungJawab.keterangan}
                </p>

                {statusWaktuUtama === 'aktif' ? (
                  <button
                    type="button"
                    onClick={() => bukaHalamanAbsensi(kelasTanggungJawab, 'absen')}
                    className="w-full py-3 rounded-2xl bg-[#0B6E99] hover:bg-[#084B73] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <Play size={14} fill="currentColor" />
                    <span>Mulai Absensi</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full py-3 rounded-2xl bg-gray-100 text-gray-400 font-semibold text-xs flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <Lock size={13} />
                    <span>
                      {statusWaktuUtama === 'belum_mulai'
                        ? `Absensi Dibuka Pukul ${kelasTanggungJawab.jamMulai} WIB`
                        : `Batas Waktu Absensi Berakhir (${kelasTanggungJawab.jam} WIB)`}
                    </span>
                  </button>
                )}
              </>
            ) : jadwalDialihkanBelumSelesai ? (
              <>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[11px] font-semibold text-amber-700">
                    Jadwal {jadwalDialihkanBelumSelesai.status}
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700">
                    {jadwalDialihkanBelumSelesai.jam} WIB
                  </span>
                </div>

                <h2 className="text-lg font-bold text-gray-800 capitalize">
                  Kelas {jadwalDialihkanBelumSelesai.kelas}
                </h2>

                <p className="text-xs text-gray-500 mt-0.5 mb-4">
                  {jadwalDialihkanBelumSelesai.santri} santri terdaftar ·{' '}
                  {jadwalDialihkanBelumSelesai.keterangan}
                </p>

                <button
                  type="button"
                  disabled
                  className="w-full py-3 rounded-2xl bg-amber-50 text-amber-800 font-semibold text-xs flex items-center justify-center gap-2 cursor-not-allowed"
                >
                  <Lock size={13} />
                  <span>
                    {jadwalDialihkanBelumSelesai.status === 'Digantikan'
                      ? `Absensi Digantikan oleh Ust. ${jadwalDialihkanBelumSelesai.namaPengganti}`
                      : 'Jadwal Digeser (Belum Diabsen)'}
                  </span>
                </button>
              </>
            ) : semuaSesiHariIniSelesai ? (
              <>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[11px] font-semibold text-[#0B6E99]">
                    Absensi Hari Ini Selesai
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E3F1FB] text-[#0B6E99]">
                    {jadwalMendatang
                      ? `${jadwalMendatang.jarakHari === 1 ? 'Besok' : jadwalMendatang.hari} · ${jadwalMendatang.jam}`
                      : 'Selesai'}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-gray-800 capitalize">
                  {jadwalMendatang
                    ? `Jadwal Berikutnya: Kelas ${jadwalMendatang.kelas}`
                    : 'Tidak Ada Jadwal Tambahan'}
                </h2>

                <p className="text-xs text-gray-500 mt-0.5 mb-4">
                  {jadwalMendatang
                    ? `Absensi kembali dibuka pada hari ${
                        jadwalMendatang.jarakHari === 1 ? 'besok' : jadwalMendatang.hari
                      } pukul ${jadwalMendatang.jam} WIB.`
                    : 'Seluruh sesi pertemuan hari ini telah berakhir.'}
                </p>

                <button
                  type="button"
                  disabled
                  className="w-full py-3 rounded-2xl bg-emerald-50 text-[#0B6E99] font-semibold text-xs flex items-center justify-center gap-2 cursor-not-allowed"
                >
                  <CheckCircle2 size={14} />
                  <span>
                    {jadwalMendatang
                      ? `Absensi Kembali Dibuka ${
                          jadwalMendatang.jarakHari === 1 ? 'Besok' : `Hari ${jadwalMendatang.hari}`
                        }`
                      : 'Absensi Hari Ini Selesai'}
                  </span>
                </button>
              </>
            ) : (
              <>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[11px] font-semibold text-gray-400">
                    {semuaNonaktif
                      ? `Jadwal Hari Ini (${jadwalHariIni[0]?.status})`
                      : 'Jadwal Berikutnya'}
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700">
                    {jadwalHariIni[0]
                      ? `${jadwalHariIni[0].jam} WIB`
                      : jadwalMendatang
                      ? `${jadwalMendatang.jarakHari === 1 ? 'Besok' : jadwalMendatang.hari}`
                      : '-'}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-gray-800 capitalize">
                  {loading
                    ? 'Memuat...'
                    : jadwalHariIni[0]
                    ? `Kelas ${jadwalHariIni[0].kelas}`
                    : jadwalMendatang
                    ? `Kelas ${jadwalMendatang.kelas}`
                    : 'Tidak Ada Kelas Hari Ini'}
                </h2>

                <p className="text-xs text-gray-500 mt-0.5 mb-4">
                  {jadwalHariIni[0]
                    ? `${jadwalHariIni[0].santri} santri terdaftar · ${jadwalHariIni[0].keterangan}`
                    : jadwalMendatang
                    ? `Jadwal mengajar berikutnya pada hari ${
                        jadwalMendatang.jarakHari === 1 ? 'besok' : jadwalMendatang.hari
                      } pukul ${jadwalMendatang.jam} WIB.`
                    : `Tidak ada jadwal mengajar aktif pada hari ${namaHariIni}.`}
                </p>

                <button
                  type="button"
                  disabled
                  className="w-full py-3 rounded-2xl bg-gray-100 text-gray-400 font-semibold text-xs flex items-center justify-center gap-2 cursor-not-allowed"
                >
                  <Lock size={13} />
                  <span>
                    {jadwalMendatang
                      ? `Absensi Dibuka ${
                          jadwalMendatang.jarakHari === 1 ? 'Besok' : `Hari ${jadwalMendatang.hari}`
                        }`
                      : 'Mulai Absensi'}
                  </span>
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 text-center space-y-2">
            <CalendarOff size={28} className="mx-auto text-gray-400" />
            <h2 className="text-sm font-bold text-gray-700">Tidak Ada Jadwal Mengajar</h2>
            <p className="text-xs text-gray-500">
              Hari ini tidak ada sesi kelas yang dijadwalkan untuk Anda.
            </p>
            <button
              type="button"
              disabled
              className="w-full py-3 rounded-2xl bg-gray-100 text-gray-400 font-semibold text-xs cursor-not-allowed mt-2"
            >
              Mulai Absensi
            </button>
          </div>
        )}

        {!loading &&
          infoPenggantiList.map((item) => (
            <button
              key={`notif-pengganti-${item.id_jadwal}-${item.tanggal}`}
              type="button"
              onClick={() => navigate('/ustadz/jadwal')}
              className="alert-card alert-warning w-full text-left items-center justify-between gap-3 hover:brightness-110"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                  <BellRing size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-amber-900">
                    Amanah Jadwal Pengganti
                  </p>
                  <p className="text-[11px] text-amber-800 leading-snug mt-0.5 capitalize">
                    Menggantikan Ust. {item.namaAsal} · Kelas {item.kelas} ({item.hari},{' '}
                    {formatTanggalPendek(item.tanggal)} · {item.jam})
                  </p>
                </div>
              </div>
              <ChevronRight size={16} className="text-amber-700 shrink-0" />
            </button>
          ))}

        {!loading &&
          infoDigantikanList.map((item) => (
            <button
              key={`notif-digantikan-${item.id_jadwal}-${item.tanggal}`}
              type="button"
              onClick={() => navigate('/ustadz/jadwal')}
              className="w-full text-left bg-blue-50/80 hover:bg-blue-100/70 border border-blue-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 transition-colors shadow-sm"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                  <UserCheck size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-blue-900">
                    {item.sudahDiabsen
                      ? 'Jadwal Digantikan (Sudah Diabsen)'
                      : 'Jadwal Anda Digantikan'}
                  </p>
                  <p className="text-[11px] text-blue-800 leading-snug mt-0.5 capitalize">
                    Kelas {item.kelas} ({item.hari}, {formatTanggalPendek(item.tanggal)} ·{' '}
                    {item.jam}) dialihkan ke Ust. {item.namaPengganti}
                  </p>
                </div>
              </div>
              <ChevronRight size={16} className="text-blue-700 shrink-0" />
            </button>
          ))}

        <div>
          <div className="flex items-center justify-between mb-2 px-1">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Menu Pengajar
            </h3>
            <button
              type="button"
              onClick={() =>
                bukaHalamanAbsensi(
                  jadwalHariIni.find((k) => k.sudahAbsen) || jadwalHariIni[0] || null,
                  'riwayat'
                )
              }
              className="text-[11px] font-semibold text-[#0B6E99] hover:underline flex items-center gap-1"
            >
              <History size={12} />
              <span>Lihat Riwayat Absensi</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <button
              onClick={() => navigate('/ustadz/rps')}
              className="bg-white p-3.5 rounded-2xl shadow-sm border border-gray-100 hover:border-emerald-200 flex flex-col items-center gap-2 text-center transition-all"
            >
              <div className="w-10 h-10 rounded-xl bg-[#E3F1FB] text-[#0B6E99] flex items-center justify-center">
                <BookOpen size={19} />
              </div>
              <span className="text-[11px] font-bold text-gray-700">RPS</span>
            </button>

            <button
              onClick={() => navigate('/ustadz/soal')}
              className="bg-white p-3.5 rounded-2xl shadow-sm border border-gray-100 hover:border-amber-200 flex flex-col items-center gap-2 text-center transition-all"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <FileText size={19} />
              </div>
              <span className="text-[11px] font-bold text-gray-700">Latihan Soal</span>
            </button>

            <button
              onClick={() => navigate('/ustadz/nilai')}
              className="bg-white p-3.5 rounded-2xl shadow-sm border border-gray-100 hover:border-blue-200 flex flex-col items-center gap-2 text-center transition-all"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Award size={19} />
              </div>
              <span className="text-[11px] font-bold text-gray-700">Rekap Nilai</span>
            </button>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-bold text-gray-800">Daftar Kelas Hari Ini</h3>
            <button
              onClick={() => navigate('/ustadz/jadwal')}
              className="text-[11px] font-semibold text-[#0B6E99]"
            >
              Lihat Semua
            </button>
          </div>

          {hariLibur ? (
            <p className="text-xs text-gray-400 text-center py-4">
              Tidak ada jadwal aktif hari ini.
            </p>
          ) : loading ? (
            <p className="text-xs text-gray-400 text-center py-4">Memuat daftar kelas...</p>
          ) : jadwalHariIni.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">
              Tidak ada jadwal mengajar pada hari {namaHariIni}.
            </p>
          ) : (
            <div className="divide-y divide-gray-50">
              {jadwalHariIni.map((item) => {
                const statusJamItem = item.bisaAbsen
                  ? cekStatusWaktuSesi(item.jamMulai, item.jamSelesai, now)
                  : 'nonaktif';
                const bisaAbsenSekarang = item.bisaAbsen && statusJamItem === 'aktif';

                return (
                  <div
                    key={`${item.id_jadwal}-${item.status}`}
                    className="py-3 flex items-center justify-between px-1"
                  >
                    <div>
                      <p className="text-xs font-bold text-gray-800 capitalize">
                        <span
                          className={`mr-1.5 ${
                            bisaAbsenSekarang ? 'text-[#0B6E99]' : 'text-gray-400'
                          }`}
                        >
                          {item.jam}
                        </span>
                        Kelas {item.kelas}
                      </p>
                      <p className="text-[11px] text-gray-500">
                        {item.santri} santri terdaftar · {item.keterangan}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${item.badge}`}
                    >
                      {item.status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </MobileLayout>
  );
}