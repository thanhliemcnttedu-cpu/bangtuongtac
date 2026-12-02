import { useState } from 'react';
import type { ReactNode } from 'react';
import { ModalShell } from './ModalShell';

interface Props {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  /** Hành động nguy hiểm: nút đỏ. */
  danger?: boolean;
  /** Bắt người dùng gõ đúng chữ này mới cho xác nhận (dùng cho thao tác không hoàn tác được). */
  requireText?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** Hộp xác nhận dùng chung cho các thao tác phá hủy: nói rõ hậu quả, nút ghi rõ việc, có thể bắt gõ chữ xác nhận. */
export function ConfirmModal({ title, children, confirmLabel, danger = false, requireText, onConfirm, onClose }: Props) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Bỏ dấu rồi mới so: bộ gõ đặt dấu kiểu cũ (XOÁ) hay kiểu mới (XÓA), gõ không dấu (XOA) hoặc DELETE đều được.
  const plain = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  const ok = !requireText || plain(typed) === plain(requireText) || plain(typed) === 'delete';
  const hint = requireText && plain(requireText) === 'xoa' ? 'XÓA (hoặc XOÁ, XOA, DELETE)' : requireText;

  const go = async (): Promise<void> => {
    setBusy(true);
    setError('');
    try { await onConfirm(); } catch (e) { setError(e instanceof Error ? e.message : 'Thao tác không thành công.'); setBusy(false); }
  };

  return (
    <ModalShell title={title} onClose={onClose} maxWidth="max-w-xl">
      <div className="space-y-3 text-base leading-relaxed text-ink-2">{children}</div>
      {requireText && (
        <div className="mt-4">
          <label htmlFor="cf-text" className="field-label !text-base">Gõ <span className="text-rose-700">{hint}</span> để xác nhận</label>
          <input id="cf-text" className="input !min-h-[54px] !text-lg font-bold uppercase tracking-wide" value={typed} onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && ok && !busy) void go(); }} autoComplete="off" autoFocus placeholder="XÓA" />
          {typed.trim() !== '' && !ok && <p className="mt-1 text-sm font-bold text-rose-700">Chưa đúng. Gõ XOA (không cần dấu) cũng được.</p>}
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm font-bold text-rose-700">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="btn-ghost">Hủy</button>
        <button type="button" disabled={!ok || busy} onClick={() => void go()}
          className={danger ? 'btn bg-rose-600 text-white shadow-soft hover:bg-rose-700' : 'btn-primary'}>
          {busy ? 'Đang thực hiện…' : confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
}
