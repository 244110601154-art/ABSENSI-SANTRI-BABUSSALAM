-- phpMyAdmin SQL Dump
-- version 5.2.0
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Nov 29, 2026 at 04:40 AM
-- Server version: 8.0.30
-- PHP Version: 8.1.10

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `rumah_quran_babussalam`
--

-- --------------------------------------------------------

--
-- Table structure for table `absensi`
--

CREATE TABLE `absensi` (
  `id_absensi` int NOT NULL,
  `id_santri` int NOT NULL,
  `id_jadwal` int NOT NULL,
  `tanggal` date NOT NULL,
  `jam_absen` time NOT NULL,
  `status` enum('hadir','alpa','izin') NOT NULL,
  `keterangan` text NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `absensi`
--

INSERT INTO `absensi` (`id_absensi`, `id_santri`, `id_jadwal`, `tanggal`, `jam_absen`, `status`, `keterangan`) VALUES
(1, 1, 1, '2026-11-04', '12:30:00', 'hadir', ''),
(2, 3, 2, '2026-11-09', '12:30:00', 'alpa', ''),
(3, 3, 3, '2026-11-09', '12:30:00', 'izin', '');

-- --------------------------------------------------------

--
-- Table structure for table `jadwal`
--

CREATE TABLE `jadwal` (
  `id_jadwal` int NOT NULL,
  `id_kelas` int NOT NULL,
  `hari` varchar(10) NOT NULL,
  `jam_mulai` time NOT NULL,
  `jam_selesai` time NOT NULL,
  `kegiatan` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `jadwal`
--

INSERT INTO `jadwal` (`id_jadwal`, `id_kelas`, `hari`, `jam_mulai`, `jam_selesai`, `kegiatan`) VALUES
(1, 1, 'rabu', '12:30:00', '14:00:00', 'belajar membaca'),
(2, 2, 'sabtu', '12:30:00', '14:00:00', 'belajar membaca'),
(3, 1, 'sabtu', '10:00:00', '12:00:00', 'muro\'jaah'),
(4, 2, 'sabtu', '10:00:00', '12:00:00', 'muro\'jaah');

-- --------------------------------------------------------

--
-- Table structure for table `kabar`
--

CREATE TABLE `kabar` (
  `id_kabar` int NOT NULL,
  `judul` varchar(150) NOT NULL,
  `isi` text NOT NULL,
  `tanggal_publikasi` datetime DEFAULT CURRENT_TIMESTAMP,
  `status` enum('draft','terbit') DEFAULT 'draft'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `kabar`
--

INSERT INTO `kabar` (`id_kabar`, `judul`, `isi`, `tanggal_publikasi`, `status`) VALUES
(1, 'dfghj', 'vbfgh', '2026-11-11 03:32:44', 'terbit');

-- --------------------------------------------------------

--
-- Table structure for table `kelas`
--

CREATE TABLE `kelas` (
  `id_kelas` int NOT NULL,
  `nama_kelas` varchar(50) NOT NULL,
  `keterangan` text NOT NULL,
  `id_ustadz` int NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `kelas`
--

INSERT INTO `kelas` (`id_kelas`, `nama_kelas`, `keterangan`, `id_ustadz`) VALUES
(1, 'iqro', 'membaca iqro', 1),
(2, 'al-quran', 'membaca alquran', 4);

-- --------------------------------------------------------

--
-- Table structure for table `nilai`
--

CREATE TABLE `nilai` (
  `id_nilai` int NOT NULL,
  `id_santri` int DEFAULT NULL,
  `mata_pelajaran` varchar(100) DEFAULT NULL,
  `nilai_tugas` decimal(5,2) DEFAULT NULL,
  `nilai_ujian` decimal(5,2) DEFAULT NULL,
  `nilai_akhir` decimal(5,2) DEFAULT NULL,
  `keterangan` text,
  `tanggal` date DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `nilai`
--

INSERT INTO `nilai` (`id_nilai`, `id_santri`, `mata_pelajaran`, `nilai_tugas`, `nilai_ujian`, `nilai_akhir`, `keterangan`, `tanggal`) VALUES
(1, 1, 'iqro', '100.00', '95.00', '100.00', 'lulus', '2026-11-11'),
(2, 2, 'al-quran', '94.00', '95.00', '99.00', 'lulus', '2026-11-11');

-- --------------------------------------------------------

--
-- Table structure for table `rps`
--

CREATE TABLE `rps` (
  `id_rps` int NOT NULL,
  `id_ustadz` int DEFAULT NULL,
  `id_kelas` int DEFAULT NULL,
  `pertemuan` int DEFAULT NULL,
  `materi` varchar(150) DEFAULT NULL,
  `tujuan` text,
  `metode` text,
  `tanggal` date DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `rps`
--

INSERT INTO `rps` (`id_rps`, `id_ustadz`, `id_kelas`, `pertemuan`, `materi`, `tujuan`, `metode`, `tanggal`) VALUES
(1, 1, 1, 1, 'fghjk', 'dfcvb', 'dfcvb', '2026-11-11');

-- --------------------------------------------------------

--
-- Table structure for table `santri`
--

CREATE TABLE `santri` (
  `id_santri` int NOT NULL,
  `nama_santri` varchar(100) NOT NULL,
  `jenis_kelamin` enum('p','l') NOT NULL,
  `alamat` text NOT NULL,
  `tanggal_lahir` date NOT NULL,
  `id_wali` int NOT NULL,
  `id_kelas` int NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `santri`
--

INSERT INTO `santri` (`id_santri`, `nama_santri`, `jenis_kelamin`, `alamat`, `tanggal_lahir`, `id_wali`, `id_kelas`) VALUES
(1, 'sisil', 'p', 'purbalingga', '2018-07-08', 3, 1),
(2, 'wildan', 'l', 'padamara', '2008-07-08', 4, 2),
(3, 'dindaa', 'p', 'purbalingga', '2009-07-06', 3, 2);

-- --------------------------------------------------------

--
-- Table structure for table `soal`
--

CREATE TABLE `soal` (
  `id_soal` int NOT NULL,
  `id_ujian` int NOT NULL,
  `pertanyaan` text NOT NULL,
  `pilihan_a` text,
  `pilihan_b` text,
  `pilihan_c` text,
  `pilihan_d` text,
  `kunci_jawaban` enum('A','B','C','D') DEFAULT NULL,
  `bobot` decimal(5,2) DEFAULT '1.00'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `soal`
--

INSERT INTO `soal` (`id_soal`, `id_ujian`, `pertanyaan`, `pilihan_a`, `pilihan_b`, `pilihan_c`, `pilihan_d`, `kunci_jawaban`, `bobot`) VALUES
(1, 1, 'tulislah ualng', 'fghj', 'sdfgh', 'fghj', 'dfcgvbn', 'A', '1.00');

-- --------------------------------------------------------

--
-- Table structure for table `ujian`
--

CREATE TABLE `ujian` (
  `id_ujian` int NOT NULL,
  `id_kelas` int DEFAULT NULL,
  `judul_ujian` varchar(150) DEFAULT NULL,
  `jenis_ujian` enum('latihan','uts','uas') DEFAULT NULL,
  `tanggal_mulai` datetime DEFAULT NULL,
  `tanggal_selesai` datetime DEFAULT NULL,
  `durasi_menit` int DEFAULT NULL,
  `status` enum('draft','aktif','selesai') DEFAULT 'draft'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `ujian`
--

INSERT INTO `ujian` (`id_ujian`, `id_kelas`, `judul_ujian`, `jenis_ujian`, `tanggal_mulai`, `tanggal_selesai`, `durasi_menit`, `status`) VALUES
(1, 1, 'menulis ulng', 'latihan', '2026-11-11 00:00:00', '2026-12-11 00:00:00', 24, 'aktif');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id_user` int NOT NULL,
  `username` varchar(50) NOT NULL,
  `password` varchar(255) NOT NULL,
  `nama_lengkap` varchar(100) NOT NULL,
  `role` enum('admin','ustadz','wali') NOT NULL,
  `status` enum('aktif','nonaktif') DEFAULT 'aktif',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id_user`, `username`, `password`, `nama_lengkap`, `role`, `status`, `created_at`) VALUES
(1, 'yusuf', 'mnkkbn', 'yusuff', 'ustadz', 'aktif', '2026-11-10 20:28:07'),
(2, 'akbar', '$2y$10$kdXALGV0dvpsgxozrNj7/u7/v7umT0HLVl22jMZWAxdiSjZ2fxlBG', 'akbar', 'admin', 'aktif', '2026-11-10 20:28:41'),
(3, 'dimas', 'fghjm', 'dimas', 'wali', 'nonaktif', '2026-11-10 20:29:07');

-- --------------------------------------------------------

--
-- Table structure for table `ustadz`
--

CREATE TABLE `ustadz` (
  `id_ustadz` int NOT NULL,
  `nama_ustadz` varchar(100) NOT NULL,
  `riwayat_pendidikan` varchar(100) DEFAULT NULL,
  `alamat` text,
  `tanggal_lahir` date DEFAULT NULL,
  `no_hp` varchar(20) NOT NULL,
  `email` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `ustadz`
--

INSERT INTO `ustadz` (`id_ustadz`, `nama_ustadz`, `riwayat_pendidikan`, `alamat`, `tanggal_lahir`, `no_hp`, `email`, `password`) VALUES
(1, 'yusuf', 's-2 TBA', 'karangsentul', '1878-09-26', '08647628643', 'yusuf@gmail.com', 'yusuffff'),
(2, 'dwiki', 's-1 pai', 'babakan', NULL, '08754456788', 'bugusgg@gmail.com', 'hguhnxsjhs'),
(3, 'fatih', 's-1 pai', 'padamara', '2005-01-04', '08865445678', 'nbugughu@gmail.com', 'nbuhuijoj'),
(4, 'malek', 's-2 TBA', 'kadang gampang', '2002-10-02', '08t6676788', 'nhijokp@gmail.com', 'nijok;mlnkbhg'),
(6, 'napis', 's-1 pai', 'bojong gede', '1999-10-04', '087e234567', 'hjbhjksj@gmail.com', 'nhijkl'),
(7, 'faiz', 's-1 tba', 'kutasari', '2003-04-15', '0876543212345', 'bvgfdrtyujk@gmail.com', 'bftgyuhjkl');

-- --------------------------------------------------------

--
-- Table structure for table `wali_murid`
--

CREATE TABLE `wali_murid` (
  `id_wali` int NOT NULL,
  `nama_wali` varchar(100) NOT NULL,
  `no_hp` varchar(20) NOT NULL,
  `alamat` text NOT NULL,
  `email` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `wali_murid`
--

INSERT INTO `wali_murid` (`id_wali`, `nama_wali`, `no_hp`, `alamat`, `email`, `password`) VALUES
(1, 'rara', '08292637482', 'purbalingga', 'raraysghd@gmail.com', 'rarararara'),
(2, 'caca', '08547289229', 'karang nangka', 'ctsyguahu@gmail.com', '1234567'),
(3, 'niha', '086367827636', 'purbalingga', 'bjhbusjhci@gmail.com', 'vgvhjjh'),
(4, 'meli', '087678932', 'padamara', 'njnijcijso@gmail.com', 'nbksnkmkl');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `absensi`
--
ALTER TABLE `absensi`
  ADD PRIMARY KEY (`id_absensi`),
  ADD KEY `id_santri` (`id_santri`,`id_jadwal`),
  ADD KEY `id_jadwal` (`id_jadwal`);

--
-- Indexes for table `jadwal`
--
ALTER TABLE `jadwal`
  ADD PRIMARY KEY (`id_jadwal`),
  ADD KEY `id_kelas` (`id_kelas`);

--
-- Indexes for table `kabar`
--
ALTER TABLE `kabar`
  ADD PRIMARY KEY (`id_kabar`);

--
-- Indexes for table `kelas`
--
ALTER TABLE `kelas`
  ADD PRIMARY KEY (`id_kelas`),
  ADD KEY `id_ustadz` (`id_ustadz`);

--
-- Indexes for table `nilai`
--
ALTER TABLE `nilai`
  ADD PRIMARY KEY (`id_nilai`);

--
-- Indexes for table `rps`
--
ALTER TABLE `rps`
  ADD PRIMARY KEY (`id_rps`);

--
-- Indexes for table `santri`
--
ALTER TABLE `santri`
  ADD PRIMARY KEY (`id_santri`),
  ADD KEY `id_wali` (`id_wali`,`id_kelas`),
  ADD KEY `id_kelas` (`id_kelas`);

--
-- Indexes for table `soal`
--
ALTER TABLE `soal`
  ADD PRIMARY KEY (`id_soal`),
  ADD KEY `id_ujian` (`id_ujian`);

--
-- Indexes for table `ujian`
--
ALTER TABLE `ujian`
  ADD PRIMARY KEY (`id_ujian`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id_user`),
  ADD UNIQUE KEY `username` (`username`);

--
-- Indexes for table `ustadz`
--
ALTER TABLE `ustadz`
  ADD PRIMARY KEY (`id_ustadz`);

--
-- Indexes for table `wali_murid`
--
ALTER TABLE `wali_murid`
  ADD PRIMARY KEY (`id_wali`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `absensi`
--
ALTER TABLE `absensi`
  MODIFY `id_absensi` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `jadwal`
--
ALTER TABLE `jadwal`
  MODIFY `id_jadwal` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `kabar`
--
ALTER TABLE `kabar`
  MODIFY `id_kabar` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `kelas`
--
ALTER TABLE `kelas`
  MODIFY `id_kelas` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `nilai`
--
ALTER TABLE `nilai`
  MODIFY `id_nilai` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `rps`
--
ALTER TABLE `rps`
  MODIFY `id_rps` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `santri`
--
ALTER TABLE `santri`
  MODIFY `id_santri` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `soal`
--
ALTER TABLE `soal`
  MODIFY `id_soal` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `ujian`
--
ALTER TABLE `ujian`
  MODIFY `id_ujian` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id_user` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `ustadz`
--
ALTER TABLE `ustadz`
  MODIFY `id_ustadz` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT for table `wali_murid`
--
ALTER TABLE `wali_murid`
  MODIFY `id_wali` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `absensi`
--
ALTER TABLE `absensi`
  ADD CONSTRAINT `absensi_ibfk_1` FOREIGN KEY (`id_santri`) REFERENCES `santri` (`id_santri`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `absensi_ibfk_2` FOREIGN KEY (`id_jadwal`) REFERENCES `jadwal` (`id_jadwal`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `jadwal`
--
ALTER TABLE `jadwal`
  ADD CONSTRAINT `jadwal_ibfk_1` FOREIGN KEY (`id_kelas`) REFERENCES `kelas` (`id_kelas`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `kelas`
--
ALTER TABLE `kelas`
  ADD CONSTRAINT `kelas_ibfk_1` FOREIGN KEY (`id_ustadz`) REFERENCES `ustadz` (`id_ustadz`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `santri`
--
ALTER TABLE `santri`
  ADD CONSTRAINT `santri_ibfk_1` FOREIGN KEY (`id_wali`) REFERENCES `wali_murid` (`id_wali`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `santri_ibfk_2` FOREIGN KEY (`id_kelas`) REFERENCES `kelas` (`id_kelas`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `soal`
--
ALTER TABLE `soal`
  ADD CONSTRAINT `soal_ibfk_1` FOREIGN KEY (`id_ujian`) REFERENCES `ujian` (`id_ujian`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
