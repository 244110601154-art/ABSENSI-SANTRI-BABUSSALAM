import React, { useState, useEffect } from 'react';
import Alert from '../../components/Alert';
import notify, { errorTone } from '../../lib/notify';
import MobileLayout from '../../components/MobileLayout';
import BottomNav from '../../components/BottomNav';
import HeaderMosque from '../../components/HeaderMosque';
import { Search, Plus, X } from 'lucide-react';

export default function DataSantri() {
  const [santriList, setSantriList] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterKelas, setFilterKelas] = useState('Semua');
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    nama: '',
    tglLahir: '',
    jk: 'Laki-laki',
    alamat: '',
    idKelas: '',
    wali: '',
    hpWali: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Ambil data santri & kelas dari database saat halaman dibuka
  const fetchData = async () => {
    try {
      setLoading(true);
      const [resSantri, resKelas] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/santri`),
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ustadz`),
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/wali`),
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kelas`),
      ]);

      const jsonSantri = await resSantri.json();
      const jsonKelas = await resKelas.json();

      if (jsonSantri.status === 'success') {
        const mappedSantri = jsonSantri.data.map((s) => {
          const inisial = s.nama_santri
            .trim()
            .split(' ')
            .map((n) => n[0])
            .slice(0, 2)
            .join('')
            .toUpperCase();

          return {
            id: s.id_santri,
            inisial,
            nama: s.nama_santri,
            tglLahir: s.tanggal_lahir,
            jk: s.jenis_kelamin === 'l' ? 'Laki-laki' : 'Perempuan',
            alamat: s.alamat,
            kelas: s.nama_kelas || 'Belum ada kelas',
            ustadz: s.nama_ustadz || '-',
            wali: s.nama_wali || '-',
            hpWali: s.hp_wali || '-',
            status: 'Aktif',
          };
        });
        setSantriList(mappedSantri);
      }

      if (jsonKelas.status === 'success') {
        setKelasList(jsonKelas.data);
      }
    } catch (err) {
      console.error('Gagal mengambil data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredSantri = santriList.filter((s) => {
    const matchNama = s.nama.toLowerCase().includes(search.toLowerCase());
    const matchKelas = filterKelas === 'Semua' || s.kelas.toLowerCase() === filterKelas.toLowerCase();
    return matchNama && matchKelas;
  });

  const handleSimpanSantri = async (e) => {
    e.preventDefault();
    if (!form.nama.trim()) return setFormError('Nama lengkap santri wajib diisi.');
    if (!form.tglLahir) return setFormError('Tanggal lahir wajib diisi.');
    if (new Date(form.tglLahir) > new Date()) return setFormError('Tanggal lahir tidak boleh di masa depan.');
    if (!form.idKelas) return setFormError('Pilih kelas terlebih dahulu.');
    if (!/^[0-9-]{9,15}$/.test(form.hpWali.trim())) return setFormError('Format nomor HP wali tidak valid.');

    setSaving(true);
    setFormError('');

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/santri`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama_santri: form.nama.trim(),
          jenis_kelamin: form.jk === 'Laki-laki' ? 'l' : 'p',
          alamat: form.alamat.trim() || '-',
          tanggal_lahir: form.tglLahir,
          id_kelas: Number(form.idKelas),
          nama_wali: form.wali.trim() || 'Wali Santri',
          hp_wali: form.hpWali.trim(),
        }),
      });

      const result = await response.json();

      if (response.ok && result.status === 'success') {
        await fetchData(); // Muat ulang daftar santri terbaru dari database
        setShowModal(false);
        setForm({ nama: '', tglLahir: '', jk: 'Laki-laki', alamat: '', idKelas: '', wali: '', hpWali: '' });
      } else {
        setFormError(result.message || 'Gagal menyimpan data santri.');
      }
    } catch (err) {
      setFormError('Gagal terhubung ke server backend.');
    } finally {
      setSaving(false);
    }
  };

  const statusStyle = {
    Aktif: 'st-chip st-hadir',
    Sakit: 'st-chip st-sakit',
    Izin: 'st-chip st-izin',
    Alpa: 'st-chip st-alpa',
  };

  return (
    <MobileLayout bottomNav={<BottomNav role="admin" />}>
      <HeaderMosque
        title="Data Santri"
        subtitle={`${santriList.length} santri terdaftar · ${kelasList.length} kelas`}
        showBack={true}
        backTo="/admin"
      />

      <div className="relative z-10 px-4 -mt-8 space-y-4">
        <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100 space-y-3">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-3 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ketik nama santri..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:outline-none focus:border-[#0B6E99]"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {['Semua', ...kelasList.map((k) => k.nama_kelas)].map((kls) => (
              <button
                key={kls}
                onClick={() => setFilterKelas(kls)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors capitalize ${
                  filterKelas === kls
                    ? 'bg-[#0B6E99] text-white'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {kls}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100">
          {loading ? (
            <p className="text-center text-xs text-gray-400 py-8">Memuat data santri dari database...</p>
          ) : filteredSantri.length === 0 ? (
            <p className="text-center text-xs text-gray-400 py-8">Data santri tidak ditemukan.</p>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredSantri.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#E3F1FB] text-[#0B6E99] font-bold text-xs flex items-center justify-center">
                      {s.inisial}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-800">{s.nama}</p>
                      <p className="text-[11px] text-gray-500 capitalize">
                        {s.kelas} · Wali: {s.wali}
                      </p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full ${statusStyle[s.status]}`}>
                    {s.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="w-full py-3.5 rounded-2xl bg-[#0B6E99] text-white font-semibold text-xs shadow-md flex items-center justify-center gap-2"
        >
          <Plus size={16} />
          <span>Tambah Santri</span>
        </button>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-[390px] rounded-3xl p-5 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-gray-800">Tambah Santri Baru</h2>
              <button onClick={() => setShowModal(false)} className="p-1 text-gray-400">
                <X size={18} />
              </button>
            </div>

            {formError && (
  <Alert tone={errorTone(formError)}>{formError}</Alert>
)}

            <form onSubmit={handleSimpanSantri} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Nama lengkap</label>
                <input
                  type="text"
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  placeholder="Ketik nama santri"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Tanggal lahir</label>
                <input
                  type="date"
                  value={form.tglLahir}
                  onChange={(e) => setForm({ ...form, tglLahir: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Jenis kelamin</label>
                <div className="grid grid-cols-2 gap-2">
                  {['Laki-laki', 'Perempuan'].map((jk) => (
                    <button
                      type="button"
                      key={jk}
                      onClick={() => setForm({ ...form, jk })}
                      className={`py-2 rounded-xl border font-semibold ${
                        form.jk === jk ? 'bg-[#E3F1FB] border-[#0B6E99] text-[#0B6E99]' : 'bg-gray-50 border-gray-200 text-gray-600'
                      }`}
                    >
                      {jk}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Alamat</label>
                <input
                  type="text"
                  value={form.alamat}
                  onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  placeholder="Contoh: Purbalingga"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Kelas</label>
                <select
                  value={form.idKelas}
                  onChange={(e) => setForm({ ...form, idKelas: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 capitalize"
                >
                  <option value="">Pilih kelas</option>
                  {kelasList.map((k) => (
                    <option key={k.id_kelas} value={k.id_kelas}>
                      {k.nama_kelas} ({k.nama_ustadz || 'Ustadz'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Nama wali</label>
                <input
                  type="text"
                  value={form.wali}
                  onChange={(e) => setForm({ ...form, wali: e.target.value })}
                  placeholder="Ketik nama wali"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Nomor HP wali</label>
                <input
                  type="text"
                  value={form.hpWali}
                  onChange={(e) => setForm({ ...form, hpWali: e.target.value })}
                  placeholder="08xxxxxxxxxx"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-3 rounded-xl bg-gray-100 text-gray-700 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-3 rounded-xl bg-[#0B6E99] disabled:opacity-60 text-white font-semibold"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Santri'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </MobileLayout>
  );
}