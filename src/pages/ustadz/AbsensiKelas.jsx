import React, { useState, useEffect, useMemo } from 'react';
import notify from '../../lib/notify';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import {
  CheckCircle2,
  Lock,
  Clock,
  Calendar,
  Users,
  FileSearch,
  Home,
  History,
  UserCheck,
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

function getNamaHariIndo(isoDate) {
  const daftar = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const dateObj = new Date(`${isoDate}T00:00:00`);
  return daftar[dateObj.getDay()] || '';
}

function formatTanggalIndo(isoDate) {
  if (!isoDate) return '-';
  const dateObj = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(dateObj.getTime())) return isoDate;
  return dateObj.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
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

export default function AbsensiKelas() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const isModeRiwayat =
    searchParams.get('mode') === 'riwayat' || location.state?.mode === 'riwayat';

  const idKelasDariBeranda =
    searchParams.get('id_kelas') || location.state?.id_kelas || '';
  const idJadwalDariBeranda =
    searchParams.get('id_jadwal') || location.state?.id_jadwal || '';
  const tanggalDariBeranda =
    searchParams.get('tanggal') || location.state?.tanggal || getTodayISO();

  const [allKelasData, setAllKelasData] = useState([]);
  const [jadwalList, setJadwalList] = useState([]);
  const [selectedKelas, setSelectedKelas] = useState(String(idKelasDariBeranda));
  const [selectedJadwalId, setSelectedJadwalId] = useState(String(idJadwalDariBeranda));
  const [tanggal, setTanggal] = useState(tanggalDariBeranda);
  const [allSantri, setAllSantri] = useState([]);
  const [absensi, setAbsensi] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadingRiwayat, setLoadingRiwayat] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sudahAbsen, setSudahAbsen] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const kodeToDb = { H: 'hadir', I: 'izin', S: 'sakit', A: 'alpha' };
  const dbToKode = { hadir: 'H', izin: 'I', sakit: 'S', alpha: 'A' };

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (idKelasDariBeranda) {
      setSelectedKelas(String(idKelasDariBeranda));
    }
    if (idJadwalDariBeranda) {
      setSelectedJadwalId(String(idJadwalDariBeranda));
    }
    if (tanggalDariBeranda) {
      setTanggal(tanggalDariBeranda);
    }
  }, [idKelasDariBeranda, idJadwalDariBeranda, tanggalDariBeranda]);

  useEffect(() => {
    const fetchInitial = async () => {
      try {
        setLoading(true);
        const [resKelas, resSantri, resJadwal] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kelas`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/santri`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal`),
        ]);
        const jsonKelas = await resKelas.json();
        const jsonSantri = await resSantri.json();
        const jsonJadwal = await resJadwal.json();

        if (jsonJadwal.status === 'success') {
          setJadwalList(jsonJadwal.data);
        }
        if (jsonKelas.status === 'success') {
          setAllKelasData(jsonKelas.data);
        }

        if (jsonSantri.status === 'success') {
          const mapped = jsonSantri.data.map((s) => ({
            id: s.id_santri,
            idKelas: String(s.id_kelas),
            nama: s.nama_santri,
            inisial: s.nama_santri
              .trim()
              .split(' ')
              .map((n) => n[0])
              .slice(0, 2)
              .join('')
              .toUpperCase(),
          }));
          setAllSantri(mapped);
        }
      } catch (err) {
        console.error('Gagal memuat data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchInitial();
  }, []);

  const { kelasList, punyaKelasTetap, tanggalPenggantiTerdekat } = useMemo(() => {
    const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
    const namaAktif = storedUser.nama_ustadz || storedUser.nama || '';
    const isUstadzSaya = (idUst, namaUst) => {
      if (storedUser.id_ustadz && idUst) {
        return Number(idUst) === Number(storedUser.id_ustadz);
      }
      return (
        String(namaUst || '').trim().toLowerCase() ===
        String(namaAktif).trim().toLowerCase()
      );
    };

    const idKelasTetapSet = new Set();
    const idKelasAksesSet = new Set();
    let tglPenggantiDefault = '';

    jadwalList.forEach((j) => {
      const milikSaya = isUstadzSaya(j.id_ustadz, j.nama_ustadz);
      const penggantiSaya =
        j.id_perubahan &&
        j.jenis_perubahan === 'ganti_ustadz' &&
        isUstadzSaya(j.id_ustadz_pengganti, j.nama_ustadz_pengganti);

      if (milikSaya) {
        idKelasTetapSet.add(String(j.id_kelas));
        idKelasAksesSet.add(String(j.id_kelas));
      }

      if (penggantiSaya) {
        const tglAsal = toLocalISODate(j.tanggal_asal);
        if (!tglPenggantiDefault) {
          tglPenggantiDefault = tglAsal;
        }
        if (!isModeRiwayat || tanggal === tglAsal) {
          idKelasAksesSet.add(String(j.id_kelas));
        }
      }
    });

    if (!isModeRiwayat && idKelasDariBeranda) {
      idKelasAksesSet.add(String(idKelasDariBeranda));
    }

    const filtered = allKelasData.filter((k) => idKelasAksesSet.has(String(k.id_kelas)));

    return {
      kelasList: filtered,
      punyaKelasTetap: idKelasTetapSet.size > 0,
      tanggalPenggantiTerdekat: tglPenggantiDefault,
    };
  }, [allKelasData, jadwalList, isModeRiwayat, tanggal, idKelasDariBeranda]);

  useEffect(() => {
    if (
      isModeRiwayat &&
      !loading &&
      !punyaKelasTetap &&
      tanggalPenggantiTerdekat &&
      !searchParams.get('tanggal') &&
      tanggal !== tanggalPenggantiTerdekat
    ) {
      setTanggal(tanggalPenggantiTerdekat);
    }
  }, [
    isModeRiwayat,
    loading,
    punyaKelasTetap,
    tanggalPenggantiTerdekat,
    searchParams,
    tanggal,
  ]);

  useEffect(() => {
    if (loading) return;
    if (kelasList.length === 0) {
      setSelectedKelas('');
      return;
    }
    const masihValid = kelasList.some((k) => String(k.id_kelas) === String(selectedKelas));
    if (!masihValid) {
      const validDariUrl = kelasList.some(
        (k) => String(k.id_kelas) === String(idKelasDariBeranda)
      );
      setSelectedKelas(
        validDariUrl ? String(idKelasDariBeranda) : String(kelasList[0].id_kelas)
      );
    }
  }, [kelasList, selectedKelas, idKelasDariBeranda, loading]);

  const infoSesiRiwayat = useMemo(() => {
    if (!selectedKelas || !tanggal) return null;

    const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
    const namaAktif = storedUser.nama_ustadz || storedUser.nama || '';
    const isUstadzSaya = (idUst, namaUst) => {
      if (storedUser.id_ustadz && idUst) {
        return Number(idUst) === Number(storedUser.id_ustadz);
      }
      return (
        String(namaUst || '').trim().toLowerCase() ===
        String(namaAktif).trim().toLowerCase()
      );
    };

    const cocok = jadwalList.find(
      (j) =>
        String(j.id_kelas) === String(selectedKelas) &&
        (!selectedJadwalId || String(j.id_jadwal) === String(selectedJadwalId)) &&
        j.id_perubahan &&
        j.jenis_perubahan === 'ganti_ustadz' &&
        toLocalISODate(j.tanggal_asal) === tanggal
    );

    if (!cocok) return null;

    if (isUstadzSaya(cocok.id_ustadz_pengganti, cocok.nama_ustadz_pengganti)) {
      return {
        tipe: 'sebagai_pengganti',
        namaUstadzAsal: cocok.nama_ustadz || 'Ustadz Pengampu',
        jam: `${cocok.jam_mulai} - ${cocok.jam_selesai}`,
        kegiatan: cocok.kegiatan,
      };
    }

    if (isUstadzSaya(cocok.id_ustadz, cocok.nama_ustadz)) {
      return {
        tipe: 'digantikan',
        namaUstadzPengganti: cocok.nama_ustadz_pengganti || 'Ustadz Pengganti',
        jam: `${cocok.jam_mulai} - ${cocok.jam_selesai}`,
      };
    }

    return null;
  }, [jadwalList, selectedKelas, selectedJadwalId, tanggal]);

  const santriKelas = allSantri.filter((s) => s.idKelas === selectedKelas);

  useEffect(() => {
    if (!selectedKelas || !tanggal) {
      setSudahAbsen(false);
      setAbsensi({});
      return;
    }

    const fetchExistingAbsensi = async () => {
      try {
        setLoadingRiwayat(true);
        const queryJadwal = selectedJadwalId ? `&id_jadwal=${selectedJadwalId}` : '';
        const res = await fetch(
          `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/absensi?tanggal=${tanggal}&id_kelas=${selectedKelas}${queryJadwal}`
        );
        const json = await res.json();

        const initialMap = {};
        const rows = json.status === 'success' && Array.isArray(json.data) ? json.data : [];
        const rowsCocok = selectedJadwalId
          ? rows.filter((r) => Number(r.id_jadwal) === Number(selectedJadwalId))
          : rows;

       if (rowsCocok.length > 0) {
          rowsCocok.forEach((row) => {
            initialMap[row.id_santri] = dbToKode[row.status] || 'H';
          });
          setSudahAbsen(true);
        } else {
          setSudahAbsen(false);
        }

        setAbsensi(initialMap);
      } catch (err) {
        console.error('Gagal mengecek absensi:', err);
      } finally {
        setLoadingRiwayat(false);
      }
    };

    fetchExistingAbsensi();
  }, [selectedKelas, selectedJadwalId, tanggal, allSantri.length, isModeRiwayat]);

  const evaluasiAksesAbsensiKelas = () => {
    const todayISO = getTodayISO();
    if (tanggal !== todayISO) {
      return {
        bisaAbsen: false,
        jamSesi: '',
        alasan: 'Absensi Hanya Dapat Diisi pada Tanggal Hari Ini',
      };
    }

    const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
    const namaAktif = storedUser.nama_ustadz || storedUser.nama || '';
    const isUstadzSaya = (idUst, namaUst) => {
      if (storedUser.id_ustadz && idUst) {
        return Number(idUst) === Number(storedUser.id_ustadz);
      }
      return String(namaUst || '').trim().toLowerCase() === String(namaAktif).trim().toLowerCase();
    };

    const namaHariDipilih = getNamaHariIndo(tanggal);
    const jadwalKelasIni = jadwalList.filter(
      (j) =>
        String(j.id_kelas) === String(selectedKelas) &&
        (!selectedJadwalId || String(j.id_jadwal) === String(selectedJadwalId))
    );

    if (jadwalKelasIni.length === 0) {
      return {
        bisaAbsen: false,
        jamSesi: '',
        alasan: 'Kelas Ini Belum Memiliki Jadwal',
      };
    }

    let sesiHariIni = null;

    for (const j of jadwalKelasIni) {
      const milikSaya = isUstadzSaya(j.id_ustadz, j.nama_ustadz);
      const penggantiSaya =
        j.id_perubahan &&
        j.jenis_perubahan === 'ganti_ustadz' &&
        isUstadzSaya(j.id_ustadz_pengganti, j.nama_ustadz_pengganti);

      const tglAsal = toLocalISODate(j.tanggal_asal);
      const tglPengganti = toLocalISODate(j.tanggal_pengganti);

      if (penggantiSaya && tglAsal === todayISO) {
        sesiHariIni = { id_jadwal: j.id_jadwal, jamMulai: j.jam_mulai, jamSelesai: j.jam_selesai };
        break;
      }

      if (
        milikSaya &&
        j.id_perubahan &&
        j.jenis_perubahan === 'geser_waktu' &&
        tglPengganti === todayISO
      ) {
        sesiHariIni = {
          id_jadwal: j.id_jadwal,
          jamMulai: j.jam_mulai_pengganti,
          jamSelesai: j.jam_selesai_pengganti,
        };
        break;
      }

      if (
        milikSaya &&
        String(j.hari || '').toLowerCase() === namaHariDipilih.toLowerCase()
      ) {
        const dialihkan =
          j.id_perubahan && j.jenis_perubahan === 'ganti_ustadz' && tglAsal === todayISO;
        const digeserKeluar =
          j.id_perubahan &&
          j.jenis_perubahan === 'geser_waktu' &&
          tglAsal === todayISO &&
          tglPengganti !== todayISO;

        if (!dialihkan && !digeserKeluar) {
          sesiHariIni = { id_jadwal: j.id_jadwal, jamMulai: j.jam_mulai, jamSelesai: j.jam_selesai };
          break;
        }
      }
    }

    if (!sesiHariIni) {
      return {
        bisaAbsen: false,
        jamSesi: '',
        alasan: `Tidak Ada Jadwal Sesi Anda di Kelas Ini (${namaHariDipilih})`,
      };
    }

    const jamSesiStr = `${sesiHariIni.jamMulai} - ${sesiHariIni.jamSelesai} WIB`;
    const statusWaktu = cekStatusWaktuSesi(
      sesiHariIni.jamMulai,
      sesiHariIni.jamSelesai,
      now
    );

    if (statusWaktu === 'belum_mulai') {
      return {
        bisaAbsen: false,
        jamSesi: jamSesiStr,
        alasan: `Sesi Belum Dimulai (${jamSesiStr})`,
      };
    }

    if (statusWaktu === 'lewat') {
      return {
        bisaAbsen: false,
        jamSesi: jamSesiStr,
        alasan: `Waktu Sesi Telah Berakhir (${jamSesiStr})`,
      };
    }

    return { bisaAbsen: true, id_jadwal: sesiHariIni.id_jadwal, jamSesi: jamSesiStr, alasan: '' };
  };

  const aksesAbsensi = evaluasiAksesAbsensiKelas();
  const formTerkunci = sudahAbsen || !aksesAbsensi.bisaAbsen;
  const semuaSantriTerisi =
    santriKelas.length > 0 && santriKelas.every((s) => Boolean(absensi[s.id]));

  const pilihStatus = (santriId, status) => {
    if (formTerkunci || isModeRiwayat) return;
    setAbsensi((prev) => ({ ...prev, [santriId]: status }));
  };

  const handleSimpanAbsensi = async () => {
    if (!semuaSantriTerisi || formTerkunci || isModeRiwayat) return;

    setSaving(true);
    try {
      const payload = santriKelas.map((s) => ({
        id_santri: s.id,
        status: kodeToDb[absensi[s.id]],
        keterangan: '-',
      }));

      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/absensi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tanggal,
          id_kelas: Number(selectedKelas),
          id_jadwal: Number(selectedJadwalId || aksesAbsensi.id_jadwal || 0) || undefined,
          data_absensi: payload,
        }),
      });

      const json = await res.json();
      if (res.ok && json.status === 'success') {
        setSudahAbsen(true);
      } else {
        notify.error(json.message || 'Gagal menyimpan absensi.');
      }
    } catch (err) {
      notify.error('Gagal terhubung ke server backend.');
    } finally {
      setSaving(false);
    }
  };

  const opsiStatus = [
    { kode: 'H', activeClass: 'st-hadir st-active' },
    { kode: 'I', activeClass: 'st-izin st-active' },
    { kode: 'S', activeClass: 'st-sakit st-active' },
    { kode: 'A', activeClass: 'st-alpa st-active' },
  ];

  const badgeRiwayatMap = {
    H: { label: 'Hadir', className: 'st-chip-solid st-hadir' },
    I: { label: 'Izin', className: 'st-chip-solid st-izin' },
    S: { label: 'Sakit', className: 'st-chip-solid st-sakit' },
    A: { label: 'Alpa', className: 'st-chip-solid st-alpa' },
  };

  const rekapRiwayat = santriKelas.reduce(
    (acc, s) => {
      const st = absensi[s.id];
      if (st && acc[st] !== undefined) {
        acc[st] += 1;
      }
      return acc;
    },
    { H: 0, I: 0, S: 0, A: 0 }
  );

  const kelasAktifObj = kelasList.find((k) => String(k.id_kelas) === selectedKelas);
  const namaKelasTampil =
    kelasAktifObj?.nama_kelas || location.state?.nama_kelas || 'Kelas';
  const jamSesiTampil =
    location.state?.jam
      ? `${location.state.jam} WIB`
      : aksesAbsensi.jamSesi || 'Sesi Mengajar Aktif';

  return (
    <MobileLayout bottomNav={<BottomNav role="ustadz" />}>
      <HeaderMosque
        title={isModeRiwayat ? 'Riwayat Absensi' : 'Absensi Kelas'}
        subtitle={
          isModeRiwayat
            ? `${namaKelasTampil} · ${formatTanggalIndo(tanggal)}`
            : `Kelas ${namaKelasTampil} · ${jamSesiTampil}`
        }
        showBack={true}
        backTo="/ustadz"
      />

      <div className="relative z-10 px-4 -mt-8 pb-6 space-y-4">
        {isModeRiwayat ? (
          <>
            <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block font-semibold text-gray-600 mb-1">Pilih Kelas</label>
                <select
                  value={selectedKelas}
                  onChange={(e) => {
                    setSelectedKelas(e.target.value);
                    setSelectedJadwalId('');
                  }}
                  disabled={kelasList.length === 0}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 capitalize font-semibold text-gray-800 focus:outline-none focus:border-[#0B6E99] disabled:opacity-60"
                >
                  {kelasList.length === 0 ? (
                    <option value="">Tidak ada kelas di tanggal ini</option>
                  ) : (
                    kelasList.map((k) => (
                      <option key={k.id_kelas} value={k.id_kelas}>
                        {k.nama_kelas}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-gray-600 mb-1">Tanggal</label>
                <input
                  type="date"
                  value={tanggal}
                  onChange={(e) => {
                    setTanggal(e.target.value);
                    setSelectedJadwalId('');
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 font-semibold text-gray-800 focus:outline-none focus:border-[#0B6E99]"
                />
              </div>
            </div>

            {infoSesiRiwayat && (
              <div
                className={`alert-card ${ infoSesiRiwayat.tipe === 'sebagai_pengganti' ? 'alert-warning' : 'alert-info' }`}
              >
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    infoSesiRiwayat.tipe === 'sebagai_pengganti'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-blue-100 text-blue-700'
                  }`}
                >
                  <UserCheck size={15} />
                </div>
                <div className="min-w-0">
                  {infoSesiRiwayat.tipe === 'sebagai_pengganti' ? (
                    <>
                      <p className="font-bold">Jadwal Pengganti Sementara</p>
                      <p className="text-[11px] text-amber-800 mt-0.5 leading-snug">
                        Absensi ini milik{' '}
                        <span className="font-semibold">
                          Ustadz {infoSesiRiwayat.namaUstadzAsal}
                        </span>{' '}
                        ({infoSesiRiwayat.jam} WIB) yang Anda gantikan pada tanggal ini.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-bold">Jadwal Digantikan Sementara</p>
                      <p className="text-[11px] text-blue-800 mt-0.5 leading-snug">
                        Absensi sesi ini ({infoSesiRiwayat.jam} WIB) diinput oleh{' '}
                        <span className="font-semibold">
                          Ustadz {infoSesiRiwayat.namaUstadzPengganti}
                        </span>
                        .
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}

            {loading || loadingRiwayat ? (
              <div className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100 text-center text-xs text-gray-400">
                Memuat riwayat absensi...
              </div>
            ) : kelasList.length === 0 ? (
              <div className="bg-white rounded-3xl p-7 shadow-sm border border-gray-100 text-center space-y-2">
                <FileSearch size={30} className="mx-auto text-gray-300" />
                <p className="text-xs font-bold text-gray-700">
                  Tidak Ada Akses Kelas pada Tanggal Ini
                </p>
                <p className="text-[11px] text-gray-400">
                  Riwayat jadwal pengganti hanya dapat dilihat pada tanggal pertemuan yang digantikan.
                </p>
              </div>
            ) : !sudahAbsen ? (
              <div className="bg-white rounded-3xl p-7 shadow-sm border border-gray-100 text-center space-y-2">
                <FileSearch size={30} className="mx-auto text-gray-300" />
                <p className="text-xs font-bold text-gray-700">
                  Belum Ada Riwayat Absensi
                </p>
                <p className="text-[11px] text-gray-400">
                  Tidak ditemukan catatan absensi untuk kelas{' '}
                  <span className="capitalize font-semibold text-gray-600">
                    {namaKelasTampil}
                  </span>{' '}
                  pada {formatTanggalIndo(tanggal)}.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-4 gap-2">
                  <div className="st-chip st-hadir rounded-2xl p-3 shadow-sm text-center">
                    <p className="text-base font-extrabold">{rekapRiwayat.H}</p>
                    <p className="text-[10px] font-semibold text-gray-500">Hadir</p>
                  </div>
                  <div className="st-chip st-izin rounded-2xl p-3 shadow-sm text-center">
                    <p className="text-base font-extrabold">{rekapRiwayat.I}</p>
                    <p className="text-[10px] font-semibold text-gray-500">Izin</p>
                  </div>
                  <div className="st-chip st-sakit rounded-2xl p-3 shadow-sm text-center">
                    <p className="text-base font-extrabold">{rekapRiwayat.S}</p>
                    <p className="text-[10px] font-semibold text-gray-500">Sakit</p>
                  </div>
                  <div className="st-chip st-alpa rounded-2xl p-3 shadow-sm text-center">
                    <p className="text-base font-extrabold">{rekapRiwayat.A}</p>
                    <p className="text-[10px] font-semibold text-gray-500">Alpa</p>
                  </div>
                </div>

                <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 divide-y divide-gray-100">
                  {santriKelas.length === 0 ? (
                    <p className="text-center text-xs text-gray-400 py-8">
                      Belum ada santri di kelas ini.
                    </p>
                  ) : (
                    santriKelas.map((s) => {
                      const kodeStatus = absensi[s.id] || 'H';
                      const badge = badgeRiwayatMap[kodeStatus] || badgeRiwayatMap.H;
                      return (
                        <div
                          key={s.id}
                          className="py-3 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-[#E3F1FB] text-[#0B6E99] font-bold text-[11px] flex items-center justify-center shrink-0">
                              {s.inisial}
                            </div>
                            <p className="text-xs font-bold text-gray-800 truncate">{s.nama}</p>
                          </div>

                          <span
                            className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </>
        ) : sudahAbsen ? (
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-emerald-400/40 text-center space-y-4 card-success">
            <div className="alert-icon alert-icon-xl alert-success icon-success mx-auto">
              <CheckCircle2 size={32} />
            </div>

            <div className="space-y-1">
              <h2 className="text-base font-bold text-gray-800">
                Absensi Berhasil Tersimpan
              </h2>
              <p className="text-xs text-gray-500">
                Kehadiran santri <span className="font-semibold capitalize text-gray-700">Kelas {namaKelasTampil}</span> pada{' '}
                {formatTanggalIndo(tanggal)} telah tercatat dan diteruskan ke Wali Santri.
              </p>
            </div>

            <div className="grid grid-cols-4 gap-2 pt-1">
              <div className="st-chip st-hadir rounded-2xl p-2.5">
                <p className="text-sm font-extrabold">{rekapRiwayat.H}</p>
                <p className="text-[10px] font-semibold text-gray-500">Hadir</p>
              </div>
              <div className="st-chip st-izin rounded-2xl p-2.5">
                <p className="text-sm font-extrabold">{rekapRiwayat.I}</p>
                <p className="text-[10px] font-semibold text-gray-500">Izin</p>
              </div>
              <div className="st-chip st-sakit rounded-2xl p-2.5">
                <p className="text-sm font-extrabold">{rekapRiwayat.S}</p>
                <p className="text-[10px] font-semibold text-gray-500">Sakit</p>
              </div>
              <div className="st-chip st-alpa rounded-2xl p-2.5">
                <p className="text-sm font-extrabold">{rekapRiwayat.A}</p>
                <p className="text-[10px] font-semibold text-gray-500">Alpa</p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => navigate('/ustadz')}
                className="w-full py-3 rounded-2xl bg-[#0B6E99] hover:bg-[#084B73] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <Home size={14} />
                <span>Kembali ke Beranda</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSearchParams({
                    mode: 'riwayat',
                    id_kelas: selectedKelas,
                    ...(selectedJadwalId ? { id_jadwal: selectedJadwalId } : {}),
                    tanggal,
                  })
                }
                className="w-full py-3 rounded-2xl bg-gray-100 hover:bg-gray-200/70 text-gray-700 font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <History size={14} />
                <span>Lihat Riwayat Absensi</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-gray-400">
                  Sesi Absensi Aktif
                </span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E3F1FB] text-[#0B6E99] flex items-center gap-1">
                  <Clock size={11} />
                  <span>{jamSesiTampil}</span>
                </span>
              </div>

              <h2 className="text-base font-bold text-gray-800 capitalize">
                Kelas {namaKelasTampil}
              </h2>

              <div className="flex items-center gap-3 text-[11px] text-gray-500 pt-0.5">
                <span className="flex items-center gap-1">
                  <Calendar size={12} className="text-[#0B6E99]" />
                  <span>{formatTanggalIndo(tanggal)}</span>
                </span>
                <span className="flex items-center gap-1">
                  <Users size={12} className="text-[#0B6E99]" />
                  <span>{santriKelas.length} santri</span>
                </span>
              </div>
            </div>

            {infoSesiRiwayat?.tipe === 'sebagai_pengganti' && (
              <div className="alert-card alert-warning">
                <div className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                  <UserCheck size={15} />
                </div>
                <div className="min-w-0">
                  <p className="font-bold">Sesi Pengganti Sementara</p>
                  <p className="text-[11px] text-amber-800 mt-0.5 leading-snug">
                    Anda sedang mengisi absensi untuk jadwal milik{' '}
                    <span className="font-semibold">
                      Ustadz {infoSesiRiwayat.namaUstadzAsal}
                    </span>
                    .
                  </p>
                </div>
              </div>
            )}

            <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 divide-y divide-gray-100">
              {loading ? (
                <p className="text-center text-xs text-gray-400 py-8">Memuat daftar santri...</p>
              ) : santriKelas.length === 0 ? (
                <p className="text-center text-xs text-gray-400 py-8">
                  Belum ada santri di kelas ini.
                </p>
              ) : (
                santriKelas.map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[#E3F1FB] text-[#0B6E99] font-bold text-[11px] flex items-center justify-center shrink-0">
                        {s.inisial}
                      </div>
                      <p className="text-xs font-bold text-gray-800 truncate">{s.nama}</p>
                    </div>

                    <div className="flex gap-1.5 shrink-0">
                      {opsiStatus.map((o) => {
                        const isSelected = absensi[s.id] === o.kode;
                        return (
                          <button
                            key={o.kode}
                            type="button"
                            disabled={formTerkunci}
                            onClick={() => pilihStatus(s.id, o.kode)}
                            className={`w-8 h-8 rounded-xl text-xs font-bold border transition-all ${
                              isSelected
                                ? o.activeClass
                                : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'
                            } ${formTerkunci ? 'cursor-not-allowed opacity-85' : ''}`}
                          >
                            {o.kode}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            <p className="text-center text-[11px] text-gray-500">
              H = Hadir · I = Izin · S = Sakit · A = Alpa
            </p>

            {!aksesAbsensi.bisaAbsen ? (
              <button
                type="button"
                disabled
                className="w-full py-3.5 rounded-2xl bg-gray-100 text-gray-400 font-semibold text-xs flex items-center justify-center gap-2 cursor-not-allowed px-3 text-center"
              >
                <Lock size={14} className="shrink-0" />
                <span>{aksesAbsensi.alasan}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSimpanAbsensi}
                disabled={saving || !semuaSantriTerisi}
                className="w-full py-3.5 rounded-2xl bg-[#0B6E99] hover:bg-[#084B73] disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white font-semibold text-xs shadow-md transition-colors"
              >
                {saving
                  ? 'Menyimpan...'
                  : !semuaSantriTerisi
                  ? 'Pilih Status Kehadiran Semua Santri'
                  : 'Simpan & Kirim ke Wali'}
              </button>
            )}
          </>
        )}
      </div>
    </MobileLayout>
  );
}