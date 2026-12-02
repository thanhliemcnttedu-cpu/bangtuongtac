import { useMemo, useState } from 'react';
import { taskTitle } from '../lib/lessons';
import { Rows3, Search, SlidersHorizontal, Star, Trash2, X } from 'lucide-react';
import type { BoardData, CardStatus, FilterState, ProgressFilter, TimeFilter, ViewMode } from '../types/board';
import { classPart, normalize } from '../lib/boardLogic';
import { LayoutMenu } from './LayoutMenu';

interface Props {
  board: BoardData;
  filters: FilterState;
  view: ViewMode;
  resultCount: number;
  onChange: (patch: Partial<FilterState>) => void;
  onViewChange: (v: ViewMode) => void;
  onClear: () => void;
  isFiltered: boolean;
  /** Người xem không phải giáo viên chỉ có Lưới thẻ + Chia cột. */
  allowedViews: ViewMode[];
  /** Số bài đã nộp trong các dòng đang hiển thị (bảng danh sách còn có dòng của người chưa nộp). */
  cardCount: number;
  /** Học sinh / khách: chỉ còn ô tìm, lọc theo lớp và theo bài tập cho dễ nhìn. */
  simple?: boolean;
  /** Giáo viên: thao tác với các bài đã tích chọn. */
  bulk?: {
    count: number;
    shownCount: number;
    allShownSelected: boolean;
    tasks: { id: string; label: string }[];
    onToggleAll: () => void;
    onClear: () => void;
    onDelete: () => void;
    onMove: (taskId: string) => void;
    onStatus: (status: CardStatus) => void;
    /** Chọn nhanh một nhóm bài đang hiển thị: cả lớp, theo lớp, theo tổ, theo phân loại. */
    quick?: { group: string; label: string; ids: string[] }[];
    onPick?: (ids: string[]) => void;
    /** Mở hộp chấm đồng loạt (sao, điểm, lời nhận xét) cho các bài đã chọn. */
    onGrade?: () => void;
  };
}


const PROGRESS_OPTIONS: { value: ProgressFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả tiến trình' },
  { value: 'submitted', label: 'Đã nộp' },
  { value: 'in_progress', label: 'Đang thực hiện' },
  { value: 'pending', label: 'Chờ duyệt' },
  { value: 'not_submitted', label: 'Chưa nộp' },
  { value: 'needs_edit', label: 'Cần sửa' },
  { value: 'done', label: 'Đã hoàn thành (duyệt + tiêu biểu)' },
  { value: 'featured', label: 'Tiêu biểu' },
];

const TIME_OPTIONS: { value: TimeFilter; label: string }[] = [
  { value: 'all', label: 'Mọi thời gian' },
  { value: 'today', label: 'Hôm nay' },
  { value: '24h', label: '24 giờ qua' },
  { value: '7d', label: '7 ngày qua' },
  { value: 'session', label: 'Theo buổi…' },
];

