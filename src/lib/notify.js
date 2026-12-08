// Sistem notifikasi terpusat: toast + dialog konfirmasi.
// Pakai dari mana saja:  notify.success('...'), notify.warning('...'), notify.error('...'), notify.info('...')
//                        const ya = await notify.confirm({ title, message, tone: 'danger' })
const listeners = new Set();
let seq = 0;

export const TONES = {
  success: { title: 'Berhasil' },
  warning: { title: 'Perhatian' },
  error: { title: 'Gagal' },
  info: { title: 'Informasi' },
};

function emit(event) {
  listeners.forEach((fn) => fn(event));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function push(tone, message, opts = {}) {
  if (!message) return null;
  const id = ++seq;
  emit({
    kind: 'toast',
    toast: {
      id,
      tone,
      message: String(message),
      title: opts.title || TONES[tone].title,
      duration: opts.duration ?? (tone === 'error' ? 5200 : 3800),
    },
  });
  return id;
}

// Menentukan jenis notifikasi dari isi pesan (untuk pesan yang datang dari server)
export function detectTone(message = '') {
  const m = String(message).toLowerCase();
  if (/gagal|error|tidak dapat|tidak bisa|ditolak|bentrok|salah|tidak ditemukan/.test(m)) return 'error';
  if (/wajib|belum|harus|silakan|tidak cocok|lengkapi|pilih|minimal|maksimal|sudah ada|sudah diampu/.test(m)) return 'warning';
  if (/berhasil|tersimpan|disimpan|dihapus|diperbarui|ditambahkan|dibatalkan|diganti|dikirim|direset|diubah|aktif/.test(m)) return 'success';
  return 'info';
}

export const notify = {
  success: (msg, opts) => push('success', msg, opts),
  warning: (msg, opts) => push('warning', msg, opts),
  error: (msg, opts) => push('error', msg, opts),
  info: (msg, opts) => push('info', msg, opts),
  auto: (msg, opts) => push(detectTone(msg), msg, opts),
  dismiss: (id) => emit({ kind: 'dismiss', id }),
  confirm: (opts = {}) =>
    new Promise((resolve) => {
      emit({
        kind: 'confirm',
        dialog: {
          id: ++seq,
          tone: opts.tone || 'warning', // warning | danger | info
          title: opts.title || 'Konfirmasi',
          message: opts.message || '',
          confirmText: opts.confirmText || 'Ya, lanjutkan',
          cancelText: opts.cancelText || 'Batal',
          resolve,
        },
      });
    }),
};

export default notify;

// Pesan kegagalan: validasi/isian kurang = peringatan (kuning), selain itu = gagal (merah)
export function errorTone(message = '') {
  return /wajib|harus|silakan|pilih|tidak boleh|maksimal|minimal|hanya boleh|tidak cocok|tidak valid|lengkapi|belum|kosong|lebih akhir|sudah diampu|sudah diabsen/i.test(String(message))
    ? 'warning'
    : 'error';
}
