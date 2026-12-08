export const USTADZ_LIST = [
  { id: 'u1', inisial: 'UAF', nama: 'Ustadz Ahmad Fauzi', hp: '0813-7788-1020' },
  { id: 'u2', inisial: 'UFM', nama: 'Ustadz Ferry Mahyani', hp: '0813-7788-1021' },
  { id: 'u3', inisial: 'UHA', nama: 'Ustadz Husni Alfian', hp: '0813-7788-1022' },
  { id: 'u4', inisial: 'UTRB', nama: 'Ustadz Takhmid Rahmat Basuki', hp: '0813-7788-1023' },
];

export const KELAS_LIST = [
  // Sesi 13.00 - Anak Dini
  { id: 'k1', nama: 'Iqra 1', jenjang: 'Anak Dini', jam: '13.00 - 14.00', ustadzId: 'u1', ustadz: 'Ustadz Ahmad Fauzi' },
  { id: 'k2', nama: 'Iqra 2', jenjang: 'Anak Dini', jam: '13.00 - 14.00', ustadzId: 'u2', ustadz: 'Ustadz Ferry Mahyani' },
  { id: 'k3', nama: 'Iqra 3', jenjang: 'Anak Dini', jam: '13.00 - 14.00', ustadzId: 'u3', ustadz: 'Ustadz Husni Alfian' },
  { id: 'k4', nama: 'Iqra 4', jenjang: 'Anak Dini', jam: '13.00 - 14.00', ustadzId: 'u4', ustadz: 'Ustadz Takhmid Rahmat Basuki' },
  // Sesi 14.00 - Anak
  { id: 'k5', nama: 'Iqra 5', jenjang: 'Anak', jam: '14.00 - 15.00', ustadzId: 'u1', ustadz: 'Ustadz Ahmad Fauzi' },
  { id: 'k6', nama: 'Iqra 6', jenjang: 'Anak', jam: '14.00 - 15.00', ustadzId: 'u2', ustadz: 'Ustadz Ferry Mahyani' },
  { id: 'k7', nama: "Al-Qur'an 1", jenjang: 'Anak', jam: '14.00 - 15.00', ustadzId: 'u3', ustadz: 'Ustadz Husni Alfian' },
  { id: 'k8', nama: "Al-Qur'an 2", jenjang: 'Anak', jam: '14.00 - 15.00', ustadzId: 'u4', ustadz: 'Ustadz Takhmid Rahmat Basuki' },
  // Sesi 16.00 - Pra-remaja
  { id: 'k9', nama: 'Tahsin A', jenjang: 'Pra-remaja', jam: '16.00 - 17.00', ustadzId: 'u1', ustadz: 'Ustadz Ahmad Fauzi' },
  { id: 'k10', nama: 'Tahsin B', jenjang: 'Pra-remaja', jam: '16.00 - 17.00', ustadzId: 'u2', ustadz: 'Ustadz Ferry Mahyani' },
  { id: 'k11', nama: 'Tajwid A', jenjang: 'Pra-remaja', jam: '16.00 - 17.00', ustadzId: 'u3', ustadz: 'Ustadz Husni Alfian' },
  { id: 'k12', nama: 'Tajwid B', jenjang: 'Pra-remaja', jam: '16.00 - 17.00', ustadzId: 'u4', ustadz: 'Ustadz Takhmid Rahmat Basuki' },
  // Sesi 20.00 - Remaja
  { id: 'k13', nama: 'Tahfidz A', jenjang: 'Remaja', jam: '19.30 - 20.30', ustadzId: 'u1', ustadz: 'Ustadz Ahmad Fauzi' },
  { id: 'k14', nama: 'Tahfidz B', jenjang: 'Remaja', jam: '19.30 - 20.30', ustadzId: 'u2', ustadz: 'Ustadz Ferry Mahyani' },
  { id: 'k15', nama: 'Tajwid C', jenjang: 'Remaja', jam: '19.30 - 20.30', ustadzId: 'u3', ustadz: 'Ustadz Husni Alfian' },
  { id: 'k16', nama: 'Tahsin C', jenjang: 'Remaja', jam: '19.30 - 20.30', ustadzId: 'u4', ustadz: 'Ustadz Takhmid Rahmat Basuki' },
];

export const INITIAL_SANTRI = [
  { id: 's1', inisial: 'MA', nama: 'Muhammad Akbar', tglLahir: '2016-05-12', jk: 'Laki-laki', jenjang: 'Anak', kelas: 'Iqra 5', jam: '14.00', ustadz: 'Ustadz Ahmad Fauzi', wali: 'Bapak Budi', hpWali: '0812-1111-2222', status: 'Aktif' },
  { id: 's2', inisial: 'AAP', nama: 'Azka Aqila Praja', tglLahir: '2015-02-03', jk: 'Laki-laki', jenjang: 'Anak Dini', kelas: 'Iqra 2', jam: '13.00', ustadz: 'Ustadzah Herry Mahyani', wali: 'Bapak Apri Susanto', hpWali: '0856-9194-8224', status: 'Aktif' },
  { id: 's3', inisial: 'ZAS', nama: 'Zakila Ayu Saourti', tglLahir: '2015-08-15', jk: 'Perempuan', jenjang: 'Pra-remaja', kelas: 'Tahsin A', jam: '16.00', ustadz: 'Ustadz Husni Alfian', wali: 'Bapak Nuryanto', hpWali: '0858-1745-3445', status: 'Sakit' },
  { id: 's4', inisial: 'NFAZ', nama: 'Nadhira Faezia Az Zahra', tglLahir: '2015-11-29', jk: 'Perempuan', jenjang: 'Anak', kelas: "Al-Qur'an 1", jam: '14.00', ustadz: 'Ustadz Takhmid Rahmat Basuki', wali: 'Ibu Yayan Nofianti', hpWali: '0857-2593-9780', status: 'Izin' },
  { id: 's5', inisial: 'AKP', nama: 'Alif Kenzi Pradipta', tglLahir: '2016-08-30', jk: 'Laki-laki', jenjang: 'Remaja', kelas: 'Tahfidz A', jam: '20.00', ustadz: 'Ustadz Ahmad Fauzi', wali: 'Ibu Safitri', hpWali: '0896-2044-5393', status: 'Alpa' },
  { id: 's6', inisial: 'MR', nama: 'Firly Chaerunnisa Rafani', tglLahir: '2016-01-30', jk: 'Perempuan', jenjang: 'Anak', kelas: 'Iqra 5', jam: '14.00', ustadz: 'Ustadz Ferry Mahyani', wali: 'Ibu Winarni', hpWali: '0813-9158-0690', status: 'Aktif' },
];