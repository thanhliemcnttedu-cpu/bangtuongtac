import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Coffee, Copy, MapPin, MessageCircle, ZoomIn } from 'lucide-react';
import { ModalShell } from './ModalShell';

const ACCOUNT = '3627058363';
const QR = '/tac-gia/qr-bidv.webp';
const PHOTO = '/tac-gia/anh-tac-gia.webp';
const QR_ALT = 'Mã QR chuyển khoản BIDV tới tài khoản 3627058363, chủ tài khoản Nguyen Thanh Liem';

/** Thông tin tác giả phần mềm và mã QR ủng hộ (mở từ nút "Tác giả" ở thanh điều hướng). */
export function AuthorModal({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  // Đưa chuột vào (hoặc chạm) mã QR: hiện bản phóng to giữa màn hình để quét cho dễ.
  const [zoom, setZoom] = useState<null | 'qr' | 'photo'>(null);
  const zoomOn = (what: 'qr' | 'photo') => ({
    'aria-pressed': zoom === what,
    onMouseEnter: () => setZoom(what), onMouseLeave: () => setZoom(null), onFocus: () => setZoom(what), onBlur: () => setZoom(null),
    onClick: () => setZoom((z) => (z === what ? null : what)),
  });
  const copy = async (): Promise<void> => {
    try { await navigator.clipboard.writeText(ACCOUNT); setCopied(true); window.setTimeout(() => setCopied(false), 2500); } catch { /* trình duyệt chặn chép: người dùng tự chép số đang hiện */ }
  };
  return (
    <ModalShell title="Tác giả phần mềm" onClose={onClose} maxWidth="max-w-5xl">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <div className="flex items-center gap-5">
            <button type="button" aria-label="Phóng to ảnh tác giả" {...zoomOn('photo')} className="relative shrink-0 cursor-zoom-in overflow-hidden rounded-3xl border-2 border-brand-200 shadow-soft transition hover:border-brand-500 hover:shadow-lift">
              <img src={PHOTO} alt="Ảnh tác giả Nguyễn Thanh Liêm" width={144} height={144} className="h-28 w-28 object-cover object-[60%_20%] sm:h-36 sm:w-36" />
              <span className="absolute bottom-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-brand-700 shadow-soft"><ZoomIn className="h-4 w-4" aria-hidden /></span>
            </button>
            <div className="min-w-0">
              <p className="text-sm font-bold uppercase tracking-wide text-ink-2">Tác giả</p>
              <p className="text-2xl font-extrabold leading-tight text-ink sm:whitespace-nowrap sm:text-3xl">Nguyễn Thanh Liêm</p>
              <p className="mt-1.5 flex items-center gap-1.5 text-base text-ink-2 sm:whitespace-nowrap"><MapPin className="h-5 w-5 shrink-0 text-brand-700" aria-hidden /> Xã Tân Uyên, tỉnh Lai Châu</p>
              <p className="mt-1 text-xs text-ink-3">Đưa chuột vào (hoặc chạm) ảnh để xem rõ hơn.</p>
            </div>
          </div>
          <a href="https://zalo.me/0888358363" target="_blank" rel="noopener noreferrer" className="btn-ghost w-full justify-start whitespace-nowrap !min-h-[54px] text-lg">
            <MessageCircle className="h-5 w-5" aria-hidden /> Số Zalo: <b className="font-extrabold">0888.358.363</b>
          </a>
          <div className="space-y-2 rounded-2xl bg-amber-50 px-5 py-4 text-base leading-relaxed text-amber-950">
            <p className="flex items-start gap-2 font-bold"><Coffee className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" aria-hidden /> <span className="text-balance">Để duy trì hoạt động của trang web, bạn có thể donate cho tác giả một ly cà phê cũng được ạ.</span></p>
            <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1">
              <dt className="whitespace-nowrap text-amber-900/80">Ngân hàng</dt><dd className="whitespace-nowrap font-extrabold">BIDV</dd>
              <dt className="whitespace-nowrap text-amber-900/80">Chủ tài khoản</dt><dd className="whitespace-nowrap font-extrabold">NGUYEN THANH LIEM</dd>
              <dt className="whitespace-nowrap text-amber-900/80">Số tài khoản</dt><dd className="select-all whitespace-nowrap font-mono text-2xl font-extrabold tracking-wider text-ink">{ACCOUNT}</dd>
            </dl>
            <button type="button" onClick={() => void copy()} className="btn-ghost btn-sm whitespace-nowrap">{copied ? <><Check className="h-3.5 w-3.5" aria-hidden /> Đã chép</> : <><Copy className="h-3.5 w-3.5" aria-hidden /> Chép số tài khoản</>}</button>
          </div>
        </div>
        <figure className="mx-auto w-full max-w-[340px] text-center">
          <button type="button" aria-label="Phóng to mã QR" {...zoomOn('qr')}
            className="block w-full cursor-zoom-in overflow-hidden rounded-2xl border-2 border-brand-200 bg-white transition hover:border-brand-500 hover:shadow-lift">
            <img src={QR} alt={QR_ALT} className="w-full" />
          </button>
          <figcaption className="mt-1.5 flex items-center justify-center gap-1.5 text-sm text-ink-2"><ZoomIn className="h-4 w-4" aria-hidden /> Đưa chuột vào (hoặc chạm) mã QR để phóng to</figcaption>
        </figure>
      </div>
      <div className="mt-5 flex justify-end"><button type="button" onClick={onClose} className="btn-primary">Đóng</button></div>
      {zoom && createPortal(
        <div className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center bg-ink/60 p-3" aria-hidden>
          <img src={zoom === 'qr' ? QR : PHOTO} alt="" className="pop-in h-auto rounded-3xl bg-white shadow-lift" style={{ width: zoom === 'qr' ? 'min(94vw, 94dvh * 1029 / 1260, 900px)' : 'min(94vw, 94dvh * 1448 / 1086, 1448px)' }} />
        </div>,
        document.body,
      )}
    </ModalShell>
  );
}
