import React, { useState, useEffect } from "react";
import Alert from '../../components/Alert';
import notify, { errorTone } from '../../lib/notify';
import { useNavigate } from "react-router-dom";
import MobileLayout from "../../components/MobileLayout";
import BottomNav from "../../components/BottomNav";
import {
  Plus,
  X,
  Pencil,
  Lock,
  ChevronDown,
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
} from "lucide-react";

const NAMA_HARI = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

function getLocalTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toLocalISODate(val) {
  if (!val) return "";
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function timeToMinutes(timeStr) {
  if (!timeStr) return null;
  const parts = String(timeStr).trim().replace(".", ":").split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1] || 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function isStatusHadir(statusStr) {
  return (
    String(statusStr || "")
      .trim()
      .toLowerCase() === "hadir"
  );
}

function formatLabelStatusAbsen(statusStr) {
  const s = String(statusStr || "").trim();
  if (!s) return "";
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

export default function RpsPertemuan() {
  const navigate = useNavigate();
  const [showCatatModal, setShowCatatModal] = useState(false);
  const [showTambahModal, setShowTambahModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  const [allRps, setAllRps] = useState([]);
  const [allSantri, setAllSantri] = useState([]);
  const [allAbsensi, setAllAbsensi] = useState([]);
  const [allJadwal, setAllJadwal] = useState([]);
  const [kabarList, setKabarList] = useState([]);
  const [kelasDiajar, setKelasDiajar] = useState([]);

  // Default pilihan filter
  const [selectedKelasNama, setSelectedKelasNama] = useState("");
  const [selectedBulan, setSelectedBulan] = useState("");

  // Inline Edit (Klik 2x pada kartu pertemuan ala JadwalAdmin)
  const [editingRpsId, setEditingRpsId] = useState(null);
  const [inlineDraft, setInlineDraft] = useState(null);
  const [inlineError, setInlineError] = useState("");
  const [savingInline, setSavingInline] = useState(false);

  const [targetRps, setTargetRps] = useState(null);
  const [targetJadwalId, setTargetJadwalId] = useState(null);
  const [selectedSantriNama, setSelectedSantriNama] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notif, setNotif] = useState("");

  const [catatanUmum, setCatatanUmum] = useState("");
  const [catatanSantri, setCatatanSantri] = useState("");

  const [formPertemuan, setFormPertemuan] = useState("");
  const [formTanggal, setFormTanggal] = useState(getLocalTodayISO());
  const [formTujuan, setFormTujuan] = useState("");
  const [formMateri, setFormMateri] = useState("");
  const [formMetode, setFormMetode] = useState("Tilawati, praktik bergantian");

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const idUstadz = user.id_ustadz || user.id || null;
  const namaUstadz = user.nama_ustadz || user.nama || "Ustadz";

  useEffect(() => {
    if (!notif) return;
    notify.auto(notif);
    setNotif('');
  }, [notif]);

  const fetchAllData = async (keepKelasNama = null) => {
    try {
      setLoading(true);

      const [resRps, resSantri, resKabar, resAbsensi, resKelas, resJadwal] =
        await Promise.all([
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/rps`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/santri`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kabar`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/absensi`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kelas`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal`),
        ]);

      const jsonRps = await resRps.json();
      const jsonSantri = await resSantri.json();
      const jsonKabar = await resKabar.json();
      const jsonAbsensi = await resAbsensi.json();
      const jsonKelas = await resKelas.json();
      const jsonJadwal = await resJadwal.json();

      setAllAbsensi(
        jsonAbsensi.status === "success" && Array.isArray(jsonAbsensi.data)
          ? jsonAbsensi.data
          : [],
      );
      setKabarList(jsonKabar.status === "success" ? jsonKabar.data : []);

      const santris = jsonSantri.status === "success" ? jsonSantri.data : [];
      setAllSantri(santris);

      const kelass = jsonKelas.status === "success" ? jsonKelas.data : [];
      const jadwals = jsonJadwal.status === "success" ? jsonJadwal.data : [];
      setAllJadwal(jadwals);

      const mapKelasUstadz = new Map();

      kelass.forEach((k) => {
        const cocokUstadz =
          (idUstadz && Number(k.id_ustadz) === Number(idUstadz)) ||
          String(k.nama_ustadz || "")
            .trim()
            .toLowerCase() === String(namaUstadz).trim().toLowerCase();
        if (cocokUstadz && k.nama_kelas) {
          mapKelasUstadz.set(String(k.nama_kelas).trim().toLowerCase(), {
            id_kelas: k.id_kelas,
            nama_kelas: k.nama_kelas,
          });
        }
      });

      jadwals.forEach((j) => {
        const cocokUstadz =
          (idUstadz && Number(j.id_ustadz) === Number(idUstadz)) ||
          String(j.nama_ustadz || "")
            .trim()
            .toLowerCase() === String(namaUstadz).trim().toLowerCase();
        if (cocokUstadz && j.nama_kelas) {
          const key = String(j.nama_kelas).trim().toLowerCase();
          if (!mapKelasUstadz.has(key)) {
            const kObj = kelass.find(
              (k) =>
                String(k.nama_kelas || "")
                  .trim()
                  .toLowerCase() === key,
            );
            mapKelasUstadz.set(key, {
              id_kelas: j.id_kelas || kObj?.id_kelas || null,
              nama_kelas: j.nama_kelas,
            });
          }
        }
      });

      const daftarKelasFinal =
        mapKelasUstadz.size > 0
          ? Array.from(mapKelasUstadz.values())
          : kelass.map((k) => ({
              id_kelas: k.id_kelas,
              nama_kelas: k.nama_kelas,
            }));

      setKelasDiajar(daftarKelasFinal);

      const kelasAktifNama =
        keepKelasNama ||
        selectedKelasNama ||
        (daftarKelasFinal.length === 1 ? daftarKelasFinal[0].nama_kelas : "");
      setSelectedKelasNama(kelasAktifNama);

      const sortedRps =
        jsonRps.status === "success" && Array.isArray(jsonRps.data)
          ? [...jsonRps.data].sort((a, b) => {
              const tglA = a.tanggal
                ? String(a.tanggal).slice(0, 10)
                : "9999-12-31";
              const tglB = b.tanggal
                ? String(b.tanggal).slice(0, 10)
                : "9999-12-31";
              if (tglA !== tglB) return tglA.localeCompare(tglB);
              return Number(a.pertemuan) - Number(b.pertemuan);
            })
          : [];
      setAllRps(sortedRps);

      const targetKelasForSantri =
        kelasAktifNama || daftarKelasFinal[0]?.nama_kelas || "";
      const santriCocok = santris.filter(
        (s) =>
          String(s.nama_kelas || "")
            .trim()
            .toLowerCase() ===
          String(targetKelasForSantri).trim().toLowerCase(),
      );
      setSelectedSantriNama(santriCocok[0]?.nama_santri || "");
    } catch (err) {
      console.error("Gagal memuat RPS:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const kelasEfektif = selectedKelasNama || kelasDiajar[0]?.nama_kelas || "";

  const kelasObjAktif = kelasDiajar.find(
    (k) =>
      String(k.nama_kelas || "")
        .trim()
        .toLowerCase() ===
      String(kelasEfektif || "")
        .trim()
        .toLowerCase(),
  );

  const rpsKelasSemua = allRps.filter(
    (r) =>
      String(r.nama_kelas || "")
        .trim()
        .toLowerCase() ===
      String(kelasEfektif || "")
        .trim()
        .toLowerCase(),
  );

  const todayStr = getLocalTodayISO();
  const bulanSekarang = todayStr.slice(0, 7);

  const daftarBulan = Array.from(
    new Set([
      bulanSekarang,
      ...rpsKelasSemua
        .map((r) => (r.tanggal ? String(r.tanggal).slice(0, 7) : ""))
        .filter(Boolean),
    ]),
  ).sort();

  const formatNamaBulan = (ym) => {
    if (!ym) return "Pilih Bulan";
    const [y, m] = ym.split("-");
    const date = new Date(Number(y), Number(m) - 1, 1);
    return date.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  };

  const rpsList = (
    selectedBulan
      ? rpsKelasSemua.filter(
          (r) =>
            (r.tanggal ? String(r.tanggal).slice(0, 7) : bulanSekarang) ===
            selectedBulan,
        )
      : rpsKelasSemua
  ).slice(0, 4);

  const santriKelas = allSantri.filter(
    (s) =>
      String(s.nama_kelas || "")
        .trim()
        .toLowerCase() ===
      String(kelasEfektif || "")
        .trim()
        .toLowerCase(),
  );

  // Ambil daftar jadwal mengajar ustadz pada hari ini untuk suatu kelas
  const getJadwalHariIniUntukKelas = (namaKelasTarget) => {
    const now = new Date();
    const hariIniNama = NAMA_HARI[now.getDay()];
    const namaKelasLower = String(namaKelasTarget || "")
      .trim()
      .toLowerCase();

    return allJadwal
      .filter((j) => {
        if (String(j.nama_kelas || "").trim().toLowerCase() !== namaKelasLower)
          return false;

        const isGantiHariIni =
          j.id_perubahan &&
          j.jenis_perubahan === "ganti_ustadz" &&
          toLocalISODate(j.tanggal_asal) === todayStr;

        if (isGantiHariIni) {
          return idUstadz && j.id_ustadz_pengganti
            ? Number(j.id_ustadz_pengganti) === Number(idUstadz)
            : String(j.nama_ustadz_pengganti || "").trim().toLowerCase() ===
                String(namaUstadz).trim().toLowerCase();
        }

        if (
          String(j.hari || "").trim().toLowerCase() !==
          hariIniNama.toLowerCase()
        ) {
          return false;
        }

        return idUstadz && j.id_ustadz
          ? Number(j.id_ustadz) === Number(idUstadz)
          : String(j.nama_ustadz || "").trim().toLowerCase() ===
              String(namaUstadz).trim().toLowerCase();
      })
      .sort((a, b) => Number(a.id_jadwal) - Number(b.id_jadwal));
  };

  const getStatusAbsenSantri = (
    santri,
    tglPertemuan = todayStr,
    idJadwalCek = null,
  ) => {
    const tglCek = tglPertemuan ? String(tglPertemuan).slice(0, 10) : todayStr;
    if (idJadwalCek) {
      const recJadwal = allAbsensi.find(
        (a) =>
          Number(a.id_santri) === Number(santri.id_santri) &&
          String(a.tanggal || "").slice(0, 10) === tglCek &&
          Number(a.id_jadwal) === Number(idJadwalCek),
      );
      if (recJadwal) return recJadwal.status || null;
      return null;
    }
    const rec = allAbsensi.find(
      (a) =>
        Number(a.id_santri) === Number(santri.id_santri) &&
        String(a.tanggal || "").slice(0, 10) === tglCek &&
        !a.id_jadwal,
    );
    return rec?.status || null;
  };

  // ================= EVALUASI KELENGKAPAN PER SESI JADWAL =================
  const evaluasiSatuJadwalHariIni = (
    namaKelasTarget,
    idKelasTarget,
    rpsItem,
    jadwalSesi,
    cekJamSelesai = true,
  ) => {
    if (!rpsItem || !jadwalSesi) return null;

    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const namaKelasLower = String(namaKelasTarget || "")
      .trim()
      .toLowerCase();
    const idJadwalNum = Number(jadwalSesi.id_jadwal);

    if (cekJamSelesai) {
      const menitSelesai = timeToMinutes(jadwalSesi.jam_selesai);
      // Notifikasi baru muncul SETELAH jam mengajar sesi ini berakhir
      if (menitSelesai === null || nowMinutes <= menitSelesai) return null;
    }

    const noPertemuan = Number(rpsItem.pertemuan);
    const tglPertemuan = toLocalISODate(rpsItem.tanggal) || todayStr;

    const cocokSesiKabar = (k) => {
      const tglPub = toLocalISODate(k.tanggal_publikasi);
      if (tglPub !== todayStr) return false;
      return Number(k.id_jadwal || 0) === idJadwalNum;
    };

    // 1. Cek Catatan Umum Kelas untuk sesi jadwal ini
    const adaCatatanUmum = kabarList.some((k) => {
      const j = String(k.judul || "").toLowerCase();
      return (
        j.includes(`laporan pertemuan ${noPertemuan}`) &&
        cocokSesiKabar(k) &&
        String(k.isi || "").trim() !== ""
      );
    });

    // 2. Cek Evaluasi Khusus Santri yang berstatus Hadir pada sesi jadwal ini
    const santriDiKelas = allSantri.filter(
      (s) =>
        (idKelasTarget && Number(s.id_kelas) === Number(idKelasTarget)) ||
        String(s.nama_kelas || "").trim().toLowerCase() === namaKelasLower,
    );

    const santriHadir = santriDiKelas.filter((s) => {
      const st = getStatusAbsenSantri(s, tglPertemuan, idJadwalNum);
      return st && isStatusHadir(st);
    });

    const santriHadirSudahDicatat = [];
    const santriHadirBelumDicatat = [];

    santriHadir.forEach((s) => {
      const namaSantriLower = String(s.nama_santri || "").trim().toLowerCase();
      const sudahAda = kabarList.some((k) => {
        const j = String(k.judul || "").toLowerCase();
        if (!j.includes(`evaluasi khusus pertemuan ${noPertemuan}`)) return false;
        if (!cocokSesiKabar(k)) return false;
        if (k.id_santri && Number(k.id_santri) === Number(s.id_santri)) {
          return String(k.isi || "").trim() !== "";
        }
        return (
          namaSantriLower &&
          j.includes(namaSantriLower) &&
          String(k.isi || "").trim() !== ""
        );
      });

      if (sudahAda) {
        santriHadirSudahDicatat.push(s);
      } else {
        santriHadirBelumDicatat.push(s);
      }
    });

    const adaEvaluasiKhususUmum = kabarList.some((k) => {
      const j = String(k.judul || "").toLowerCase();
      return (
        j.includes(`evaluasi khusus pertemuan ${noPertemuan}`) &&
        cocokSesiKabar(k) &&
        String(k.isi || "").trim() !== ""
      );
    });

    const semuaSantriLengkap =
      santriHadir.length > 0
        ? santriHadirBelumDicatat.length === 0
        : adaEvaluasiKhususUmum;

    if (adaCatatanUmum && semuaSantriLengkap) {
      return null; // Sudah lengkap 100%, tidak perlu notifikasi
    }

    let pesanRingkas = "";
    if (
      !adaCatatanUmum &&
      santriHadirSudahDicatat.length === 0 &&
      !adaEvaluasiKhususUmum
    ) {
      pesanRingkas = `Sesi ${jadwalSesi.jam_mulai}–${jadwalSesi.jam_selesai}: Progres umum kelas & evaluasi santri hadir belum dicatat.`;
    } else if (!adaCatatanUmum) {
      pesanRingkas = `Sesi ${jadwalSesi.jam_mulai}–${jadwalSesi.jam_selesai}: Evaluasi santri sudah tercatat, namun progres umum kelas belum diisi.`;
    } else if (santriHadir.length > 0 && santriHadirSudahDicatat.length === 0) {
      pesanRingkas = `Sesi ${jadwalSesi.jam_mulai}–${jadwalSesi.jam_selesai}: Progres umum sudah tercatat, namun ${santriHadirBelumDicatat.length} santri hadir belum dicatat evaluasinya.`;
    } else if (santriHadirBelumDicatat.length > 0) {
      pesanRingkas = `Sesi ${jadwalSesi.jam_mulai}–${jadwalSesi.jam_selesai}: Progres kelas & ${santriHadirSudahDicatat.length} santri sudah tercatat, masih ada ${santriHadirBelumDicatat.length} santri hadir yang belum dievaluasi.`;
    } else {
      pesanRingkas = `Sesi ${jadwalSesi.jam_mulai}–${jadwalSesi.jam_selesai}: Progres umum sudah tercatat, namun evaluasi khusus santri belum diisi.`;
    }

    return {
      rpsItem,
      jadwalSesi,
      idJadwal: idJadwalNum,
      namaKelas: namaKelasTarget,
      pesanRingkas,
      santriHadirBelumDicatat,
    };
  };

  // Cek semua kelas yang diajar ustadz hari ini untuk indikator dot di BottomNav
  const daftarPeringatanSemuaKelasHariIni = kelasDiajar
    .flatMap((k) => {
      const rpsKelas = allRps.filter(
        (r) =>
          (k.id_kelas && Number(r.id_kelas) === Number(k.id_kelas)) ||
          String(r.nama_kelas || "").trim().toLowerCase() ===
            String(k.nama_kelas || "").trim().toLowerCase(),
      );
      const rpsHariIni =
        rpsKelas.find((r) => toLocalISODate(r.tanggal) === todayStr) ||
        rpsKelas[0];
      const jadwalsHariIni = getJadwalHariIniUntukKelas(k.nama_kelas);
      return jadwalsHariIni.map((j) =>
        evaluasiSatuJadwalHariIni(k.nama_kelas, k.id_kelas, rpsHariIni, j, true),
      );
    })
    .filter(Boolean);

  // Jadwal hari ini untuk kelas yang sedang aktif dilihat
  const jadwalsKelasAktifHariIni = getJadwalHariIniUntukKelas(kelasEfektif);
  const rpsHariIniKelasAktif =
    rpsKelasSemua.find((r) => toLocalISODate(r.tanggal) === todayStr) ||
    rpsKelasSemua[0];

  const peringatanSesiKelasAktif = jadwalsKelasAktifHariIni
    .map((j) =>
      evaluasiSatuJadwalHariIni(
        kelasEfektif,
        kelasObjAktif?.id_kelas,
        rpsHariIniKelasAktif,
        j,
        true,
      ),
    )
    .filter(Boolean);

  const peringatanKelasAktif = peringatanSesiKelasAktif[0] || null;

  // Jadwal aktif terbaru untuk kelas ini hari ini (untuk mengaitkan pencatatan progres)
  const jadwalAktifHariIniUntukKelas =
    peringatanKelasAktif?.jadwalSesi ||
    jadwalsKelasAktifHariIni[jadwalsKelasAktifHariIni.length - 1] ||
    null;
  // =========================================================================

  const idSantriKelasSet = new Set(santriKelas.map((s) => Number(s.id_santri)));
  const sudahAbsenKelasIniHariIni = allAbsensi.some((a) => {
    const tglAbsen = a.tanggal ? String(a.tanggal).slice(0, 10) : "";
    if (tglAbsen !== todayStr) return false;
    if (jadwalAktifHariIniUntukKelas?.id_jadwal) {
      return (
        Number(a.id_jadwal || 0) ===
        Number(jadwalAktifHariIniUntukKelas.id_jadwal)
      );
    }
    if (kelasObjAktif?.id_kelas && a.id_kelas) {
      return Number(a.id_kelas) === Number(kelasObjAktif.id_kelas);
    }
    return idSantriKelasSet.has(Number(a.id_santri));
  });

  const handleGantiKelas = (namaKelasBaru) => {
    setSelectedKelasNama(namaKelasBaru);
    setEditingRpsId(null);
    const santriBaru = allSantri.filter(
      (s) =>
        String(s.nama_kelas || "")
          .trim()
          .toLowerCase() === String(namaKelasBaru).trim().toLowerCase(),
    );
    setSelectedSantriNama(santriBaru[0]?.nama_santri || "");
  };

  const formatTanggalPendek = (tglStr) => {
    if (!tglStr) return "";
    return new Date(tglStr).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusPertemuan = (item) => {
    if (!item) return "Akan datang";

    const tglItem = item.tanggal ? String(item.tanggal).slice(0, 10) : "";
    const isKartuHariIni =
      tglItem === todayStr ||
      (rpsHariIniKelasAktif &&
        Number(item.id_rps) === Number(rpsHariIniKelasAktif.id_rps) &&
        jadwalsKelasAktifHariIni.length > 0);

    // Jika kartu ini terhubung dengan jadwal hari ini, cek secara ketat berdasarkan id_jadwal sesi aktif
    if (isKartuHariIni && jadwalAktifHariIniUntukKelas) {
      if (peringatanKelasAktif) return "Belum Lengkap";

      const idJadwalCek = Number(jadwalAktifHariIniUntukKelas.id_jadwal);
      const adaLaporanSesiIni = kabarList.some((k) => {
        const j = String(k.judul || "").toLowerCase();
        if (!j.includes(`laporan pertemuan ${item.pertemuan}`)) return false;
        if (toLocalISODate(k.tanggal_publikasi) !== todayStr) return false;
        return Number(k.id_jadwal || 0) === idJadwalCek;
      });
      if (adaLaporanSesiIni) return "Selesai";
      return "Hari ini";
    }

    const sudahDicatat = kabarList.some((k) => {
      const judulLower = String(k.judul || "").toLowerCase();
      const kelasLower = String(kelasEfektif || "")
        .trim()
        .toLowerCase();
      const cocokKelas =
        kelasObjAktif?.id_kelas && k.id_kelas
          ? Number(k.id_kelas) === Number(kelasObjAktif.id_kelas)
          : judulLower.includes(kelasLower);
      return (
        cocokKelas && judulLower.includes(`pertemuan ${item.pertemuan}`)
      );
    });

    if (sudahDicatat) return "Selesai";
    if (!tglItem) return "Hari ini";
    if (tglItem === todayStr) return "Hari ini";
    if (tglItem < todayStr) return "Belum dicatat";
    return "Akan datang";
  };

  const isSantriSudahDicatatDiPertemuan = (
    santri,
    noPertemuan,
    idJadwalCek = null,
  ) => {
    if (!santri) return false;
    const namaSantriLower = String(santri.nama_santri || "")
      .trim()
      .toLowerCase();
    return kabarList.some((k) => {
      const j = String(k.judul || "").toLowerCase();
      if (!j.includes(`evaluasi khusus pertemuan ${noPertemuan}`)) return false;
      if (idJadwalCek) {
        if (toLocalISODate(k.tanggal_publikasi) !== todayStr) return false;
        if (Number(k.id_jadwal || 0) !== Number(idJadwalCek)) return false;
      }
      if (k.id_santri && Number(k.id_santri) === Number(santri.id_santri)) {
        return String(k.isi || "").trim() !== "";
      }
      return (
        namaSantriLower &&
        j.includes(namaSantriLower) &&
        String(k.isi || "").trim() !== ""
      );
    });
  };

  // ================= INLINE EDIT (KLIK 2X ALA JADWAL ADMIN) =================
  const mulaiEditInline = (item) => {
    if (editingRpsId === item.id_rps) return;
    setInlineError("");
    setEditingRpsId(item.id_rps);
    setInlineDraft({
      id_rps: item.id_rps,
      pertemuan: String(item.pertemuan),
      tanggal: item.tanggal
        ? String(item.tanggal).slice(0, 10)
        : getLocalTodayISO(),
      tujuan: item.tujuan || "",
      materi: item.materi || "",
      metode: item.metode || "Tilawati, praktik bergantian",
    });
  };

  const batalEditInline = () => {
    setEditingRpsId(null);
    setInlineDraft(null);
    setInlineError("");
  };

  const simpanEditInline = async () => {
    if (!inlineDraft) return;
    if (!inlineDraft.tujuan.trim() || !inlineDraft.materi.trim()) {
      return setInlineError("Tujuan dan materi tidak boleh kosong.");
    }

    try {
      setSavingInline(true);
      const res = await fetch(
        `http://localhost:5000/api/rps/${inlineDraft.id_rps}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pertemuan: Number(inlineDraft.pertemuan),
            tanggal: inlineDraft.tanggal,
            tujuan: inlineDraft.tujuan.trim(),
            materi: inlineDraft.materi.trim(),
            metode: inlineDraft.metode.trim(),
          }),
        },
      );
      const json = await res.json();
      if (json.status === "success") {
        setEditingRpsId(null);
        setInlineDraft(null);
        setNotif("Perubahan RPS tersimpan!");
        await fetchAllData(kelasEfektif);
      } else {
        setInlineError(json.message || "Gagal memperbarui RPS.");
      }
    } catch (err) {
      setInlineError("Gagal terhubung ke server backend.");
    } finally {
      setSavingInline(false);
    }
  };
  // =========================================================================

  const bukaModalTambah = () => {
    const nextNo =
      rpsList.length > 0
        ? Math.max(...rpsList.map((r) => Number(r.pertemuan) || 0)) + 1
        : 1;
    setFormPertemuan(String(nextNo));
    setFormTanggal(selectedBulan ? `${selectedBulan}-01` : getLocalTodayISO());
    setFormTujuan("");
    setFormMateri("");
    setFormMetode("Tilawati, praktik bergantian");
    setShowTambahModal(true);
  };

  const bukaModalEdit = (item) => {
    if (!item) return;
    setTargetRps(item);
    setFormPertemuan(String(item.pertemuan));
    setFormTanggal(
      item.tanggal ? String(item.tanggal).slice(0, 10) : getLocalTodayISO(),
    );
    setFormTujuan(item.tujuan || "");
    setFormMateri(item.materi || "");
    setFormMetode(item.metode || "Tilawati, praktik bergantian");
    setShowEditModal(true);
  };

  const handleSimpanEditRps = async (e) => {
    e.preventDefault();
    if (!targetRps) return;
    setSubmitting(true);
    try {
      const res = await fetch(
        `http://localhost:5000/api/rps/${targetRps.id_rps}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pertemuan: Number(formPertemuan),
            tanggal: formTanggal,
            tujuan: formTujuan.trim(),
            materi: formMateri.trim(),
            metode: formMetode.trim(),
          }),
        },
      );
      const json = await res.json();
      if (json.status === "success") {
        setShowEditModal(false);
        await fetchAllData(kelasEfektif);
        setNotif(`Pertemuan ${formPertemuan} berhasil diperbarui!`);
      } else {
        notify.error(json.message || "Gagal memperbarui RPS.");
      }
    } catch (err) {
      notify.error("Gagal terhubung ke server backend.");
    } finally {
      setSubmitting(false);
    }
  };

  const bukaModalCatatProgres = (
    item,
    prioritasSantriNama = null,
    idJadwalSesi = null,
  ) => {
    if (!item) return;
    setTargetRps(item);

    const jadwalIdAktif =
      idJadwalSesi ||
      (jadwalAktifHariIniUntukKelas
        ? Number(jadwalAktifHariIniUntukKelas.id_jadwal)
        : null);
    setTargetJadwalId(jadwalIdAktif);

    const kelasLower = String(kelasEfektif || "")
      .trim()
      .toLowerCase();

    const kabarUmumExist = kabarList.find((k) => {
      const j = String(k.judul || "").toLowerCase();
      if (!j.includes(`laporan pertemuan ${item.pertemuan}`)) return false;
      if (jadwalIdAktif) {
        if (toLocalISODate(k.tanggal_publikasi) !== todayStr) return false;
        return Number(k.id_jadwal || 0) === Number(jadwalIdAktif);
      }
      return (
        j.includes(kelasLower) ||
        (kelasObjAktif?.id_kelas &&
          Number(k.id_kelas) === Number(kelasObjAktif.id_kelas))
      );
    });

    setCatatanUmum(kabarUmumExist?.isi || "");

    const santriHadirList = santriKelas.filter((s) => {
      const st = getStatusAbsenSantri(
        s,
        item.tanggal || todayStr,
        jadwalIdAktif,
      );
      return !st || isStatusHadir(st);
    });

    const santriBelumDicatat = santriHadirList.find(
      (s) =>
        !isSantriSudahDicatatDiPertemuan(s, item.pertemuan, jadwalIdAktif),
    );

    const santriAktifNama =
      prioritasSantriNama ||
      santriBelumDicatat?.nama_santri ||
      (santriHadirList.some((s) => s.nama_santri === selectedSantriNama)
        ? selectedSantriNama
        : santriHadirList[0]?.nama_santri) ||
      "";

    setSelectedSantriNama(santriAktifNama);

    const santriObj = santriKelas.find(
      (s) => s.nama_santri === santriAktifNama,
    );
    const kabarKhususExist = kabarList.find((k) => {
      const j = String(k.judul || "").toLowerCase();
      if (!j.includes(`evaluasi khusus pertemuan ${item.pertemuan}`))
        return false;
      if (jadwalIdAktif) {
        if (toLocalISODate(k.tanggal_publikasi) !== todayStr) return false;
        if (Number(k.id_jadwal || 0) !== Number(jadwalIdAktif)) return false;
      }
      if (k.id_santri && santriObj?.id_santri) {
        return Number(k.id_santri) === Number(santriObj.id_santri);
      }
      return j.includes(String(santriAktifNama || "").toLowerCase());
    });
    setCatatanSantri(kabarKhususExist?.isi || "");

    setShowCatatModal(true);
  };

  const handleSimpanProgres = async (e) => {
    e.preventDefault();
    if (!targetRps) return;
    if (!catatanUmum.trim())
      return notify.warning("Catatan pembelajaran kelas wajib diisi.");

    const santriObj = santriKelas.find(
      (s) => s.nama_santri === selectedSantriNama,
    );

    const statusSantriIni = santriObj
      ? getStatusAbsenSantri(
          santriObj,
          targetRps.tanggal || todayStr,
          targetJadwalId,
        )
      : null;
    const isSantriTidakHadir =
      statusSantriIni && !isStatusHadir(statusSantriIni);

    setSubmitting(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/rps/catatan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_kelas:
            kelasObjAktif?.id_kelas ||
            targetRps.id_kelas ||
            santriObj?.id_kelas ||
            null,
          id_jadwal: targetJadwalId,
          id_ustadz: idUstadz,
          nama_ustadz: namaUstadz,
          pertemuan: targetRps.pertemuan || 1,
          nama_kelas: kelasEfektif || targetRps.nama_kelas || "Iqra 5",
          materi: targetRps.materi || "-",
          catatan_umum: catatanUmum.trim(),
          id_santri: isSantriTidakHadir ? null : santriObj?.id_santri || null,
          nama_santri: isSantriTidakHadir ? "" : selectedSantriNama,
          catatan_santri: isSantriTidakHadir ? "" : catatanSantri.trim(),
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        setShowCatatModal(false);
        setCatatanSantri("");
        await fetchAllData(kelasEfektif);
        setNotif(
          json.message ||
            `Progres Pertemuan ${targetRps.pertemuan} (${kelasEfektif}) tersimpan!`,
        );
      } else {
        notify.error(json.message || "Gagal menyimpan catatan");
      }
    } catch (err) {
      notify.error("Gagal terhubung ke server backend.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTambahRps = async (e) => {
    e.preventDefault();
    if (!formPertemuan || !formTujuan.trim() || !formMateri.trim()) {
      return notify.warning("Nomor pertemuan, tujuan, dan materi wajib diisi.");
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/rps`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pertemuan: Number(formPertemuan),
          tanggal: formTanggal,
          nama_kelas: kelasEfektif || "Iqra 5",
          nama_ustadz: namaUstadz,
          tujuan: formTujuan.trim(),
          materi: formMateri.trim(),
          metode: formMetode.trim() || "Tilawati, praktik bergantian",
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        setShowTambahModal(false);
        await fetchAllData(kelasEfektif);
        setNotif(`Pertemuan RPS (${kelasEfektif}) berhasil ditambahkan!`);
      } else {
        notify.error(json.message || "Gagal menambah pertemuan RPS.");
      }
    } catch (err) {
      notify.error("Gagal terhubung ke server backend.");
    } finally {
      setSubmitting(false);
    }
  };

  const renderBadgeClass = (status) => {
    if (status === "Selesai")
      return "bg-[#E3F1FB] text-[#0B6E99] font-semibold";
    if (status === "Hari ini") return "bg-blue-50 text-blue-700 font-semibold";
    if (status === "Belum dicatat" || status === "Belum Lengkap")
      return "bg-amber-50 text-amber-700 font-semibold";
    return "bg-gray-100 text-gray-500 font-medium";
  };

  const totalSelesai = rpsList.filter(
    (r) => getStatusPertemuan(r) === "Selesai",
  ).length;

  return (
    <MobileLayout
      bottomNav={
        <BottomNav
          role="ustadz"
          hasRpsNotif={daftarPeringatanSemuaKelasHariIni.length > 0}
        />
      }
    >
      {/* HEADER IDENTIK DENGAN JADWAL ADMIN */}
      <div className="relative z-0 overflow-hidden bg-gradient-to-b from-[#084B73] to-[#0B6E99] text-white pt-8 pb-12 px-5 rounded-b-[28px] shadow-sm">
        <svg
          viewBox="0 0 240 140"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute right-2 bottom-1 w-44 h-28 text-white/15 pointer-events-none select-none"
        >
          <rect x="28" y="45" width="10" height="95" fill="currentColor" />
          <path d="M25 45 L33 25 L41 45 Z" fill="currentColor" />
          <circle cx="33" cy="22" r="2.5" fill="currentColor" />
          <path d="M55 95 C55 52, 135 52, 135 95 Z" fill="currentColor" />
          <rect x="93" y="46" width="4" height="12" fill="currentColor" />
          <circle cx="95" cy="44" r="3" fill="currentColor" />
          <rect x="48" y="95" width="94" height="45" fill="currentColor" />
          <path d="M148 105 C148 80, 188 80, 188 105 Z" fill="currentColor" />
          <rect x="145" y="105" width="46" height="35" fill="currentColor" />
          <rect x="200" y="38" width="12" height="102" fill="currentColor" />
          <path d="M196 38 L206 16 L216 38 Z" fill="currentColor" />
          <circle cx="206" cy="13" r="3" fill="currentColor" />
        </svg>

        <div className="relative z-10 flex items-start justify-between gap-2">
          <div>
            <h1 className="text-[19px] font-bold leading-snug">
              RPS Pertemuan
            </h1>
            <p className="text-xs text-emerald-100 mt-0.5">
              {kelasEfektif
                ? `${kelasEfektif} · ${totalSelesai} dari ${rpsList.length} pertemuan selesai`
                : `Ustadz ${namaUstadz}`}
            </p>
          </div>
          {rpsList.length > 0 && (
            <span className="text-[10px] text-emerald-100/90 bg-white/10 px-2.5 py-1 rounded-full shrink-0">
              Klik 2x card untuk edit
            </span>
          )}
        </div>

        {/* Baris Kontrol Pil Putih Bersih: [Pilih Kelas] [Pilih Bulan] | [+ Tambah RPS] */}
        <div className="relative z-10 flex items-center justify-between gap-1.5 mt-4">
          <div className="flex items-center gap-1.5 min-w-0">
            {/* Dropdown Pilih Kelas (Putih) */}
            <div className="relative">
              <select
                value={selectedKelasNama}
                onChange={(e) => handleGantiKelas(e.target.value)}
                className="appearance-none bg-white text-gray-700 pl-2.5 pr-5 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer focus:outline-none max-w-[100px] truncate shadow-xs"
              >
                <option value="">Pilih Kelas</option>
                {kelasDiajar.map((k, idx) => (
                  <option key={k.id_kelas || idx} value={k.nama_kelas}>
                    {k.nama_kelas}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={12}
                className="text-gray-500 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
            </div>

            {/* Dropdown Pilih Bulan (Putih) */}
            <div className="relative">
              <select
                value={selectedBulan}
                onChange={(e) => {
                  setSelectedBulan(e.target.value);
                  setEditingRpsId(null);
                }}
                className="appearance-none bg-white text-gray-700 pl-2.5 pr-5 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer focus:outline-none max-w-[112px] truncate shadow-xs"
              >
                <option value="">Pilih Bulan</option>
                {daftarBulan.map((bln) => (
                  <option key={bln} value={bln}>
                    {formatNamaBulan(bln)}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={12}
                className="text-gray-500 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
            </div>
          </div>

          {/* Tombol + Tambah RPS di Kanan (Selalu Tampil) */}
          <button
            type="button"
            onClick={bukaModalTambah}
            className="px-3 py-1.5 rounded-full bg-white text-[#084B73] hover:bg-emerald-50 text-[11px] font-semibold flex items-center gap-1 shadow-sm shrink-0"
          >
            <Plus size={13} />
            <span>Tambah RPS</span>
          </button>
        </div>
      </div>

      {/* KONTEN UTAMA (Menumpuk -mt-6 persis JadwalAdmin, Maksimal 4 Card) */}
      <div className="relative z-10 px-4 -mt-6 pb-6 space-y-4">
        {/* INFO KECIL JIKA ADA KELAS LAIN YANG BELUM LENGKAP HARI INI */}
        {!loading &&
          !peringatanKelasAktif &&
          daftarPeringatanSemuaKelasHariIni.length > 0 && (
            <div className="alert-card alert-warning items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle
                  size={14}
                  className="text-amber-600 shrink-0"
                />
                <span className="text-[11px] text-amber-900 truncate">
                  Kelas <b>{daftarPeringatanSemuaKelasHariIni[0].namaKelas}</b>{" "}
                  hari ini belum lengkap progresnya.
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleGantiKelas(
                    daftarPeringatanSemuaKelasHariIni[0].namaKelas,
                  )
                }
                className="text-[11px] font-bold text-amber-800 underline shrink-0"
              >
                Lihat
              </button>
            </div>
          )}

        {loading ? (
          <div className="bg-white rounded-3xl p-6 text-center text-xs text-gray-400 shadow-sm border border-gray-100">
            Memuat data RPS...
          </div>
        ) : rpsList.length === 0 ? (
          <div className="bg-white rounded-3xl p-6 text-center text-xs text-gray-400 shadow-sm border border-gray-100">
            Belum ada pertemuan RPS untuk kelas{" "}
            <b className="text-gray-600">{kelasEfektif || "ini"}</b>
            {selectedBulan
              ? ` pada bulan ${formatNamaBulan(selectedBulan)}`
              : ""}
            . Klik tombol <b>+ Tambah RPS</b> di atas untuk mengisi pertemuan.
          </div>
        ) : (
          rpsList.map((item) => {
            const statusItem = getStatusPertemuan(item);
            const isEditing = editingRpsId === item.id_rps;
            const isKartuTerhubungHariIni =
              rpsHariIniKelasAktif &&
              Number(item.id_rps) === Number(rpsHariIniKelasAktif.id_rps) &&
              jadwalsKelasAktifHariIni.length > 0;
            const itemHariIniBelumLengkap =
              isKartuTerhubungHariIni && Boolean(peringatanKelasAktif);

            return (
              <div
                key={item.id_rps}
                onDoubleClick={() => mulaiEditInline(item)}
                title="Klik 2x untuk mengedit pertemuan ini"
                className="bg-white rounded-3xl px-5 py-4 shadow-sm border border-gray-100 select-none cursor-pointer"
              >
                {isEditing && inlineDraft ? (
                  /* INLINE EDITOR (Klik 2x ala JadwalAdmin) */
                  <div
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
                    className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#0B6E99] ring-2 ring-[#0B6E99]/15 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#084B73] uppercase tracking-wide">
                        Edit Pertemuan {item.pertemuan}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold text-gray-700 mb-1">
                          Pertemuan Ke-
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={inlineDraft.pertemuan}
                          onChange={(e) =>
                            setInlineDraft({
                              ...inlineDraft,
                              pertemuan: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 mb-1">
                          Tanggal
                        </label>
                        <input
                          type="date"
                          value={inlineDraft.tanggal}
                          onChange={(e) =>
                            setInlineDraft({
                              ...inlineDraft,
                              tanggal: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">
                        Tujuan
                      </label>
                      <input
                        type="text"
                        value={inlineDraft.tujuan}
                        onChange={(e) =>
                          setInlineDraft({
                            ...inlineDraft,
                            tujuan: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">
                        Materi
                      </label>
                      <input
                        type="text"
                        value={inlineDraft.materi}
                        onChange={(e) =>
                          setInlineDraft({
                            ...inlineDraft,
                            materi: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">
                        Metode
                      </label>
                      <input
                        type="text"
                        value={inlineDraft.metode}
                        onChange={(e) =>
                          setInlineDraft({
                            ...inlineDraft,
                            metode: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
                      />
                    </div>

                    {inlineError && (
  <Alert tone={errorTone(inlineError)}>{inlineError}</Alert>
)}

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200/70">
                      <button
                        type="button"
                        onClick={batalEditInline}
                        disabled={savingInline}
                        className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 text-[11px] font-semibold flex items-center gap-1"
                      >
                        <X size={13} />
                        <span>Batal</span>
                      </button>
                      <button
                        type="button"
                        onClick={simpanEditInline}
                        disabled={savingInline}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0B6E99] hover:bg-[#084B73] text-white text-[11px] font-semibold flex items-center gap-1 shadow-sm disabled:opacity-60"
                      >
                        <Check size={13} />
                        <span>{savingInline ? "Menyimpan..." : "Simpan"}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* TAMPILAN NORMAL CARD PERTEMUAN */
                  <>
                    <div className="flex items-center justify-between mb-1">
                      <div>
                        <h2 className="text-[15px] font-bold text-gray-900">
                          Pertemuan {item.pertemuan}
                        </h2>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          {isKartuTerhubungHariIni && jadwalAktifHariIniUntukKelas
                            ? `${formatTanggalPendek(todayStr)} · ${kelasEfektif} (${jadwalAktifHariIniUntukKelas.jam_mulai}–${jadwalAktifHariIniUntukKelas.jam_selesai})`
                            : `${formatTanggalPendek(item.tanggal)} · ${kelasEfektif}`}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            bukaModalEdit(item);
                          }}
                          className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg"
                          title="Edit RPS"
                        >
                          <Pencil size={14} />
                        </button>
                        <span
                          className={`text-[10px] px-2.5 py-1 rounded-full ${renderBadgeClass(
                            statusItem,
                          )}`}
                        >
                          {statusItem}
                        </span>
                      </div>
                    </div>

                    <div className="divide-y divide-gray-100 text-xs">
                      <div className="py-2.5">
                        <p className="font-bold text-gray-800">Tujuan</p>
                        <p className="text-gray-400 mt-0.5 leading-relaxed">
                          {item.tujuan}
                        </p>
                      </div>
                      <div className="py-2.5">
                        <p className="font-bold text-gray-800">Materi</p>
                        <p className="text-gray-400 mt-0.5">{item.materi}</p>
                      </div>
                      <div className="py-2.5">
                        <p className="font-bold text-gray-800">Metode</p>
                        <p className="text-gray-400 mt-0.5">{item.metode}</p>
                      </div>
                      {(() => {
                        const kelasLower = String(kelasEfektif || "")
                          .trim()
                          .toLowerCase();
                        const laporanPertemuan = kabarList.find((k) => {
                          const j = String(k.judul || "").toLowerCase();
                          if (!j.includes(`laporan pertemuan ${item.pertemuan}`))
                            return false;
                          if (
                            isKartuTerhubungHariIni &&
                            jadwalAktifHariIniUntukKelas?.id_jadwal
                          ) {
                            if (
                              toLocalISODate(k.tanggal_publikasi) !== todayStr
                            )
                              return false;
                            return (
                              Number(k.id_jadwal || 0) ===
                              Number(jadwalAktifHariIniUntukKelas.id_jadwal)
                            );
                          }
                          return (
                            (kelasObjAktif?.id_kelas &&
                              k.id_kelas &&
                              Number(k.id_kelas) ===
                                Number(kelasObjAktif.id_kelas)) ||
                            j.includes(kelasLower)
                          );
                        });
                        const teksEvaluasi = String(
                          laporanPertemuan?.isi || "",
                        ).trim();

                        return (
                          <div className="py-2.5">
                            <p className="font-bold text-gray-800">
                              Evaluasi / Catatan Progres
                            </p>
                            <p
                              className={`mt-0.5 leading-relaxed ${
                                teksEvaluasi
                                  ? "text-gray-600"
                                  : "text-gray-400 italic"
                              }`}
                            >
                              {teksEvaluasi ||
                                "Belum ada catatan progres kelas"}
                            </p>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Bagian Bawah Card: Notifikasi Kecil + 1 Tombol Aksi */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => e.stopPropagation()}
                      className="pt-2 space-y-2"
                    >
                      {statusItem === "Akan datang" ? (
                        <div className="w-full py-2.5 px-3 rounded-xl bg-gray-100 text-gray-400 text-[11px] font-semibold text-center flex items-center justify-center gap-1.5">
                          <Lock size={13} />
                          <span>
                            Dijadwalkan pada {formatTanggalPendek(item.tanggal)}{" "}
                            (Akan datang)
                          </span>
                        </div>
                      ) : (
                        <>
                          {!sudahAbsenKelasIniHariIni &&
                            statusItem === "Hari ini" && (
                              <div className="alert-card alert-warning items-center justify-between">
                                <div className="flex items-center gap-1.5">
                                  <AlertCircle
                                    size={14}
                                    className="text-amber-600 shrink-0"
                                  />
                                  <span>
                                    Absensi <b>{kelasEfektif}</b> hari ini belum
                                    diisi.
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => navigate("/ustadz/absensi")}
                                  className="font-bold text-amber-900 underline shrink-0"
                                >
                                  Isi Absen
                                </button>
                              </div>
                            )}

                          {/* Notifikasi Kecil di Bawah Evaluasi (Muncul setelah jam selesai jika belum lengkap) */}
                          {itemHariIniBelumLengkap && peringatanKelasAktif && (
                            <div className="alert-card alert-warning">
                              <Clock
                                size={13}
                                className="text-amber-600 shrink-0 mt-0.5"
                              />
                              <span className="leading-snug">
                                {peringatanKelasAktif.pesanRingkas}
                              </span>
                            </div>
                          )}

                          {/* 1 Tombol Utama yang Menyesuaikan Kondisi */}
                          <button
                            type="button"
                            onClick={() =>
                              bukaModalCatatProgres(
                                item,
                                itemHariIniBelumLengkap
                                  ? peringatanKelasAktif
                                      ?.santriHadirBelumDicatat[0]?.nama_santri ||
                                      null
                                  : null,
                                isKartuTerhubungHariIni
                                  ? jadwalAktifHariIniUntukKelas?.id_jadwal ||
                                      null
                                  : null,
                              )
                            }
                            className={`w-full py-3 rounded-xl text-xs font-semibold transition-colors ${
                              itemHariIniBelumLengkap
                                ? "bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
                                : statusItem === "Selesai"
                                  ? "bg-emerald-50 hover:bg-emerald-100 text-[#084B73] border border-emerald-200"
                                  : "bg-[#0B6E99] hover:bg-[#095C82] text-white shadow-sm"
                            }`}
                          >
                            {itemHariIniBelumLengkap
                              ? "Lengkapi Progres Kelas & Santri"
                              : statusItem === "Selesai"
                                ? "Edit Progres Kelas & Santri"
                                : "Catat Progres Kelas & Santri"}
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>


      {/* Modal Catat / Edit Progres untuk Wali */}
      {showCatatModal && targetRps && (
        <div
          onClick={() => setShowCatatModal(false)}
          className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-[390px] rounded-3xl p-5 max-h-[88vh] overflow-y-auto space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <div>
                <h3 className="text-sm font-bold text-gray-800">
                  {getStatusPertemuan(targetRps) === "Selesai"
                    ? `Edit Progres Pertemuan ${targetRps.pertemuan}`
                    : `Catat Progres Pertemuan ${targetRps.pertemuan}`}
                </h3>
                <p className="text-[11px] text-gray-400">
                  {kelasEfektif} · {targetRps.materi}
                </p>
              </div>
              <button
                onClick={() => setShowCatatModal(false)}
                className="p-1 text-gray-400"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSimpanProgres} className="space-y-3">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Catatan Progres Kelas ({kelasEfektif})
                </label>
                <textarea
                  rows={3}
                  placeholder="Tuliskan ringkasan pembelajaran & capaian kelas hari ini..."
                  value={catatanUmum}
                  onChange={(e) => setCatatanUmum(e.target.value)}
                  className="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-[#0B6E99]"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Evaluasi Khusus Santri Hadir
                </label>
                <select
                  value={selectedSantriNama}
                  onChange={(e) => {
                    const namaBaru = e.target.value;
                    setSelectedSantriNama(namaBaru);
                    const sObj = santriKelas.find(
                      (s) => s.nama_santri === namaBaru,
                    );
                    const kKhusus = kabarList.find((k) => {
                      const j = String(k.judul || "").toLowerCase();
                      if (
                        !j.includes(
                          `evaluasi khusus pertemuan ${targetRps.pertemuan}`,
                        )
                      )
                        return false;
                      if (targetJadwalId) {
                        if (toLocalISODate(k.tanggal_publikasi) !== todayStr)
                          return false;
                        if (
                          Number(k.id_jadwal || 0) !== Number(targetJadwalId)
                        )
                          return false;
                      }
                      if (k.id_santri && sObj?.id_santri) {
                        return Number(k.id_santri) === Number(sObj.id_santri);
                      }
                      return j.includes(String(namaBaru || "").toLowerCase());
                    });
                    setCatatanSantri(kKhusus?.isi || "");
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 mb-2 capitalize"
                >
                  {santriKelas.length === 0 ? (
                    <option value="">Tidak ada santri di kelas ini</option>
                  ) : (
                    santriKelas.map((s) => {
                      const stAbsen = getStatusAbsenSantri(
                        s,
                        targetRps.tanggal || todayStr,
                        targetJadwalId,
                      );
                      const hadir = !stAbsen || isStatusHadir(stAbsen);
                      const tidakHadir = Boolean(stAbsen) && !hadir;
                      const labelStatus = formatLabelStatusAbsen(stAbsen);
                      const sudahDicatat = isSantriSudahDicatatDiPertemuan(
                        s,
                        targetRps.pertemuan,
                        targetJadwalId,
                      );
                      return (
                        <option
                          key={s.id_santri}
                          value={s.nama_santri}
                          disabled={tidakHadir}
                        >
                          {s.nama_santri}{" "}
                          {tidakHadir
                            ? `(${labelStatus} - Tidak Masuk)`
                            : sudahDicatat
                              ? `(${labelStatus || "Hadir"} · ✓ Sudah dicatat)`
                              : `(${labelStatus || "Hadir"} · Belum dicatat)`}
                        </option>
                      );
                    })
                  )}
                </select>
                <input
                  type="text"
                  placeholder="Contoh: Bacaan mad thabi'i sudah lancar"
                  value={catatanSantri}
                  onChange={(e) => setCatatanSantri(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#0B6E99] text-white font-semibold disabled:opacity-60"
              >
                {submitting
                  ? "Menyimpan..."
                  : getStatusPertemuan(targetRps) === "Selesai"
                    ? "Simpan Perubahan ke Wali Santri"
                    : "Simpan & Kirim ke Wali Santri"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah & Edit Pertemuan RPS */}
      {(showTambahModal || showEditModal) && (
        <div
          onClick={() => {
            setShowTambahModal(false);
            setShowEditModal(false);
          }}
          className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-[390px] rounded-3xl p-5 max-h-[88vh] overflow-y-auto space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-gray-800">
                {showEditModal
                  ? `Edit Pertemuan RPS (${kelasEfektif})`
                  : `Tambah Pertemuan RPS (${kelasEfektif})`}
              </h2>
              <button
                onClick={() => {
                  setShowTambahModal(false);
                  setShowEditModal(false);
                }}
                className="p-1 text-gray-400"
              >
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={showEditModal ? handleSimpanEditRps : handleTambahRps}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Pertemuan Ke-
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formPertemuan}
                    onChange={(e) => setFormPertemuan(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-gray-800"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Tanggal Jadwal
                  </label>
                  <input
                    type="date"
                    value={formTanggal}
                    onChange={(e) => setFormTanggal(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-gray-800"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Tujuan
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Santri membaca mad thabi'i dengan benar"
                  value={formTujuan}
                  onChange={(e) => setFormTujuan(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-gray-800"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Materi
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Iqra 5 hal 13–16"
                  value={formMateri}
                  onChange={(e) => setFormMateri(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-gray-800"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Metode
                </label>
                <input
                  type="text"
                  value={formMetode}
                  onChange={(e) => setFormMetode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-gray-800"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#0B6E99] text-white font-semibold mt-2 disabled:opacity-60"
              >
                {submitting
                  ? "Menyimpan..."
                  : showEditModal
                    ? "Simpan Perubahan"
                    : "Simpan Pertemuan RPS"}
              </button>
            </form>
          </div>
        </div>
      )}
    </MobileLayout>
  );
}