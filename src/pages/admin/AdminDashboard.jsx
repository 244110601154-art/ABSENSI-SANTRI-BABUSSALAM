import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import { ChevronRight, Users, BookOpen, CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    total_santri: 0,
    total_kelas: 0,
    total_ustadz: 0,
    kelas_terkumpul: 0,
    izin_sakit: 0,
    alpa: 0,
    status_kelas: [],
    grafik_pekan: [],
  });
  const [loading, setLoading] = useState(true);

  // State Pop-up Ketidakhadiran Hari Ini
  const [showModalKetidakhadiran, setShowModalKetidakhadiran] = useState(false);
  const [filterStatus, setFilterStatus] = useState('semua'); // 'semua' | 'izin_sakit' | 'alpa'
  const [listTidakHadir, setListTidakHadir] = useState([]);
  const [loadingTidakHadir, setLoadingTidakHadir] = useState(false);

  // State Pop-up Daftar Ustadz & Kelas Diampu
  const [showModalUstadz, setShowModalUstadz] = useState(false);
  const [listUstadzKelas, setListUstadzKelas] = useState([]);
  const [kelasTanpaUstadz, setKelasTanpaUstadz] = useState([]);
  const [loadingUstadz, setLoadingUstadz] = useState(false);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/admin/dashboard`);
        const json = await res.json();
        if (json.status === 'success') {
          setStats(json.data);
        }
      } catch (err) {
        console.error('Gagal memuat dashboard admin:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  const bukaPopupKetidakhadiran = async () => {
    setShowModalKetidakhadiran(true);
    setFilterStatus('semua');
    setLoadingTidakHadir(true);

    try {
      const [resAbsensi, resJadwal] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/absensi`),
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal`),
      ]);

      const jsonAbsensi = await resAbsensi.json();
      const jsonJadwal = await resJadwal.json();

      if (jsonAbsensi.status === 'success') {
        const hariIniStr = new Date().toLocaleDateString('sv-SE');
        const daftarJadwal = jsonJadwal.status === 'success' ? jsonJadwal.data : [];
        const dataHariIni = jsonAbsensi.data.filter((item) => {
          const tglItem = item.tanggal
            ? new Date(item.tanggal).toLocaleDateString('sv-SE')
            : '';
          const st = (item.status || '').toLowerCase();
          const tidakHadir = st === 'sakit' || st === 'izin' || st === 'alpa' || st === 'alpha';
          return tglItem === hariIniStr && tidakHadir;
        });

        const formatted = dataHariIni.map((item) => {
          const jadwalCocok = daftarJadwal.find(
            (j) =>
              Number(j.id_kelas) === Number(item.id_kelas) ||
              (j.nama_kelas &&
                item.nama_kelas &&
                j.nama_kelas.toLowerCase() === item.nama_kelas.toLowerCase())
          );

          const rawJam = item.jam_mulai || jadwalCocok?.jam_mulai;
          const jamMulai = rawJam
            ? String(rawJam).slice(0, 5).replace(':', '.')
            : '16.00';

          const rawUstadz = item.nama_ustadz || jadwalCocok?.nama_ustadz;
          const namaUstadz = rawUstadz
            ? rawUstadz.toLowerCase().startsWith('ust')
              ? rawUstadz
              : `Ust. ${rawUstadz}`
            : 'Ust. Pengajar';

          return {
            ...item,
            jamTampil: jamMulai,
            ustadzTampil: namaUstadz,
          };
        });

        setListTidakHadir(formatted);
      }
    } catch (err) {
      console.error('Gagal memuat detail ketidakhadiran:', err);
    } finally {
      setLoadingTidakHadir(false);
    }
  };

  const bukaPopupUstadz = async () => {
    setShowModalUstadz(true);
    setLoadingUstadz(true);

    try {
      const [resUstadz, resKelas] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ustadz`),
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kelas`),
      ]);

      const jsonUstadz = await resUstadz.json();
      const jsonKelas = await resKelas.json();

      if (jsonUstadz.status === 'success') {
        const daftarKelas = jsonKelas.status === 'success' ? jsonKelas.data : [];

        const gabungan = jsonUstadz.data.map((u) => {
          const kelasDiampu = daftarKelas.filter(
            (k) => Number(k.id_ustadz) === Number(u.id_ustadz)
          );
          return {
            ...u,
            kelasDiampu,
          };
        });

        setListUstadzKelas(gabungan);
        setKelasTanpaUstadz(daftarKelas.filter((k) => !k.id_ustadz));
      }
    } catch (err) {
      console.error('Gagal memuat daftar ustadz & kelas:', err);
    } finally {
      setLoadingUstadz(false);
    }
  };

  const countSemua = listTidakHadir.length;
  const countIzinSakit = listTidakHadir.filter((i) => {
    const st = (i.status || '').toLowerCase();
    return st === 'izin' || st === 'sakit';
  }).length;
  const countAlpa = listTidakHadir.filter((i) =>
    ['alpa', 'alpha'].includes((i.status || '').toLowerCase())
  ).length;

  const filteredList = listTidakHadir.filter((item) => {
    const st = (item.status || '').toLowerCase();
    if (filterStatus === 'izin_sakit') return st === 'izin' || st === 'sakit';
    if (filterStatus === 'alpa') return st === 'alpa' || st === 'alpha';
    return true;
  });

  const tanggalHeader = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const getInisial = (nama = '') =>
    nama
      .replace(/^ust(adz|adzah)?\.?\s+/i, '')
      .trim()
      .split(/\s+/)
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'US';

  const getBadgeStyle = (status = '') => {
    const st = status.toLowerCase();
    if (st === 'sakit') return 'st-chip st-sakit';
    if (st === 'izin') return 'st-chip st-izin';
    return 'st-chip st-alpa';
  };

  return (
    <MobileLayout bottomNav={<BottomNav role="admin" />}>
      <HeaderMosque
        title="Dashboard Admin"
        subtitle={`${stats.total_kelas} kelas · ${stats.total_ustadz} ustadz · Data Real-Time`}
        showBack={false}
      />

      <div className="relative z-10 px-4 -mt-8 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div
            onClick={() => navigate('/admin/santri')}
            className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 cursor-pointer active:scale-[0.99]"
          >
            <div className="flex items-center justify-between text-gray-400 mb-1">
              <span className="text-[11px] font-medium">Total Santri Aktif</span>
              <Users size={15} className="text-[#0B6E99]" />
            </div>
            <p className="text-2xl font-bold text-gray-800">
              {loading ? '...' : stats.total_santri}
            </p>
          </div>

          {/* Card Total Kelas & Ustadz -> Membuka Modal Pop-up */}
          <div
            onClick={bukaPopupUstadz}
            className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 cursor-pointer active:scale-[0.99] hover:border-emerald-100 transition-colors"
          >
            <div className="flex items-center justify-between text-gray-400 mb-1">
              <span className="text-[11px] font-medium">Total Kelas &amp; Ustadz</span>
              <BookOpen size={15} className="text-[#0B6E99]" />
            </div>
            <div className="flex items-center justify-between mt-1.5 gap-1">
              <p className="text-sm font-bold text-gray-800">
                {loading ? '...' : `${stats.total_kelas} Kelas · ${stats.total_ustadz} Ustadz`}
              </p>
              <ChevronRight
                size={15}
                className={`text-gray-400 shrink-0 transition-transform duration-200 ${
                  showModalUstadz ? 'rotate-180 text-gray-600' : ''
                }`}
              />
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
            <div className="flex items-center justify-between text-gray-400 mb-1">
              <span className="text-[11px] font-medium">Absensi Hari Ini</span>
              <CheckCircle2 size={15} className="text-emerald-600" />
            </div>
            <p className="text-base font-bold text-gray-800 mt-1">
              {stats.kelas_terkumpul}/{stats.jadwal_hari_ini ?? stats.total_kelas} Kelas
            </p>
          </div>

          {/* Card Ketidakhadiran -> Membuka Modal Pop-up */}
          <div
            onClick={bukaPopupKetidakhadiran}
            className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 cursor-pointer active:scale-[0.99] hover:border-red-100 transition-colors"
          >
            <div className="flex items-center justify-between text-gray-400 mb-1">
              <span className="text-[11px] font-medium">Ketidakhadiran</span>
              <AlertCircle size={15} className="text-red-500" />
            </div>
            <div className="flex items-center justify-between mt-1.5 gap-1">
              <p className="text-xs font-bold text-gray-800">
                <span className="text-[#A98A3A]">{stats.izin_sakit} Izin/Skt</span> ·{' '}
                <span className="text-[#B8656B]">{stats.alpa} Alpa</span>
              </p>
              <ChevronRight
                size={15}
                className={`text-gray-400 shrink-0 transition-transform duration-200 ${
                  showModalKetidakhadiran ? 'rotate-180 text-gray-600' : ''
                }`}
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
          <h2 className="text-sm font-bold text-gray-800 mb-3">Status Absensi Kelas Hari Ini</h2>
          <div className="space-y-3">
            {stats.status_kelas.length === 0 ? (
              <p className="text-xs text-gray-400">Tidak ada jadwal kelas hari ini.</p>
            ) : (
              stats.status_kelas.map((item) => (
                <div
                  key={item.id_kelas}
                  className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-none"
                >
                  <div>
                    <p className="text-xs font-bold text-gray-800 capitalize">
                      Kelas {item.nama_kelas}
                    </p>
                    <p className="text-[11px] text-gray-500">{item.info}</p>
                  </div>
                  <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full ${item.badge}`}>
                    {item.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
          <h2 className="text-sm font-bold text-gray-800 mb-4">Grafik Kehadiran 6 Hari Terakhir</h2>
          <div className="grid grid-cols-6 gap-2 items-end h-28 pt-4">
            {stats.grafik_pekan.map((g, idx) => (
              <div key={idx} className="flex flex-col items-center gap-1.5">
                <span className="text-[10px] font-bold text-gray-600">{g.persen}%</span>
                <div className="w-full bg-gray-100 rounded-t-lg h-16 flex items-end overflow-hidden">
                  <div
                    className="w-full bg-[#0B6E99] rounded-t-lg transition-all"
                    style={{ height: `${g.persen}%` }}
                  />
                </div>
                <span className="text-[11px] font-medium text-gray-500">{g.hari}</span>
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={() => navigate('/profil')}
          className="w-full bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between text-left"
        >
          <div>
            <p className="text-xs font-bold text-gray-800">Kelola Profil &amp; Struktur TPQ</p>
            <p className="text-[11px] text-gray-500">Lihat visi misi, struktur organisasi &amp; filosofi logo</p>
          </div>
          <ChevronRight size={18} className="text-gray-400" />
        </button>
      </div>

      {/* Modal Tengah Daftar Ustadz & Kelas Diampu (1 Tampilan Langsung) */}
      {showModalUstadz && (
        <div
          onClick={() => setShowModalUstadz(false)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[390px] bg-white rounded-3xl p-5 shadow-xl max-h-[82vh] flex flex-col"
          >
            {/* Header Pop-up */}
            <div className="flex items-start justify-between pb-3 border-b border-gray-100 shrink-0">
              <div>
                <h3 className="text-base font-bold text-gray-800">Daftar Ustadz &amp; Kelas</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {stats.total_ustadz} Pengajar · {stats.total_kelas} Kelas Aktif
                </p>
              </div>
              <button
                onClick={() => setShowModalUstadz(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            {/* Daftar Ustadz & Kelas */}
            <div className="overflow-y-auto divide-y divide-gray-100 mt-1 pr-0.5">
              {loadingUstadz ? (
                <p className="text-xs text-gray-400 text-center py-8">Memuat daftar ustadz...</p>
              ) : listUstadzKelas.length === 0 && kelasTanpaUstadz.length === 0 ? (
                <div className="py-10 flex flex-col items-center justify-center text-center">
                  <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2">
                    <BookOpen size={20} />
                  </div>
                  <p className="text-xs font-medium text-gray-600">Tidak ada data ustadz</p>
                </div>
              ) : (
                <>
                  {listUstadzKelas.map((ust, idx) => {
                    const namaKelasTampil =
                      ust.kelasDiampu.length > 0
                        ? ust.kelasDiampu.map((k) => k.nama_kelas).join(', ')
                        : 'Belum ada kelas';

                    return (
                      <div
                        key={ust.id_ustadz || idx}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-emerald-100/80 text-[#084B73] font-bold text-xs flex items-center justify-center shrink-0">
                            {getInisial(ust.nama_ustadz)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-gray-800 truncate">
                              {ust.nama_ustadz}
                            </p>
                            <p className="text-[11px] text-gray-500 truncate mt-0.5">
                              {ust.no_hp || 'No. HP belum tercatat'}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`text-[11px] font-semibold px-3 py-1 rounded-full capitalize shrink-0 ${
                            ust.kelasDiampu.length > 0
                              ? 'bg-emerald-50 text-[#095C82]'
                              : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {namaKelasTampil}
                        </span>
                      </div>
                    );
                  })}

                  {/* Kelas yang belum memiliki Ustadz pengampu */}
                  {kelasTanpaUstadz.map((kls) => (
                    <div
                      key={`kls-${kls.id_kelas}`}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 font-bold text-xs flex items-center justify-center shrink-0">
                          ?
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-800 truncate">
                            Belum Ada Ustadz
                          </p>
                          <p className="text-[11px] text-gray-400 truncate mt-0.5">
                            Pengajar belum ditentukan
                          </p>
                        </div>
                      </div>

                      <span className="text-[11px] font-semibold px-3 py-1 rounded-full capitalize shrink-0 bg-amber-50 text-amber-700">
                        {kls.nama_kelas}
                      </span>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Tengah Ketidakhadiran Hari Ini */}
      {showModalKetidakhadiran && (
        <div
          onClick={() => setShowModalKetidakhadiran(false)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[390px] bg-white rounded-3xl p-5 shadow-xl max-h-[82vh] flex flex-col"
          >
            {/* Header Pop-up */}
            <div className="flex items-start justify-between mb-3 shrink-0">
              <div>
                <h3 className="text-base font-bold text-gray-800">Ketidakhadiran Hari Ini</h3>
                <p className="text-xs text-gray-500 mt-0.5">{tanggalHeader}</p>
              </div>
              <button
                onClick={() => setShowModalKetidakhadiran(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            {/* Filter Tab Pills */}
            <div className="flex items-center gap-2 pb-3.5 border-b border-gray-100 shrink-0 overflow-x-auto">
              <button
                onClick={() => setFilterStatus('semua')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                  filterStatus === 'semua'
                    ? 'bg-[#095C82] text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                Semua ({countSemua})
              </button>
              <button
                onClick={() => setFilterStatus('izin_sakit')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                  filterStatus === 'izin_sakit'
                    ? 'bg-[#095C82] text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                Izin/Sakit ({countIzinSakit})
              </button>
              <button
                onClick={() => setFilterStatus('alpa')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                  filterStatus === 'alpa'
                    ? 'bg-[#095C82] text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                Alpa ({countAlpa})
              </button>
            </div>

            {/* Daftar Santri Tidak Hadir */}
            <div className="overflow-y-auto divide-y divide-gray-100 mt-1 pr-0.5">
              {loadingTidakHadir ? (
                <p className="text-xs text-gray-400 text-center py-8">Memuat data ketidakhadiran...</p>
              ) : filteredList.length === 0 ? (
                <div className="py-10 flex flex-col items-center justify-center text-center">
                  <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2">
                    <CheckCircle2 size={20} />
                  </div>
                  <p className="text-xs font-medium text-gray-600">Tidak ada ketidakhadiran</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Belum ada santri pada kategori ini hari ini.
                  </p>
                </div>
              ) : (
                filteredList.map((santri, idx) => (
                  <div
                    key={santri.id_absensi || idx}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-emerald-100/80 text-[#084B73] font-bold text-xs flex items-center justify-center shrink-0">
                        {getInisial(santri.nama_santri)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-800 truncate">
                          {santri.nama_santri}
                        </p>
                        <p className="text-[11px] text-gray-500 truncate mt-0.5 capitalize">
                          {santri.nama_kelas || 'Kelas'} · {santri.jamTampil} · {santri.ustadzTampil}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-[11px] font-semibold px-3 py-1 rounded-full capitalize shrink-0 ${getBadgeStyle(
                        santri.status
                      )}`}
                    >
                      {(santri.status || '').toLowerCase() === 'alpha' ? 'Alpa' : santri.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </MobileLayout>
  );
}