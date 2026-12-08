import React, { useState, useEffect } from 'react';
import Alert from '../../components/Alert';
import notify, { errorTone } from '../../lib/notify';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import {
  Plus,
  RefreshCw,
  X,
  ArrowLeft,
  MoreVertical,
  Trash2,
  AlertTriangle,
  AlertCircle,
  RotateCcw,
  Check,
  CheckCircle2,
} from 'lucide-react';

function formatLocalISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toLocalISODate(val) {
  if (!val) return '';
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str.slice(0, 10);
  return formatLocalISO(d);
}

function getTanggalTerdekat(namaHari) {
  const mapHari = {
    minggu: 0,
    senin: 1,
    selasa: 2,
    rabu: 3,
    kamis: 4,
    jumat: 5,
    sabtu: 6,
  };
  const targetIdx = mapHari[String(namaHari || '').toLowerCase()];
  const today = new Date();
  if (targetIdx === undefined) {
    return formatLocalISO(today);
  }
  const diff = (targetIdx - today.getDay() + 7) % 7;
  const targetDate = new Date(today);
  targetDate.setDate(today.getDate() + diff);
  return formatLocalISO(targetDate);
}

function formatTanggalPendek(isoDate) {
  const clean = toLocalISODate(isoDate);
  if (!clean) return '';
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const parts = clean.split('-');
  if (parts.length !== 3) return clean;
  return `${Number(parts[2])} ${bulan[Number(parts[1]) - 1]}`;
}

