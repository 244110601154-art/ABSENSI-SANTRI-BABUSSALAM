import React, { useState, useEffect } from 'react';
import notify, { errorTone } from '../../lib/notify';
import { Link } from 'react-router-dom';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import { CheckCircle2, AlertCircle, X, Pencil, RotateCcw, FileText } from 'lucide-react';

export default function RekapNilai() {
  const [kelasList, setKelasList] = useState([]);
  const [selectedKelas, setSelectedKelas] = useState('');
  const [ujianList, setUjianList] = useState([]);
  const [selectedUjianId, setSelectedUjianId] = useState('');
  const [ringkasan, setRingkasan] = useState({
    latihan: null,
    uts: null,
    uas: null,
    keseluruhan: null,
  });

  const [nilaiList, setNilaiList] = useState([]);
  const [savedNilaiList, setSavedNilaiList] = useState([]);
  const [isEditing, setIsEditing] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    if (toast.type === 'error') notify[errorTone(toast.text)](toast.text);
    else notify.success(toast.text);
    setToast(null);
  }, [toast]);

  // 1. Ambil daftar kelas binaan Ustadz yang login
  useEffect(() => {
    const fetchKelas = async () => {
      try {
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        const idUstadzLogin = Number(storedUser.id_ustadz || storedUser.id);

        const [resKelas, resJadwal] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kelas`),
          fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal`),
        ]);
        const jsonKelas = await resKelas.json();
        const jsonJadwal = await resJadwal.json();

        if (jsonKelas.status === 'success' && Array.isArray(jsonKelas.data)) {
          const kelasDariJadwalSet = new Set(
            (jsonJadwal.status === 'success' && Array.isArray(jsonJadwal.data) ? jsonJadwal.data : [])
              .filter((j) => Number(j.id_ustadz) === idUstadzLogin)
              .map((j) => Number(j.id_kelas))
          );

          const kelasMilikUstadz = idUstadzLogin
            ? jsonKelas.data.filter(
                (k) =>
                  Number(k.id_ustadz) === idUstadzLogin ||
                  kelasDariJadwalSet.has(Number(k.id_kelas))
              )
            : jsonKelas.data;

          setKelasList(kelasMilikUstadz);
          if (kelasMilikUstadz.length > 0) {
            setSelectedKelas(String(kelasMilikUstadz[0].id_kelas));
          } else {
            setLoading(false);
          }
        }
      } catch (err) {
        console.error('Gagal memuat kelas:', err);
        setLoading(false);
      }
    };
    fetchKelas();
  }, []);

  // Reset pilihan PDF saat kelas berganti
  useEffect(() => {
    setSelectedUjianId('');
  }, [selectedKelas]);

  // 2. Ambil daftar soal PDF & nilai santri berdasarkan kelas dan PDF terpilih
  const fetchNilaiKelas = async (kelasId, ujianId = '') => {
    if (!kelasId) return;
    try {
      setLoading(true);
      const url = ujianId
        ? `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/nilai?id_kelas=${kelasId}&id_ujian=${ujianId}`
        : `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/nilai?id_kelas=${kelasId}`;

      const res = await fetch(url);
      const json = await res.json();
      if (json.status === 'success') {
        setUjianList(json.ujianList || []);
        if (json.selectedUjianId && String(json.selectedUjianId) !== String(ujianId)) {
          setSelectedUjianId(String(json.selectedUjianId));
        }
        if (json.ringkasan) {
          setRingkasan(json.ringkasan);
        }

        const mapped = json.data.map((row) => ({
          id_santri: row.id_santri,
          nama: row.nama_santri,
          nilai: row.nilai_akhir !== null ? String(Math.round(row.nilai_akhir)) : '',
          keterangan: row.keterangan || '',
        }));
        setNilaiList(mapped);
        setSavedNilaiList(mapped);

        const sudahAdaNilai = mapped.some((m) => m.nilai !== '');
        setIsEditing(!sudahAdaNilai);
      }
    } catch (err) {
      console.error('Gagal memuat nilai:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedKelas) {
      fetchNilaiKelas(selectedKelas, selectedUjianId);
    }
  }, [selectedKelas, selectedUjianId]);

  const parseNilaiBersih = (val) => {
    const str = String(val ?? '').trim();
    if (str === '' || str === '-') return null;
    const num = Number(str);
    return Number.isNaN(num) ? null : num;
  };

  const handleUbahNilai = (id_santri, rawVal) => {
    const cleaned = rawVal.trim();

    if (cleaned === '' || cleaned === '-') {
      setNilaiList((prev) =>
        prev.map((item) => (item.id_santri === id_santri ? { ...item, nilai: cleaned } : item))
      );
      return;
    }

    if (!/^\d+$/.test(cleaned)) return;

    const num = Number(cleaned);
    if (num > 100) {
      setToast({ type: 'error', text: 'Nilai maksimal adalah 100.' });
      return;
    }

    setNilaiList((prev) =>
      prev.map((item) => (item.id_santri === id_santri ? { ...item, nilai: String(num) } : item))
    );
  };

  const handleBlurNilai = (id_santri) => {
    setNilaiList((prev) =>
      prev.map((item) => (item.id_santri === id_santri && item.nilai === '-' ? { ...item, nilai: '' } : item))
    );
  };

  const handleBatalEdit = () => {
    setNilaiList(savedNilaiList);
    if (savedNilaiList.some((m) => parseNilaiBersih(m.nilai) !== null)) {
      setIsEditing(false);
    }
    setToast({ type: 'success', text: 'Perubahan dibatalkan, nilai dikembalikan.' });
  };

  const adaPerubahan =
    JSON.stringify(nilaiList.map((n) => ({ id: n.id_santri, v: parseNilaiBersih(n.nilai) }))) !==
    JSON.stringify(savedNilaiList.map((n) => ({ id: n.id_santri, v: parseNilaiBersih(n.nilai) })));

  const handleSimpanNilai = async () => {
    if (saving || !adaPerubahan || !selectedUjianId) return;

    try {
      setSaving(true);
      const storedUser = JSON.parse(localStorage.getItem('user') || '{}');

      const normalizedList = nilaiList.map((item) => {
        const v = parseNilaiBersih(item.nilai);
        return { ...item, nilai: v !== null ? String(v) : '' };
      });

      const payloadDaftar = normalizedList.map((item) => ({
        id_santri: item.id_santri,
        nilai: parseNilaiBersih(item.nilai),
        keterangan: item.keterangan,
      }));

      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/nilai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_ujian: Number(selectedUjianId),
          nama_ustadz: storedUser.nama_ustadz || storedUser.nama || '',
          daftar_nilai: payloadDaftar,
        }),
      });
      const json = await res.json();
      if (json.status === 'success') {
        setToast({ type: 'success', text: json.message });
        await fetchNilaiKelas(selectedKelas, selectedUjianId);
      } else {
        setToast({ type: 'error', text: json.message || 'Gagal menyimpan nilai.' });
      }
    } catch (err) {
      setToast({ type: 'error', text: 'Gagal terhubung ke server backend.' });
    } finally {
      setSaving(false);
    }
  };

  const formatKat = (jenis) =>
    jenis === 'uts' ? 'UTS' : jenis === 'uas' ? 'UAS' : 'Latihan';

  const namaKelasAktif =
    kelasList.find((k) => String(k.id_kelas) === selectedKelas)?.nama_kelas || 'Kelas';
  const ujianAktif = ujianList.find((u) => String(u.id_ujian) === String(selectedUjianId));

  // Hitung rata-rata kelas untuk paket PDF yang sedang dibuka
  const skorValidSesiIni = nilaiList
    .map((n) => parseNilaiBersih(n.nilai))
    .filter((v) => v !== null);
  const rataSesiIni =
    skorValidSesiIni.length > 0
      ? (skorValidSesiIni.reduce((a, b) => a + b, 0) / skorValidSesiIni.length).toFixed(1)
      : '-';

  return (
    <MobileLayout bottomNav={<BottomNav role="ustadz" />}>
      <HeaderMosque
        title="Rekap Nilai"
        subtitle={
          ujianAktif
            ? `Kelas ${namaKelasAktif} · ${formatKat(ujianAktif.jenis_ujian)}`
            : `Kelas ${namaKelasAktif}`
        }
        showBack={true}
        backTo="/ustadz"
      />

      <div className="relative z-10 px-4 -mt-8 pb-6 space-y-3.5">
        {/* Ringkasan Rata-rata per Kategori (Latihan, UTS, UAS, Keseluruhan) */}
        <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 grid grid-cols-4 gap-1.5 text-center">
          <div className="bg-emerald-50/70 rounded-xl py-2 px-1">
            <span className="block text-[10px] text-gray-500">Latihan</span>
            <span className="text-xs font-bold text-[#0B6E99]">
              {ringkasan.latihan ?? '-'}
            </span>
          </div>
          <div className="bg-blue-50/70 rounded-xl py-2 px-1">
            <span className="block text-[10px] text-gray-500">UTS</span>
            <span className="text-xs font-bold text-blue-700">
              {ringkasan.uts ?? '-'}
            </span>
          </div>
          <div className="bg-purple-50/70 rounded-xl py-2 px-1">
            <span className="block text-[10px] text-gray-500">UAS</span>
            <span className="text-xs font-bold text-purple-700">
              {ringkasan.uas ?? '-'}
            </span>
          </div>
          <div className="bg-amber-50/80 rounded-xl py-2 px-1">
            <span className="block text-[10px] text-gray-500">Total</span>
            <span className="text-xs font-bold text-amber-700">
              {ringkasan.keseluruhan ?? '-'}
            </span>
          </div>
        </div>

        {/* Filter Kelas & Berkas Soal PDF (Kanan - Kiri) */}
        <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] font-semibold text-gray-400 mb-1">
              Pilih Kelas
            </label>
            <select
              value={selectedKelas}
              onChange={(e) => setSelectedKelas(e.target.value)}
              className="w-full text-xs font-semibold text-gray-700 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-2 focus:outline-none capitalize"
            >
              {kelasList.map((k) => (
                <option key={k.id_kelas} value={k.id_kelas}>
                  {k.nama_kelas}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-gray-400 mb-1">
              Soal PDF ({ujianList.length})
            </label>
            {ujianList.length === 0 ? (
              <Link
                to="/ustadz/soal"
                className="w-full flex items-center justify-center text-[11px] font-semibold text-[#0B6E99] bg-amber-50 border border-amber-200 rounded-xl px-2 py-2"
              >
                + Unggah PDF
              </Link>
            ) : (
              <select
                value={selectedUjianId}
                onChange={(e) => setSelectedUjianId(e.target.value)}
                className="w-full text-xs font-semibold text-gray-700 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-2 focus:outline-none"
              >
                {ujianList.map((u) => (
                  <option key={u.id_ujian} value={u.id_ujian}>
                    [{formatKat(u.jenis_ujian)}] {u.judul_ujian}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Tabel Input Nilai Santri untuk Berkas Soal Terpilih */}
        {ujianList.length > 0 && (
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100">
            {ujianAktif && (
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-gray-100">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#E3F1FB] text-[#0B6E99] flex items-center justify-center shrink-0">
                    <FileText size={15} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-800 truncate">
                      {ujianAktif.judul_ujian}
                    </p>
                    <p className="text-[10px] text-gray-400">
                      Kategori: <span className="font-semibold text-gray-600">{formatKat(ujianAktif.jenis_ujian)}</span> · Rata-rata sesi: <span className="font-bold text-[#0B6E99]">{rataSesiIni}</span>
                    </p>
                  </div>
                </div>
              </div>
            )}

            {loading ? (
              <p className="text-center text-xs text-gray-400 py-6">Memuat daftar santri...</p>
            ) : nilaiList.length === 0 ? (
              <p className="text-center text-xs text-gray-400 py-6">Belum ada santri di kelas ini.</p>
            ) : (
              <>
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-gray-100 text-gray-400">
                      <th className="py-2">Nama Santri</th>
                      <th className="py-2 text-right pr-2">Nilai (0–100)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {nilaiList.map((n) => (
                      <tr key={n.id_santri}>
                        <td className="py-3 font-bold text-gray-800 capitalize">{n.nama}</td>
                        <td className="py-3 text-right">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={3}
                            disabled={!isEditing}
                            value={n.nilai}
                            onChange={(e) => handleUbahNilai(n.id_santri, e.target.value)}
                            onBlur={() => handleBlurNilai(n.id_santri)}
                            placeholder="-"
                            className={`w-16 text-center py-1.5 rounded-xl border font-bold transition-colors ${
                              isEditing
                                ? 'bg-gray-50 border-gray-200 text-gray-800 focus:border-[#0B6E99] focus:bg-white focus:outline-none'
                                : 'bg-gray-100/70 border-transparent text-gray-500 cursor-not-allowed'
                            }`}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[10px] text-gray-400 mt-3 pt-2.5 border-t border-gray-50">
                  Isi <span className="font-semibold text-gray-600">0–100</span>, atau ketik{' '}
                  <span className="font-semibold text-gray-600">-</span> / kosongkan jika santri tidak mengikuti penilaian ini.
                </p>
              </>
            )}
          </div>
        )}

        {/* Tombol Edit Kembali / Batal / Simpan & Terbitkan */}
        {ujianList.length > 0 && nilaiList.length > 0 && !loading && (
          !isEditing ? (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="w-full py-3.5 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              <Pencil size={15} />
              <span>Edit Nilai Kembali</span>
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              {(adaPerubahan || savedNilaiList.some((m) => m.nilai !== '')) && (
                <button
                  type="button"
                  onClick={handleBatalEdit}
                  disabled={saving}
                  className="px-4 py-3.5 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <RotateCcw size={14} />
                  <span>Batal</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSimpanNilai}
                disabled={saving || !adaPerubahan}
                className="flex-1 py-3.5 rounded-2xl bg-[#0B6E99] hover:bg-[#084B73] disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white font-semibold text-xs shadow-md disabled:shadow-none transition-colors"
              >
                {saving ? 'Menyimpan...' : 'Simpan & Terbitkan ke Wali'}
              </button>
            </div>
          )
        )}
      </div>

    </MobileLayout>
  );
}