import React, { useState, useEffect } from 'react';
import notify from '../../lib/notify';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import { Download, Award } from 'lucide-react';

export default function WaliNilai() {
  const [santriList, setSantriList] = useState([]);
  const [selectedSantriId, setSelectedSantriId] = useState(null);
  const [nilaiList, setNilaiList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchNilaiWali = async () => {
      try {
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        const idWali = storedUser.id_wali || storedUser.id;

        if (!idWali) {
          setLoading(false);
          return;
        }

        const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/wali/${idWali}/nilai`);
        const json = await res.json();

        if (json.status === 'success') {
          setSantriList(json.santriList);
          setNilaiList(json.nilaiList);
          if (json.santriList.length > 0) {
            setSelectedSantriId(json.santriList[0].id_santri);
          }
        }
      } catch (err) {
        console.error('Gagal memuat nilai wali:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchNilaiWali();
  }, []);

  const santriAktif = santriList.find((s) => s.id_santri === selectedSantriId);
  const nilaiAnak = nilaiList.filter(
    (n) =>
      n.id_santri === selectedSantriId &&
      n.nilai_akhir !== null &&
      !Number.isNaN(Number(n.nilai_akhir))
  );

  // Normalisasi kategori: data lama tanpa kolom kategori otomatis masuk ke 'latihan'
  const ambilKategori = (item) => {
    const raw = String(item.kategori || item.jenis_ujian || item.keterangan || 'latihan')
      .toLowerCase()
      .trim();
    if (raw.includes('uts')) return 'uts';
    if (raw.includes('uas')) return 'uas';
    return 'latihan';
  };

  const hitungRataKategori = (kat) => {
    const list = nilaiAnak
      .filter((n) => ambilKategori(n) === kat)
      .map((n) => Number(n.nilai_akhir));
    if (list.length === 0) return null;
    return Number((list.reduce((a, b) => a + b, 0) / list.length).toFixed(1));
  };

  const rataLatihan = hitungRataKategori('latihan');
  const rataUts = hitungRataKategori('uts');
  const rataUas = hitungRataKategori('uas');

  const katTersedia = [rataLatihan, rataUts, rataUas].filter((v) => v !== null);
  const rataRata =
    katTersedia.length > 0
      ? (katTersedia.reduce((a, b) => a + b, 0) / katTersedia.length).toFixed(1)
      : nilaiAnak.length > 0
      ? (
          nilaiAnak.reduce((a, b) => a + Number(b.nilai_akhir), 0) / nilaiAnak.length
        ).toFixed(1)
      : '-';

  const getPredikat = (skor) => {
    if (skor === '-') return { huruf: '-', label: 'Belum ada nilai' };
    const num = Number(skor);
    if (num >= 90) return { huruf: 'A', label: 'Mumtaz (Istimewa)' };
    if (num >= 80) return { huruf: 'B+', label: 'Baik Sekali' };
    if (num >= 70) return { huruf: 'B', label: 'Baik' };
    if (num >= 60) return { huruf: 'C', label: 'Cukup' };
    return { huruf: 'D', label: 'Perlu Bimbingan' };
  };

  const predikat = getPredikat(rataRata);

  const handleUnduhPdf = () => {
    if (nilaiAnak.length === 0) {
      notify.warning('Belum ada data nilai yang dapat dicetak.');
      return;
    }
    window.print();
  };

  const labelBadgeKat = (item) => {
    const kat = ambilKategori(item);
    if (kat === 'uts') return { text: 'UTS', cls: 'bg-blue-50 text-blue-700' };
    if (kat === 'uas') return { text: 'UAS', cls: 'bg-purple-50 text-purple-700' };
    return { text: 'Latihan', cls: 'bg-emerald-50 text-[#0B6E99]' };
  };

  return (
    <MobileLayout bottomNav={<BottomNav role="wali" />}>
      <HeaderMosque
        title="Transkrip Nilai"
        subtitle={
          santriAktif
            ? `${santriAktif.nama_santri} · Kelas ${santriAktif.nama_kelas || '-'}`
            : 'Belum ada data santri terhubung'
        }
        showBack={true}
        backTo="/wali"
      />

      <div className="relative z-10 px-4 -mt-8 pb-6 space-y-4">
        {santriList.length > 1 && (
          <div className="bg-white rounded-2xl p-2 shadow-sm border border-gray-100 flex gap-2">
            {santriList.map((s) => (
              <button
                key={s.id_santri}
                type="button"
                onClick={() => setSelectedSantriId(s.id_santri)}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all capitalize ${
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

        {/* Rata-rata Keseluruhan */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-500">Nilai Rata-rata Keseluruhan</p>
            <p className="text-2xl font-bold text-[#0B6E99] mt-0.5">
              {loading ? '...' : rataRata}
            </p>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Predikat: {predikat.label} {predikat.huruf !== '-' ? `(${predikat.huruf})` : ''}
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-[#E3F1FB] text-[#0B6E99] font-bold text-lg flex items-center justify-center">
            {predikat.huruf}
          </div>
        </div>

        {/* Ringkasan Per Kategori (Latihan, UTS, UAS) */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 text-center">
            <span className="text-[11px] text-gray-500 block">Rata-rata Latihan</span>
            <p className="text-lg font-bold text-[#0B6E99] mt-0.5">
              {loading ? '...' : rataLatihan ?? '-'}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 text-center">
            <span className="text-[11px] text-gray-500 block">Rata-rata UTS</span>
            <p className="text-lg font-bold text-blue-700 mt-0.5">
              {loading ? '...' : rataUts ?? '-'}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 text-center">
            <span className="text-[11px] text-gray-500 block">Rata-rata UAS</span>
            <p className="text-lg font-bold text-purple-700 mt-0.5">
              {loading ? '...' : rataUas ?? '-'}
            </p>
          </div>
        </div>

        {/* Daftar Rincian Per Paket Soal */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-3">
          <h2 className="text-sm font-bold text-gray-800 capitalize">
            Rincian Penilaian {santriAktif?.nama_kelas || ''}
          </h2>
          {loading ? (
            <p className="text-xs text-gray-400 text-center py-4">Memuat rincian nilai...</p>
          ) : nilaiAnak.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">
              Belum ada nilai yang diterbitkan oleh Ustadz untuk ananda.
            </p>
          ) : (
            <div className="divide-y divide-gray-100 text-xs">
              {nilaiAnak.map((item) => {
                const badge = labelBadgeKat(item);
                return (
                  <div key={item.id_nilai} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                        <Award size={17} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-800 truncate">
                          {item.judul_ujian || item.mata_pelajaran}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badge.cls}`}>
                            {badge.text}
                          </span>
                          {item.tanggal && (
                            <span className="text-[10px] text-gray-400">{item.tanggal}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-[#0B6E99] shrink-0">
                      {Math.round(Number(item.nilai_akhir))}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <button
          onClick={handleUnduhPdf}
          className="w-full py-3.5 rounded-2xl bg-[#0B6E99] hover:bg-[#084B73] text-white font-semibold text-xs shadow-md flex items-center justify-center gap-2 transition-colors"
        >
          <Download size={16} />
          <span>Unduh Transkrip Nilai (PDF)</span>
        </button>
      </div>
    </MobileLayout>
  );
}