export default function JadwalAdmin() {
  const [tab, setTab] = useState('ustadz');
  const [jadwalList, setJadwalList] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [ustadzList, setUstadzList] = useState([]);
  const [absensiList, setAbsensiList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notif, setNotif] = useState('');
  const [errorModal, setErrorModal] = useState('');

  // State Inline Edit (klik 2x pada item jadwal)
  const [editingJadwalId, setEditingJadwalId] = useState(null);
  const [inlineDraft, setInlineDraft] = useState(null);
  const [inlineError, setInlineError] = useState('');
  const [savingInline, setSavingInline] = useState(false);

  const [showTambahModal, setShowTambahModal] = useState(false);

  const [showGeserModal, setShowGeserModal] = useState(false);
  const [stepGeser, setStepGeser] = useState(1);
  const [tindakanGeser, setTindakanGeser] = useState('ganti');
  const [filterAsal, setFilterAsal] = useState({
    id_ustadz: '',
    jenjang: '',
    id_kelas: '',
    id_jadwal: '',
  });
  const [tanggalAsal, setTanggalAsal] = useState('');
  const [sudahDiabsenAsal, setSudahDiabsenAsal] = useState(false);
  const [cekAbsensiLoading, setCekAbsensiLoading] = useState(false);
  const [idUstadzPengganti, setIdUstadzPengganti] = useState('');
  const [progresKelas, setProgresKelas] = useState(null);
  const [loadingProgres, setLoadingProgres] = useState(false);
  const [submittingGeser, setSubmittingGeser] = useState(false);
  const [formGeserWaktu, setFormGeserWaktu] = useState({
    tanggal_pengganti: '',
    jam_mulai: '',
    jam_selesai: '',
  });

  const [showEditCardModal, setShowEditCardModal] = useState(false);
  const [editCardTitle, setEditCardTitle] = useState('');
  const [editCardItems, setEditCardItems] = useState([]);
  const [savingCard, setSavingCard] = useState(false);

  const [confirmHapusTarget, setConfirmHapusTarget] = useState(null);
  const [deletingItem, setDeletingItem] = useState(false);

  const [confirmBatalSementara, setConfirmBatalSementara] = useState(null);
  const [cancelingSementara, setCancelingSementara] = useState(false);

  const [formTambah, setFormTambah] = useState({
    id_ustadz: '',
    id_kelas: '',
    hari: '',
    jam_mulai: '',
    jam_selesai: '',
    kegiatan: '',
  });

  const daftarHari = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

  useEffect(() => {
    if (!notif) return;
    notify.auto(notif);
    setNotif('');
  }, [notif]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [resJadwal, resKelas, resUstadz, resAbsensi] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal`),
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kelas`),
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ustadz`),
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/absensi`),
      ]);
      const jsonJadwal = await resJadwal.json();
      const jsonKelas = await resKelas.json();
      const jsonUstadz = await resUstadz.json();
      const jsonAbsensi = await resAbsensi.json();

      setJadwalList(jsonJadwal.status === 'success' ? jsonJadwal.data : []);
      setKelasList(jsonKelas.status === 'success' ? jsonKelas.data : []);
      setUstadzList(jsonUstadz.status === 'success' ? jsonUstadz.data : []);
      setAbsensiList(jsonAbsensi.status === 'success' ? jsonAbsensi.data : []);
    } catch (err) {
      console.error('Gagal memuat jadwal:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const jadwalAsalTerpilih = jadwalList.find(
    (j) => String(j.id_jadwal) === String(filterAsal.id_jadwal)
  );

  // Cek apakah pertemuan pada jadwal & tanggalAsal sudah diabsen
  useEffect(() => {
    const idKelasTarget = filterAsal.id_kelas || jadwalAsalTerpilih?.id_kelas;
    if (!showGeserModal || !idKelasTarget || !tanggalAsal || !filterAsal.id_jadwal) {
      setSudahDiabsenAsal(false);
      return;
    }

    let aktif = true;
    const cekAbsensiPertemuan = async () => {
      try {
        setCekAbsensiLoading(true);
        const res = await fetch(
          `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/absensi?tanggal=${tanggalAsal}&id_kelas=${idKelasTarget}&id_jadwal=${filterAsal.id_jadwal}`
        );
        const json = await res.json();
        if (!aktif) return;

        const rows = json.status === 'success' && Array.isArray(json.data) ? json.data : [];
        const cocokJadwal = rows.some(
          (r) => Number(r.id_jadwal) === Number(filterAsal.id_jadwal)
        );
        setSudahDiabsenAsal(cocokJadwal);
      } catch (err) {
        if (aktif) setSudahDiabsenAsal(false);
      } finally {
        if (aktif) setCekAbsensiLoading(false);
      }
    };

    cekAbsensiPertemuan();
    return () => {
      aktif = false;
    };
  }, [showGeserModal, filterAsal.id_kelas, filterAsal.id_jadwal, jadwalAsalTerpilih?.id_kelas, tanggalAsal]);

  const getPengampuKelasLain = ({ id_kelas, id_ustadz, exclude_id = null, extraList = [] }) => {
    if (!id_kelas) return null;

    const kelasObj = kelasList.find((k) => Number(k.id_kelas) === Number(id_kelas));
    if (kelasObj && kelasObj.id_ustadz) {
      if (!id_ustadz || Number(kelasObj.id_ustadz) !== Number(id_ustadz)) {
        const ustObj = ustadzList.find((u) => Number(u.id_ustadz) === Number(kelasObj.id_ustadz));
        return ustObj?.nama_ustadz || kelasObj.nama_ustadz || 'Ustadz lain';
      }
      return null;
    }

    const semuaData = [...jadwalList, ...extraList];
    const ketemu = semuaData.find((j) => {
      if (exclude_id && Number(j.id_jadwal) === Number(exclude_id)) return false;
      if (Number(j.id_kelas) !== Number(id_kelas)) return false;
      if (id_ustadz && Number(j.id_ustadz) === Number(id_ustadz)) return false;
      return true;
    });
    if (!ketemu) return null;
    const ustObj = ustadzList.find((u) => Number(u.id_ustadz) === Number(ketemu.id_ustadz));
    return ustObj?.nama_ustadz || ketemu.nama_ustadz || 'Ustadz lain';
  };

  const isSlotBentrok = ({
    id_ustadz,
    id_kelas,
    hari,
    jam_mulai,
    jam_selesai,
    exclude_id = null,
    extraList = [],
  }) => {
    if (!hari || !jam_mulai || !jam_selesai) return false;
    const mulaiBaru = jam_mulai.replace('.', ':');
    const selesaiBaru = jam_selesai.replace('.', ':');

    const cekItem = (j) => {
      if (exclude_id && Number(j.id_jadwal) === Number(exclude_id)) return false;
      if (String(j.hari || '').toLowerCase() !== String(hari).toLowerCase()) return false;

      const mulaiLama = String(j.jam_mulai || '').replace('.', ':');
      const selesaiLama = String(j.jam_selesai || '').replace('.', ':');
      const jamTabrakan = mulaiLama < selesaiBaru && selesaiLama > mulaiBaru;
      if (!jamTabrakan) return false;

      if (id_ustadz && Number(j.id_ustadz) === Number(id_ustadz)) return true;
      if (id_kelas && Number(j.id_kelas) === Number(id_kelas)) return true;
      return false;
    };

    return jadwalList.some(cekItem) || extraList.some(cekItem);
  };

  // ================= INLINE EDIT (KLIK 2X) =================
  const mulaiEditInline = (item) => {
    if (editingJadwalId === item.id_jadwal) return;
    const kelasObj = kelasList.find((k) => Number(k.id_kelas) === Number(item.id_kelas));
    const ustadzIdAwal =
      item.id_ustadz || kelasObj?.id_ustadz || (ustadzList[0] ? ustadzList[0].id_ustadz : '');

    setInlineError('');
    setEditingJadwalId(item.id_jadwal);
    setInlineDraft({
      id_jadwal: item.id_jadwal,
      id_ustadz: ustadzIdAwal ? String(ustadzIdAwal) : '',
      id_kelas: item.id_kelas
        ? String(item.id_kelas)
        : kelasList[0]
        ? String(kelasList[0].id_kelas)
        : '',
      nama_kelas: item.nama_kelas || '',
      hari: item.hari || 'Senin',
      jam_mulai: item.jam_mulai ? String(item.jam_mulai).slice(0, 5).replace('.', ':') : '13:00',
      jam_selesai: item.jam_selesai ? String(item.jam_selesai).slice(0, 5).replace('.', ':') : '14:00',
      kegiatan: item.kegiatan || '',
    });
  };

  const batalEditInline = () => {
    setEditingJadwalId(null);
    setInlineDraft(null);
    setInlineError('');
  };

  const ubahInlineDraft = (field, value) => {
    setInlineError('');
    setInlineDraft((prev) => ({ ...prev, [field]: value }));
  };

  const simpanEditInline = async () => {
    if (!inlineDraft) return;
    setInlineError('');

    if (inlineDraft.jam_mulai >= inlineDraft.jam_selesai) {
      return setInlineError('Jam selesai harus lebih akhir dari jam mulai.');
    }

    const pengampuLain = getPengampuKelasLain({
      id_kelas: inlineDraft.id_kelas,
      id_ustadz: inlineDraft.id_ustadz,
      exclude_id: inlineDraft.id_jadwal,
    });
    if (pengampuLain) {
      return setInlineError(`Kelas ini sudah diampu oleh ${pengampuLain}.`);
    }

    const bentrok = isSlotBentrok({
      id_ustadz: inlineDraft.id_ustadz,
      id_kelas: inlineDraft.id_kelas,
      hari: inlineDraft.hari,
      jam_mulai: inlineDraft.jam_mulai,
      jam_selesai: inlineDraft.jam_selesai,
      exclude_id: inlineDraft.id_jadwal,
    });
    if (bentrok) {
      return setInlineError(
        `Bentrok di hari ${inlineDraft.hari} pukul ${inlineDraft.jam_mulai} - ${inlineDraft.jam_selesai}.`
      );
    }

    try {
      setSavingInline(true);
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal/${inlineDraft.id_jadwal}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_ustadz: Number(inlineDraft.id_ustadz),
          id_kelas: Number(inlineDraft.id_kelas),
          hari: inlineDraft.hari,
          jam_mulai: inlineDraft.jam_mulai,
          jam_selesai: inlineDraft.jam_selesai,
          kegiatan: inlineDraft.kegiatan,
        }),
      });
      const json = await res.json();
      if (json.status === 'success') {
        setEditingJadwalId(null);
        setInlineDraft(null);
        setNotif('Perubahan jadwal tersimpan!');
        await fetchData();
      } else {
        setInlineError(json.message || 'Gagal memperbarui jadwal.');
      }
    } catch (err) {
      setInlineError('Gagal terhubung ke server backend.');
    } finally {
      setSavingInline(false);
    }
  };

  const renderInlineEditor = (item) => {
    if (!inlineDraft) return null;
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className="mt-1 p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#0B6E99] ring-2 ring-[#0B6E99]/15 space-y-2.5 text-xs"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-[#084B73] uppercase tracking-wide">
            Edit Jadwal Tetap
          </span>
          <button
            type="button"
            onClick={() => konfirmasiHapusItem(item)}
            className="inline-flex items-center gap-1 text-[11px] text-red-500 hover:text-red-600 font-medium"
          >
            <Trash2 size={12} />
            <span>Hapus</span>
          </button>
        </div>

        <div>
          <label className="block font-semibold text-gray-700 mb-1">Ustadz Pengajar</label>
          <select
            value={inlineDraft.id_ustadz}
            onChange={(e) => ubahInlineDraft('id_ustadz', e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
          >
            {ustadzList.map((u) => {
              const terpakai = isSlotBentrok({
                id_ustadz: u.id_ustadz,
                hari: inlineDraft.hari,
                jam_mulai: inlineDraft.jam_mulai,
                jam_selesai: inlineDraft.jam_selesai,
                exclude_id: inlineDraft.id_jadwal,
              });
              return (
                <option key={u.id_ustadz} value={u.id_ustadz} disabled={terpakai}>
                  {u.nama_ustadz} {terpakai ? '(Sudah ada jadwal)' : ''}
                </option>
              );
            })}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Kelas</label>
            <select
              value={inlineDraft.id_kelas}
              onChange={(e) => ubahInlineDraft('id_kelas', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 capitalize text-gray-800"
            >
              {kelasList.map((k) => {
                const pengampuLain = getPengampuKelasLain({
                  id_kelas: k.id_kelas,
                  id_ustadz: inlineDraft.id_ustadz,
                  exclude_id: inlineDraft.id_jadwal,
                });
                const bentrokJam = isSlotBentrok({
                  id_kelas: k.id_kelas,
                  hari: inlineDraft.hari,
                  jam_mulai: inlineDraft.jam_mulai,
                  jam_selesai: inlineDraft.jam_selesai,
                  exclude_id: inlineDraft.id_jadwal,
                });
                const terkunci = Boolean(pengampuLain) || bentrokJam;
                return (
                  <option key={k.id_kelas} value={k.id_kelas} disabled={terkunci}>
                    {k.nama_kelas}{' '}
                    {pengampuLain
                      ? `(Diampu ${pengampuLain})`
                      : bentrokJam
                      ? '(Terpakai)'
                      : ''}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Hari</label>
            <select
              value={inlineDraft.hari}
              onChange={(e) => ubahInlineDraft('hari', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
            >
              {daftarHari.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Jam Mulai</label>
            <input
              type="time"
              value={inlineDraft.jam_mulai}
              onChange={(e) => ubahInlineDraft('jam_mulai', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
            />
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Jam Selesai</label>
            <input
              type="time"
              value={inlineDraft.jam_selesai}
              onChange={(e) => ubahInlineDraft('jam_selesai', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-gray-700 mb-1">Kelompok / Materi</label>
          <input
            type="text"
            value={inlineDraft.kegiatan}
            onChange={(e) => ubahInlineDraft('kegiatan', e.target.value)}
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
            <span>{savingInline ? 'Menyimpan...' : 'Simpan'}</span>
          </button>
        </div>
      </div>
    );
  };
  // =========================================================

  const bukaModalTambah = () => {
    setErrorModal('');
    setFormTambah({
      id_ustadz: '',
      id_kelas: '',
      hari: '',
      jam_mulai: '',
      jam_selesai: '',
      kegiatan: '',
    });
    setShowTambahModal(true);
  };

  const handleUbahUstadzTambah = (idUstStr) => {
    setErrorModal('');
    const kelasBinaanUstadz = kelasList.filter(
      (k) => k.id_ustadz && String(k.id_ustadz) === String(idUstStr)
    );

    let nextIdKelas = formTambah.id_kelas;
    if (nextIdKelas) {
      const pengampuLain = getPengampuKelasLain({
        id_kelas: nextIdKelas,
        id_ustadz: idUstStr,
      });
      if (pengampuLain) nextIdKelas = '';
    }

    if (!nextIdKelas && kelasBinaanUstadz.length === 1) {
      nextIdKelas = String(kelasBinaanUstadz[0].id_kelas);
    }

    setFormTambah((prev) => ({
      ...prev,
      id_ustadz: idUstStr,
      id_kelas: nextIdKelas,
      kegiatan:
        nextIdKelas && !prev.kegiatan
          ? kelasList.find((k) => String(k.id_kelas) === nextIdKelas)?.keterangan || ''
          : prev.kegiatan,
    }));
  };

  const handleUbahKelasTambah = (idKelasStr) => {
    setErrorModal('');
    const kelasObj = kelasList.find((k) => String(k.id_kelas) === String(idKelasStr));
    setFormTambah((prev) => ({
      ...prev,
      id_kelas: idKelasStr,
      kegiatan: !prev.kegiatan && kelasObj?.keterangan ? kelasObj.keterangan : prev.kegiatan,
    }));
  };

  const handleTambahJadwal = async (e) => {
    e.preventDefault();
    setErrorModal('');

    if (!formTambah.id_ustadz) return setErrorModal('Silakan pilih ustadz pengajar terlebih dahulu.');
    if (!formTambah.id_kelas) return setErrorModal('Silakan pilih kelas terlebih dahulu.');
    if (!formTambah.hari) return setErrorModal('Silakan pilih hari terlebih dahulu.');
    if (formTambah.jam_mulai >= formTambah.jam_selesai) {
      return setErrorModal('Jam selesai harus lebih akhir dari jam mulai.');
    }

    const pengampuLain = getPengampuKelasLain({
      id_kelas: formTambah.id_kelas,
      id_ustadz: formTambah.id_ustadz,
    });
    if (pengampuLain) {
      return setErrorModal(`Kelas ini sudah diampu oleh ${pengampuLain}. Silakan pilih kelas lain.`);
    }

    if (
      isSlotBentrok({
        id_ustadz: formTambah.id_ustadz,
        id_kelas: formTambah.id_kelas,
        hari: formTambah.hari,
        jam_mulai: formTambah.jam_mulai,
        jam_selesai: formTambah.jam_selesai,
      })
    ) {
      return setErrorModal(
        `Jadwal bentrok! Ustadz atau kelas sudah terjadwal di hari ${formTambah.hari} jam ${formTambah.jam_mulai} - ${formTambah.jam_selesai}.`
      );
    }

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formTambah),
      });
      const json = await res.json();
      if (json.status === 'success') {
        setNotif(json.message);
        setShowTambahModal(false);
        await fetchData();
      } else {
        setErrorModal(json.message || 'Jadwal bentrok, silakan pilih waktu atau kelas lain.');
      }
    } catch (err) {
      setErrorModal('Gagal terhubung ke server backend.');
    }
  };

  const bukaModalGeserGanti = () => {
    setErrorModal('');
    setStepGeser(1);
    setTindakanGeser('ganti');
    setFilterAsal({
      id_ustadz: '',
      jenjang: '',
      id_kelas: '',
      id_jadwal: '',
    });
    setTanggalAsal('');
    setSudahDiabsenAsal(false);
    setIdUstadzPengganti('');
    setProgresKelas(null);
    setFormGeserWaktu({
      tanggal_pengganti: '',
      jam_mulai: '',
      jam_selesai: '',
    });
    setShowGeserModal(true);
  };

  const ustadzBerhalanganOptions = ustadzList.filter((u) =>
    jadwalList.some((j) => Number(j.id_ustadz) === Number(u.id_ustadz))
  );

  const jadwalByUstadzAsal = filterAsal.id_ustadz
    ? jadwalList.filter((j) => Number(j.id_ustadz) === Number(filterAsal.id_ustadz))
    : jadwalList;

  const jenjangOptions = Array.from(
    new Set(jadwalByUstadzAsal.map((j) => j.kegiatan).filter(Boolean))
  );

  const jadwalByJenjang = filterAsal.jenjang
    ? jadwalByUstadzAsal.filter((j) => j.kegiatan === filterAsal.jenjang)
    : jadwalByUstadzAsal;

  const kelasAsalOptions = Array.from(
    new Map(
      jadwalByJenjang.map((j) => [
        Number(j.id_kelas),
        { id_kelas: j.id_kelas, nama_kelas: j.nama_kelas },
      ])
    ).values()
  );

  const jamAsalOptions = jadwalByJenjang.filter((j) =>
    filterAsal.id_kelas ? Number(j.id_kelas) === Number(filterAsal.id_kelas) : true
  );

  const sinkronTanggalOtomatis = (jadwalObj) => {
    if (!jadwalObj) return;
    const tglDefault = getTanggalTerdekat(jadwalObj.hari);
    setTanggalAsal(tglDefault);
    setFormGeserWaktu({
      tanggal_pengganti: tglDefault,
      jam_mulai: jadwalObj.jam_mulai?.replace('.', ':') || '13:00',
      jam_selesai: jadwalObj.jam_selesai?.replace('.', ':') || '14:00',
    });
  };

  const handlePilihUstadzBerhalangan = (idUstStr) => {
    setErrorModal('');
    setIdUstadzPengganti('');
    setProgresKelas(null);
    const daftarJadwalUst = jadwalList.filter((j) => String(j.id_ustadz) === idUstStr);
    const unikJenjang = Array.from(new Set(daftarJadwalUst.map((j) => j.kegiatan).filter(Boolean)));
    const autoJenjang = unikJenjang.length === 1 ? unikJenjang[0] : '';

    const daftarByJenjang = autoJenjang
      ? daftarJadwalUst.filter((j) => j.kegiatan === autoJenjang)
      : daftarJadwalUst;
    const unikKelas = Array.from(new Set(daftarByJenjang.map((j) => String(j.id_kelas))));
    const autoKelas = unikKelas.length === 1 ? unikKelas[0] : '';

    const daftarByKelas = autoKelas
      ? daftarByJenjang.filter((j) => String(j.id_kelas) === autoKelas)
      : daftarByJenjang;
    const autoJadwal = daftarByKelas.length === 1 ? daftarByKelas[0] : null;

    setFilterAsal({
      id_ustadz: idUstStr,
      jenjang: autoJenjang,
      id_kelas: autoKelas,
      id_jadwal: autoJadwal ? String(autoJadwal.id_jadwal) : '',
    });

    if (autoJadwal) {
      sinkronTanggalOtomatis(autoJadwal);
    } else {
      setTanggalAsal('');
      setSudahDiabsenAsal(false);
    }
  };

  const handlePilihJenjangAsal = (jenjangVal) => {
    setErrorModal('');
    setIdUstadzPengganti('');
    setProgresKelas(null);
    const daftar = jadwalByUstadzAsal.filter((j) => j.kegiatan === jenjangVal);
    const unikKelas = Array.from(new Set(daftar.map((j) => String(j.id_kelas))));
    const autoKelas = unikKelas.length === 1 ? unikKelas[0] : '';
    const daftarByKelas = autoKelas
      ? daftar.filter((j) => String(j.id_kelas) === autoKelas)
      : daftar;
    const autoJadwal = daftarByKelas.length === 1 ? daftarByKelas[0] : null;

    setFilterAsal((prev) => ({
      ...prev,
      jenjang: jenjangVal,
      id_kelas: autoKelas,
      id_jadwal: autoJadwal ? String(autoJadwal.id_jadwal) : '',
    }));

    if (autoJadwal) {
      sinkronTanggalOtomatis(autoJadwal);
    } else {
      setTanggalAsal('');
      setSudahDiabsenAsal(false);
    }
  };

  const handlePilihKelasAsal = (idKelasVal) => {
    setErrorModal('');
    setIdUstadzPengganti('');
    setProgresKelas(null);
    const daftar = jadwalByJenjang.filter((j) => String(j.id_kelas) === idKelasVal);
    const autoJadwal = daftar.length === 1 ? daftar[0] : null;

    setFilterAsal((prev) => ({
      ...prev,
      id_ustadz: prev.id_ustadz || (autoJadwal?.id_ustadz ? String(autoJadwal.id_ustadz) : ''),
      jenjang: prev.jenjang || autoJadwal?.kegiatan || '',
      id_kelas: idKelasVal,
      id_jadwal: autoJadwal ? String(autoJadwal.id_jadwal) : '',
    }));

    if (autoJadwal) {
      sinkronTanggalOtomatis(autoJadwal);
    } else {
      setTanggalAsal('');
      setSudahDiabsenAsal(false);
    }
  };

  const handlePilihJamAsal = (idJadwalVal) => {
    setErrorModal('');
    setIdUstadzPengganti('');
    setProgresKelas(null);
    const target = jadwalList.find((j) => String(j.id_jadwal) === idJadwalVal);
    setFilterAsal((prev) => ({
      ...prev,
      id_ustadz: prev.id_ustadz || (target?.id_ustadz ? String(target.id_ustadz) : ''),
      id_jadwal: idJadwalVal,
      jenjang: target?.kegiatan || prev.jenjang,
      id_kelas: target?.id_kelas ? String(target.id_kelas) : prev.id_kelas,
    }));
    if (target) sinkronTanggalOtomatis(target);
  };

  const handleLanjutStepGeserGanti = async (e) => {
    e.preventDefault();
    setErrorModal('');

    if (!filterAsal.id_jadwal || !jadwalAsalTerpilih) {
      return setErrorModal('Silakan lengkapi Jadwal Asal terlebih dahulu.');
    }
    if (!tanggalAsal) {
      return setErrorModal('Silakan pilih tanggal pertemuan yang berhalangan.');
    }
    if (sudahDiabsenAsal) {
      return setErrorModal(
        'Sesi pertemuan pada tanggal ini sudah diabsen sehingga tidak dapat digeser atau diganti ustadz.'
      );
    }

    if (tindakanGeser === 'ganti') {
      if (!idUstadzPengganti) {
        return setErrorModal('Silakan pilih Ustadz Pengganti terlebih dahulu.');
      }

      setStepGeser(2);
      try {
        setLoadingProgres(true);
        const [resRps, resKabar] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/rps`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kabar`),
        ]);

        const jsonRps = await resRps.json();
        const jsonKabar = await resKabar.json();

        const namaKelasTarget = String(jadwalAsalTerpilih.nama_kelas || '')
          .trim()
          .toLowerCase();
        const bulanTarget = String(tanggalAsal || '').slice(0, 7);

        const rpsKelasIni = (jsonRps.status === 'success' ? jsonRps.data : [])
          .filter((r) => {
            const cocokKelas =
              String(r.nama_kelas || '').trim().toLowerCase() === namaKelasTarget;
            const bulanRps = r.tanggal ? String(r.tanggal).slice(0, 7) : '';
            const cocokBulan = !bulanTarget || !bulanRps || bulanRps === bulanTarget;
            return cocokKelas && cocokBulan;
          })
          .sort((a, b) => {
            const tglA = a.tanggal ? String(a.tanggal).slice(0, 10) : '9999-12-31';
            const tglB = b.tanggal ? String(b.tanggal).slice(0, 10) : '9999-12-31';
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
              Number(k.id_kelas) === Number(jadwalAsalTerpilih.id_kelas))
          );
        });

        // Cari pertemuan pada kelas ini yang sudah dicatat progresnya (paling akhir)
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
            : `${jadwalAsalTerpilih.nama_kelas} · ${jadwalAsalTerpilih.kegiatan}`,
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
    } else {
      if (
        !formGeserWaktu.tanggal_pengganti ||
        !formGeserWaktu.jam_mulai ||
        !formGeserWaktu.jam_selesai
      ) {
        return setErrorModal('Silakan isi tanggal dan jam pengganti.');
      }
      if (formGeserWaktu.jam_mulai >= formGeserWaktu.jam_selesai) {
        return setErrorModal('Jam selesai harus lebih akhir dari jam mulai.');
      }

      const jamMulaiAsal = String(jadwalAsalTerpilih.jam_mulai || '').replace('.', ':').slice(0, 5);
      const jamSelesaiAsal = String(jadwalAsalTerpilih.jam_selesai || '').replace('.', ':').slice(0, 5);
      if (
        formGeserWaktu.tanggal_pengganti === tanggalAsal &&
        formGeserWaktu.jam_mulai === jamMulaiAsal &&
        formGeserWaktu.jam_selesai === jamSelesaiAsal
      ) {
        return setErrorModal(
          'Tanggal dan jam pengganti tidak boleh sama persis dengan jadwal asal.'
        );
      }

      try {
        setSubmittingGeser(true);
        const res = await fetch(
          `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal/${filterAsal.id_jadwal}/sementara`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tanggal_asal: tanggalAsal,
              jenis: 'geser_waktu',
              tanggal_pengganti: formGeserWaktu.tanggal_pengganti,
              jam_mulai_pengganti: formGeserWaktu.jam_mulai,
              jam_selesai_pengganti: formGeserWaktu.jam_selesai,
            }),
          }
        );
        const json = await res.json();
        if (json.status === 'success') {
          setNotif(json.message);
          setShowGeserModal(false);
          await fetchData();
        } else {
          setErrorModal(json.message || 'Jadwal bentrok, silakan pilih waktu lain.');
        }
      } catch (err) {
        setErrorModal('Gagal terhubung ke server backend.');
      } finally {
        setSubmittingGeser(false);
      }
    }
  };

  const handleKirimKeUstadzPengganti = async () => {
    if (!filterAsal.id_jadwal || !idUstadzPengganti || !tanggalAsal || sudahDiabsenAsal) return;
    setErrorModal('');
    try {
      setSubmittingGeser(true);
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal/${filterAsal.id_jadwal}/sementara`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tanggal_asal: tanggalAsal,
            jenis: 'ganti_ustadz',
            id_ustadz_pengganti: Number(idUstadzPengganti),
          }),
        }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setNotif(json.message);
        setShowGeserModal(false);
        await fetchData();
      } else {
        setErrorModal(json.message || 'Gagal mengganti ustadz.');
      }
    } catch (err) {
      setErrorModal('Gagal terhubung ke server backend.');
    } finally {
      setSubmittingGeser(false);
    }
  };

  const eksekusiBatalkanSementara = async () => {
    if (!confirmBatalSementara) return;
    try {
      setCancelingSementara(true);
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal/sementara/${confirmBatalSementara.id_perubahan}`,
        { method: 'DELETE' }
      );
      const json = await res.json();
      if (json.status === 'success') {
        setNotif(json.message);
        setConfirmBatalSementara(null);
        await fetchData();
      } else {
        setNotif(json.message || 'Gagal membatalkan perubahan sementara.');
        setConfirmBatalSementara(null);
      }
    } catch (err) {
      setNotif('Gagal terhubung ke server backend.');
      setConfirmBatalSementara(null);
    } finally {
      setCancelingSementara(false);
    }
  };

  const getNamaHariDariTanggal = (isoDate) => {
    if (!isoDate) return '';
    const daftarHariIndo = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const [y, m, d] = isoDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    return daftarHariIndo[dateObj.getDay()] || '';
  };

  const isUstadzAdaJadwalDiHariItu = (idUstadz) => {
    const hariTarget = getNamaHariDariTanggal(tanggalAsal) || jadwalAsalTerpilih?.hari || '';
    if (!hariTarget) return false;

    const adaJadwalReguler = jadwalList.some(
      (j) =>
        Number(j.id_ustadz) === Number(idUstadz) &&
        String(j.hari || '').toLowerCase() === hariTarget.toLowerCase()
    );

    const sudahJadiPengganti = tanggalAsal
      ? jadwalList.some(
          (j) =>
            Number(j.id_ustadz_pengganti) === Number(idUstadz) &&
            toLocalISODate(j.tanggal_asal) === tanggalAsal
        )
      : false;

    return adaJadwalReguler || sudahJadiPengganti;
  };

  const bukaModalEditCard = (title, items) => {
    setErrorModal('');
    setEditCardTitle(title);
    setEditCardItems(
      items.map((item) => {
        const kelasObj = kelasList.find((k) => Number(k.id_kelas) === Number(item.id_kelas));
        const ustadzIdAwal =
          item.id_ustadz || kelasObj?.id_ustadz || (ustadzList[0] ? ustadzList[0].id_ustadz : '');

        return {
          id_jadwal: item.id_jadwal,
          id_ustadz: ustadzIdAwal ? String(ustadzIdAwal) : '',
          id_kelas: item.id_kelas
            ? String(item.id_kelas)
            : kelasList[0]
            ? String(kelasList[0].id_kelas)
            : '',
          nama_kelas: item.nama_kelas || '',
          hari: item.hari || 'Senin',
          jam_mulai: item.jam_mulai ? String(item.jam_mulai).slice(0, 5).replace('.', ':') : '13:00',
          jam_selesai: item.jam_selesai ? String(item.jam_selesai).slice(0, 5).replace('.', ':') : '14:00',
          kegiatan: item.kegiatan || '',
        };
      })
    );
    setShowEditCardModal(true);
  };

  const handleUbahItemCard = (index, field, value) => {
    setErrorModal('');
    setEditCardItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleSimpanEditCard = async (e) => {
    e.preventDefault();
    setErrorModal('');
    if (editCardItems.length === 0) return;

    for (let i = 0; i < editCardItems.length; i++) {
      const item = editCardItems[i];
      if (item.jam_mulai >= item.jam_selesai) {
        return setErrorModal(`Jadwal ${i + 1}: Jam selesai harus lebih akhir dari jam mulai.`);
      }
      const itemLainDalamModal = editCardItems.filter((_, idx) => idx !== i);

      const pengampuLain = getPengampuKelasLain({
        id_kelas: item.id_kelas,
        id_ustadz: item.id_ustadz,
        exclude_id: item.id_jadwal,
        extraList: itemLainDalamModal,
      });
      if (pengampuLain) {
        return setErrorModal(
          `Jadwal ${i + 1}: Kelas tersebut sudah diampu oleh ${pengampuLain}.`
        );
      }

      const bentrok = isSlotBentrok({
        id_ustadz: item.id_ustadz,
        id_kelas: item.id_kelas,
        hari: item.hari,
        jam_mulai: item.jam_mulai,
        jam_selesai: item.jam_selesai,
        exclude_id: item.id_jadwal,
        extraList: itemLainDalamModal,
      });
      if (bentrok) {
        return setErrorModal(
          `Jadwal ${i + 1} bentrok di hari ${item.hari} pukul ${item.jam_mulai} - ${item.jam_selesai}.`
        );
      }
    }

    try {
      setSavingCard(true);
      for (const item of editCardItems) {
        const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal/${item.id_jadwal}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id_ustadz: Number(item.id_ustadz),
            id_kelas: Number(item.id_kelas),
            hari: item.hari,
            jam_mulai: item.jam_mulai,
            jam_selesai: item.jam_selesai,
            kegiatan: item.kegiatan,
          }),
        });
        const json = await res.json();
        if (json.status !== 'success') {
          setErrorModal(json.message || 'Gagal memperbarui jadwal.');
          setSavingCard(false);
          return;
        }
      }

      setNotif(
        editCardItems.length > 1
          ? `${editCardItems.length} jadwal tetap berhasil diperbarui!`
          : 'Jadwal tetap berhasil diperbarui!'
      );
      setShowEditCardModal(false);
      await fetchData();
    } catch (err) {
      setErrorModal('Gagal terhubung ke server backend.');
    } finally {
      setSavingCard(false);
    }
  };

  const konfirmasiHapusItem = (item) => {
    const namaKelasObj = kelasList.find((k) => String(k.id_kelas) === String(item.id_kelas));
    const labelKelas = namaKelasObj?.nama_kelas || item.nama_kelas || 'jadwal ini';
    setConfirmHapusTarget({
      id_jadwal: item.id_jadwal,
      label: `Kelas ${labelKelas} (${item.hari} · ${item.jam_mulai} - ${item.jam_selesai})`,
    });
  };

  const eksekusiHapusJadwal = async () => {
    if (!confirmHapusTarget) return;
    try {
      setDeletingItem(true);
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal/${confirmHapusTarget.id_jadwal}`,
        { method: 'DELETE' }
      );
      const json = await res.json();
      if (json.status === 'success') {
        const sisa = editCardItems.filter(
          (item) => item.id_jadwal !== confirmHapusTarget.id_jadwal
        );
        setEditCardItems(sisa);
        if (editingJadwalId === confirmHapusTarget.id_jadwal) {
          batalEditInline();
        }
        setConfirmHapusTarget(null);
        if (sisa.length === 0) {
          setShowEditCardModal(false);
        }
        setNotif(json.message);
        await fetchData();
      } else {
        setErrorModal(json.message || 'Gagal menghapus jadwal.');
      }
    } catch (err) {
      setErrorModal('Gagal menghapus jadwal.');
    } finally {
      setDeletingItem(false);
    }
  };

  const urutanHariMap = {
    senin: 1,
    selasa: 2,
    rabu: 3,
    kamis: 4,
    jumat: 5,
    sabtu: 6,
    minggu: 7,
  };

  const sortByHariDanJam = (a, b) => {
    const hariA = urutanHariMap[String(a.hari || '').toLowerCase()] || 99;
    const hariB = urutanHariMap[String(b.hari || '').toLowerCase()] || 99;
    if (hariA !== hariB) return hariA - hariB;
    return String(a.jam_mulai || '').localeCompare(String(b.jam_mulai || ''));
  };

  const kelompokPerJam = Object.values(
    jadwalList.reduce((acc, item) => {
      const jamKey = item.jam_mulai || '13.00';
      if (!acc[jamKey]) {
        acc[jamKey] = {
          jam: jamKey,
          kegiatan: item.kegiatan || 'Pembelajaran Reguler',
          items: [],
        };
      }
      acc[jamKey].items.push(item);
      return acc;
    }, {})
  )
    .sort((a, b) => a.jam.localeCompare(b.jam))
    .map((group) => ({
      ...group,
      items: [...group.items].sort(sortByHariDanJam),
    }));

  const kelompokPerUstadz = Object.values(
    jadwalList.reduce((acc, item) => {
      const namaUst = (item.nama_ustadz || 'Pengajar Belum Ditentukan').trim();
      const key = namaUst.toLowerCase();
      if (!acc[key]) {
        acc[key] = {
          key,
          nama_ustadz: namaUst,
          items: [],
        };
      }
      acc[key].items.push(item);
      return acc;
    }, {})
  ).map((group) => ({
    ...group,
    items: [...group.items].sort(sortByHariDanJam),
  }));

  const namaUstadzAsalTerpilih =
    ustadzList.find((u) => String(u.id_ustadz) === String(filterAsal.id_ustadz))?.nama_ustadz ||
    jadwalAsalTerpilih?.nama_ustadz ||
    '';

  const namaUstadzPenggantiTerpilih =
    ustadzList.find((u) => String(u.id_ustadz) === String(idUstadzPengganti))?.nama_ustadz || '';

  const isSiapLanjutStep1 =
    !sudahDiabsenAsal &&
    !cekAbsensiLoading &&
    (tindakanGeser === 'ganti'
      ? Boolean(filterAsal.id_jadwal && tanggalAsal && idUstadzPengganti)
      : Boolean(
          filterAsal.id_jadwal &&
            tanggalAsal &&
            formGeserWaktu.tanggal_pengganti &&
            formGeserWaktu.jam_mulai &&
            formGeserWaktu.jam_selesai
        ));

  const renderBadgeSementara = (j) => {
    if (!j.id_perubahan) return null;

    const todayISO = formatLocalISO(new Date());
    const tglAsalClean = toLocalISODate(j.tanggal_asal);
    const tglPenggantiClean = toLocalISODate(j.tanggal_pengganti);

    const tglEfektif =
      j.jenis_perubahan === 'geser_waktu'
        ? tglPenggantiClean || tglAsalClean
        : tglAsalClean;

    // 1. Jika sudah lewat harinya, informasi sementara otomatis hilang
    if (tglEfektif && tglEfektif < todayISO) {
      return null;
    }

    // 2. Cek apakah pertemuan sementara tersebut sudah selesai diabsen
    const sudahDiabsen = absensiList.some(
      (a) =>
        Number(a.id_jadwal) === Number(j.id_jadwal) &&
        toLocalISODate(a.tanggal) === tglEfektif
    );

    let teksInfo = '';
    if (j.jenis_perubahan === 'ganti_ustadz') {
      teksInfo = `Sementara (${formatTanggalPendek(j.tanggal_asal)}): Digantikan ${j.nama_ustadz_pengganti}`;
    } else {
      const tanggalSama = tglAsalClean === tglPenggantiClean;
      const rentangJamBaru = j.jam_selesai_pengganti
        ? `${j.jam_mulai_pengganti} - ${j.jam_selesai_pengganti}`
        : j.jam_mulai_pengganti;

      teksInfo = tanggalSama
        ? `Sementara: Digeser ke pukul ${rentangJamBaru}`
        : `Sementara (${formatTanggalPendek(j.tanggal_asal)}): Digeser ke ${formatTanggalPendek(
            j.tanggal_pengganti
          )} · ${rentangJamBaru}`;
    }

    // 3. Jika sudah selesai diabsen -> tampilkan informasi pasif (hijau) tanpa tombol close (×)
    if (sudahDiabsen) {
      return (
        <span className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
          <CheckCircle2 size={11} className="shrink-0" />
          <span>{teksInfo} · Selesai</span>
        </span>
      );
    }

    // 4. Jika belum diabsen & masih hari ini -> tetap tampilkan tombol batal (×)
    return (
      <span className="inline-flex items-center gap-1.5 mt-1.5 pl-2.5 pr-1.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
        <span>{teksInfo}</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setConfirmBatalSementara({
              id_perubahan: j.id_perubahan,
              nama_kelas: j.nama_kelas,
              ringkasan: teksInfo,
            });
          }}
          className="w-4 h-4 rounded-full hover:bg-amber-200/80 text-amber-700 flex items-center justify-center transition-colors shrink-0"
          title="Batalkan perubahan sementara"
        >
          <X size={11} strokeWidth={2.5} />
        </button>
      </span>
    );
  };

  return (
    <MobileLayout bottomNav={<BottomNav role="admin" />}>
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
            <h1 className="text-[19px] font-bold leading-snug">Jadwal Ustadz</h1>
            <p className="text-xs text-emerald-100 mt-0.5">
              {tab === 'ustadz'
                ? 'Lihat jadwal tiap pengajar'
                : `Lihat jadwal tiap sesi · ${jadwalList.length} sesi`}
            </p>
          </div>
          {jadwalList.length > 0 && (
            <span className="text-[10px] text-emerald-100/90 bg-white/10 px-2.5 py-1 rounded-full shrink-0">
              Klik 2x jadwal untuk edit
            </span>
          )}
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2 mt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('ustadz')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                tab === 'ustadz'
                  ? 'bg-[#8CC4EA] text-[#06395A]'
                  : 'bg-white text-gray-700'
              }`}
            >
              Per Ustadz
            </button>
            <button
              type="button"
              onClick={() => setTab('jam')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                tab === 'jam'
                  ? 'bg-[#8CC4EA] text-[#06395A]'
                  : 'bg-white text-gray-700'
              }`}
            >
              Per Jam
            </button>
          </div>

          <button
            type="button"
            onClick={bukaModalTambah}
            className="px-3.5 py-1.5 rounded-full bg-white text-[#084B73] hover:bg-emerald-50 text-xs font-semibold flex items-center gap-1 shadow-sm"
          >
            <Plus size={14} />
            <span>Tambah Jadwal</span>
          </button>
        </div>
      </div>

      <div className="relative z-10 px-4 -mt-6 pb-6 space-y-4">
        {loading ? (
          <div className="bg-white rounded-3xl p-6 text-center text-xs text-gray-400 shadow-sm border border-gray-100">
            Memuat jadwal...
          </div>
        ) : jadwalList.length === 0 ? (
          <div className="bg-white rounded-3xl p-6 text-center text-xs text-gray-400 shadow-sm border border-gray-100">
            Belum ada jadwal di database. Klik tombol <b>+ Tambah Jadwal</b> di atas untuk mengisi jadwal.
          </div>
        ) : tab === 'ustadz' ? (
          <div className="space-y-4">
            {kelompokPerUstadz.map((group) => (
              <div
                key={group.key}
                className="bg-white rounded-3xl px-5 py-4 shadow-sm border border-gray-100"
              >
                <div className="flex items-center justify-between mb-1">
                  <h2 className="text-[15px] font-bold text-gray-900">{group.nama_ustadz}</h2>
                  <button
                    type="button"
                    onClick={() => bukaModalEditCard(group.nama_ustadz, group.items)}
                    className="p-1.5 -mr-1.5 text-gray-400 hover:text-gray-700 rounded-lg"
                    title="Edit semua jadwal tetap di card ini"
                  >
                    <MoreVertical size={17} />
                  </button>
                </div>

                <div className="divide-y divide-gray-100">
                  {group.items.map((j) => (
                    <div
                      key={j.id_jadwal}
                      onDoubleClick={() => mulaiEditInline(j)}
                      title="Klik 2x untuk mengedit jadwal ini"
                      className="py-3.5 last:pb-1 select-none cursor-pointer"
                    >
                      {editingJadwalId === j.id_jadwal ? (
                        renderInlineEditor(j)
                      ) : (
                        <>
                          <p className="text-[13px] font-bold text-gray-800 capitalize">
                            {j.jam_mulai} - {j.jam_selesai} · {j.nama_kelas}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {j.kegiatan} · {j.hari}
                          </p>
                          {renderBadgeSementara(j)}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {kelompokPerJam.map((group) => (
              <div
                key={group.jam}
                className="bg-white rounded-3xl px-5 py-4 shadow-sm border border-gray-100"
              >
                <div className="flex items-center justify-between mb-1">
                  <h2 className="text-[15px] font-bold text-gray-900">
                    {group.jam} · {group.kegiatan}
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      bukaModalEditCard(`${group.jam} · ${group.kegiatan}`, group.items)
                    }
                    className="p-1.5 -mr-1.5 text-gray-400 hover:text-gray-700 rounded-lg"
                    title="Edit semua jadwal tetap di card ini"
                  >
                    <MoreVertical size={17} />
                  </button>
                </div>

                <div className="divide-y divide-gray-100">
                  {group.items.map((j) => (
                    <div
                      key={j.id_jadwal}
                      onDoubleClick={() => mulaiEditInline(j)}
                      title="Klik 2x untuk mengedit jadwal ini"
                      className="py-3.5 last:pb-1 select-none cursor-pointer"
                    >
                      {editingJadwalId === j.id_jadwal ? (
                        renderInlineEditor(j)
                      ) : (
                        <>
                          <p className="text-[13px] font-bold text-gray-800 capitalize">
                            {j.nama_kelas}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {j.nama_ustadz || 'Pengajar belum ditentukan'} · {j.hari} ({j.jam_mulai} -{' '}
                            {j.jam_selesai})
                          </p>
                          {renderBadgeSementara(j)}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {jadwalList.length > 0 && (
          <button
            type="button"
            onClick={bukaModalGeserGanti}
            className="w-full py-3.5 rounded-2xl bg-[#0B6E99] text-white font-semibold text-xs shadow-md flex items-center justify-center gap-2"
          >
            <RefreshCw size={15} />
            <span>Geser / Ganti Jadwal</span>
          </button>
        )}
      </div>


      {/* POPUP 2 STEP: GESER / GANTI JADWAL SEMENTARA */}
      {showGeserModal && (
        <div
          onClick={() => setShowGeserModal(false)}
          className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-[390px] rounded-3xl p-5 max-h-[88vh] flex flex-col shadow-xl"
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-gray-100 shrink-0">
              <div className="flex items-center gap-2.5">
                {stepGeser === 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorModal('');
                      setStepGeser(1);
                    }}
                    className="w-7 h-7 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700 shrink-0"
                    title="Kembali ke pilihan jadwal"
                  >
                    <ArrowLeft size={15} />
                  </button>
                )}
                <div>
                  <h2 className="text-[15px] font-bold text-gray-900 leading-snug">
                    {stepGeser === 1 ? 'Geser / Ganti Jadwal' : 'Progres Kelas'}
                  </h2>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {stepGeser === 1
                      ? 'Sementara 1x pertemuan · Otomatis normal minggu depan'
                      : `Pengganti: ${namaUstadzPenggantiTerpilih} (${formatTanggalPendek(tanggalAsal)})`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGeserModal(false)}
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <X size={18} />
              </button>
            </div>

            {stepGeser === 1 ? (
              <form
                onSubmit={handleLanjutStepGeserGanti}
                className="overflow-y-auto pt-3.5 space-y-3 text-xs"
              >
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Ustadz berhalangan
                  </label>
                  <select
                    value={filterAsal.id_ustadz}
                    onChange={(e) => handlePilihUstadzBerhalangan(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 ${
                      filterAsal.id_ustadz ? 'text-gray-800 font-medium' : 'text-gray-400'
                    }`}
                  >
                    <option value="" disabled>
                      Pilih Ustadz
                    </option>
                    {ustadzBerhalanganOptions.map((u) => (
                      <option key={u.id_ustadz} value={u.id_ustadz} className="text-gray-800">
                        {u.nama_ustadz}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Jenjang</label>
                    <select
                      value={filterAsal.jenjang}
                      disabled={!filterAsal.id_ustadz}
                      onChange={(e) => handlePilihJenjangAsal(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl bg-gray-50 border border-gray-200 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed ${
                        filterAsal.jenjang ? 'text-gray-800 font-medium' : 'text-gray-400'
                      }`}
                    >
                      <option value="" disabled>
                        Pilih Jenjang
                      </option>
                      {jenjangOptions.map((j) => (
                        <option key={j} value={j} className="text-gray-800">
                          {j}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Kelas</label>
                    <select
                      value={filterAsal.id_kelas}
                      disabled={!filterAsal.id_ustadz}
                      onChange={(e) => handlePilihKelasAsal(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl bg-gray-50 border border-gray-200 capitalize disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed ${
                        filterAsal.id_kelas ? 'text-gray-800 font-medium' : 'text-gray-400'
                      }`}
                    >
                      <option value="" disabled className="normal-case">
                        Pilih Kelas
                      </option>
                      {kelasAsalOptions.map((k) => (
                        <option
                          key={k.id_kelas}
                          value={k.id_kelas}
                          className="text-gray-800 capitalize"
                        >
                          {k.nama_kelas}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Jam</label>
                    <select
                      value={filterAsal.id_jadwal}
                      disabled={!filterAsal.id_ustadz}
                      onChange={(e) => handlePilihJamAsal(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl bg-gray-50 border border-gray-200 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed ${
                        filterAsal.id_jadwal ? 'text-gray-800 font-medium' : 'text-gray-400'
                      }`}
                    >
                      <option value="" disabled>
                        Pilih Jam
                      </option>
                      {jamAsalOptions.map((j) => {
                        const isItemTerpilihDanSudahAbsen =
                          String(j.id_jadwal) === String(filterAsal.id_jadwal) && sudahDiabsenAsal;
                        return (
                          <option
                            key={j.id_jadwal}
                            value={j.id_jadwal}
                            className="text-gray-800"
                          >
                            {j.jam_mulai} - {j.jam_selesai} ({j.hari})
                            {isItemTerpilihDanSudahAbsen ? ' · Sudah Diabsen' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Tanggal Berhalangan
                    </label>
                    <input
                      type="date"
                      value={tanggalAsal}
                      disabled={Boolean(filterAsal.id_kelas || filterAsal.id_jadwal)}
                      onChange={(e) => {
                        setErrorModal('');
                        setTanggalAsal(e.target.value);
                      }}
                      className={`w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed ${
                        tanggalAsal ? 'text-gray-800 font-medium' : 'text-gray-400'
                      }`}
                    />
                  </div>
                </div>

                {sudahDiabsenAsal && (
                  <div className="alert-card alert-warning">
                    <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      Sesi kelas ini pada tanggal <b>{formatTanggalPendek(tanggalAsal)}</b> sudah
                      diabsen, sehingga tidak dapat digeser atau diganti ustadz.
                    </span>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-gray-700 mb-1.5">Tindakan</label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={sudahDiabsenAsal}
                      onClick={() => {
                        setErrorModal('');
                        setTindakanGeser('geser');
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors disabled:opacity-50 ${
                        tindakanGeser === 'geser'
                          ? 'bg-[#0B6E99] text-white border-[#0B6E99]'
                          : 'bg-gray-50 text-gray-600 border-gray-200'
                      }`}
                    >
                      Geser Jadwal
                    </button>
                    <button
                      type="button"
                      disabled={sudahDiabsenAsal}
                      onClick={() => {
                        setErrorModal('');
                        setTindakanGeser('ganti');
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors disabled:opacity-50 ${
                        tindakanGeser === 'ganti'
                          ? 'bg-[#0B6E99] text-white border-[#0B6E99]'
                          : 'bg-gray-50 text-gray-600 border-gray-200'
                      }`}
                    >
                      Ganti Ustadz
                    </button>
                  </div>
                </div>

                {tindakanGeser === 'ganti' ? (
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Ustadz Pengganti
                    </label>
                    <select
                      value={idUstadzPengganti}
                      disabled={!tanggalAsal || !filterAsal.id_jadwal || sudahDiabsenAsal}
                      onChange={(e) => {
                        setErrorModal('');
                        setIdUstadzPengganti(e.target.value);
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 disabled:opacity-60 ${
                        idUstadzPengganti ? 'text-gray-800 font-medium' : 'text-gray-400'
                      }`}
                    >
                      <option value="" disabled>
                        {sudahDiabsenAsal
                          ? 'Sesi sudah diabsen'
                          : !tanggalAsal || !filterAsal.id_jadwal
                          ? 'Pilih jadwal & tanggal berhalangan dulu'
                          : 'Pilih Ustadz Pengganti (Kosong hari ini)'}
                      </option>
                      {ustadzList
                        .filter((u) => String(u.id_ustadz) !== String(filterAsal.id_ustadz))
                        .filter((u) => !isUstadzAdaJadwalDiHariItu(u.id_ustadz))
                        .map((u) => (
                          <option
                            key={u.id_ustadz}
                            value={u.id_ustadz}
                            className="text-gray-800"
                          >
                            {u.nama_ustadz}
                          </option>
                        ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-1">
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">
                        Tanggal Pengganti
                      </label>
                      <input
                        type="date"
                        disabled={sudahDiabsenAsal}
                        value={formGeserWaktu.tanggal_pengganti}
                        onChange={(e) => {
                          setErrorModal('');
                          setFormGeserWaktu({
                            ...formGeserWaktu,
                            tanggal_pengganti: e.target.value,
                          });
                        }}
                        className="w-full px-3.5 py-2 rounded-xl bg-gray-50 border border-gray-200 text-gray-800 disabled:opacity-60"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold text-gray-700 mb-1">
                          Jam Mulai Baru
                        </label>
                        <input
                          type="time"
                          disabled={sudahDiabsenAsal}
                          value={formGeserWaktu.jam_mulai}
                          onChange={(e) => {
                            setErrorModal('');
                            setFormGeserWaktu({ ...formGeserWaktu, jam_mulai: e.target.value });
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-gray-800 disabled:opacity-60"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 mb-1">
                          Jam Selesai Baru
                        </label>
                        <input
                          type="time"
                          disabled={sudahDiabsenAsal}
                          value={formGeserWaktu.jam_selesai}
                          onChange={(e) => {
                            setErrorModal('');
                            setFormGeserWaktu({ ...formGeserWaktu, jam_selesai: e.target.value });
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-gray-800 disabled:opacity-60"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {errorModal && (
  <Alert tone={errorTone(errorModal)}>{errorModal}</Alert>
)}

                <button
                  type="submit"
                  disabled={!isSiapLanjutStep1 || submittingGeser}
                  className={`w-full py-3 rounded-xl text-xs font-semibold transition-colors mt-1 ${
                    isSiapLanjutStep1
                      ? 'bg-[#0B6E99] hover:bg-[#095C82] text-white shadow-sm'
                      : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  {submittingGeser
                    ? 'Menyimpan...'
                    : sudahDiabsenAsal
                    ? 'Jadwal Sudah Diabsen (Terkunci)'
                    : tindakanGeser === 'ganti'
                    ? 'Lihat Progres Ustadz'
                    : 'Simpan Geser Sementara'}
                </button>
              </form>
            ) : (
              <div className="overflow-y-auto pt-3.5 space-y-3.5 text-xs">
                <div>
                  <h3 className="text-[13px] font-bold text-gray-900">
                    Progres Kelas (Laporan {namaUstadzAsalTerpilih || 'Ustadz'})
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
                            `${jadwalAsalTerpilih?.nama_kelas || ''} · ${
                              jadwalAsalTerpilih?.kegiatan || ''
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

                {errorModal && (
  <Alert tone={errorTone(errorModal)}>{errorModal}</Alert>
)}

                <button
                  type="button"
                  onClick={handleKirimKeUstadzPengganti}
                  disabled={loadingProgres || submittingGeser}
                  className="w-full py-3 rounded-xl bg-[#0B6E99] hover:bg-[#095C82] text-white text-xs font-semibold shadow-sm disabled:opacity-60"
                >
                  {submittingGeser ? 'Mengirim...' : 'Kirim ke Ustadz Pengganti'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Batalkan Perubahan Sementara */}
      {confirmBatalSementara && (
        <div
          onClick={() => setConfirmBatalSementara(null)}
          className="fixed inset-0 bg-black/55 z-[60] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-[330px] rounded-3xl p-5 shadow-xl text-center"
          >
            <div className="w-11 h-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-3">
              <RotateCcw size={21} />
            </div>
            <h3 className="text-sm font-bold text-gray-800">Batalkan Perubahan Sementara?</h3>
            <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
              Perubahan pada kelas{' '}
              <span className="font-semibold text-gray-700 capitalize">
                {confirmBatalSementara.nama_kelas}
              </span>{' '}
              akan dibatalkan dan jadwal langsung kembali normal.
            </p>
            <div className="grid grid-cols-2 gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setConfirmBatalSementara(null)}
                disabled={cancelingSementara}
                className="py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={eksekusiBatalkanSementara}
                disabled={cancelingSementara}
                className="py-2.5 rounded-xl bg-[#0B6E99] hover:bg-[#095C82] text-white text-xs font-semibold disabled:opacity-60"
              >
                {cancelingSementara ? 'Membatalkan...' : 'Ya, Batalkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Semua Data di Dalam 1 Card (via Tombol Titik Tiga) */}
      {showEditCardModal && (
        <div
          onClick={() => setShowEditCardModal(false)}
          className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-[390px] rounded-3xl p-5 max-h-[88vh] flex flex-col"
          >
            <div className="flex items-start justify-between pb-3 border-b border-gray-100 shrink-0">
              <div>
                <h2 className="text-sm font-bold text-gray-800">
                  Edit Jadwal Tetap · {editCardTitle}
                </h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Perubahan di sini bersifat permanen untuk jadwal rutin
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditCardModal(false)}
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSimpanEditCard}
              className="overflow-y-auto space-y-4 mt-3 pr-0.5 text-xs"
            >
              {editCardItems.map((item, idx) => {
                const itemLainDalamModal = editCardItems.filter((_, i) => i !== idx);
                return (
                  <div
                    key={item.id_jadwal}
                    className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#084B73] uppercase tracking-wide">
                        {editCardItems.length > 1 ? `Jadwal ${idx + 1}` : 'Jadwal'}
                      </span>
                      <button
                        type="button"
                        onClick={() => konfirmasiHapusItem(item)}
                        className="inline-flex items-center gap-1 text-[11px] text-red-500 hover:text-red-600 font-medium"
                      >
                        <Trash2 size={12} />
                        <span>Hapus</span>
                      </button>
                    </div>

                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">
                        Ustadz Pengajar
                      </label>
                      <select
                        value={item.id_ustadz}
                        onChange={(e) => handleUbahItemCard(idx, 'id_ustadz', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
                      >
                        {ustadzList.map((u) => {
                          const terpakai = isSlotBentrok({
                            id_ustadz: u.id_ustadz,
                            hari: item.hari,
                            jam_mulai: item.jam_mulai,
                            jam_selesai: item.jam_selesai,
                            exclude_id: item.id_jadwal,
                            extraList: itemLainDalamModal,
                          });
                          return (
                            <option key={u.id_ustadz} value={u.id_ustadz} disabled={terpakai}>
                              {u.nama_ustadz} {terpakai ? '(Sudah ada jadwal)' : ''}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold text-gray-700 mb-1">Kelas</label>
                        <select
                          value={item.id_kelas}
                          onChange={(e) => handleUbahItemCard(idx, 'id_kelas', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 capitalize text-gray-800"
                        >
                          {kelasList.map((k) => {
                            const pengampuLain = getPengampuKelasLain({
                              id_kelas: k.id_kelas,
                              id_ustadz: item.id_ustadz,
                              exclude_id: item.id_jadwal,
                              extraList: itemLainDalamModal,
                            });
                            const bentrokJam = isSlotBentrok({
                              id_kelas: k.id_kelas,
                              hari: item.hari,
                              jam_mulai: item.jam_mulai,
                              jam_selesai: item.jam_selesai,
                              exclude_id: item.id_jadwal,
                              extraList: itemLainDalamModal,
                            });
                            const terkunci = Boolean(pengampuLain) || bentrokJam;
                            return (
                              <option key={k.id_kelas} value={k.id_kelas} disabled={terkunci}>
                                {k.nama_kelas}{' '}
                                {pengampuLain
                                  ? `(Diampu ${pengampuLain})`
                                  : bentrokJam
                                  ? '(Terpakai)'
                                  : ''}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 mb-1">Hari</label>
                        <select
                          value={item.hari}
                          onChange={(e) => handleUbahItemCard(idx, 'hari', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
                        >
                          {daftarHari.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold text-gray-700 mb-1">Jam Mulai</label>
                        <input
                          type="time"
                          value={item.jam_mulai}
                          onChange={(e) => handleUbahItemCard(idx, 'jam_mulai', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
                          required
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 mb-1">Jam Selesai</label>
                        <input
                          type="time"
                          value={item.jam_selesai}
                          onChange={(e) => handleUbahItemCard(idx, 'jam_selesai', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">
                        Kelompok / Materi
                      </label>
                      <input
                        type="text"
                        value={item.kegiatan}
                        onChange={(e) => handleUbahItemCard(idx, 'kegiatan', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-800"
                        required
                      />
                    </div>
                  </div>
                );
              })}

              <div className="sticky bottom-0 bg-white pt-2 space-y-2">
                {errorModal && (
  <Alert tone={errorTone(errorModal)}>{errorModal}</Alert>
)}
                <button
                  type="submit"
                  disabled={savingCard}
                  className="w-full py-3 rounded-xl bg-[#0B6E99] text-white font-semibold shadow-sm disabled:opacity-60"
                >
                  {savingCard ? 'Menyimpan...' : 'Simpan Semua Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Kustom */}
      {confirmHapusTarget && (
        <div
          onClick={() => setConfirmHapusTarget(null)}
          className="fixed inset-0 bg-black/55 z-[60] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-[330px] rounded-3xl p-5 shadow-xl text-center"
          >
            <div className="w-11 h-11 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto mb-3">
              <AlertTriangle size={22} />
            </div>
            <h3 className="text-sm font-bold text-gray-800">Hapus Jadwal Ini?</h3>
            <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
              Jadwal{' '}
              <span className="font-semibold text-gray-700 capitalize">
                {confirmHapusTarget.label}
              </span>{' '}
              akan dihapus permanen dari sistem.
            </p>
            <div className="grid grid-cols-2 gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setConfirmHapusTarget(null)}
                disabled={deletingItem}
                className="py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={eksekusiHapusJadwal}
                disabled={deletingItem}
                className="py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-semibold disabled:opacity-60"
              >
                {deletingItem ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Jadwal */}
      {showTambahModal && (
        <div
          onClick={() => setShowTambahModal(false)}
          className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-[390px] rounded-3xl p-5 max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-gray-800">Tambah Jadwal Ustadz</h2>
              <button onClick={() => setShowTambahModal(false)} className="p-1 text-gray-400">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleTambahJadwal} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Ustadz Pengajar</label>
                <select
                  value={formTambah.id_ustadz}
                  onChange={(e) => handleUbahUstadzTambah(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 ${
                    formTambah.id_ustadz ? 'text-gray-800' : 'text-gray-400'
                  }`}
                >
                  <option value="" disabled>
                    Pilih ustadz pengajar
                  </option>
                  {ustadzList.map((u) => {
                    const terpakai = isSlotBentrok({
                      id_ustadz: u.id_ustadz,
                      hari: formTambah.hari,
                      jam_mulai: formTambah.jam_mulai,
                      jam_selesai: formTambah.jam_selesai,
                    });
                    return (
                      <option
                        key={u.id_ustadz}
                        value={u.id_ustadz}
                        disabled={terpakai}
                        className="text-gray-800"
                      >
                        {u.nama_ustadz} {terpakai ? '(Sudah ada jadwal di jam ini)' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Kelas</label>
                <select
                  value={formTambah.id_kelas}
                  onChange={(e) => handleUbahKelasTambah(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 capitalize ${
                    formTambah.id_kelas ? 'text-gray-800' : 'text-gray-400'
                  }`}
                >
                  <option value="" disabled className="normal-case">
                    Pilih kelas
                  </option>
                  {kelasList.map((k) => {
                    const pengampuLain = getPengampuKelasLain({
                      id_kelas: k.id_kelas,
                      id_ustadz: formTambah.id_ustadz,
                    });
                    const bentrokJam = isSlotBentrok({
                      id_kelas: k.id_kelas,
                      hari: formTambah.hari,
                      jam_mulai: formTambah.jam_mulai,
                      jam_selesai: formTambah.jam_selesai,
                    });
                    const terkunci = Boolean(pengampuLain) || bentrokJam;
                    return (
                      <option
                        key={k.id_kelas}
                        value={k.id_kelas}
                        disabled={terkunci}
                        className="text-gray-800 capitalize"
                      >
                        {k.nama_kelas}{' '}
                        {pengampuLain
                          ? `(Diampu ${pengampuLain})`
                          : bentrokJam
                          ? '(Terpakai di jam ini)'
                          : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Hari</label>
                <select
                  value={formTambah.hari}
                  onChange={(e) => {
                    setErrorModal('');
                    setFormTambah({ ...formTambah, hari: e.target.value });
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 ${
                    formTambah.hari ? 'text-gray-800' : 'text-gray-400'
                  }`}
                >
                  <option value="" disabled>
                    Pilih hari
                  </option>
                  {daftarHari.map((h) => (
                    <option key={h} value={h} className="text-gray-800">
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Jam Mulai</label>
                  <input
                    type="time"
                    value={formTambah.jam_mulai}
                    onChange={(e) => {
                      setErrorModal('');
                      setFormTambah({ ...formTambah, jam_mulai: e.target.value });
                    }}
                    className={`w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 ${
                      formTambah.jam_mulai ? 'text-gray-800' : 'text-gray-400'
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Jam Selesai</label>
                  <input
                    type="time"
                    value={formTambah.jam_selesai}
                    onChange={(e) => {
                      setErrorModal('');
                      setFormTambah({ ...formTambah, jam_selesai: e.target.value });
                    }}
                    className={`w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 ${
                      formTambah.jam_selesai ? 'text-gray-800' : 'text-gray-400'
                    }`}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Kelompok / Materi</label>
                <input
                  type="text"
                  value={formTambah.kegiatan}
                  onChange={(e) => setFormTambah({ ...formTambah, kegiatan: e.target.value })}
                  placeholder="Contoh: Anak Dini / Pra-remaja"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-gray-800 placeholder:text-gray-400"
                  required
                />
              </div>

              {errorModal && (
  <Alert tone={errorTone(errorModal)}>{errorModal}</Alert>
)}

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0B6E99] text-white font-semibold mt-2"
              >
                Simpan Jadwal
              </button>
            </form>
          </div>
        </div>
      )}
    </MobileLayout>
  );
}