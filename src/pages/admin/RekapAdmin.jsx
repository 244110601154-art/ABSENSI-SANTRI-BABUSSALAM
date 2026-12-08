import React, { useState, useEffect } from 'react';
import notify from '../../lib/notify';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import { Download, FileText, Award } from 'lucide-react';

function getBulanSekarang() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatLabelBulan(ym) {
  if (!ym || !ym.includes('-')) return ym;
  const namaBulan = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const [tahun, bln] = ym.split('-');
  const idx = Number(bln) - 1;
  return `${namaBulan[idx] || bln} ${tahun}`;
}

export default function RekapAdmin() {
  const bulanDefault = getBulanSekarang();
  const [bulan, setBulan] = useState(bulanDefault);
  const [daftarPeriode, setDaftarPeriode] = useState([bulanDefault]);
  const [rekap, setRekap] = useState({
    total_catatan: 0,
    rata_hadir: null,
    kelengkapan_absensi: null,
    sesi_terisi: 0,
    sesi_terjadwal: 0,
    total_kelas: 0,
    rekap_kelas: [],
    rekap_nilai: {
      global: { latihan: null, uts: null, uas: null, keseluruhan: null },
      per_kelas: [],
    },
  });
  const [loading, setLoading] = useState(true);

  const labelPeriode = formatLabelBulan(bulan);

  useEffect(() => {
    const fetchRekap = async () => {
      try {
        setLoading(true);
        const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/admin/rekap?bulan=${bulan}`);
        const json = await res.json();
        if (json.status === 'success') {
          setRekap(json.data);
          if (Array.isArray(json.data.daftar_periode) && json.data.daftar_periode.length > 0) {
            setDaftarPeriode(json.data.daftar_periode);
          }
        }
      } catch (err) {
        console.error('Gagal memuat rekap admin:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchRekap();
  }, [bulan]);

  const handleUnduhPdf = () => {
    if (rekap.total_catatan === 0 && !rekap.rekap_nilai?.global?.keseluruhan) {
      notify.warning(`Data periode ${labelPeriode} belum tersedia untuk dicetak.`);
      return;
    }
    window.print();
  };

  const nilaiGlobal = rekap.rekap_nilai?.global || {};
  const nilaiPerKelas = rekap.rekap_nilai?.per_kelas || [];

  return (
    <MobileLayout bottomNav={<BottomNav role="admin" />}>
      <HeaderMosque
        title="Rekap & Laporan"
        subtitle={labelPeriode}
        showBack={true}
        backTo="/admin"
        rightElement={
          <select
            value={bulan}
            onChange={(e) => setBulan(e.target.value)}
            className="bg-white/15 text-white text-xs px-3 py-1.5 rounded-xl border border-white/20 focus:outline-none"
          >
            {daftarPeriode.map((ym) => (
              <option key={ym} value={ym} className="text-gray-800">
                {formatLabelBulan(ym)}
              </option>
            ))}
          </select>
        }
      />

      <div className="relative z-10 px-4 -mt-8 pb-6 space-y-4">
        {/* Dua Kartu Ringkasan: Kedisiplinan Santri & Kelengkapan Absensi Ustadz */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
            <span className="text-[11px] text-gray-500">Rata-rata Hadir</span>
            <p className="text-2xl font-bold text-[#0B6E99] mt-1">
              {loading ? '...' : rekap.rata_hadir !== null ? `${rekap.rata_hadir}%` : '-'}
            </p>
            <span className="text-[10px] text-gray-400 mt-0.5 block">
              {rekap.total_catatan} catatan santri
            </span>
          </div>

          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
            <span className="text-[11px] text-gray-500">Kelengkapan Absensi</span>
            <p className="text-2xl font-bold text-gray-800 mt-1">
              {loading
                ? '...'
                : rekap.kelengkapan_absensi !== null
                ? `${rekap.kelengkapan_absensi}%`
                : '-'}
            </p>
            <span className="text-[10px] text-gray-400 mt-0.5 block">
              {rekap.sesi_terisi}/{rekap.sesi_terjadwal} sesi terjadwal
            </span>
          </div>
        </div>

        {/* Rincian Kehadiran per Kelas */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-4">
          <h2 className="text-sm font-bold text-gray-800">Kehadiran per Kelas</h2>
          {loading ? (
            <p className="text-xs text-gray-400 text-center py-4">Memuat data rekap...</p>
          ) : rekap.total_catatan > 0 ? (
            rekap.rekap_kelas.map((k) => (
              <div key={k.id_kelas} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-gray-700 capitalize">
                    {k.label} ({k.total_catatan} catatan)
                  </span>
                  <span className="font-bold text-[#0B6E99]">{k.persen}%</span>
                </div>
                <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-[#0B6E99] rounded-full" style={{ width: `${k.persen}%` }} />
                </div>
              </div>
            ))
          ) : (
            <p className="text-xs text-gray-400 text-center py-4">
              Belum ada data absensi pada periode {labelPeriode}.
            </p>
          )}
        </div>

        {/* Rekap Nilai Akademik (Latihan, UTS, UAS & Keseluruhan) */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-800 flex items-center gap-1.5">
              <Award size={16} className="text-[#0B6E99]" />
              <span>Rekap Nilai Akademik</span>
            </h2>
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#0B6E99]">
              Semua Kelas
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5 text-center">
            <div className="bg-emerald-50/70 rounded-xl py-2 px-1">
              <span className="block text-[10px] text-gray-500">Latihan</span>
              <span className="text-xs font-bold text-[#0B6E99]">
                {loading ? '...' : nilaiGlobal.latihan ?? '-'}
              </span>
            </div>
            <div className="bg-blue-50/70 rounded-xl py-2 px-1">
              <span className="block text-[10px] text-gray-500">UTS</span>
              <span className="text-xs font-bold text-blue-700">
                {loading ? '...' : nilaiGlobal.uts ?? '-'}
              </span>
            </div>
            <div className="bg-purple-50/70 rounded-xl py-2 px-1">
              <span className="block text-[10px] text-gray-500">UAS</span>
              <span className="text-xs font-bold text-purple-700">
                {loading ? '...' : nilaiGlobal.uas ?? '-'}
              </span>
            </div>
            <div className="bg-amber-50/80 rounded-xl py-2 px-1">
              <span className="block text-[10px] text-gray-500">Total</span>
              <span className="text-xs font-bold text-amber-700">
                {loading ? '...' : nilaiGlobal.keseluruhan ?? '-'}
              </span>
            </div>
          </div>

          {nilaiPerKelas.length > 0 && (
            <div className="overflow-x-auto pt-1">
              <table className="w-full text-[11px] text-left">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400">
                    <th className="py-1.5">Kelas</th>
                    <th className="py-1.5 text-center">Lat</th>
                    <th className="py-1.5 text-center">UTS</th>
                    <th className="py-1.5 text-center">UAS</th>
                    <th className="py-1.5 text-right">Rata2</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {nilaiPerKelas.map((nk) => (
                    <tr key={nk.id_kelas}>
                      <td className="py-2 font-semibold text-gray-700 capitalize">{nk.nama_kelas}</td>
                      <td className="py-2 text-center text-gray-600">{nk.latihan ?? '-'}</td>
                      <td className="py-2 text-center text-gray-600">{nk.uts ?? '-'}</td>
                      <td className="py-2 text-center text-gray-600">{nk.uas ?? '-'}</td>
                      <td className="py-2 text-right font-bold text-[#0B6E99]">{nk.keseluruhan ?? '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Laporan Hasil Belajar */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-3">
          <h2 className="text-sm font-bold text-gray-800">Laporan Hasil Belajar</h2>
          <div className="flex items-center justify-between py-2 border-b border-gray-50 text-xs">
            <div className="flex items-center gap-2.5">
              <FileText size={16} className="text-[#0B6E99]" />
              <span className="font-medium text-gray-700">Rekap absensi & nilai per kelas</span>
            </div>
            <span className="text-gray-400">{rekap.total_kelas} kelas</span>
          </div>
          <div className="flex items-center justify-between py-2 text-xs">
            <div className="flex items-center gap-2.5">
              <FileText size={16} className="text-[#0B6E99]" />
              <span className="font-medium text-gray-700">Transkrip laporan periode</span>
            </div>
            <span className="text-[#0B6E99] font-semibold">Cetak/unduh PDF</span>
          </div>
        </div>

        <button
          onClick={handleUnduhPdf}
          className="w-full py-3.5 rounded-2xl bg-[#0B6E99] hover:bg-[#084B73] text-white font-semibold text-xs shadow-md flex items-center justify-center gap-2 transition-colors"
        >
          <Download size={16} />
          <span>Unduh Laporan (PDF)</span>
        </button>
      </div>
    </MobileLayout>
  );
}