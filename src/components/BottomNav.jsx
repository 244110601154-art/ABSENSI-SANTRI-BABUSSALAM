import React, { useState, useEffect } from 'react';
import { Home, Users, Calendar, BarChart2, User, BookOpen, FileText, Bell, Award } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

// Posisi indikator menu sebelumnya (agar perpindahan menu terlihat meluncur)
let lastNavIndex = 0;

const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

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

function timeToMinutes(timeStr) {
  if (!timeStr) return null;
  const parts = String(timeStr).trim().replace('.', ':').split(':');
  const h = Number(parts[0]);
  const m = Number(parts[1] || 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export default function BottomNav({
  role,
  hasJadwalNotif,
  hasRpsNotif,
  hasKabarNotif,
  hasNilaiNotif,
  hasProgresNotif,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [autoJadwalNotif, setAutoJadwalNotif] = useState(false);
  const [autoRpsNotif, setAutoRpsNotif] = useState(false);
  const [autoKabarNotif, setAutoKabarNotif] = useState(false);
  const [autoNilaiNotif, setAutoNilaiNotif] = useState(false);
  const [autoProgresNotif, setAutoProgresNotif] = useState(false);

  // Cek notifikasi Jadwal (inputan/perubahan dari Admin) & Kelengkapan Progres RPS untuk role Ustadz
  useEffect(() => {
    if (role !== 'ustadz') return;

    let aktif = true;
    const cekNotifUstadz = async () => {
      try {
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        const idUstadz = storedUser.id_ustadz || storedUser.id || null;
        const namaAktif = storedUser.nama_ustadz || storedUser.nama || '';
        const todayISO = getTodayISO();
        const now = new Date();
        const hariIniNama = NAMA_HARI[now.getDay()];
        const nowMinutes = now.getHours() * 60 + now.getMinutes();

        const [resJadwal, resAbsensi, resRps, resKabar, resSantri] = await Promise.all([
          fetch('http://localhost:5000/api/jadwal'),
          fetch(`http://localhost:5000/api/absensi?tanggal=${todayISO}`),
          fetch('http://localhost:5000/api/rps'),
          fetch('http://localhost:5000/api/kabar'),
          fetch('http://localhost:5000/api/santri'),
        ]);

        const jsonJadwal = await resJadwal.json();
        const jsonAbsensi = await resAbsensi.json();
        const jsonRps = await resRps.json();
        const jsonKabar = await resKabar.json();
        const jsonSantri = await resSantri.json();

        if (!aktif || jsonJadwal.status !== 'success') return;

        const absensiHariIni =
          jsonAbsensi.status === 'success' && Array.isArray(jsonAbsensi.data)
            ? jsonAbsensi.data
            : [];
        const semuaRps =
          jsonRps.status === 'success' && Array.isArray(jsonRps.data)
            ? jsonRps.data
            : [];
        const semuaKabar =
          jsonKabar.status === 'success' && Array.isArray(jsonKabar.data)
            ? jsonKabar.data
            : [];
        const semuaSantri =
          jsonSantri.status === 'success' && Array.isArray(jsonSantri.data)
            ? jsonSantri.data
            : [];

        // 1. Cek Semua Inputan / Perubahan Jadwal dari Admin (Jadwal Baru, Edit Jadwal, Ganti Ustadz, Geser Waktu)
        if (typeof hasJadwalNotif !== 'boolean') {
          const jadwalTerkaitSaya = jsonJadwal.data.filter((j) => {
            const pemilikUtama =
              idUstadz && j.id_ustadz
                ? Number(j.id_ustadz) === Number(idUstadz)
                : String(j.nama_ustadz || '').trim().toLowerCase() ===
                  String(namaAktif).trim().toLowerCase();

            const sebagaiPengganti =
              j.id_perubahan &&
              j.jenis_perubahan === 'ganti_ustadz' &&
              (idUstadz && j.id_ustadz_pengganti
                ? Number(j.id_ustadz_pengganti) === Number(idUstadz)
                : String(j.nama_ustadz_pengganti || '').trim().toLowerCase() ===
                  String(namaAktif).trim().toLowerCase());

            return pemilikUtama || sebagaiPengganti;
          });

          // Buat sidik jari (signature) seluruh jadwal milik ustadz ini dari Admin
          const currentSignatures = jadwalTerkaitSaya
            .map((j) =>
              [
                j.id_jadwal,
                j.id_kelas,
                j.hari,
                j.jam_mulai,
                j.jam_selesai,
                j.kegiatan || '',
                j.id_perubahan || 0,
                j.jenis_perubahan || '',
                j.tanggal_asal || '',
                j.tanggal_pengganti || '',
                j.jam_mulai_pengganti || '',
                j.jam_selesai_pengganti || '',
              ].join(':')
            )
            .sort();

          const userKey = idUstadz || namaAktif || 'default';
          const seenKeyJadwal = `ustadz_jadwal_seen_sig_${userKey}`;
          const savedRaw = localStorage.getItem(seenKeyJadwal);

          if (location.pathname === '/ustadz/jadwal') {
            localStorage.setItem(seenKeyJadwal, JSON.stringify(currentSignatures));
            setAutoJadwalNotif(false);
          } else if (savedRaw === null) {
            // Inisialisasi awal saat login pertama kali
            localStorage.setItem(seenKeyJadwal, JSON.stringify(currentSignatures));
            setAutoJadwalNotif(false);
          } else {
            let savedSignatures = [];
            try {
              savedSignatures = JSON.parse(savedRaw) || [];
            } catch {
              savedSignatures = [];
            }
            const adaJadwalBaruAtauBerubah = currentSignatures.some(
              (sig) => !savedSignatures.includes(sig)
            );
            setAutoJadwalNotif(adaJadwalBaruAtauBerubah);
          }
        }

        // 2. Cek Kelengkapan Progres RPS per Jadwal setelah jam selesai mengajar hari ini
        if (typeof hasRpsNotif !== 'boolean') {
          const jadwalHariIniSaya = jsonJadwal.data.filter((j) => {
            const isGantiHariIni =
              j.id_perubahan &&
              j.jenis_perubahan === 'ganti_ustadz' &&
              toLocalISODate(j.tanggal_asal) === todayISO;

            if (isGantiHariIni) {
              return idUstadz && j.id_ustadz_pengganti
                ? Number(j.id_ustadz_pengganti) === Number(idUstadz)
                : String(j.nama_ustadz_pengganti || '').trim().toLowerCase() ===
                    String(namaAktif).trim().toLowerCase();
            }

            if (String(j.hari || '').trim().toLowerCase() !== hariIniNama.toLowerCase()) {
              return false;
            }

            return idUstadz && j.id_ustadz
              ? Number(j.id_ustadz) === Number(idUstadz)
              : String(j.nama_ustadz || '').trim().toLowerCase() ===
                  String(namaAktif).trim().toLowerCase();
          });

          const adaProgresBelumLengkap = jadwalHariIniSaya.some((j) => {
            const menitSelesai = timeToMinutes(j.jam_selesai);
            if (menitSelesai === null || nowMinutes <= menitSelesai) return false;

            const namaKelasLower = String(j.nama_kelas || '').trim().toLowerCase();
            const idKelasNum = Number(j.id_kelas);
            const idJadwalNum = Number(j.id_jadwal);

            // Cari RPS pertemuan kelas ini pada hari ini (atau pertemuan aktif terbaru)
            const rpsKelas = semuaRps.filter(
              (r) =>
                (idKelasNum && Number(r.id_kelas) === idKelasNum) ||
                String(r.nama_kelas || '').trim().toLowerCase() === namaKelasLower
            );
            const rpsHariIni =
              rpsKelas.find((r) => toLocalISODate(r.tanggal) === todayISO) || rpsKelas[0];

            if (!rpsHariIni) return false;

            const noPertemuan = Number(rpsHariIni.pertemuan);

            const cocokSesiKabar = (k) => {
              const tglPub = toLocalISODate(k.tanggal_publikasi);
              if (tglPub !== todayISO) return false;
              if (k.id_jadwal) return Number(k.id_jadwal) === idJadwalNum;
              return (
                (idKelasNum && k.id_kelas && Number(k.id_kelas) === idKelasNum) ||
                String(k.judul || '').toLowerCase().includes(namaKelasLower)
              );
            };

            const adaCatatanUmum = semuaKabar.some((k) => {
              const judulLower = String(k.judul || '').toLowerCase();
              return (
                judulLower.includes(`laporan pertemuan ${noPertemuan}`) &&
                cocokSesiKabar(k) &&
                String(k.isi || '').trim() !== ''
              );
            });

            if (!adaCatatanUmum) return true;

            const santriDiKelas = semuaSantri.filter(
              (s) =>
                (idKelasNum && Number(s.id_kelas) === idKelasNum) ||
                String(s.nama_kelas || '').trim().toLowerCase() === namaKelasLower
            );

            // Filter absensi khusus jadwal ini (atau fallback absensi kelas hari ini)
            const absensiSesi = absensiHariIni.filter((a) =>
              a.id_jadwal ? Number(a.id_jadwal) === idJadwalNum : Number(a.id_kelas) === idKelasNum
            );

            const santriHadir = santriDiKelas.filter((s) => {
              const abs = absensiSesi.find((a) => Number(a.id_santri) === Number(s.id_santri));
              return abs && String(abs.status || '').trim().toLowerCase() === 'hadir';
            });

            if (santriHadir.length === 0) {
              const adaSatuEvaluasi = semuaKabar.some((k) => {
                const judulLower = String(k.judul || '').toLowerCase();
                return (
                  judulLower.includes(`evaluasi khusus pertemuan ${noPertemuan}`) &&
                  cocokSesiKabar(k) &&
                  String(k.isi || '').trim() !== ''
                );
              });
              return !adaSatuEvaluasi;
            }

            const adaSantriHadirBelumDicatat = santriHadir.some((s) => {
              const namaSantriLower = String(s.nama_santri || '').trim().toLowerCase();
              const sudahAda = semuaKabar.some((k) => {
                const judulLower = String(k.judul || '').toLowerCase();
                if (!judulLower.includes(`evaluasi khusus pertemuan ${noPertemuan}`)) {
                  return false;
                }
                if (!cocokSesiKabar(k)) return false;
                if (k.id_santri && Number(k.id_santri) === Number(s.id_santri)) {
                  return String(k.isi || '').trim() !== '';
                }
                return (
                  namaSantriLower &&
                  judulLower.includes(namaSantriLower) &&
                  String(k.isi || '').trim() !== ''
                );
              });
              return !sudahAda;
            });

            return adaSantriHadirBelumDicatat;
          });

          setAutoRpsNotif(adaProgresBelumLengkap);
        }
      } catch (err) {
        if (aktif) {
          setAutoJadwalNotif(false);
          setAutoRpsNotif(false);
        }
      }
    };

    cekNotifUstadz();
    const interval = setInterval(cekNotifUstadz, 10000);
    return () => {
      aktif = false;
      clearInterval(interval);
    };
  }, [role, hasJadwalNotif, hasRpsNotif, location.pathname]);

  // Cek & tandai terbaca notifikasi Kabar + Progres RPS untuk role Wali
  useEffect(() => {
    if (role !== 'wali') return;

    let aktif = true;
    const cekDanTandaiKabarDanProgres = async () => {
      try {
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        const idWali = storedUser.id_wali || storedUser.id;
        if (!idWali) return;

        const [resKabar, resUjian, resWali] = await Promise.all([
          fetch(`http://localhost:5000/api/kabar?id_wali=${idWali}`),
          fetch('http://localhost:5000/api/ujian'),
          fetch(`http://localhost:5000/api/wali/${idWali}`),
        ]);

        const jsonKabar = await resKabar.json();
        const jsonUjian = await resUjian.json();
        const jsonWali = await resWali.json();

        if (!aktif) return;

        const kelasAnakIds =
          jsonWali?.status === 'success' && Array.isArray(jsonWali.santriList)
            ? jsonWali.santriList.map((s) => Number(s.id_kelas)).filter(Boolean)
            : [];

        const semuaKabar =
          jsonKabar?.status === 'success' && Array.isArray(jsonKabar.data)
            ? jsonKabar.data
            : [];

        const kabarIds = semuaKabar.map((k) => Number(k.id_kabar)).filter(Boolean);

        const progresIds = semuaKabar
          .filter((k) => {
            const j = String(k.judul || '').toLowerCase();
            return (
              j.includes('laporan pertemuan') ||
              j.includes('evaluasi khusus pertemuan')
            );
          })
          .map((k) => Number(k.id_kabar))
          .filter(Boolean);

        const ujianIds =
          jsonUjian?.status === 'success' && Array.isArray(jsonUjian.data)
            ? jsonUjian.data
                .filter(
                  (u) =>
                    u.status === 'aktif' &&
                    u.file_pdf &&
                    kelasAnakIds.includes(Number(u.id_kelas))
                )
                .map((u) => Number(u.id_ujian))
                .filter(Boolean)
            : [];

        const maxKabarId = kabarIds.length > 0 ? Math.max(...kabarIds) : 0;
        const maxProgresId = progresIds.length > 0 ? Math.max(...progresIds) : 0;
        const maxUjianId = ujianIds.length > 0 ? Math.max(...ujianIds) : 0;

        if (typeof hasKabarNotif !== 'boolean') {
          const seenKeyKabar = `wali_kabar_seen_${idWali}`;
          if (location.pathname === '/wali/kabar') {
            const prevSeen = JSON.parse(
              localStorage.getItem(seenKeyKabar) || '{"kabar":0,"ujian":0}'
            );
            localStorage.setItem(
              seenKeyKabar,
              JSON.stringify({
                kabar: Math.max(maxKabarId, Number(prevSeen.kabar || 0)),
                ujian: Math.max(maxUjianId, Number(prevSeen.ujian || 0)),
              })
            );
            setAutoKabarNotif(false);
          } else if (maxKabarId === 0 && maxUjianId === 0) {
            setAutoKabarNotif(false);
          } else {
            const seenData = JSON.parse(
              localStorage.getItem(seenKeyKabar) || '{"kabar":0,"ujian":0}'
            );
            const adaBaru =
              maxKabarId > Number(seenData.kabar || 0) ||
              maxUjianId > Number(seenData.ujian || 0);
            setAutoKabarNotif(adaBaru);
          }
        }

        if (typeof hasProgresNotif !== 'boolean') {
          const seenKeyProgres = `wali_progres_seen_${idWali}`;
          if (location.pathname === '/wali/progres') {
            const prevSeenProgres = Number(localStorage.getItem(seenKeyProgres) || 0);
            localStorage.setItem(
              seenKeyProgres,
              String(Math.max(maxProgresId, prevSeenProgres))
            );
            setAutoProgresNotif(false);
          } else if (maxProgresId === 0) {
            setAutoProgresNotif(false);
          } else {
            const seenProgresId = Number(localStorage.getItem(seenKeyProgres) || 0);
            setAutoProgresNotif(maxProgresId > seenProgresId);
          }
        }
      } catch (err) {
        if (aktif) {
          setAutoKabarNotif(false);
          setAutoProgresNotif(false);
        }
      }
    };

    cekDanTandaiKabarDanProgres();
    const interval = setInterval(cekDanTandaiKabarDanProgres, 10000);
    return () => {
      aktif = false;
      clearInterval(interval);
    };
  }, [role, hasKabarNotif, hasProgresNotif, location.pathname]);

  // Cek & tandai terbaca notifikasi Nilai baru untuk role Wali
  useEffect(() => {
    if (role !== 'wali' || typeof hasNilaiNotif === 'boolean') return;

    let aktif = true;
    const cekDanTandaiNilai = async () => {
      try {
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        const idWali = storedUser.id_wali || storedUser.id;
        if (!idWali) return;

        const resNilai = await fetch(`http://localhost:5000/api/wali/${idWali}/nilai`);
        const jsonNilai = await resNilai.json();

        if (!aktif) return;

        const nilaiIds =
          jsonNilai?.status === 'success' && Array.isArray(jsonNilai.nilaiList)
            ? jsonNilai.nilaiList
                .filter((n) => n.nilai_akhir !== null && n.nilai_akhir !== undefined)
                .map((n) => Number(n.id_nilai))
                .filter(Boolean)
            : [];

        const maxNilaiId = nilaiIds.length > 0 ? Math.max(...nilaiIds) : 0;
        const seenKey = `wali_nilai_seen_${idWali}`;

        if (location.pathname === '/wali/nilai') {
          const prevSeen = Number(localStorage.getItem(seenKey) || 0);
          localStorage.setItem(seenKey, String(Math.max(maxNilaiId, prevSeen)));
          setAutoNilaiNotif(false);
          return;
        }

        if (maxNilaiId === 0) {
          setAutoNilaiNotif(false);
          return;
        }

        const seenNilaiId = Number(localStorage.getItem(seenKey) || 0);
        setAutoNilaiNotif(maxNilaiId > seenNilaiId);
      } catch (err) {
        if (aktif) setAutoNilaiNotif(false);
      }
    };

    cekDanTandaiNilai();
    return () => {
      aktif = false;
    };
  }, [role, hasNilaiNotif, location.pathname]);

  const showJadwalDot =
    role === 'ustadz' &&
    (typeof hasJadwalNotif === 'boolean' ? hasJadwalNotif : autoJadwalNotif);

  const showRpsDot =
    role === 'ustadz' &&
    (typeof hasRpsNotif === 'boolean' ? hasRpsNotif : autoRpsNotif);

  const showProgresDot =
    role === 'wali' &&
    (typeof hasProgresNotif === 'boolean' ? hasProgresNotif : autoProgresNotif);

  const showKabarDot =
    role === 'wali' &&
    (typeof hasKabarNotif === 'boolean' ? hasKabarNotif : autoKabarNotif);

  const showNilaiDot =
    role === 'wali' &&
    (typeof hasNilaiNotif === 'boolean' ? hasNilaiNotif : autoNilaiNotif);

  const menus = {
    admin: [
      { label: 'Beranda', path: '/admin', icon: Home },
      { label: 'Santri', path: '/admin/santri', icon: Users },
      { label: 'Jadwal', path: '/admin/jadwal', icon: Calendar },
      { label: 'Rekap', path: '/admin/rekap', icon: BarChart2 },
      { label: 'Akun', path: '/admin/akun', icon: User },
    ],
    ustadz: [
      { label: 'Beranda', path: '/ustadz', icon: Home },
      { label: 'Jadwal', path: '/ustadz/jadwal', icon: Calendar },
      { label: 'RPS', path: '/ustadz/rps', icon: BookOpen },
      { label: 'Soal', path: '/ustadz/soal', icon: FileText },
      { label: 'Akun', path: '/ustadz/akun', icon: User },
    ],
    wali: [
      { label: 'Beranda', path: '/wali', icon: Home },
      { label: 'Progres', path: '/wali/progres', icon: BookOpen },
      { label: 'Nilai', path: '/wali/nilai', icon: Award },
      { label: 'Kabar', path: '/wali/kabar', icon: Bell },
      { label: 'Akun', path: '/wali/akun', icon: User },
    ],
  };

  const currentMenu = menus[role] || [];
  const activeIdx = Math.max(0, currentMenu.findIndex((m) => m.path === location.pathname));

  // Indikator "meluncur" dari menu sebelumnya ke menu aktif
  const [pos, setPos] = useState(Math.min(lastNavIndex, Math.max(currentMenu.length - 1, 0)));
  useEffect(() => {
    const id = requestAnimationFrame(() => setPos(activeIdx));
    lastNavIndex = activeIdx;
    return () => cancelAnimationFrame(id);
  }, [activeIdx]);

  const dotMap = {
    Jadwal: showJadwalDot,
    RPS: showRpsDot,
    Progres: showProgresDot,
    Nilai: showNilaiDot,
    Kabar: showKabarDot,
  };
  const w = 100 / (currentMenu.length || 1);

  return (
    <nav className="relative flex items-center p-1.5">
      <div
        className="absolute top-1.5 bottom-1.5 px-1 transition-[left] duration-500 ease-[cubic-bezier(.3,1.3,.5,1)]"
        style={{ width: `${w}%`, left: `${pos * w}%`, boxSizing: 'border-box' }}
      >
        <div className="w-full h-full rounded-[20px] bg-gradient-to-b from-[#5FA3D3] to-[#0B6E99] shadow-[0_6px_16px_-4px_rgba(95,163,211,.8)]" />
      </div>

      {currentMenu.map((item, i) => {
        const Icon = item.icon;
        const isActive = i === activeIdx;
        return (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            className={`relative z-10 flex-1 flex flex-col items-center justify-center py-2 rounded-2xl ${
              isActive ? 'text-white' : 'text-white/55 hover:text-white/90'
            }`}
          >
            <div className="relative">
              <Icon
                size={20}
                strokeWidth={isActive ? 2.5 : 2}
                className={`transition-transform duration-300 ${isActive ? '-translate-y-0.5 scale-110' : ''}`}
              />
              {dotMap[item.label] && (
                <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-[#F5B82E] ring-2 ring-[#084B73] animate-pulse" />
              )}
            </div>
            <span className={`text-[10.5px] mt-1 ${isActive ? 'font-bold' : 'font-medium'}`}>{item.label}</span>
            {isActive && <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-[#F5B82E] animate-popIn" />}
          </button>
        );
      })}
    </nav>
  );
}
