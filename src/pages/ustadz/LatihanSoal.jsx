import React, { useState, useEffect } from "react";
import Alert from '../../components/Alert';
import notify, { errorTone } from '../../lib/notify';
import MobileLayout from "../../components/MobileLayout";
import BottomNav from "../../components/BottomNav";
import HeaderMosque from "../../components/HeaderMosque";
import {
  X,
  FileText,
  Upload,
  Trash2,
  BookOpen,
  MoreVertical,
  Pencil,
} from "lucide-react";

export default function LatihanSoal() {
  const [kategori, setKategori] = useState("Semua");
  const [filterKelas, setFilterKelas] = useState("Semua");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);

  const [soalList, setSoalList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [hapusTarget, setHapusTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [daftarKelasUstadz, setDaftarKelasUstadz] = useState([]);

  const [form, setForm] = useState({
    id_kelas: "",
    judul: "",
    kategori: "Latihan",
    jenis: "Pilihan Ganda",
    catatan: "",
  });
  const [filePdfData, setFilePdfData] = useState(null);
  const [namaPdf, setNamaPdf] = useState("");
  const [error, setError] = useState("");

  // Tutup menu titik tiga saat klik di luar
  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, []);

  const parseInfoEvaluasi = (rawPertanyaan = "") => {
    const match = String(rawPertanyaan).match(/^\[(.*?)\]\s*(.*)$/s);
    if (match) {
      return {
        jenis: match[1] || "Pilihan Ganda",
        catatan: match[2] || "",
      };
    }
    return {
      jenis: "Pilihan Ganda",
      catatan: String(rawPertanyaan || ""),
    };
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
      const idUstadz = storedUser.id_ustadz || storedUser.id || "";
      const namaUstadz = storedUser.nama_ustadz || storedUser.nama || "";

      const isUstadzSaya = (idUst, namaUst) => {
        if (idUstadz && idUst) {
          return Number(idUst) === Number(idUstadz);
        }
        return (
          String(namaUst || "").trim().toLowerCase() ===
          String(namaUstadz).trim().toLowerCase()
        );
      };

      const urlUjian = idUstadz
        ? `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ujian?id_ustadz=${idUstadz}`
        : `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ujian`;

      const [resKelas, resJadwal, resUjian] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/kelas`),
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/jadwal`),
        fetch(urlUjian),
      ]);

      const jsonKelas = await resKelas.json();
      const jsonJadwal = await resJadwal.json();
      const jsonUjian = await resUjian.json();

      const kelasMap = new Map();
      const semuaKelas = jsonKelas.status === "success" ? jsonKelas.data : [];
      const semuaJadwal = jsonJadwal.status === "success" ? jsonJadwal.data : [];

      semuaKelas.forEach((k) => {
        if (isUstadzSaya(k.id_ustadz, k.nama_ustadz)) {
          kelasMap.set(Number(k.id_kelas), {
            id_kelas: Number(k.id_kelas),
            nama_kelas: k.nama_kelas,
          });
        }
      });

      semuaJadwal.forEach((j) => {
        if (isUstadzSaya(j.id_ustadz, j.nama_ustadz) && j.id_kelas) {
          kelasMap.set(Number(j.id_kelas), {
            id_kelas: Number(j.id_kelas),
            nama_kelas: j.nama_kelas,
          });
        }
      });

      const listKelas = Array.from(kelasMap.values());
      setDaftarKelasUstadz(listKelas);

      if (jsonUjian.status === "success") {
        const mapped = jsonUjian.data.map((u) => {
          const katLabel =
            u.jenis_ujian === "uts"
              ? "UTS"
              : u.jenis_ujian === "uas"
              ? "UAS"
              : "Latihan";
          const statusLabel =
            u.status === "aktif"
              ? "Terunggah"
              : u.status === "selesai"
              ? "Selesai"
              : "Draft";
          const namaKelasTujuan =
            u.nama_kelas ||
            listKelas.find((k) => k.id_kelas === Number(u.id_kelas))?.nama_kelas ||
            "Kelas Binaan";

          const parsed = parseInfoEvaluasi(u.pertanyaan || "");

          return {
            id: u.id_ujian,
            id_kelas: u.id_kelas ? String(u.id_kelas) : "",
            judul: u.judul_ujian,
            kategori: katLabel,
            jenis: parsed.jenis,
            catatan: parsed.catatan,
            namaKelas: namaKelasTujuan,
            status: statusLabel,
            hasPdf: Boolean(u.file_pdf),
            pdfUrl: u.file_pdf || null,
            pdfName: u.nama_pdf || `${u.judul_ujian}.pdf`,
          };
        });
        setSoalList(mapped);
      }
    } catch (err) {
      console.error("Gagal memuat bank soal:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filtered = soalList.filter((s) => {
    const cocokKat = kategori === "Semua" || s.kategori === kategori;
    const cocokKelas = filterKelas === "Semua" || s.id_kelas === filterKelas;
    return cocokKat && cocokKelas;
  });

  const handlePilihPdf = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      setError("Hanya boleh mengunggah berkas berformat PDF.");
      e.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Ukuran berkas PDF maksimal 10 MB.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setError("");
      setFilePdfData(reader.result);
      setNamaPdf(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleHapusPdf = () => {
    setFilePdfData(null);
    setNamaPdf("");
  };

  // Buka modal mode Tambah Baru
  const handleBukaModalTambah = () => {
    setError("");
    setEditingId(null);
    setForm({
      id_kelas: daftarKelasUstadz.length === 1 ? String(daftarKelasUstadz[0].id_kelas) : "",
      judul: "",
      kategori: "Latihan",
      jenis: "Pilihan Ganda",
      catatan: "",
    });
    setFilePdfData(null);
    setNamaPdf("");
    setShowModal(true);
  };

  // Buka modal mode Edit (dipicu dari klik 2x kartu atau menu titik tiga)
  const handleBukaModalEdit = (soal) => {
    setOpenMenuId(null);
    setError("");
    setEditingId(soal.id);
    setForm({
      id_kelas: soal.id_kelas || "",
      judul: soal.judul || "",
      kategori: soal.kategori || "Latihan",
      jenis: soal.jenis || "Pilihan Ganda",
      catatan: soal.catatan || "",
    });
    setFilePdfData(null); // kosongkan kecuali user mengganti PDF baru
    setNamaPdf(soal.hasPdf ? soal.pdfName : "");
    setShowModal(true);
  };

  const handleSimpanSoal = async (e) => {
    e.preventDefault();
    if (!form.id_kelas) {
      setError("Pilih kelas tujuan terlebih dahulu.");
      return;
    }
    if (!form.judul.trim()) {
      setError("Judul berkas soal wajib diisi.");
      return;
    }
    // Wajib pilih PDF hanya saat unggah baru (atau jika PDF lama dihapus saat edit)
    if (!editingId && !filePdfData) {
      setError("Berkas soal (PDF) wajib dipilih sebelum diunggah.");
      return;
    }
    if (editingId && !namaPdf && !filePdfData) {
      setError("Berkas soal (PDF) wajib dilampirkan.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
      const idUstadz = storedUser.id_ustadz || storedUser.id || null;

      const pertanyaanFormatted = form.catatan.trim()
        ? `[${form.jenis}] ${form.catatan.trim()}`
        : `[${form.jenis}]`;

      const url = editingId
        ? `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ujian/${editingId}`
        : `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ujian`;

      const res = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_kelas: Number(form.id_kelas),
          id_ustadz: idUstadz,
          judul_ujian: form.judul.trim(),
          jenis_ujian: form.kategori.toLowerCase(),
          jumlah_butir: 1,
          pertanyaan: pertanyaanFormatted,
          file_pdf: filePdfData,
          nama_pdf: namaPdf,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        await fetchData();
        setEditingId(null);
        setForm({
          id_kelas: "",
          judul: "",
          kategori: "Latihan",
          jenis: "Pilihan Ganda",
          catatan: "",
        });
        handleHapusPdf();
        setShowModal(false);
      } else {
        setError(json.message || "Gagal menyimpan berkas soal ke database.");
      }
    } catch (err) {
      setError("Gagal terhubung ke server backend.");
    } finally {
      setSubmitting(false);
    }
  };

  const konfirmasiHapusSoal = async () => {
    if (!hapusTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ujian/${hapusTarget.id}`,
        {
          method: "DELETE",
        }
      );
      const json = await res.json();
      if (json.status === "success") {
        setSoalList((prev) =>
          prev.filter((item) => item.id !== hapusTarget.id)
        );
        setHapusTarget(null);
      } else {
        notify.error(json.message || "Gagal menghapus berkas soal.");
      }
    } catch (err) {
      notify.error("Gagal terhubung ke server backend.");
    } finally {
      setDeleting(false);
    }
  };

  const subtitleHeader =
    daftarKelasUstadz.length > 0
      ? `Unggah berkas soal · ${daftarKelasUstadz.length} kelas binaan`
      : "Unggah & kelola berkas soal kelas";

  return (
    <MobileLayout bottomNav={<BottomNav role="ustadz" />}>
      <HeaderMosque
        title="Bank Soal & Ujian"
        subtitle={subtitleHeader}
        showBack={true}
        backTo="/ustadz"
      />

      <div className="relative z-10 px-4 -mt-8 pb-6 space-y-3.5">
        {/* Filter Kategori */}
        <div className="flex gap-1.5 bg-white p-2 rounded-2xl shadow-sm border border-gray-100">
          {["Semua", "Latihan", "UTS", "UAS"].map((kat) => (
            <button
              key={kat}
              onClick={() => setKategori(kat)}
              className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                kategori === kat ? "bg-[#0B6E99] text-white" : "text-gray-600"
              }`}
            >
              {kat}
            </button>
          ))}
        </div>

        {/* Filter Kelas (muncul jika ustadz mengampu lebih dari 1 kelas) */}
        {daftarKelasUstadz.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setFilterKelas("Semua")}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-colors ${
                filterKelas === "Semua"
                  ? "bg-[#E3F1FB] border-[#0B6E99] text-[#0B6E99]"
                  : "bg-white border-gray-200 text-gray-600"
              }`}
            >
              Semua Kelas
            </button>
            {daftarKelasUstadz.map((k) => (
              <button
                type="button"
                key={k.id_kelas}
                onClick={() => setFilterKelas(String(k.id_kelas))}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold capitalize whitespace-nowrap border transition-colors ${
                  filterKelas === String(k.id_kelas)
                    ? "bg-[#E3F1FB] border-[#0B6E99] text-[#0B6E99]"
                    : "bg-white border-gray-200 text-gray-600"
                }`}
              >
                {k.nama_kelas}
              </button>
            ))}
          </div>
        )}

        {/* Daftar Berkas Soal Terunggah (Klik 2x kartu atau ikon titik 3 untuk Edit) */}
        <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 divide-y divide-gray-100">
          {loading ? (
            <p className="text-center text-xs text-gray-400 py-8">
              Memuat daftar berkas soal...
            </p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-xs text-gray-400 py-8">
              Belum ada berkas soal yang diunggah pada filter ini.
            </p>
          ) : (
            filtered.map((s) => (
              <div
                key={s.id}
                onDoubleClick={() => handleBukaModalEdit(s)}
                title="Klik 2 kali atau tekan ikon titik tiga untuk mengedit"
                className="py-3.5 first:pt-1.5 last:pb-1.5 flex items-center justify-between gap-2.5 select-none cursor-pointer hover:bg-gray-50/70 rounded-xl px-1.5 -mx-1.5 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-800 truncate">
                    {s.judul}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-gray-600">
                      {s.kategori}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-[#0B6E99] font-semibold capitalize">
                      <BookOpen size={11} />
                      Kelas {s.namaKelas}
                    </span>
                  </p>
                  {s.hasPdf && (
                    <a
                      href={s.pdfUrl}
                      download={s.pdfName}
                      onClick={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => e.stopPropagation()}
                      className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-50 hover:bg-emerald-50 border border-gray-200/80 text-gray-700 text-[10px] font-medium max-w-full transition-colors"
                    >
                      <FileText size={11} className="text-[#0B6E99] shrink-0" />
                      <span className="truncate max-w-[175px]">
                        {s.pdfName}
                      </span>
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 relative">
                  <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                    {s.status}
                  </span>

                  {/* Ikon Titik Tiga (Opsi Edit & Hapus) */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuId(openMenuId === s.id ? null : s.id);
                    }}
                    title="Opsi berkas soal"
                    className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                  >
                    <MoreVertical size={16} />
                  </button>

                  {openMenuId === s.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-8 z-30 w-36 bg-white rounded-2xl shadow-lg border border-gray-100 py-1.5 text-xs overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => handleBukaModalEdit(s)}
                        className="w-full px-3.5 py-2 text-left text-gray-700 hover:bg-emerald-50 hover:text-[#0B6E99] font-semibold flex items-center gap-2 transition-colors"
                      >
                        <Pencil size={13} />
                        <span>Edit Soal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          setHapusTarget({ id: s.id, judul: s.judul });
                        }}
                        className="w-full px-3.5 py-2 text-left text-red-600 hover:bg-red-50 font-semibold flex items-center gap-2 transition-colors"
                      >
                        <Trash2 size={13} />
                        <span>Hapus Soal</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {!loading && filtered.length > 0 && (
            <p className="text-[10px] text-gray-400 pt-2.5 text-center">
              Klik 2 kali pada kartu atau tekan ikon <span className="font-semibold text-gray-600">⋮</span> untuk mengedit berkas soal.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleBukaModalTambah}
          className="w-full py-3.5 rounded-2xl bg-[#0B6E99] hover:bg-[#084B73] text-white font-semibold text-xs shadow-md flex items-center justify-center gap-2 transition-colors"
        >
          <Upload size={15} />
          <span>Unggah Berkas Soal</span>
        </button>
      </div>

      {/* Modal Unggah / Edit Berkas Soal */}
      {showModal && (
        <div
          onClick={() => setShowModal(false)}
          className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-[390px] rounded-3xl p-5 max-h-[88vh] overflow-y-auto text-xs space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-gray-800">
                  {editingId ? "Edit Berkas Soal" : "Unggah Berkas Soal"}
                </h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {editingId
                    ? "Perbarui judul, kategori, atau ganti dokumen PDF"
                    : "Pilih kelas tujuan dan lampirkan dokumen soal (PDF)"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 text-gray-400"
              >
                <X size={18} />
              </button>
            </div>

            {error && (
  <Alert tone={errorTone(error)}>{error}</Alert>
)}

            <form onSubmit={handleSimpanSoal} className="space-y-3">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Pilih Kelas Tujuan
                </label>
                {daftarKelasUstadz.length === 0 ? (
                  <div className="alert-card alert-warning">
                    Anda belum memiliki kelas yang terdaftar pada jadwal mengajar.
                  </div>
                ) : (
                  <select
                    value={form.id_kelas}
                    onChange={(e) =>
                      setForm({ ...form, id_kelas: e.target.value })
                    }
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 capitalize font-semibold focus:outline-none focus:border-[#0B6E99] ${
                      form.id_kelas ? "text-gray-800" : "text-gray-400"
                    }`}
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {daftarKelasUstadz.map((k) => (
                      <option
                        key={k.id_kelas}
                        value={k.id_kelas}
                        className="text-gray-800"
                      >
                        Kelas {k.nama_kelas}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Judul Berkas Soal
                </label>
                <input
                  type="text"
                  value={form.judul}
                  onChange={(e) => setForm({ ...form, judul: e.target.value })}
                  placeholder="Contoh: Latihan Hukum Ghunnah & Idgham"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-[#0B6E99]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={form.kategori}
                    onChange={(e) =>
                      setForm({ ...form, kategori: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-gray-50 border border-gray-200 font-medium text-gray-800"
                  >
                    <option value="Latihan">Latihan</option>
                    <option value="UTS">UTS</option>
                    <option value="UAS">UAS</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Bentuk Evaluasi
                  </label>
                  <select
                    value={form.jenis}
                    onChange={(e) =>
                      setForm({ ...form, jenis: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-gray-50 border border-gray-200 font-medium text-gray-800"
                  >
                    <option value="Pilihan Ganda">Tertulis / PG</option>
                    <option value="Praktik Baca">Praktik Baca</option>
                    <option value="Hafalan">Setoran Hafalan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Berkas Soal (PDF · Maks. 10 MB)
                </label>
                <div className="space-y-2">
                  <label className="w-full flex items-center justify-center gap-2 px-3.5 py-3 rounded-xl bg-[#E3F1FB] hover:bg-emerald-100/70 border border-dashed border-[#0B6E99] text-[#0B6E99] font-semibold cursor-pointer transition-colors">
                    <Upload size={15} />
                    <span>
                      {namaPdf
                        ? "Ganti Berkas PDF"
                        : "Pilih Berkas PDF dari Perangkat"}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={handlePilihPdf}
                      className="hidden"
                    />
                  </label>

                  {namaPdf && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-gray-700">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <FileText size={14} className="text-[#0B6E99] shrink-0" />
                        <span className="truncate text-[11px] font-medium">
                          {namaPdf}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleHapusPdf}
                        className="text-red-600 font-semibold text-[11px] shrink-0"
                      >
                        Hapus
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Catatan / Instruksi Singkat{" "}
                  <span className="text-gray-400 font-normal">(Opsional)</span>
                </label>
                <textarea
                  rows={2}
                  value={form.catatan}
                  onChange={(e) =>
                    setForm({ ...form, catatan: e.target.value })
                  }
                  placeholder="Contoh: Dikerjakan di buku tulis saat pertemuan hari Kamis..."
                  className="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-[#0B6E99]"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting || daftarKelasUstadz.length === 0}
                  className="flex-1 py-3 rounded-xl bg-[#0B6E99] hover:bg-[#084B73] text-white font-semibold disabled:opacity-50 transition-colors"
                >
                  {submitting
                    ? "Menyimpan..."
                    : editingId
                    ? "Simpan Perubahan"
                    : "Unggah & Simpan Soal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Berkas Soal */}
      {hapusTarget && (
        <div
          onClick={() => !deleting && setHapusTarget(null)}
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-[320px] rounded-3xl p-5 text-center space-y-4 shadow-xl"
          >
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <Trash2 size={22} />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-gray-800">
                Hapus Berkas Soal?
              </h3>
              <p className="text-xs text-gray-500">
                Berkas{" "}
                <span className="font-semibold text-gray-700">
                  &ldquo;{hapusTarget.judul}&rdquo;
                </span>{" "}
                akan dihapus dari daftar bank soal.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setHapusTarget(null)}
                className="py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-semibold hover:bg-gray-200 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={konfirmasiHapusSoal}
                className="py-2.5 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors disabled:opacity-60"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </MobileLayout>
  );
}