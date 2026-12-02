import { Eye, Pencil, Users } from 'lucide-react';
import type { PersonalView } from '../hooks/usePersonalView';

/** Ô chọn xem "Của tôi" hay của thầy cô đã chia sẻ cho Gmail của tôi; chỉ hiện khi có người chia sẻ. */
export function PersonalViewPicker({ view, id }: { view: PersonalView; id: string }) {
  if (view.shared.length === 0) return null;
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <label htmlFor={id} className="flex shrink-0 items-center gap-1 text-sm font-bold text-ink-2"><Users className="h-4 w-4 text-brand-700" aria-hidden /> Đang xem</label>
      <select id={id} className="input !min-h-[40px] min-w-0 max-w-[26rem] font-bold max-lg:!min-h-[44px]" value={view.other?.id ?? ''} onChange={(e) => view.pick(e.target.value)}>
        <option value="">Của tôi</option>
        {view.shared.map((b) => <option key={b.id} value={b.id}>Của {b.ownerEmail ?? 'thầy cô khác'} ({view.roleOf(b) === 'editor' ? 'được sửa' : 'chỉ xem'})</option>)}
      </select>
    </span>
  );
}

/** Dải báo đang xem của người khác và mình có quyền gì. */
export function PersonalViewBanner({ view, what }: { view: PersonalView; what: string }) {
  if (!view.other) return null;
  const edit = view.canEdit;
  return (
    <p role="status" className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border-2 px-3 py-2 text-sm font-bold ${edit ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-amber-300 bg-amber-50 text-amber-900'}`}>
      {edit ? <Pencil className="h-4 w-4 shrink-0" aria-hidden /> : <Eye className="h-4 w-4 shrink-0" aria-hidden />}
      <span className="min-w-0 flex-1 basis-48 break-words">Bạn đang xem {what} của <b className="font-extrabold">{view.other.ownerEmail ?? 'thầy cô khác'}</b>: {edit ? 'được thêm, sửa, xóa.' : 'chỉ xem, không sửa được.'}</span>
      <button type="button" onClick={() => view.pick('')} className="btn-ghost btn-sm ml-auto max-lg:!min-h-[44px]">Về của tôi</button>
    </p>
  );
}
