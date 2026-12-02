import { useState } from 'react';
import { AlertCircle, Check, Clock, FileSpreadsheet, History } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { CELL_TEXT, matrixRows } from '../lib/periodMatrix';
import type { CellState, Matrix, MatrixRow } from '../lib/periodMatrix';
import { formatDateTime } from '../lib/lessons';
import { formatFull } from '../lib/format';
import { buildXlsx } from '../lib/xlsxWrite';

type Show = 'all' | 'owing' | 'waiting' | 'clear';

const LOOK: Record<Exclude<CellState, 'na'>, { Icon: LucideIcon; tone: string }> = {
  done: { Icon: Check, tone: 'bg-emerald-100 text-emerald-800' },
  late: { Icon: History, tone: 'bg-orange-100 text-orange-900' },
  debt: { Icon: AlertCircle, tone: 'bg-rose-100 text-rose-800' },
  open: { Icon: Clock, tone: 'bg-slate-100 text-slate-700' },
};

const owes = (r: MatrixRow): number => r.debt + r.carried.length;
const waits = (r: MatrixRow): number => r.open + r.noDue.length;

/** Bảng theo dõi của tổ trưởng, tổ phó: hàng là người, cột là việc; nhìn một lần biết ai còn nợ, còn đọng việc gì. */
export function TeamMatrix({ matrix }: { matrix: Matrix }) {
  const [show, setShow] = useState<Show>('all');
  const rows = matrix.rows.filter((r) => show === 'all' || (show === 'owing' && owes(r) > 0) || (show === 'waiting' && waits(r) > 0) || (show === 'clear' && owes(r) + waits(r) === 0));
  const chips: { id: Show; label: string }[] = [
    { id: 'all', label: `Tất cả (${matrix.rows.length})` },
    { id: 'owing', label: `Còn nợ (${matrix.owing})` },
    { id: 'waiting', label: `Còn đọng (${matrix.rows.filter((r) => waits(r) > 0).length})` },
    { id: 'clear', label: `Đã xong (${matrix.rows.filter((r) => owes(r) + waits(r) === 0).length})` },
  ];

  const exportXlsx = (): void => {
    const blob = buildXlsx([{ name: 'Theo doi', rows: matrixRows(matrix, formatFull), widths: [6, 26, 16, ...matrix.tasks.map(() => 24), 10, 10, 14, 10, 30, 30] }]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; const d = matrix.range.from;
    a.download = `theo-doi-to-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.xlsx`; // ngày theo giờ máy, toISOString lùi một ngày ở Việt Nam
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  if (matrix.rows.length === 0) return <p className="rounded-2xl bg-brand-50 p-4 text-sm">Tổ chưa có danh sách thành viên. Nhập danh sách thì mới biết ai còn nợ việc.</p>;

  return (
    <div className="space-y-3">
      <p className="rounded-2xl bg-brand-50 px-3 py-2 text-sm" aria-live="polite">
        <b className="text-rose-700">{matrix.owing} người còn nợ</b> ({matrix.debts} lượt quá hạn) · <b>{matrix.waiting}</b> lượt đang chờ
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        {chips.map((c) => (
          <button key={c.id} type="button" aria-pressed={show === c.id} onClick={() => setShow(c.id)}
            className={`btn btn-sm max-lg:min-h-[44px] ${show === c.id ? 'bg-brand-600 text-white' : 'border-[1.5px] border-brand-200 bg-white text-brand-800'}`}>{c.label}</button>
        ))}
        <button type="button" onClick={exportXlsx} className="btn-ghost btn-sm ml-auto max-lg:min-h-[44px]"><FileSpreadsheet className="h-3.5 w-3.5" aria-hidden /> Xuất Excel</button>
      </div>

      <div className="max-h-[55vh] overflow-auto rounded-2xl border-[1.5px] border-brand-100 bg-white">
        <table className="w-full border-separate border-spacing-0 text-left text-sm">
          <thead className="text-xs text-ink-2">
            <tr>
              <th scope="col" className="sticky left-0 top-0 z-20 min-w-[130px] border-b border-brand-100 bg-brand-50 px-2 py-2">Thành viên</th>
              {matrix.tasks.map((t) => (
                <th key={t.task.id} scope="col" title={t.task.label} className="sticky top-0 z-10 min-w-[104px] max-w-[140px] border-b border-brand-100 bg-brand-50 px-2 py-2 text-center align-bottom">
                  <span className="line-clamp-2 font-extrabold text-ink">{t.task.label}</span>
                  <span className="block">Hạn {formatDateTime(t.task.dueAt)}</span>
                  <span className="block font-bold">{t.done}/{t.total}</span>
                </th>
              ))}
              <th scope="col" className="sticky top-0 z-10 min-w-[200px] border-b border-brand-100 bg-brand-50 px-2 py-2">Còn nợ, còn đọng ngoài kỳ</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={matrix.tasks.length + 2} className="px-3 py-6 text-center text-ink-2">Không có ai trong mục này.</td></tr>}
            {rows.map((r) => (
              <tr key={r.member.id}>
                <th scope="row" className="sticky left-0 z-10 border-b border-brand-100 bg-white px-2 py-1.5 text-left">
                  <span className="block break-words font-bold">{r.member.name}</span>
                  <span className="block text-xs font-semibold">
                    {owes(r) > 0 ? <span className="text-rose-700">Nợ {owes(r)}</span> : <span className="text-emerald-700">Không nợ</span>}
                    {waits(r) > 0 ? <span className="text-ink-2"> · chờ {waits(r)}</span> : null}
                  </span>
                </th>
                {r.cells.map((c, i) => {
                  if (c.state === 'na') return <td key={matrix.tasks[i].task.id} className="border-b border-brand-100 px-1 py-1.5 text-center text-ink-3" aria-label="Không được giao">·</td>;
                  const { Icon, tone } = LOOK[c.state];
                  const tip = c.at ? `${CELL_TEXT[c.state]} · ${c.revised ? 'nộp lại ' : ''}${formatFull(c.at)}` : CELL_TEXT[c.state];
                  return (
                    <td key={matrix.tasks[i].task.id} className="border-b border-brand-100 px-1 py-1.5 text-center">
                      <span title={tip} className={`inline-flex min-w-[88px] flex-col items-center rounded-lg px-1.5 py-1 text-[11.5px] font-bold ${tone}`}>
                        <span className="flex items-center gap-1"><Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />{CELL_TEXT[c.state]}</span>
                        {c.at && <span className="font-semibold">{formatDateTime(c.at)}{c.revised ? ' ↻' : ''}</span>}
                      </span>
                    </td>
                  );
                })}
                <td className="border-b border-brand-100 px-2 py-1.5 text-xs">
                  {r.carried.length > 0 && <p className="font-bold text-rose-700">Nợ kỳ trước: {r.carried.join('; ')}</p>}
                  {r.noDue.length > 0 && <p className="text-ink-2">Chưa có hạn: {r.noDue.join('; ')}</p>}
                  {r.carried.length + r.noDue.length === 0 && <span className="text-ink-3">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-ink-2">↻ là bản nộp lại. Rê chuột vào ô để xem giờ đầy đủ. Trên điện thoại, vuốt ngang để xem các cột.</p>
    </div>
  );
}
