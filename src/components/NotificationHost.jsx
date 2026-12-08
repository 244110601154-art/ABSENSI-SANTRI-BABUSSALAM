import React, { useEffect, useState, useCallback } from 'react';
import { AlertTriangle, Trash2, Info, CheckCircle2, XCircle } from 'lucide-react';
import { subscribe } from '../lib/notify';

const ICONS = { success: CheckCircle2, warning: AlertTriangle, error: XCircle, info: Info };
const BTN_TEXT = { success: 'Oke', warning: 'Mengerti', error: 'Tutup', info: 'Oke' };

/** Popup status di tengah layar. Ditutup manual (tombol / ketuk latar / Esc) - tanpa hitung mundur. */
function StatusPopup({ item, onClose }) {
  const [leaving, setLeaving] = useState(false);
  const Icon = ICONS[item.tone] || Info;

  const close = useCallback(() => {
    setLeaving(true);
    setTimeout(onClose, 220);
  }, [onClose]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  return (
    <div className={`status-overlay ${leaving ? 'dialog-fade-out' : 'dialog-fade-in'}`} onClick={close}>
      <div
        role={item.tone === 'error' ? 'alertdialog' : 'dialog'}
        className={`status-card alert-${item.tone} ${leaving ? 'status-out' : 'status-in'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <span className={`status-icon icon-${item.tone}`}>
          <Icon size={34} strokeWidth={2} />
        </span>
        <h3 className="mt-4 text-base font-extrabold" style={{ color: 'var(--a-title)' }}>{item.title}</h3>
        <p className="mt-1.5 text-xs text-gray-600 leading-relaxed">{item.message}</p>
        <button type="button" autoFocus onClick={close} className="status-btn">
          {item.buttonText || BTN_TEXT[item.tone] || 'Oke'}
        </button>
      </div>
    </div>
  );
}

function ConfirmDialog({ dialog, onDone }) {
  const [leaving, setLeaving] = useState(false);
  const danger = dialog.tone === 'danger';
  const tone = danger ? 'error' : dialog.tone === 'info' ? 'info' : 'warning';
  const Icon = danger ? Trash2 : dialog.tone === 'info' ? Info : AlertTriangle;

  const finish = (value) => {
    setLeaving(true);
    setTimeout(() => { dialog.resolve(value); onDone(); }, 220);
  };

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') finish(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`status-overlay ${leaving ? 'dialog-fade-out' : 'dialog-fade-in'}`} onClick={() => finish(false)}>
      <div className={`status-card alert-${tone} ${leaving ? 'status-out' : 'status-in'}`} onClick={(e) => e.stopPropagation()}>
        <span className={`status-icon icon-${tone}`}>
          <Icon size={32} strokeWidth={2} />
        </span>
        <h3 className="mt-4 text-base font-extrabold" style={{ color: 'var(--a-title)' }}>{dialog.title}</h3>
        {dialog.message && <p className="mt-1.5 text-xs text-gray-600 leading-relaxed">{dialog.message}</p>}
        <div className="grid grid-cols-2 gap-2.5 w-full mt-5">
          <button type="button" onClick={() => finish(false)} className="py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold border border-gray-200">
            {dialog.cancelText}
          </button>
          <button
            type="button"
            onClick={() => finish(true)}
            className="py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#0B6E99] to-[#3A89BC] shadow-md"
          >
            {dialog.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function NotificationHost() {
  const [queue, setQueue] = useState([]);
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    return subscribe((ev) => {
      if (ev.kind === 'toast') {
        setQueue((prev) =>
          prev.some((t) => t.message === ev.toast.message && t.tone === ev.toast.tone) ? prev : [...prev, ev.toast]
        );
      }
      if (ev.kind === 'dismiss') setQueue((prev) => prev.filter((t) => t.id !== ev.id));
      if (ev.kind === 'confirm') setDialog(ev.dialog);
    });
  }, []);

  const next = queue[0];
  return (
    <>
      {next && <StatusPopup key={next.id} item={next} onClose={() => setQueue((prev) => prev.slice(1))} />}
      {dialog && <ConfirmDialog key={dialog.id} dialog={dialog} onDone={() => setDialog(null)} />}
    </>
  );
}
