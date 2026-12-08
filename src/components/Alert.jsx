import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react';

export const TONE_ICON = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
  info: Info,
};

/**
 * Kartu pesan inline yang konsisten.
 *  success = hijau zamrud + centang  (berhasil)
 *  warning = kuning amber + segitiga (peringatan)
 *  error   = merah + silang          (gagal)
 *  info    = biru + huruf i          (informasi)
 */
export default function Alert({ tone = 'info', title, children, className = '', onClose, action }) {
  const Icon = TONE_ICON[tone] || Info;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`alert-card alert-${tone} ${className}`}>
      <span className="alert-icon">
        <Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        {title && <p className="alert-title">{title}</p>}
        <div className="alert-body">{children}</div>
      </div>
      {action}
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Tutup" className="alert-close">
          ×
        </button>
      )}
    </div>
  );
}
