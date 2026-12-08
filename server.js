import express from 'express';
import mysql from 'mysql2/promise';
import cors from 'cors';
import bcrypt from 'bcryptjs';

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

const useSsl =
  String(process.env.DB_SSL || '').toLowerCase() === 'true' ||
  Boolean(process.env.DB_HOST && process.env.DB_HOST !== 'localhost' && process.env.DB_HOST !== '127.0.0.1');

// Koneksi database: otomatis pakai ENV jika tersedia, atau fallback ke MySQL XAMPP lokal
const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME || 'rumah_quran_babussalam',
  dateStrings: true,
  waitForConnections: true,
  connectionLimit: 10,
  ...(useSsl
    ? {
        ssl: {
          minVersion: 'TLSv1.2',
          rejectUnauthorized: true,
        },
      }
    : {}),
});

// Helper format tanggal & bulan lokal (WIB / sesuai zona waktu server, bukan UTC)
function formatLocalDate(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatLocalMonth(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

// Migrasi otomatis ringan (hanya dijalankan saat pengembangan lokal agar cold start Vercel cepat)
if (!process.env.VERCEL) {
  (async () => {
    try {
      const [cols] = await db.query("SHOW COLUMNS FROM absensi LIKE 'id_jadwal'");
      if (cols.length === 0) {
        await db.query('ALTER TABLE absensi ADD COLUMN id_jadwal INT NULL AFTER id_santri');
        console.log('Kolom id_jadwal berhasil ditambahkan ke tabel absensi.');
      }

      const [kabarCols] = await db.query('SHOW COLUMNS FROM kabar');
      const colNames = kabarCols.map((c) => c.Field);
      if (!colNames.includes('id_kelas')) {
        await db.query('ALTER TABLE kabar ADD COLUMN id_kelas INT NULL AFTER status');
      }
      if (!colNames.includes('id_jadwal')) {
        await db.query('ALTER TABLE kabar ADD COLUMN id_jadwal INT NULL AFTER id_kelas');
        console.log('Kolom id_jadwal berhasil ditambahkan ke tabel kabar.');
      }
      if (!colNames.includes('id_santri')) {
        await db.query('ALTER TABLE kabar ADD COLUMN id_santri INT NULL AFTER id_jadwal');
      }
      if (!colNames.includes('nama_ustadz')) {
        await db.query('ALTER TABLE kabar ADD COLUMN nama_ustadz VARCHAR(100) NULL AFTER id_santri');
      }

      const [nilaiCols] = await db.query('SHOW COLUMNS FROM nilai');
      const nilaiColNames = nilaiCols.map((c) => c.Field);
      if (!nilaiColNames.includes('id_ujian')) {
        await db.query('ALTER TABLE nilai ADD COLUMN id_ujian INT NULL AFTER id_santri');
      }
      if (!nilaiColNames.includes('kategori')) {
        await db.query('ALTER TABLE nilai ADD COLUMN kategori VARCHAR(20) NULL AFTER mata_pelajaran');
      }
    } catch (err) {
      console.error('Info migrasi kolom:', err.message);
    }
  })();
}

// 1. ENDPOINT LOGIN (Wali Santri, Ustadz, Admin)
app.post('/api/login', async (req, res) => {
  const { role, username, password } = req.body;

  if (!role || !username || !password) {
    return res.status(400).json({ status: 'error', message: 'Semua kolom wajib diisi.' });
  }

  try {
    if (role === 'wali') {
      const [rows] = await db.query(
        'SELECT id_wali AS id, nama_wali AS nama, no_hp, email FROM wali_murid WHERE no_hp = ? AND password = ?',
        [username, password]
      );
      if (rows.length > 0) {
        return res.json({ status: 'success', user: { ...rows[0], role: 'wali' } });
      }
    } else if (role === 'ustadz') {
      const [rows] = await db.query(
        'SELECT id_ustadz AS id, nama_ustadz AS nama, no_hp, email FROM ustadz WHERE no_hp = ? AND password = ?',
        [username, password]
      );
      if (rows.length > 0) {
        return res.json({ status: 'success', user: { ...rows[0], role: 'ustadz' } });
      }
    } else if (role === 'admin') {
      const [rows] = await db.query(
        "SELECT id_user AS id, nama_lengkap AS nama, username, password FROM users WHERE username = ? AND role = 'admin' AND status = 'aktif'",
        [username]
      );
      if (rows.length > 0) {
        const user = rows[0];
        const isMatch = (await bcrypt.compare(password, user.password)) || password === user.password;
        if (isMatch) {
          delete user.password;
          return res.json({ status: 'success', user: { ...user, role: 'admin' } });
        }
      }
    }

    return res.status(401).json({
      status: 'error',
      message: 'Akun tidak ditemukan atau tidak sesuai dengan peran yang dipilih.',
    });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// 2. ENDPOINT AMBIL DATA KELAS (GET)
app.get('/api/kelas', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT k.*, u.nama_ustadz 
      FROM kelas k
      LEFT JOIN ustadz u ON k.id_ustadz = u.id_ustadz
    `);
    res.json({ status: 'success', data: rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 3. ENDPOINT AMBIL DATA SANTRI (GET)
app.get('/api/santri', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT s.*, w.nama_wali, w.no_hp AS hp_wali, k.nama_kelas, u.nama_ustadz 
      FROM santri s
      LEFT JOIN wali_murid w ON s.id_wali = w.id_wali
      LEFT JOIN kelas k ON s.id_kelas = k.id_kelas
      LEFT JOIN ustadz u ON k.id_ustadz = u.id_ustadz
      ORDER BY s.id_santri DESC
    `);
    res.json({ status: 'success', data: rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 4. ENDPOINT TAMBAH DATA SANTRI (POST)
app.post('/api/santri', async (req, res) => {
  const { nama_santri, jenis_kelamin, alamat, tanggal_lahir, id_kelas, nama_wali, hp_wali } = req.body;

  try {
    let id_wali;
    const [waliRows] = await db.query('SELECT id_wali FROM wali_murid WHERE no_hp = ?', [hp_wali]);

    if (waliRows.length > 0) {
      id_wali = waliRows[0].id_wali;
    } else {
      const [newWali] = await db.query(
        'INSERT INTO wali_murid (nama_wali, no_hp, alamat, email, password) VALUES (?, ?, ?, ?, ?)',
        [nama_wali || 'Wali Santri', hp_wali, alamat || '-', '-', '123456']
      );
      id_wali = newWali.insertId;
    }

    const [result] = await db.query(
      'INSERT INTO santri (nama_santri, jenis_kelamin, alamat, tanggal_lahir, id_wali, id_kelas) VALUES (?, ?, ?, ?, ?, ?)',
      [nama_santri, jenis_kelamin || 'l', alamat || '-', tanggal_lahir, id_wali, id_kelas || 1]
    );

    res.json({ status: 'success', message: 'Santri berhasil ditambahkan', id: result.insertId });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 5. ENDPOINT AMBIL DATA ABSENSI (GET)
app.get('/api/absensi', async (req, res) => {
  const { tanggal, id_kelas, id_jadwal } = req.query;
  try {
    let query = `
      SELECT a.*, s.nama_santri, s.id_kelas, k.nama_kelas, u.nama_ustadz,
             COALESCE(
               (SELECT TIME_FORMAT(j.jam_mulai, '%H.%i') FROM jadwal j WHERE j.id_jadwal = a.id_jadwal LIMIT 1),
               (SELECT TIME_FORMAT(j.jam_mulai, '%H.%i') FROM jadwal j WHERE j.id_kelas = s.id_kelas LIMIT 1)
             ) AS jam_mulai
      FROM absensi a
      JOIN santri s ON a.id_santri = s.id_santri
      LEFT JOIN kelas k ON s.id_kelas = k.id_kelas
      LEFT JOIN ustadz u ON k.id_ustadz = u.id_ustadz
    `;
    const params = [];
    const conditions = [];

    if (tanggal) {
      conditions.push('a.tanggal = ?');
      params.push(tanggal);
    }
    if (id_kelas) {
      conditions.push('s.id_kelas = ?');
      params.push(id_kelas);
    }
    if (id_jadwal) {
      conditions.push('a.id_jadwal = ?');
      params.push(Number(id_jadwal));
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY a.tanggal DESC, a.id_absensi DESC';

    const [rows] = await db.query(query, params);
    res.json({ status: 'success', data: rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 6. ENDPOINT SIMPAN ABSENSI MASSAL PER KELAS & JADWAL (POST)
app.post('/api/absensi', async (req, res) => {
  const { tanggal, id_jadwal, nama_ustadz, data_absensi } = req.body;

  if (!tanggal || !Array.isArray(data_absensi)) {
    return res.status(400).json({ status: 'error', message: 'Data absensi tidak lengkap.' });
  }

  const jadwalIdVal = id_jadwal ? Number(id_jadwal) : null;

  try {
    for (const item of data_absensi) {
      const [existing] = jadwalIdVal
        ? await db.query(
            'SELECT id_absensi FROM absensi WHERE id_santri = ? AND tanggal = ? AND id_jadwal = ?',
            [item.id_santri, tanggal, jadwalIdVal]
          )
        : await db.query(
            'SELECT id_absensi FROM absensi WHERE id_santri = ? AND tanggal = ? AND id_jadwal IS NULL',
            [item.id_santri, tanggal]
          );

      const isBaru = existing.length === 0;

      if (!isBaru) {
        await db.query(
          'UPDATE absensi SET status = ?, keterangan = ? WHERE id_absensi = ?',
          [item.status, item.keterangan || '-', existing[0].id_absensi]
        );
      } else {
        await db.query(
          'INSERT INTO absensi (id_santri, id_jadwal, tanggal, jam_absen, status, keterangan) VALUES (?, ?, ?, CURTIME(), ?, ?)',
          [item.id_santri, jadwalIdVal, tanggal, item.status, item.keterangan || '-']
        );
      }

      // Terbitkan kabar kehadiran otomatis untuk Wali Santri
      const [santriInfo] = await db.query(
        `SELECT s.nama_santri, s.id_kelas, k.nama_kelas, u.nama_ustadz
         FROM santri s
         LEFT JOIN kelas k ON s.id_kelas = k.id_kelas
         LEFT JOIN ustadz u ON k.id_ustadz = u.id_ustadz
         WHERE s.id_santri = ? LIMIT 1`,
        [item.id_santri]
      );

      if (santriInfo.length > 0) {
        const s = santriInfo[0];
        const labelStatus =
          item.status === 'hadir'
            ? 'Hadir Mengikuti Pembelajaran'
            : item.status === 'izin'
            ? 'Izin Tidak Hadir'
            : item.status === 'sakit'
            ? 'Sakit'
            : 'Alpa (Tanpa Keterangan)';

        const judulKabar = `Laporan Kehadiran · ${s.nama_santri} (${labelStatus})`;
        const isiKabar = `Ananda ${s.nama_santri} (Kelas ${s.nama_kelas || '-'}) tercatat ${labelStatus.toLowerCase()} pada tanggal ${tanggal}.${
          item.keterangan && item.keterangan !== '-' ? `\nCatatan: ${item.keterangan}` : ''
        }`;

        const [cekKabar] = await db.query(
          "SELECT id_kabar FROM kabar WHERE id_santri = ? AND DATE(tanggal_publikasi) = ? AND judul LIKE 'Laporan Kehadiran%' LIMIT 1",
          [item.id_santri, tanggal]
        );

        if (cekKabar.length > 0) {
          await db.query(
            'UPDATE kabar SET judul = ?, isi = ?, tanggal_publikasi = NOW(), nama_ustadz = ?, id_jadwal = ? WHERE id_kabar = ?',
            [judulKabar, isiKabar, nama_ustadz || s.nama_ustadz || null, jadwalIdVal, cekKabar[0].id_kabar]
          );
        } else {
          await db.query(
            "INSERT INTO kabar (judul, isi, tanggal_publikasi, status, id_kelas, id_jadwal, id_santri, nama_ustadz) VALUES (?, ?, NOW(), 'terbit', ?, ?, ?, ?)",
            [judulKabar, isiKabar, s.id_kelas || null, jadwalIdVal, item.id_santri, nama_ustadz || s.nama_ustadz || null]
          );
        }
      }
    }

    res.json({ status: 'success', message: 'Absensi berhasil disimpan ke database.' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 7. ENDPOINT DASHBOARD WALI SANTRI (GET)
app.get('/api/wali/:id_wali', async (req, res) => {
  const { id_wali } = req.params;
  try {
    const [waliRows] = await db.query('SELECT * FROM wali_murid WHERE id_wali = ?', [id_wali]);
    if (waliRows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Data wali tidak ditemukan.' });
    }

    const [santriRows] = await db.query(`
      SELECT s.*, k.nama_kelas,
             COALESCE(
               u.nama_ustadz,
               (SELECT u2.nama_ustadz FROM jadwal j2 JOIN ustadz u2 ON j2.id_ustadz = u2.id_ustadz WHERE j2.id_kelas = s.id_kelas LIMIT 1)
             ) AS nama_ustadz
      FROM santri s 
      LEFT JOIN kelas k ON s.id_kelas = k.id_kelas 
      LEFT JOIN ustadz u ON k.id_ustadz = u.id_ustadz
      WHERE s.id_wali = ?
    `, [id_wali]);

    if (santriRows.length === 0) {
      return res.json({
        status: 'success',
        wali: waliRows[0],
        santriList: [],
        absensi: [],
      });
    }

    const santriIds = santriRows.map((s) => s.id_santri);
    const [absensiRows] = await db.query(
      'SELECT * FROM absensi WHERE id_santri IN (?) ORDER BY tanggal DESC',
      [santriIds]
    );

    res.json({
      status: 'success',
      wali: waliRows[0],
      santriList: santriRows,
      absensi: absensiRows,
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 8. ENDPOINT DASHBOARD ADMIN (GET)
app.get('/api/admin/dashboard', async (req, res) => {
  const now = new Date();
  const today = formatLocalDate(now);
  const daftarHariIndo = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const hariIni = daftarHariIndo[now.getDay()];

  try {
    const [[{ total_santri }]] = await db.query('SELECT COUNT(*) AS total_santri FROM santri');
    const [[{ total_kelas }]] = await db.query('SELECT COUNT(*) AS total_kelas FROM kelas');
    const [[{ total_ustadz }]] = await db.query('SELECT COUNT(*) AS total_ustadz FROM ustadz');

    const [absensiHariIni] = await db.query(
      `SELECT a.status, s.id_kelas 
       FROM absensi a 
       JOIN santri s ON a.id_santri = s.id_santri 
       WHERE a.tanggal = ?`,
      [today]
    );

    const izinSakitHariIni = absensiHariIni.filter(
      (r) => r.status === 'izin' || r.status === 'sakit'
    ).length;
    const alpaHariIni = absensiHariIni.filter(
      (r) => r.status === 'alpha' || r.status === 'alpa'
    ).length;

    const [daftarKelas] = await db.query(
      `SELECT j.id_jadwal,
              k.id_kelas,
              k.nama_kelas,
              j.jam_mulai,
              j.jam_selesai,
              COALESCE(u.nama_ustadz, 'Belum ditentukan') AS nama_ustadz,
              (SELECT COUNT(*) FROM santri s WHERE s.id_kelas = k.id_kelas) AS jumlah_santri
       FROM jadwal j
       JOIN kelas k ON j.id_kelas = k.id_kelas
       LEFT JOIN ustadz u ON k.id_ustadz = u.id_ustadz
       WHERE LOWER(j.hari) = LOWER(?)
       ORDER BY j.jam_mulai ASC`,
      [hariIni]
    );

    const kelasTerjadwalSet = new Set(daftarKelas.map((k) => k.id_kelas));
    const kelasSudahAbsenHariIni = new Set(
      absensiHariIni
        .filter((r) => kelasTerjadwalSet.has(r.id_kelas))
        .map((r) => r.id_kelas)
    );

    const statusKelas = daftarKelas.map((k) => {
      const jumlahAbsenKelas = absensiHariIni.filter((a) => a.id_kelas === k.id_kelas).length;
      const sudahAbsen = jumlahAbsenKelas > 0;
      const jamLabel =
        k.jam_mulai && k.jam_selesai
          ? `${String(k.jam_mulai).slice(0, 5)}–${String(k.jam_selesai).slice(0, 5)}`
          : '';

      return {
        id_jadwal: k.id_jadwal,
        id_kelas: k.id_kelas,
        nama_kelas: k.nama_kelas,
        nama_ustadz: k.nama_ustadz,
        jam: jamLabel,
        info: `${k.nama_ustadz}${jamLabel ? ` (${jamLabel})` : ''} · ${jumlahAbsenKelas}/${k.jumlah_santri} santri`,
        status: sudahAbsen ? 'Selesai' : 'Belum Absen',
        badge: sudahAbsen
          ? 'bg-emerald-100 text-emerald-700'
          : 'bg-amber-100 text-amber-700',
      };
    });

    const enamHariLalu = new Date();
    enamHariLalu.setDate(enamHariLalu.getDate() - 5);
    const batasAwalStr = formatLocalDate(enamHariLalu);

    const [absensiPekan] = await db.query(
      `SELECT tanggal, status FROM absensi WHERE tanggal >= ?`,
      [batasAwalStr]
    );

    const namaHari = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const grafikPekan = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const tglStr = formatLocalDate(d);
      const hariLabel = namaHari[d.getDay()];

      const catatanHari = absensiPekan.filter(
        (r) => String(r.tanggal).slice(0, 10) === tglStr
      );
      const hadirCount = catatanHari.filter((r) => r.status === 'hadir').length;
      const persen = catatanHari.length > 0 ? Math.round((hadirCount / catatanHari.length) * 100) : 0;

      grafikPekan.push({ hari: hariLabel, persen });
    }

    res.json({
      status: 'success',
      data: {
        total_santri,
        total_kelas,
        total_ustadz,
        jadwal_hari_ini: daftarKelas.length,
        kelas_terkumpul: kelasSudahAbsenHariIni.size,
        izin_sakit: izinSakitHariIni,
        alpa: alpaHariIni,
        status_kelas: statusKelas,
        grafik_pekan: grafikPekan,
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 9. ENDPOINT REKAP & LAPORAN ADMIN (GET)
app.get('/api/admin/rekap', async (req, res) => {
  const now = new Date();
  const bulanBerjalan = formatLocalMonth(now);
  const hariIniISO = formatLocalDate(now);
  const bulanParam = req.query.bulan || bulanBerjalan;

  try {
    const [absensiRows] = await db.query(
      `SELECT a.status, a.tanggal, a.id_jadwal, s.id_kelas, k.nama_kelas 
       FROM absensi a
       JOIN santri s ON a.id_santri = s.id_santri
       LEFT JOIN kelas k ON s.id_kelas = k.id_kelas
       WHERE DATE_FORMAT(a.tanggal, '%Y-%m') = ?`,
      [bulanParam]
    );

    const totalCatatan = absensiRows.length;
    const totalHadir = absensiRows.filter((r) => r.status === 'hadir').length;
    const rataHadir = totalCatatan > 0 ? Math.round((totalHadir / totalCatatan) * 100) : null;

    const [jadwalRows] = await db.query('SELECT id_jadwal, id_kelas, hari FROM jadwal');
    const [tahunStr, bulanStr] = bulanParam.split('-');
    const tahunNum = Number(tahunStr);
    const bulanNum = Number(bulanStr);

    const mapHariIndo = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
    const totalHariSebulan = new Date(tahunNum, bulanNum, 0).getDate();

    let totalSesiTerjadwal = 0;
    for (let tgl = 1; tgl <= totalHariSebulan; tgl++) {
      const dateObj = new Date(tahunNum, bulanNum - 1, tgl);
      const isoTgl = formatLocalDate(dateObj);
      if (bulanParam === bulanBerjalan && isoTgl > hariIniISO) break;

      const namaHari = mapHariIndo[dateObj.getDay()];
      const jumlahJadwalHariIni = jadwalRows.filter(
        (j) => String(j.hari || '').toLowerCase() === namaHari
      ).length;
      totalSesiTerjadwal += jumlahJadwalHariIni;
    }

    const sesiTerisiSet = new Set(
      absensiRows.map((r) => {
        const tglClean = formatLocalDate(new Date(r.tanggal));
        return `${tglClean}_${r.id_jadwal || r.id_kelas}`;
      })
    );
    const totalSesiTerisi = sesiTerisiSet.size;
    const kelengkapanAbsensi =
      totalSesiTerjadwal > 0
        ? Math.min(100, Math.round((totalSesiTerisi / totalSesiTerjadwal) * 100))
        : totalSesiTerisi > 0
        ? 100
        : null;

    const [kelasRows] = await db.query('SELECT id_kelas, nama_kelas FROM kelas');
    const rekapKelas = kelasRows.map((k) => {
      const catatanKelas = absensiRows.filter((r) => r.id_kelas === k.id_kelas);
      const hadirKelas = catatanKelas.filter((r) => r.status === 'hadir').length;
      const persen = catatanKelas.length > 0 ? Math.round((hadirKelas / catatanKelas.length) * 100) : 0;

      return {
        id_kelas: k.id_kelas,
        label: `Kelas ${k.nama_kelas}`,
        persen,
        total_catatan: catatanKelas.length,
      };
    });

    const [periodeRows] = await db.query(`
      SELECT DISTINCT DATE_FORMAT(tanggal, '%Y-%m') AS bulan
      FROM absensi
      WHERE tanggal IS NOT NULL
      ORDER BY bulan DESC
    `);

    const daftarBulanSet = new Set([bulanBerjalan, ...periodeRows.map((r) => r.bulan)]);
    const daftarPeriode = Array.from(daftarBulanSet).sort().reverse();

    const [semuaNilaiRows] = await db.query(
      `SELECT n.kategori, n.nilai_akhir, s.id_kelas
       FROM nilai n
       JOIN santri s ON n.id_santri = s.id_santri
       WHERE n.id_ujian IS NOT NULL`
    );

    const ringkasanNilaiGlobal = hitungRingkasanKategori(semuaNilaiRows);
    const rekapNilaiKelas = kelasRows.map((k) => {
      const barisKelas = semuaNilaiRows.filter((r) => r.id_kelas === k.id_kelas);
      return {
        id_kelas: k.id_kelas,
        nama_kelas: k.nama_kelas,
        ...hitungRingkasanKategori(barisKelas),
      };
    });

    res.json({
      status: 'success',
      data: {
        bulan: bulanParam,
        daftar_periode: daftarPeriode,
        total_catatan: totalCatatan,
        rata_hadir: rataHadir,
        kelengkapan_absensi: kelengkapanAbsensi,
        sesi_terisi: totalSesiTerisi,
        sesi_terjadwal: totalSesiTerjadwal,
        total_kelas: kelasRows.length,
        rekap_kelas: rekapKelas,
        rekap_nilai: {
          global: ringkasanNilaiGlobal,
          per_kelas: rekapNilaiKelas,
        },
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 10. ENDPOINT UJIAN, SOAL & KELAS USTADZ
app.get('/api/ustadz/:id/kelas', async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query('SELECT * FROM kelas WHERE id_ustadz = ? LIMIT 1', [id]);
    res.json({ status: 'success', data: rows[0] || null });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.get('/api/ujian', async (req, res) => {
  const { id_ustadz } = req.query;
  try {
    let sql = `
      SELECT u.*, k.nama_kelas,
        COALESCE(u_ust.nama_ustadz, u_kls.nama_ustadz) AS nama_ustadz,
        (SELECT COUNT(*) FROM soal s WHERE s.id_ujian = u.id_ujian) AS jumlah_soal,
        (SELECT s.pertanyaan FROM soal s WHERE s.id_ujian = u.id_ujian LIMIT 1) AS pertanyaan
      FROM ujian u
      LEFT JOIN kelas k ON u.id_kelas = k.id_kelas
      LEFT JOIN ustadz u_ust ON u.id_ustadz = u_ust.id_ustadz
      LEFT JOIN ustadz u_kls ON k.id_ustadz = u_kls.id_ustadz
    `;
    const params = [];

    if (id_ustadz) {
      sql += ' WHERE u.id_ustadz = ?';
      params.push(id_ustadz);
    }

    sql += ' ORDER BY u.id_ujian DESC';

    const [rows] = await db.query(sql, params);
    res.json({ status: 'success', data: rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.post('/api/ujian', async (req, res) => {
  const { id_kelas, id_ustadz, judul_ujian, jenis_ujian, jumlah_butir, pertanyaan, file_pdf, nama_pdf } = req.body;
  try {
    let finalIdKelas = id_kelas || null;

    if (!finalIdKelas && id_ustadz) {
      const [kelasRows] = await db.query(
        'SELECT id_kelas FROM kelas WHERE id_ustadz = ? LIMIT 1',
        [id_ustadz]
      );
      if (kelasRows.length > 0) {
        finalIdKelas = kelasRows[0].id_kelas;
      }
    }

    const durasi = (parseInt(jumlah_butir, 10) || 10) * 3;
    const statusUjian = file_pdf ? 'aktif' : 'draft';

    const [result] = await db.query(
      'INSERT INTO ujian (id_kelas, id_ustadz, judul_ujian, jenis_ujian, durasi_menit, status, file_pdf, nama_pdf) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [finalIdKelas, id_ustadz || null, judul_ujian, jenis_ujian || 'latihan', durasi, statusUjian, file_pdf || null, nama_pdf || null]
    );

    if (pertanyaan && pertanyaan.trim() !== '') {
      await db.query(
        'INSERT INTO soal (id_ujian, pertanyaan, kunci_jawaban) VALUES (?, ?, ?)',
        [result.insertId, pertanyaan, '-']
      );
    }

    res.json({ status: 'success', message: 'Paket soal berhasil disimpan', id_ujian: result.insertId });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.put('/api/ujian/:id', async (req, res) => {
  const { id } = req.params;
  const { id_kelas, judul_ujian, jenis_ujian, pertanyaan, file_pdf, nama_pdf } = req.body;

  try {
    const kategoriBaru = jenis_ujian || 'latihan';
    const labelKategori =
      kategoriBaru === 'uts' ? 'UTS' : kategoriBaru === 'uas' ? 'UAS' : 'Latihan';

    if (file_pdf) {
      await db.query(
        'UPDATE ujian SET id_kelas = ?, judul_ujian = ?, jenis_ujian = ?, file_pdf = ?, nama_pdf = ? WHERE id_ujian = ?',
        [Number(id_kelas), judul_ujian, kategoriBaru, file_pdf, nama_pdf || null, Number(id)]
      );
    } else {
      await db.query(
        'UPDATE ujian SET id_kelas = ?, judul_ujian = ?, jenis_ujian = ? WHERE id_ujian = ?',
        [Number(id_kelas), judul_ujian, kategoriBaru, Number(id)]
      );
    }

    await db.query(
      'UPDATE nilai SET mata_pelajaran = ?, kategori = ?, keterangan = ? WHERE id_ujian = ?',
      [judul_ujian, kategoriBaru, labelKategori, Number(id)]
    );

    const [cekSoal] = await db.query('SELECT id_soal FROM soal WHERE id_ujian = ? LIMIT 1', [
      Number(id),
    ]);
    if (cekSoal.length > 0) {
      await db.query('UPDATE soal SET pertanyaan = ? WHERE id_soal = ?', [
        pertanyaan || '',
        cekSoal[0].id_soal,
      ]);
    } else if (pertanyaan && pertanyaan.trim() !== '') {
      await db.query('INSERT INTO soal (id_ujian, pertanyaan, kunci_jawaban) VALUES (?, ?, ?)', [
        Number(id),
        pertanyaan,
        '-',
      ]);
    }

    res.json({ status: 'success', message: 'Perubahan berkas soal berhasil disimpan!' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.delete('/api/ujian/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM soal WHERE id_ujian = ?', [id]);
    await db.query('DELETE FROM ujian WHERE id_ujian = ?', [id]);
    res.json({ status: 'success', message: 'Paket soal berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 11. ENDPOINT REKAP NILAI SANTRI (GET & POST)
function hitungRingkasanKategori(rows = []) {
  const validRows = rows.filter(
    (r) => r.nilai_akhir !== null && r.nilai_akhir !== undefined && !Number.isNaN(Number(r.nilai_akhir))
  );

  const avgByKat = (kat) => {
    const list = validRows
      .filter((r) => String(r.kategori || '').toLowerCase() === kat)
      .map((r) => Number(r.nilai_akhir));
    if (list.length === 0) return null;
    return Number((list.reduce((a, b) => a + b, 0) / list.length).toFixed(1));
  };

  const latihan = avgByKat('latihan');
  const uts = avgByKat('uts');
  const uas = avgByKat('uas');

  const katTersedia = [latihan, uts, uas].filter((v) => v !== null);
  let keseluruhan = null;
  if (katTersedia.length > 0) {
    keseluruhan = Number(
      (katTersedia.reduce((a, b) => a + b, 0) / katTersedia.length).toFixed(1)
    );
  } else if (validRows.length > 0) {
    keseluruhan = Number(
      (
        validRows.reduce((a, b) => a + Number(b.nilai_akhir), 0) / validRows.length
      ).toFixed(1)
    );
  }

  return {
    latihan,
    uts,
    uas,
    keseluruhan,
    jumlah_dinilai: validRows.length,
  };
}

app.get('/api/nilai', async (req, res) => {
  const { id_kelas, id_ujian } = req.query;
  try {
    let ujianRows = [];
    if (id_kelas) {
      const [uRows] = await db.query(
        `SELECT u.id_ujian, u.id_kelas, u.judul_ujian, u.jenis_ujian, u.nama_pdf, u.status,
                (SELECT s.pertanyaan FROM soal s WHERE s.id_ujian = u.id_ujian LIMIT 1) AS info_evaluasi
         FROM ujian u
         WHERE u.id_kelas = ?
         ORDER BY FIELD(u.jenis_ujian, 'latihan', 'uts', 'uas'), u.id_ujian ASC`,
        [Number(id_kelas)]
      );
      ujianRows = uRows;
    }

    const targetUjianId = id_ujian
      ? Number(id_ujian)
      : ujianRows.length > 0
      ? Number(ujianRows[0].id_ujian)
      : null;

    let query = `
      SELECT s.id_santri, s.nama_santri, s.id_kelas, k.nama_kelas,
             n.id_nilai, n.id_ujian, n.kategori, n.nilai_tugas, n.nilai_ujian, n.nilai_akhir, n.keterangan
      FROM santri s
      LEFT JOIN kelas k ON s.id_kelas = k.id_kelas
      LEFT JOIN nilai n ON s.id_santri = n.id_santri AND n.id_ujian = ?
    `;
    const params = [targetUjianId || 0];

    if (id_kelas) {
      query += ' WHERE s.id_kelas = ?';
      params.push(Number(id_kelas));
    }
    query += ' ORDER BY s.nama_santri ASC';

    const [rows] = await db.query(query, params);

    let ringkasanKelas = { latihan: null, uts: null, uas: null, keseluruhan: null, jumlah_dinilai: 0 };
    if (id_kelas) {
      const [semuaNilaiKelas] = await db.query(
        `SELECT n.kategori, n.nilai_akhir
         FROM nilai n
         JOIN santri s ON n.id_santri = s.id_santri
         WHERE s.id_kelas = ? AND n.id_ujian IS NOT NULL`,
        [Number(id_kelas)]
      );
      ringkasanKelas = hitungRingkasanKategori(semuaNilaiKelas);
    }

    res.json({
      status: 'success',
      ujianList: ujianRows,
      selectedUjianId: targetUjianId,
      ringkasan: ringkasanKelas,
      data: rows,
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.post('/api/nilai', async (req, res) => {
  const { id_ujian, nama_ustadz, daftar_nilai } = req.body;
  const tanggal = formatLocalDate(new Date());

  if (!id_ujian) {
    return res.status(400).json({ status: 'error', message: 'Pilih berkas soal PDF terlebih dahulu.' });
  }
  if (!Array.isArray(daftar_nilai) || daftar_nilai.length === 0) {
    return res.status(400).json({ status: 'error', message: 'Data nilai kosong.' });
  }

  try {
    const [ujianInfoRows] = await db.query(
      'SELECT id_ujian, judul_ujian, jenis_ujian FROM ujian WHERE id_ujian = ? LIMIT 1',
      [Number(id_ujian)]
    );
    if (ujianInfoRows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Berkas soal tidak ditemukan.' });
    }

    const ujianInfo = ujianInfoRows[0];
    const kategori = String(ujianInfo.jenis_ujian || 'latihan').toLowerCase();
    const labelKategori =
      kategori === 'uts' ? 'UTS' : kategori === 'uas' ? 'UAS' : 'Latihan';
    const judulMapel = ujianInfo.judul_ujian;

    let jumlahDiterbitkan = 0;

    for (const item of daftar_nilai) {
      const rawSkor = item.nilai;
      const skor =
        rawSkor !== '' && rawSkor !== '-' && rawSkor !== null && rawSkor !== undefined
          ? Number(rawSkor)
          : null;

      const [existing] = await db.query(
        'SELECT id_nilai, nilai_akhir FROM nilai WHERE id_santri = ? AND id_ujian = ?',
        [item.id_santri, Number(id_ujian)]
      );

      if (skor === null) {
        if (existing.length > 0) {
          await db.query('DELETE FROM nilai WHERE id_nilai = ?', [existing[0].id_nilai]);
          jumlahDiterbitkan += 1;
        }
        continue;
      }

      const nilaiTugasVal = kategori === 'latihan' ? skor : null;
      const nilaiUjianVal = kategori !== 'latihan' ? skor : null;

      if (existing.length > 0) {
        const lamaSkor =
          existing[0].nilai_akhir !== null ? Math.round(Number(existing[0].nilai_akhir)) : null;
        if (lamaSkor === skor) continue;

        await db.query(
          `UPDATE nilai 
           SET mata_pelajaran = ?, kategori = ?, nilai_tugas = ?, nilai_ujian = ?, nilai_akhir = ?, keterangan = ?, tanggal = ? 
           WHERE id_nilai = ?`,
          [
            judulMapel,
            kategori,
            nilaiTugasVal,
            nilaiUjianVal,
            skor,
            labelKategori,
            tanggal,
            existing[0].id_nilai,
          ]
        );
      } else {
        await db.query(
          `INSERT INTO nilai (id_santri, id_ujian, mata_pelajaran, kategori, nilai_tugas, nilai_ujian, nilai_akhir, keterangan, tanggal)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            item.id_santri,
            Number(id_ujian),
            judulMapel,
            kategori,
            nilaiTugasVal,
            nilaiUjianVal,
            skor,
            labelKategori,
            tanggal,
          ]
        );
      }

      jumlahDiterbitkan += 1;

      // Terbitkan kabar nilai untuk Wali Santri
      const [santriRows] = await db.query(
        'SELECT nama_santri, id_kelas FROM santri WHERE id_santri = ? LIMIT 1',
        [item.id_santri]
      );
      if (santriRows.length > 0) {
        const s = santriRows[0];
        const judulKabar = `Laporan Nilai (${labelKategori}) · ${s.nama_santri}`;
        const isiKabar = `Ananda ${s.nama_santri} memperoleh nilai ${skor} pada ${judulMapel} (${labelKategori}).`;
        await db.query(
          "INSERT INTO kabar (judul, isi, tanggal_publikasi, status, id_kelas, id_santri, nama_ustadz) VALUES (?, ?, NOW(), 'terbit', ?, ?, ?)",
          [judulKabar, isiKabar, s.id_kelas || null, item.id_santri, nama_ustadz || null]
        );
      }
    }

    res.json({
      status: 'success',
      message: `Berhasil menyimpan ${jumlahDiterbitkan} nilai santri.`,
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 12. ENDPOINT KABAR / PENGUMUMAN (GET)
app.get('/api/kabar', async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM kabar WHERE status = 'terbit' ORDER BY tanggal_publikasi DESC, id_kabar DESC LIMIT 50"
    );
    res.json({ status: 'success', data: rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 13. ENDPOINT JADWAL (GET)
app.get('/api/jadwal', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT j.*, k.nama_kelas, u.nama_ustadz
      FROM jadwal j
      LEFT JOIN kelas k ON j.id_kelas = k.id_kelas
      LEFT JOIN ustadz u ON k.id_ustadz = u.id_ustadz
      ORDER BY j.id_jadwal ASC
    `);
    res.json({ status: 'success', data: rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

const PORT = Number(process.env.PORT || 3000);

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
  });
}

export default app;