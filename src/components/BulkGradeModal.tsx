import { useState } from 'react';
import { Check } from 'lucide-react';
import type { SubmissionCard } from '../types/board';
import { parseGrade } from '../lib/grade';
import { ModalShell } from './ModalShell';
import { StarsInput } from './StarRating';

interface Props {
  cards: SubmissionCard[];
  /** Lớp học: gọi "học sinh"; tập huấn, tổ: gọi "người nộp". */
  isClass: boolean;
  onStars: (cardId: string, stars: number) => Promise<void>;
  onGrade: (cardId: string, grade: number | null, note: string) => Promise<void>;
  onClose: (doneCount: number) => void;
}

/**
 * Chấm đồng loạt cho các bài đã chọn: tặng sao, cho điểm, viết lời phê một lần cho cả nhóm.
 * Mục nào để trống thì giữ nguyên ở từng bài; mục nào điền thì ghi cho mọi bài đã chọn (đè lên cái cũ).
 */
export function BulkGradeModal({ cards, isClass, onStars, onGrade, onClose }: Props) {
  const [stars, setStars] = useState(0);
  const [grade, setGrade] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [error, setError] = useState('');

  const g = parseGrade(grade);
  const hasGrade = g.ok && g.value !== null;
  const hasNote = note.trim() !== '';
  const nothing = stars === 0 && !hasGrade && !hasNote;
  const overStars = stars > 0 ? cards.filter((c) => c.teacherStars !== undefined).length : 0;
  const overGrade = hasGrade ? cards.filter((c) => c.grade !== undefined).length : 0;
  const overNote = hasNote ? cards.filter((c) => (c.teacherNote ?? '') !== '').length : 0;
  const names = cards.map((c) => c.authorName.trim()).filter(Boolean);

  const apply = async (): Promise<void> => {
    if (!g.ok) { setError('Điểm từ 0 đến 10.'); return; }
    setError(''); setBusy(true); setDone(0);
    let ok = 0;
    const failed: string[] = [];
    for (const c of cards) {
      try {
        if (stars > 0 && c.teacherStars !== stars) await onStars(c.id, stars);
        if (hasGrade || hasNote) await onGrade(c.id, hasGrade ? g.value : c.grade ?? null, hasNote ? note.trim() : c.teacherNote ?? '');
        ok += 1;
      } catch { failed.push(c.authorName || 'một bài'); }
      setDone((n) => n + 1);
    }
    setBusy(false);
    if (failed.length > 0) { setError(`Đã chấm ${ok} bài. Chưa lưu được ${failed.length} bài: ${failed.slice(0, 8).join(', ')}${failed.length > 8 ? '…' : ''}. Bạn bấm lại để thử lần nữa.`); return; }
    onClose(ok);
  };

  return (
    <ModalShell title={`Chấm đồng loạt ${cards.length} bài`} onClose={() => { if (!busy) onClose(0); }} maxWidth="max-w-xl">
      <div className="space-y-4">
        <p className="rounded-2xl bg-brand-50 px-3 py-2 text-sm text-ink-2">
          Áp dụng cho <b className="text-ink">{cards.length} bài</b> của: {names.slice(0, 12).join(', ')}{names.length > 12 ? ` và ${names.length - 12} ${isClass ? 'em' : 'người'} khác` : ''}.
          <span className="mt-1 block text-xs">Mục nào để trống thì giữ nguyên ở từng bài.</span>
        </p>

        <div>
          <p className="field-label">Tặng sao</p>
          <div className="flex flex-wrap items-center gap-3">
            <StarsInput label="Số sao tặng cho các bài đã chọn" value={stars} onChange={(n) => setStars(n === stars ? 0 : n)} disabled={busy} />
            <span className="text-sm text-ink-2">{stars > 0 ? `${stars}/5 sao cho mỗi bài` : 'Chưa chọn: giữ nguyên sao'}</span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
          <div>
            <label htmlFor="bg-grade" className="field-label">Điểm /10</label>
            <input id="bg-grade" inputMode="decimal" className="input text-center font-extrabold" value={grade} placeholder="—" disabled={busy} aria-invalid={!g.ok}
              onChange={(e) => { setGrade(e.target.value); setError(''); }} />
            {!g.ok && <p className="mt-1 text-xs font-bold text-rose-700">Điểm từ 0 đến 10.</p>}
          </div>
          <div>
            <label htmlFor="bg-note" className="field-label">{isClass ? 'Lời nhận xét chung của giáo viên' : 'Lời nhận xét chung'}</label>
            <textarea id="bg-note" rows={3} maxLength={300} className="input min-h-[84px] py-2" value={note} disabled={busy} placeholder={isClass ? 'Ví dụ: Cả tổ làm bài cẩn thận, trình bày đẹp. Lần sau các em nhớ ghi tên bài.' : 'Viết nhận xét chung cho các bài đã chọn…'}
              onChange={(e) => setNote(e.target.value)} />
            <p className="text-right text-xs text-ink-3">{note.length}/300</p>
          </div>
        </div>

        {(overStars > 0 || overGrade > 0 || overNote > 0) && (
          <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm font-bold text-amber-900">
            Sẽ ghi đè: {[overStars > 0 && `sao của ${overStars} bài`, overGrade > 0 && `điểm của ${overGrade} bài`, overNote > 0 && `lời phê của ${overNote} bài`].filter(Boolean).join(', ')} đã chấm trước đó.
          </p>
        )}
        {busy && <progress className="h-2 w-full accent-brand-600" value={done} max={cards.length} aria-label="Tiến độ chấm" />}
        {error && <p role="alert" className="text-sm font-bold text-rose-700">{error}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => onClose(0)} disabled={busy} className="btn-ghost">Hủy</button>
          <button type="button" onClick={() => void apply()} disabled={busy || nothing || !g.ok} className="btn-primary">
            <Check className="h-4 w-4" aria-hidden /> {busy ? `Đang chấm ${done}/${cards.length}…` : `Chấm ${cards.length} bài`}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
