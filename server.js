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

// Migrasi otomatis ringan (aman jika gagal di lingkungan produksi/cloud)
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
          'INSERT INTO absensi (id_santri, id_jadwal, tanggal, status, keterangan) VALUES (?, ?, ?, ?, ?)',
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
    const alpaHariIni = absensiHariIni.filter((r) => r.status === 'alpha').length;

    const [daftarKelas] = await db.query(
      `SELECT j.id_jadwal,
              k.id_kelas,
              k.nama_kelas,
              j.jam_mulai,
              j.jam_selesai,
              COALESCE(up.nama_ustadz, u.nama_ustadz, 'Belum ditentukan') AS nama_ustadz,
              (SELECT COUNT(*) FROM santri s WHERE s.id_kelas = k.id_kelas) AS jumlah_santri
       FROM jadwal j
       JOIN kelas k ON j.id_kelas = k.id_kelas
       LEFT JOIN ustadz u ON j.id_ustadz = u.id_ustadz
       LEFT JOIN jadwal_perubahan jp
              ON jp.id_jadwal = j.id_jadwal 
             AND jp.tanggal_asal = ?
       LEFT JOIN ustadz up ON jp.id_ustadz_pengganti = up.id_ustadz
       WHERE j.hari = ?
       ORDER BY j.jam_mulai ASC`,
      [today, hariIni]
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
            item.keterangan || labelKategori,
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
            item.keterangan || labelKategori,
            tanggal,
          ]
        );
      }

      jumlahDiterbitkan += 1;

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
        const judulKabar = `Nilai ${labelKategori} · ${judulMapel} (${s.nama_santri})`;
        const isiKabar = `Ustadz telah menerbitkan nilai ${labelKategori} "${judulMapel}" untuk ananda ${s.nama_santri} (Kelas ${s.nama_kelas || '-'}).\nNilai: ${skor}`;

        await db.query(
          "INSERT INTO kabar (judul, isi, tanggal_publikasi, status, id_kelas, id_santri, nama_ustadz) VALUES (?, ?, NOW(), 'terbit', ?, ?, ?)",
          [judulKabar, isiKabar, s.id_kelas || null, item.id_santri, nama_ustadz || s.nama_ustadz || null]
        );
      }
    }

    res.json({
      status: 'success',
      message:
        jumlahDiterbitkan > 0
          ? `Nilai ${labelKategori} berhasil disimpan & diterbitkan ke Wali!`
          : 'Tidak ada perubahan nilai baru untuk diterbitkan.',
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 12. ENDPOINT TRANSKRIP NILAI WALI SANTRI (GET)
app.get('/api/wali/:id_wali/nilai', async (req, res) => {
  const { id_wali } = req.params;
  try {
    const [santriRows] = await db.query(
      `SELECT s.id_santri, s.nama_santri, k.nama_kelas 
       FROM santri s 
       LEFT JOIN kelas k ON s.id_kelas = k.id_kelas 
       WHERE s.id_wali = ?`,
      [id_wali]
    );

    if (santriRows.length === 0) {
      return res.json({ status: 'success', santriList: [], nilaiList: [] });
    }

    const santriIds = santriRows.map((s) => s.id_santri);
    const [nilaiRows] = await db.query(
      `SELECT n.*, u.judul_ujian, u.jenis_ujian
       FROM nilai n
       LEFT JOIN ujian u ON n.id_ujian = u.id_ujian
       WHERE n.id_santri IN (?)
       ORDER BY FIELD(COALESCE(n.kategori, u.jenis_ujian, 'latihan'), 'latihan', 'uts', 'uas'), n.tanggal DESC, n.id_nilai DESC`,
      [santriIds]
    );

    res.json({
      status: 'success',
      santriList: santriRows,
      nilaiList: nilaiRows,
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 13. ENDPOINT KELOLA JADWAL (TETAP + PERUBAHAN SEMENTARA 1X PERTEMUAN)
async function cekBentrokJadwal({ id_kelas, id_ustadz, hari, jam_mulai, jam_selesai, exclude_id = null }) {
  const params = [hari, jam_selesai, jam_mulai, Number(id_kelas), Number(id_ustadz)];
  let excludeSql = '';
  if (exclude_id) {
    excludeSql = 'AND j.id_jadwal != ?';
    params.push(Number(exclude_id));
  }

  const [bentrok] = await db.query(
    `SELECT j.id_jadwal, k.nama_kelas, u.nama_ustadz,
            TIME_FORMAT(j.jam_mulai, '%H.%i') AS jam_mulai,
            TIME_FORMAT(j.jam_selesai, '%H.%i') AS jam_selesai
     FROM jadwal j
     LEFT JOIN kelas k ON j.id_kelas = k.id_kelas
     LEFT JOIN ustadz u ON COALESCE(j.id_ustadz, k.id_ustadz) = u.id_ustadz
     WHERE j.hari = ?
       AND j.jam_mulai < ?
       AND j.jam_selesai > ?
       AND (j.id_kelas = ? OR COALESCE(j.id_ustadz, k.id_ustadz) = ?)
       ${excludeSql}
     LIMIT 1`,
    params
  );

  return bentrok.length > 0 ? bentrok[0] : null;
}

app.get('/api/jadwal', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT j.id_jadwal, j.id_kelas, j.hari, 
             TIME_FORMAT(j.jam_mulai, '%H.%i') AS jam_mulai,
             TIME_FORMAT(j.jam_selesai, '%H.%i') AS jam_selesai,
             j.kegiatan, k.nama_kelas, k.keterangan,
             COALESCE(j.id_ustadz, k.id_ustadz) AS id_ustadz,
             u.nama_ustadz,
             (SELECT COUNT(*) FROM santri s WHERE s.id_kelas = j.id_kelas) AS jumlah_santri,
             jp.id_perubahan,
             jp.jenis AS jenis_perubahan,
             DATE_FORMAT(jp.tanggal_asal, '%Y-%m-%d') AS tanggal_asal,
             jp.id_ustadz_pengganti,
             up.nama_ustadz AS nama_ustadz_pengganti,
             DATE_FORMAT(jp.tanggal_pengganti, '%Y-%m-%d') AS tanggal_pengganti,
             TIME_FORMAT(jp.jam_mulai_pengganti, '%H.%i') AS jam_mulai_pengganti,
             TIME_FORMAT(jp.jam_selesai_pengganti, '%H.%i') AS jam_selesai_pengganti
      FROM jadwal j
      LEFT JOIN kelas k ON j.id_kelas = k.id_kelas
      LEFT JOIN ustadz u ON COALESCE(j.id_ustadz, k.id_ustadz) = u.id_ustadz
      LEFT JOIN jadwal_perubahan jp ON jp.id_perubahan = (
        SELECT jp2.id_perubahan
        FROM jadwal_perubahan jp2
        WHERE jp2.id_jadwal = j.id_jadwal
          AND COALESCE(jp2.tanggal_pengganti, jp2.tanggal_asal) >= CURDATE()
        ORDER BY jp2.tanggal_asal ASC, jp2.id_perubahan DESC
        LIMIT 1
      )
      LEFT JOIN ustadz up ON jp.id_ustadz_pengganti = up.id_ustadz
      ORDER BY FIELD(j.hari, 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'), j.jam_mulai ASC, j.id_jadwal ASC
    `);
    res.json({ status: 'success', data: rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.get('/api/jadwal/:id_jadwal/progres', async (req, res) => {
  const { id_jadwal } = req.params;
  try {
    const [jadwalRows] = await db.query(
      `SELECT j.id_jadwal, j.id_kelas, k.nama_kelas, j.kegiatan,
              COALESCE(j.id_ustadz, k.id_ustadz) AS id_ustadz,
              u.nama_ustadz
       FROM jadwal j
       LEFT JOIN kelas k ON j.id_kelas = k.id_kelas
       LEFT JOIN ustadz u ON COALESCE(j.id_ustadz, k.id_ustadz) = u.id_ustadz
       WHERE j.id_jadwal = ?`,
      [Number(id_jadwal)]
    );

    if (jadwalRows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Jadwal tidak ditemukan.' });
    }

    const jadwal = jadwalRows[0];

    const [rpsRows] = await db.query(
      `SELECT * FROM rps WHERE id_kelas = ? ORDER BY pertemuan ASC`,
      [Number(jadwal.id_kelas)]
    );

    const [kabarRows] = await db.query(
      `SELECT judul, isi, tanggal_publikasi
       FROM kabar
       WHERE (id_jadwal = ? OR id_kelas = ? OR judul LIKE ?)
         AND judul LIKE 'Laporan Pertemuan%'
       ORDER BY id_kabar DESC`,
      [Number(id_jadwal), Number(jadwal.id_kelas), `%${jadwal.nama_kelas}%`]
    );

    const selesaiNums = new Set(
      kabarRows
        .map((k) => {
          const m = String(k.judul || '').match(/pertemuan\s+(\d+)/i);
          return m ? Number(m[1]) : null;
        })
        .filter(Boolean)
    );

    const totalPertemuan = rpsRows.length > 0 ? rpsRows.length : 24;
    const pertemuanBerikutnya = rpsRows.find((r) => !selesaiNums.has(Number(r.pertemuan)));
    const pertemuanTerakhirSelesai = [...rpsRows]
      .reverse()
      .find((r) => selesaiNums.has(Number(r.pertemuan)));

    const rpsAcuan = pertemuanBerikutnya || pertemuanTerakhirSelesai || null;
    const nomorAcuan = rpsAcuan ? rpsAcuan.pertemuan : selesaiNums.size || 1;

    const statusPertemuan = pertemuanBerikutnya
      ? 'Siap Dilanjutkan'
      : selesaiNums.size > 0
      ? 'Selesai'
      : 'Belum Dimulai';

    const materiText = rpsAcuan
      ? `Pertemuan ${rpsAcuan.pertemuan}: ${rpsAcuan.materi} (${rpsAcuan.metode || 'Tilawati'})`
      : `${jadwal.nama_kelas} · ${jadwal.kegiatan || 'Pembelajaran Reguler'}`;

    const catatanText =
      kabarRows.length > 0
        ? kabarRows[0].isi
        : rpsAcuan?.tujuan || 'Belum ada catatan khusus dari pengajar sebelumnya';

    res.json({
      status: 'success',
      data: {
        pertemuan: `Ke-${nomorAcuan} dari ${totalPertemuan}`,
        status_pertemuan: statusPertemuan,
        materi: materiText,
        catatan: catatanText,
        status_catatan: kabarRows.length > 0 ? 'Catatan Terakhir' : 'Normal',
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.post('/api/jadwal/:id_jadwal/sementara', async (req, res) => {
  const { id_jadwal } = req.params;
  const {
    tanggal_asal,
    jenis,
    id_ustadz_pengganti,
    tanggal_pengganti,
    jam_mulai_pengganti,
    jam_selesai_pengganti,
  } = req.body;

  try {
    if (!tanggal_asal || !jenis) {
      return res.status(400).json({ status: 'error', message: 'Tanggal pertemuan asal wajib diisi.' });
    }

    const [jadwalRows] = await db.query(
      `SELECT j.*, COALESCE(j.id_ustadz, k.id_ustadz) AS id_ustadz_aktif
       FROM jadwal j
       LEFT JOIN kelas k ON j.id_kelas = k.id_kelas
       WHERE j.id_jadwal = ?`,
      [Number(id_jadwal)]
    );

    if (jadwalRows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Jadwal tidak ditemukan.' });
    }
    const jadwalAsal = jadwalRows[0];

    if (jenis === 'ganti_ustadz') {
      if (!id_ustadz_pengganti) {
        return res.status(400).json({ status: 'error', message: 'Pilih ustadz pengganti terlebih dahulu.' });
      }

      const bentrok = await cekBentrokJadwal({
        id_kelas: 0,
        id_ustadz: Number(id_ustadz_pengganti),
        hari: jadwalAsal.hari,
        jam_mulai: jadwalAsal.jam_mulai,
        jam_selesai: jadwalAsal.jam_mulai,
        exclude_id: Number(id_jadwal),
      });

      if (bentrok) {
        return res.status(400).json({
          status: 'error',
          message: `Ustadz pengganti sudah memiliki jadwal pada hari ${jadwalAsal.hari} pukul ${bentrok.jam_mulai} - ${bentrok.jam_selesai}.`,
        });
      }

      await db.query(
        'DELETE FROM jadwal_perubahan WHERE id_jadwal = ? AND tanggal_asal = ?',
        [Number(id_jadwal), tanggal_asal]
      );

      await db.query(
        `INSERT INTO jadwal_perubahan (id_jadwal, tanggal_asal, jenis, id_ustadz_pengganti)
         VALUES (?, ?, 'ganti_ustadz', ?)`,
        [Number(id_jadwal), tanggal_asal, Number(id_ustadz_pengganti)]
      );

      const [ustRows] = await db.query('SELECT nama_ustadz FROM ustadz WHERE id_ustadz = ?', [
        Number(id_ustadz_pengganti),
      ]);
      const namaPengganti = ustRows[0]?.nama_ustadz || 'Ustadz Pengganti';

      return res.json({
        status: 'success',
        message: `Jadwal sementara & laporan progres berhasil dikirim ke ${namaPengganti}!`,
      });
    }

    if (jenis === 'geser_waktu') {
      if (!tanggal_pengganti || !jam_mulai_pengganti || !jam_selesai_pengganti) {
        return res.status(400).json({ status: 'error', message: 'Tanggal dan jam pengganti wajib diisi.' });
      }
      if (jam_mulai_pengganti >= jam_selesai_pengganti) {
        return res.status(400).json({ status: 'error', message: 'Jam selesai harus lebih akhir dari jam mulai.' });
      }

      const daftarHariIndo = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      const hariBaru = daftarHariIndo[new Date(tanggal_pengganti + 'T00:00:00').getDay()];

      const bentrok = await cekBentrokJadwal({
        id_kelas: 0,
        id_ustadz: Number(jadwalAsal.id_ustadz_aktif),
        hari: hariBaru,
        jam_mulai: jam_mulai_pengganti,
        jam_selesai: jam_selesai_pengganti,
        exclude_id: Number(id_jadwal),
      });

      if (bentrok) {
        return res.status(400).json({
          status: 'error',
          message: `Bentrok dengan jadwal ${bentrok.nama_kelas} pada hari ${hariBaru} pukul ${bentrok.jam_mulai} - ${bentrok.jam_selesai}.`,
        });
      }

      await db.query(
        'DELETE FROM jadwal_perubahan WHERE id_jadwal = ? AND tanggal_asal = ?',
        [Number(id_jadwal), tanggal_asal]
      );

      await db.query(
        `INSERT INTO jadwal_perubahan 
         (id_jadwal, tanggal_asal, jenis, tanggal_pengganti, jam_mulai_pengganti, jam_selesai_pengganti)
         VALUES (?, ?, 'geser_waktu', ?, ?, ?)`,
        [
          Number(id_jadwal),
          tanggal_asal,
          tanggal_pengganti,
          jam_mulai_pengganti,
          jam_selesai_pengganti,
        ]
      );

      return res.json({
        status: 'success',
        message: 'Jadwal sementara berhasil digeser! Minggu depan otomatis kembali normal.',
      });
    }

    res.status(400).json({ status: 'error', message: 'Jenis perubahan tidak valid.' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.delete('/api/jadwal/sementara/:id_perubahan', async (req, res) => {
  const { id_perubahan } = req.params;
  try {
    const [rows] = await db.query(
      'SELECT id_jadwal, tanggal_asal FROM jadwal_perubahan WHERE id_perubahan = ?',
      [Number(id_perubahan)]
    );

    if (rows.length > 0) {
      await db.query(
        'DELETE FROM jadwal_perubahan WHERE id_jadwal = ? AND tanggal_asal = ?',
        [rows[0].id_jadwal, rows[0].tanggal_asal]
      );
    } else {
      await db.query('DELETE FROM jadwal_perubahan WHERE id_perubahan = ?', [Number(id_perubahan)]);
    }

    res.json({
      status: 'success',
      message: 'Perubahan jadwal sementara berhasil dibatalkan. Jadwal kembali normal.',
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.post('/api/jadwal', async (req, res) => {
  const { id_kelas, id_ustadz, hari, jam_mulai, jam_selesai, kegiatan } = req.body;
  try {
    if (jam_mulai >= jam_selesai) {
      return res.status(400).json({
        status: 'error',
        message: 'Jam selesai harus lebih akhir dari jam mulai.',
      });
    }

    const bentrok = await cekBentrokJadwal({ id_kelas, id_ustadz, hari, jam_mulai, jam_selesai });
    if (bentrok) {
      return res.status(400).json({
        status: 'error',
        message: `Jadwal bentrok! Kelas ${bentrok.nama_kelas} (${bentrok.nama_ustadz || 'Ustadz'}) sudah terjadwal hari ${hari} pukul ${bentrok.jam_mulai} - ${bentrok.jam_selesai}.`,
      });
    }

    await db.query(
      'INSERT INTO jadwal (id_kelas, id_ustadz, hari, jam_mulai, jam_selesai, kegiatan) VALUES (?, ?, ?, ?, ?, ?)',
      [Number(id_kelas), Number(id_ustadz), hari, jam_mulai, jam_selesai, kegiatan || 'Pembelajaran Reguler']
    );

    await db.query(
      'UPDATE kelas SET id_ustadz = ? WHERE id_kelas = ? AND id_ustadz IS NULL',
      [Number(id_ustadz), Number(id_kelas)]
    );

    res.json({ status: 'success', message: 'Jadwal baru berhasil ditambahkan!' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.put('/api/jadwal/:id_jadwal', async (req, res) => {
  const { id_jadwal } = req.params;
  const { id_kelas, id_ustadz, hari, jam_mulai, jam_selesai, kegiatan } = req.body;
  try {
    if (jam_mulai >= jam_selesai) {
      return res.status(400).json({
        status: 'error',
        message: 'Jam selesai harus lebih akhir dari jam mulai.',
      });
    }

    const bentrok = await cekBentrokJadwal({
      id_kelas,
      id_ustadz,
      hari,
      jam_mulai,
      jam_selesai,
      exclude_id: id_jadwal,
    });
    if (bentrok) {
      return res.status(400).json({
        status: 'error',
        message: `Gagal menyimpan! Bentrok dengan Kelas ${bentrok.nama_kelas} (${bentrok.nama_ustadz || 'Ustadz'}) di hari ${hari} pukul ${bentrok.jam_mulai} - ${bentrok.jam_selesai}.`,
      });
    }

    await db.query(
      `UPDATE jadwal 
       SET id_kelas = ?, id_ustadz = ?, hari = ?, jam_mulai = ?, jam_selesai = ?, kegiatan = ? 
       WHERE id_jadwal = ?`,
      [Number(id_kelas), Number(id_ustadz), hari, jam_mulai, jam_selesai, kegiatan, Number(id_jadwal)]
    );

    res.json({ status: 'success', message: 'Perubahan jadwal berhasil disimpan!' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.delete('/api/jadwal/:id_jadwal', async (req, res) => {
  const { id_jadwal } = req.params;
  try {
    await db.query('DELETE FROM absensi WHERE id_jadwal = ?', [Number(id_jadwal)]);
    await db.query('DELETE FROM kabar WHERE id_jadwal = ?', [Number(id_jadwal)]);
    await db.query('DELETE FROM jadwal_perubahan WHERE id_jadwal = ?', [Number(id_jadwal)]);
    await db.query('DELETE FROM jadwal WHERE id_jadwal = ?', [Number(id_jadwal)]);
    res.json({ status: 'success', message: 'Jadwal berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 14. ENDPOINT RPS PERTEMUAN & KABAR WALI
app.get('/api/rps', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT r.*, k.nama_kelas, u.nama_ustadz
      FROM rps r
      LEFT JOIN kelas k ON r.id_kelas = k.id_kelas
      LEFT JOIN ustadz u ON r.id_ustadz = u.id_ustadz
      ORDER BY r.pertemuan ASC
    `);
    res.json({ status: 'success', data: rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.post('/api/rps', async (req, res) => {
  try {
    const { pertemuan, nama_kelas, nama_ustadz, tujuan, materi, metode, tanggal } = req.body;
    if (!pertemuan || !tujuan || !materi) {
      return res.status(400).json({ status: 'error', message: 'Data RPS belum lengkap' });
    }

    let idKelasVal = 1;
    let idUstadzVal = null;

    if (nama_kelas) {
      const [kRows] = await db.query(
        'SELECT id_kelas, id_ustadz FROM kelas WHERE LOWER(nama_kelas) = LOWER(?) LIMIT 1',
        [nama_kelas.trim()]
      );
      if (kRows.length > 0) {
        idKelasVal = kRows[0].id_kelas;
        idUstadzVal = kRows[0].id_ustadz;
      }
    }

    if (!idUstadzVal && nama_ustadz) {
      const [uRows] = await db.query(
        'SELECT id_ustadz FROM ustadz WHERE LOWER(nama_ustadz) LIKE LOWER(?) LIMIT 1',
        [`%${nama_ustadz.trim()}%`]
      );
      if (uRows.length > 0) {
        idUstadzVal = uRows[0].id_ustadz;
      }
    }

    const [result] = await db.query(
      'INSERT INTO rps (id_kelas, id_ustadz, pertemuan, tujuan, materi, metode, tanggal) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        idKelasVal,
        idUstadzVal,
        Number(pertemuan),
        tujuan,
        materi,
        metode || 'Tilawati, praktik bergantian',
        tanggal || formatLocalDate(new Date()),
      ]
    );
    res.json({ status: 'success', id_rps: result.insertId });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.put('/api/rps/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { pertemuan, tujuan, materi, metode, tanggal } = req.body;
    await db.query(
      'UPDATE rps SET pertemuan = ?, tujuan = ?, materi = ?, metode = ?, tanggal = ? WHERE id_rps = ?',
      [pertemuan, tujuan, materi, metode, tanggal || null, id]
    );
    res.json({ status: 'success' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.delete('/api/rps/catatan/:pertemuan', async (req, res) => {
  try {
    const { pertemuan } = req.params;
    await db.query(
      'DELETE FROM kabar WHERE judul LIKE ?',
      [`%Pertemuan ${pertemuan}%`]
    );
    res.json({ status: 'success' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.post('/api/rps/catatan', async (req, res) => {
  const {
    id_kelas,
    id_jadwal,
    id_ustadz,
    nama_ustadz,
    pertemuan,
    nama_kelas,
    materi,
    catatan_umum,
    id_santri,
    nama_santri,
    catatan_santri,
  } = req.body;

  const todayStr = formatLocalDate(new Date());
  const idKelasNum = id_kelas ? Number(id_kelas) : null;
  const idJadwalNum = id_jadwal ? Number(id_jadwal) : null;

  try {
    const judulKelas = `Laporan Pertemuan ${pertemuan} · ${nama_kelas || 'Kelas'} (${materi || ''})`;
    const isiKelas = catatan_umum || `Pembelajaran pertemuan ke-${pertemuan} telah selesai dilaksanakan.`;

    let existingUmum = [];
    if (idJadwalNum) {
      [existingUmum] = await db.query(
        "SELECT id_kabar FROM kabar WHERE id_jadwal = ? AND DATE(tanggal_publikasi) = ? AND id_santri IS NULL AND judul LIKE ? LIMIT 1",
        [idJadwalNum, todayStr, `Laporan Pertemuan ${pertemuan}%`]
      );
    } else if (idKelasNum) {
      [existingUmum] = await db.query(
        "SELECT id_kabar FROM kabar WHERE id_kelas = ? AND id_jadwal IS NULL AND DATE(tanggal_publikasi) = ? AND id_santri IS NULL AND judul LIKE ? LIMIT 1",
        [idKelasNum, todayStr, `Laporan Pertemuan ${pertemuan}%`]
      );
    } else {
      [existingUmum] = await db.query(
        "SELECT id_kabar FROM kabar WHERE id_santri IS NULL AND DATE(tanggal_publikasi) = ? AND judul LIKE ? LIMIT 1",
        [todayStr, `Laporan Pertemuan ${pertemuan}%`]
      );
    }

    let idKabarUtama;
    if (existingUmum.length > 0) {
      idKabarUtama = existingUmum[0].id_kabar;
      await db.query(
        "UPDATE kabar SET judul = ?, isi = ?, tanggal_publikasi = NOW(), nama_ustadz = ?, id_jadwal = ? WHERE id_kabar = ?",
        [judulKelas, isiKelas, nama_ustadz || null, idJadwalNum, idKabarUtama]
      );
    } else {
      const [result] = await db.query(
        "INSERT INTO kabar (judul, isi, tanggal_publikasi, status, id_kelas, id_jadwal, id_santri, nama_ustadz) VALUES (?, ?, NOW(), 'terbit', ?, ?, NULL, ?)",
        [judulKelas, isiKelas, idKelasNum, idJadwalNum, nama_ustadz || null]
      );
      idKabarUtama = result.insertId;
    }

    const idSantriNum = id_santri ? Number(id_santri) : null;
    if (idSantriNum) {
      const [existingKhusus] = idJadwalNum
        ? await db.query(
            "SELECT id_kabar FROM kabar WHERE id_santri = ? AND id_jadwal = ? AND DATE(tanggal_publikasi) = ? AND judul LIKE ? LIMIT 1",
            [idSantriNum, idJadwalNum, todayStr, `Evaluasi Khusus Pertemuan ${pertemuan}%`]
          )
        : await db.query(
            "SELECT id_kabar FROM kabar WHERE id_santri = ? AND id_jadwal IS NULL AND DATE(tanggal_publikasi) = ? AND judul LIKE ? LIMIT 1",
            [idSantriNum, todayStr, `Evaluasi Khusus Pertemuan ${pertemuan}%`]
          );

      if (catatan_santri && catatan_santri.trim() !== '') {
        const judulKhusus = `Evaluasi Khusus Pertemuan ${pertemuan} · ${nama_santri || 'Ananda'}`;
        if (existingKhusus.length > 0) {
          await db.query(
            "UPDATE kabar SET judul = ?, isi = ?, tanggal_publikasi = NOW(), nama_ustadz = ?, id_jadwal = ? WHERE id_kabar = ?",
            [judulKhusus, catatan_santri.trim(), nama_ustadz || null, idJadwalNum, existingKhusus[0].id_kabar]
          );
        } else {
          await db.query(
            "INSERT INTO kabar (judul, isi, tanggal_publikasi, status, id_kelas, id_jadwal, id_santri, nama_ustadz) VALUES (?, ?, NOW(), 'terbit', ?, ?, ?, ?)",
            [
              judulKhusus,
              catatan_santri.trim(),
              idKelasNum,
              idJadwalNum,
              idSantriNum,
              nama_ustadz || null,
            ]
          );
        }
      } else if (existingKhusus.length > 0) {
        await db.query("DELETE FROM kabar WHERE id_kabar = ?", [existingKhusus[0].id_kabar]);
      }
    }

    res.json({
      status: 'success',
      id_kabar: idKabarUtama,
      message:
        existingUmum.length > 0
          ? `Perubahan catatan Pertemuan ${pertemuan} berhasil diperbarui!`
          : 'Catatan pembelajaran berhasil disimpan dan diterbitkan ke Wali Santri!',
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.get('/api/kabar', async (req, res) => {
  const { id_wali } = req.query;
  try {
    if (!id_wali) {
      const [rows] = await db.query(
        "SELECT * FROM kabar WHERE status = 'terbit' ORDER BY tanggal_publikasi DESC, id_kabar DESC"
      );
      return res.json({ status: 'success', data: rows });
    }

    const [santriRows] = await db.query(
      'SELECT id_santri, id_kelas FROM santri WHERE id_wali = ?',
      [Number(id_wali)]
    );

    const santriIds = santriRows.map((s) => Number(s.id_santri)).filter(Boolean);
    const kelasIds = santriRows.map((s) => Number(s.id_kelas)).filter(Boolean);

    let sql = "SELECT * FROM kabar WHERE status = 'terbit' AND (";
    const conditions = ['(id_kelas IS NULL AND id_santri IS NULL)'];
    const params = [];

    if (kelasIds.length > 0) {
      conditions.push('(id_kelas IN (?) AND id_santri IS NULL)');
      params.push(kelasIds);
    }
    if (santriIds.length > 0) {
      conditions.push('(id_santri IN (?))');
      params.push(santriIds);
    }

    sql += conditions.join(' OR ') + ') ORDER BY tanggal_publikasi DESC, id_kabar DESC';

    const [rows] = await db.query(sql, params);
    res.json({ status: 'success', data: rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 15. ENDPOINT UBAH KATA SANDI (SEMUA ROLE: ADMIN, USTADZ, WALI) & RESET ADMIN
app.put('/api/users/password', async (req, res) => {
  const { role, id, id_user, username, password_lama, password_baru } = req.body;
  try {
    if (!password_baru || password_baru.length < 4) {
      return res.status(400).json({ status: 'error', message: 'Kata sandi baru minimal 4 karakter.' });
    }

    const targetRole = role || 'admin';
    const targetId = id || id_user;

    if (targetRole === 'ustadz') {
      const [rows] = await db.query('SELECT * FROM ustadz WHERE id_ustadz = ?', [targetId]);
      if (rows.length === 0) {
        return res.status(404).json({ status: 'error', message: 'Akun ustadz tidak ditemukan.' });
      }
      if (password_lama && rows[0].password !== password_lama) {
        return res.status(401).json({ status: 'error', message: 'Kata sandi lama tidak sesuai.' });
      }
      await db.query('UPDATE ustadz SET password = ? WHERE id_ustadz = ?', [password_baru, targetId]);
      return res.json({ status: 'success', message: 'Kata sandi Ustadz berhasil diperbarui!' });
    }

    if (targetRole === 'wali') {
      const [rows] = await db.query('SELECT * FROM wali_murid WHERE id_wali = ?', [targetId]);
      if (rows.length === 0) {
        return res.status(404).json({ status: 'error', message: 'Akun wali santri tidak ditemukan.' });
      }
      if (password_lama && rows[0].password !== password_lama) {
        return res.status(401).json({ status: 'error', message: 'Kata sandi lama tidak sesuai.' });
      }
      await db.query('UPDATE wali_murid SET password = ? WHERE id_wali = ?', [password_baru, targetId]);
      return res.json({ status: 'success', message: 'Kata sandi Wali Santri berhasil diperbarui!' });
    }

    let rows = [];
    if (targetId) {
      [rows] = await db.query('SELECT * FROM users WHERE id_user = ?', [targetId]);
    }
    if (rows.length === 0 && username) {
      [rows] = await db.query('SELECT * FROM users WHERE username = ?', [username]);
    }

    if (rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Akun pengguna tidak ditemukan.' });
    }

    const isMatch =
      !password_lama ||
      rows[0].password === password_lama ||
      (await bcrypt.compare(password_lama, rows[0].password));

    if (!isMatch) {
      return res.status(401).json({ status: 'error', message: 'Kata sandi lama tidak sesuai.' });
    }

    await db.query('UPDATE users SET password = ? WHERE id_user = ?', [password_baru, rows[0].id_user]);
    res.json({ status: 'success', message: 'Kata sandi berhasil diperbarui di database!' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.put('/api/admin/reset-password', async (req, res) => {
  const { role, id } = req.body;
  const defaultPass = '123456';
  try {
    if (role === 'ustadz') {
      await db.query('UPDATE ustadz SET password = ? WHERE id_ustadz = ?', [defaultPass, Number(id)]);
      return res.json({ status: 'success', message: `Kata sandi Ustadz direset ke "${defaultPass}".` });
    }
    if (role === 'wali') {
      await db.query('UPDATE wali_murid SET password = ? WHERE id_wali = ?', [defaultPass, Number(id)]);
      return res.json({ status: 'success', message: `Kata sandi Wali Santri direset ke "${defaultPass}".` });
    }
    res.status(400).json({ status: 'error', message: 'Peran akun tidak valid.' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.get('/api/wali', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT w.id_wali, w.nama_wali, w.no_hp, w.email,
             GROUP_CONCAT(s.nama_santri SEPARATOR ', ') AS nama_anak
      FROM wali_murid w
      LEFT JOIN santri s ON w.id_wali = s.id_wali
      GROUP BY w.id_wali, w.nama_wali, w.no_hp, w.email
      ORDER BY w.nama_wali ASC
    `);
    res.json({ status: 'success', data: rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 16. ENDPOINT DATA USTADZ
app.get('/api/ustadz', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM ustadz');
    res.json({ status: 'success', data: rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 17. ENDPOINT PROFIL PUBLIK LEMBAGA (GET & PUT)
app.get('/api/profil', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM profil_lembaga WHERE id = 1 LIMIT 1');
    if (rows.length === 0) {
      return res.json({ status: 'success', data: null });
    }
    const row = rows[0];
    let parsedMisi = [];
    let parsedStruktur = [];
    try {
      parsedMisi = typeof row.misi === 'string' ? JSON.parse(row.misi) : row.misi;
    } catch (_) {
      parsedMisi = [];
    }
    try {
      parsedStruktur = typeof row.struktur === 'string' ? JSON.parse(row.struktur) : row.struktur;
    } catch (_) {
      parsedStruktur = [];
    }

    res.json({
      status: 'success',
      data: {
        nama_lembaga: row.nama_lembaga,
        sub_lokasi: row.sub_lokasi,
        deskripsi_profil: row.deskripsi_profil,
        visi: row.visi,
        misi: parsedMisi,
        struktur: parsedStruktur,
        filosofi_logo: row.filosofi_logo,
        logo_url: row.logo_url || '',
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.put('/api/profil', async (req, res) => {
  const {
    nama_lembaga,
    sub_lokasi,
    deskripsi_profil,
    visi,
    misi,
    struktur,
    filosofi_logo,
    logo_url,
  } = req.body;

  try {
    const misiJson = JSON.stringify(misi || []);
    const strukturJson = JSON.stringify(struktur || []);

    await db.query(
      `INSERT INTO profil_lembaga
        (id, nama_lembaga, sub_lokasi, deskripsi_profil, visi, misi, struktur, filosofi_logo, logo_url)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        nama_lembaga = VALUES(nama_lembaga),
        sub_lokasi = VALUES(sub_lokasi),
        deskripsi_profil = VALUES(deskripsi_profil),
        visi = VALUES(visi),
        misi = VALUES(misi),
        struktur = VALUES(struktur),
        filosofi_logo = VALUES(filosofi_logo),
        logo_url = VALUES(logo_url)`,
      [
        nama_lembaga,
        sub_lokasi,
        deskripsi_profil,
        visi,
        misiJson,
        strukturJson,
        filosofi_logo,
        logo_url || null,
      ]
    );

    res.json({ status: 'success', message: 'Profil publik berhasil disimpan ke database!' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server backend berjalan di port ${PORT}`);
});