export function MultiFilterBar({
  board, filters, view, resultCount, onChange, onViewChange, onClear, isFiltered, allowedViews, cardCount, simple = false, bulk }: Props) {
  const [focused, setFocused] = useState(false);
  // Điện thoại: các ô lọc ẩn sau nút "Bộ lọc" (kèm số điều kiện đang chọn) để không chiếm cả màn hình.
  const [openFilters, setOpenFilters] = useState(false);
  const activeCount = [filters.title, filters.taskId, filters.unitClass, filters.progress !== 'all', filters.time !== 'all'].filter(Boolean).length;

  const titles = useMemo(() => [...new Set(board.cards.map((c) => c.title))], [board.cards]);
  const isGrade = board.mode === 'classroom' && board.settings.scope === 'grade';
  // Các lớp có trong bảng cả khối: lấy từ bài đã nộp, danh sách lớp và lớp được giao bài.
  const classes = useMemo(() => {
    if (!isGrade) return [];
    const all = [...board.cards.map((c) => c.unit), ...board.roster.map((x) => x.unit), ...board.tasks.flatMap((t) => t.targetUnits ?? []), filters.unitClass].map(classPart).filter(Boolean);
    const seen = new Map<string, string>();
    all.forEach((u) => { if (!seen.has(normalize(u))) seen.set(normalize(u), u); });
    return [...seen.values()].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
  }, [isGrade, board.cards, board.roster, board.tasks, filters.unitClass]);
  const classSelect = isGrade && (
    <select aria-label="Lọc theo lớp" value={classes.find((u) => normalize(u) === normalize(filters.unitClass)) ?? ''} onChange={(e) => onChange({ unitClass: e.target.value })} className={`input ${filters.unitClass ? '!border-brand-600 font-bold' : ''}`}>
      <option value="">Tất cả các lớp</option>
      {classes.map((u) => <option key={u} value={u}>{u}</option>)}
    </select>
  );
  const taskSelect = (
    <select aria-label="Lọc theo bài tập, yêu cầu" value={filters.taskId} onChange={(e) => onChange({ taskId: e.target.value })} className={`input ${filters.taskId ? '!border-brand-600 font-bold' : ''}`}>
      <option value="">{board.mode === 'classroom' ? 'Tất cả bài tập / yêu cầu' : 'Tất cả nhiệm vụ'}</option>
      {board.tasks.map((t) => <option key={t.id} value={t.id}>{taskTitle(board, t)}</option>)}
    </select>
  );

  // Gợi ý nhanh: tên người nộp và tổ/đội/đơn vị khớp với chữ đang gõ.
  const suggestions = useMemo(() => {
    const q = normalize(filters.search);
    const units = [...new Set(board.roster.map((m) => m.unit).filter(Boolean))].map((u) => ({ kind: 'unit' as const, text: u }));
    const names = board.roster.map((m) => ({ kind: 'name' as const, text: m.name }));
    const pool = q ? [...units, ...names].filter((s) => normalize(s.text).includes(q)) : units;
    return pool.filter((s) => normalize(s.text) !== q).slice(0, 6);
  }, [filters.search, board.roster]);

  return (
    <section aria-label="Tìm kiếm và bộ lọc" className="rounded-3xl border border-brand-200/80 bg-white/90 p-3 shadow-soft max-sm:p-2.5 sm:p-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 max-sm:min-w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden />
            <input
              type="search"
              value={filters.search}
              onChange={(e) => onChange({ search: e.target.value })}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 120)}
              placeholder={board.mode === 'classroom' ? 'Tìm tên học sinh hoặc tổ…' : board.settings.scope === 'team' ? 'Tìm tên thành viên hoặc nhóm…' : 'Tìm tên giáo viên hoặc trường…'}
              aria-label="Tìm theo tên người nộp"
              className="input pl-9"
            />
            {focused && suggestions.length > 0 && (
              <ul className="pop-in absolute z-20 mt-1 w-full overflow-hidden rounded-2xl border border-brand-200 bg-white shadow-lift">
                {suggestions.map((s) => (
                  <li key={s.kind + s.text}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onChange({ search: s.text })}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-brand-50"
                    >
                      <span>{s.text}</span>
                      <span className="text-xs font-bold text-brand-700">{s.kind === 'unit' ? (board.mode === 'classroom' ? 'Tổ/Lớp' : 'Đơn vị') : 'Tên'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button type="button" onClick={() => setOpenFilters((v) => !v)} aria-expanded={openFilters} className="btn-ghost sm:!hidden">
            <SlidersHorizontal className="h-4 w-4" aria-hidden /> Bộ lọc{activeCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-extrabold text-white">{activeCount}</span>}
          </button>
          <LayoutMenu view={view} allowed={allowedViews} onChange={onViewChange} />
        </div>

        {simple ? (
          <div className={`grid grid-cols-1 gap-2 sm:grid-cols-3 ${openFilters ? '' : 'max-sm:hidden'}`}>
            {classSelect}
            {board.tasks.length > 0 && taskSelect}
            <button type="button" onClick={onClear} disabled={!isFiltered} className="btn-ghost"><X className="h-4 w-4" aria-hidden /> {isGrade ? 'Xem cả khối' : 'Xóa bộ lọc'}</button>
          </div>
        ) : (
        <div className={`grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5 ${openFilters ? '' : 'max-sm:hidden'}`}>
          {/* Bảng cả khối: lọc theo lớp thay cho lọc theo tên bài (tên bài học sinh tự đặt nên ít dùng). */}
          {isGrade ? classSelect : (
          <select aria-label="Lọc theo tên bài" value={filters.title} onChange={(e) => onChange({ title: e.target.value })} className="input">
            <option value="">Tất cả tên bài</option>
            {titles.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          )}
          {taskSelect}
          <select aria-label="Lọc theo tiến trình" value={filters.progress} onChange={(e) => onChange({ progress: e.target.value as ProgressFilter })} className="input">
            {PROGRESS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select
            aria-label="Lọc theo thời gian"
            value={filters.time}
            onChange={(e) => {
              const time = e.target.value as TimeFilter;
              onChange({ time, sessionId: time === 'session' ? filters.sessionId || board.sessions[0]?.id || '' : '' });
            }}
            className="input"
          >
            {TIME_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {filters.time === 'session' ? (
            <select aria-label="Chọn buổi" value={filters.sessionId} onChange={(e) => onChange({ sessionId: e.target.value })} className="input">
              {board.sessions.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          ) : (
            <button type="button" onClick={onClear} disabled={!isFiltered} className="btn-ghost">
              <X className="h-4 w-4" aria-hidden /> Xóa bộ lọc
            </button>
          )}
        </div>
        )}

        {bulk && bulk.shownCount > 0 && (
          <div className={`flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2 text-sm ${bulk.count > 0 ? 'bg-amber-100 ring-1 ring-amber-300' : 'bg-slate-50'}`} role="toolbar" aria-label="Chọn bài để chấm, chuyển hoặc xóa">
            <label className="flex cursor-pointer items-center gap-2 font-bold text-ink">
              <input type="checkbox" className="h-5 w-5 cursor-pointer accent-amber-600" checked={bulk.allShownSelected} onChange={bulk.onToggleAll} />
              Chọn tất cả {bulk.shownCount} bài đang hiển thị
            </label>
            {bulk.quick && bulk.quick.length > 0 && bulk.onPick && (
              <select aria-label="Chọn nhanh bài theo lớp, tổ hoặc phân loại" className="input !min-h-[38px] !w-auto max-w-full text-sm font-bold" value=""
                onChange={(e) => { const q = bulk.quick?.[Number(e.target.value)]; if (e.target.value !== '' && q) bulk.onPick?.(q.ids); e.target.value = ''; }}>
                <option value="">Chọn nhanh theo lớp, tổ, phân loại…</option>
                {[...new Set(bulk.quick.map((q) => q.group))].map((grp) => (
                  <optgroup key={grp} label={grp}>
                    {bulk.quick?.map((q, i) => (q.group === grp ? <option key={q.label} value={i}>{q.label} ({q.ids.length} bài)</option> : null))}
                  </optgroup>
                ))}
              </select>
            )}
            {bulk.count > 0 ? (
              <>
                <span className="font-extrabold text-amber-900" aria-live="polite">Đã chọn {bulk.count} bài</span>
                {bulk.onGrade && <button type="button" onClick={bulk.onGrade} className="btn-primary btn-sm"><Star className="h-3.5 w-3.5" aria-hidden /> Tặng sao, cho điểm, nhận xét {bulk.count} bài</button>}
                <select aria-label="Chuyển các bài đã chọn sang nhiệm vụ" className="input !min-h-[38px] !w-auto text-sm" value="" onChange={(e) => { if (e.target.value) bulk.onMove(e.target.value === '__none' ? '' : e.target.value); e.target.value = ''; }}>
                  <option value="">Chuyển sang nhiệm vụ…</option>
                  {bulk.tasks.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  <option value="__none">(Không thuộc nhiệm vụ nào)</option>
                </select>
                <select aria-label="Đổi trạng thái các bài đã chọn" className="input !min-h-[38px] !w-auto text-sm" value="" onChange={(e) => { if (e.target.value) bulk.onStatus(e.target.value as CardStatus); e.target.value = ''; }}>
                  <option value="">Đổi trạng thái…</option>
                  <option value="approved">Duyệt</option>
                  <option value="featured">Tiêu biểu</option>
                  <option value="needs_edit">Cần sửa</option>
                  <option value="pending">Chờ duyệt</option>
                </select>
                <button type="button" onClick={bulk.onDelete} className="btn btn-sm border-[1.5px] border-rose-300 bg-white text-rose-700 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" aria-hidden /> Xóa {bulk.count} bài đã chọn</button>
                <button type="button" onClick={bulk.onClear} className="btn-ghost btn-sm ml-auto"><X className="h-3.5 w-3.5" aria-hidden /> Bỏ chọn</button>
              </>
            ) : <span className="text-ink-2">Hoặc tích ô tròn ở góc mỗi thẻ để chọn từng bài, rồi chấm đồng loạt.</span>}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-2">
          <span aria-live="polite" className="inline-flex items-center gap-1.5">
            <Rows3 className="h-4 w-4" aria-hidden />
            {cardCount === resultCount
              ? <>Hiển thị <b className="text-ink">{resultCount}</b> bài nộp</>
              : <>Hiển thị <b className="text-ink">{resultCount}</b> dòng, trong đó <b className="text-ink">{cardCount}</b> bài đã nộp</>}
          </span>
          {filters.time === 'session' && (
            <button type="button" onClick={onClear} disabled={!isFiltered} className="btn-ghost btn-sm">
              <X className="h-3.5 w-3.5" aria-hidden /> Xóa bộ lọc
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
