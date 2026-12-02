import type { BoardData, RosterMember, TaskItem } from '../types/board';
import { isAssigned, targetsMember } from './lessons';
import { periodRange } from './periodReport';
import type { PeriodKind, PeriodRange } from './periodReport';
import { buildTaskReport } from './taskReport';

/** done: đúng hạn · late: nộp muộn · debt: quá hạn chưa nộp · open: chưa nộp, còn hạn · na: không được giao. */
export type CellState = 'done' | 'late' | 'debt' | 'open' | 'na';

export interface MatrixCell { state: CellState; at?: string; revised?: boolean }
export interface MatrixRow {
  member: RosterMember;
  cells: MatrixCell[];
  done: number;
  late: number;
  debt: number;
  open: number;
  /** Việc đã quá hạn từ trước kỳ đang xem mà vẫn chưa nộp. */
  carried: string[];
  /** Việc không đặt hạn mà chưa nộp. */
  noDue: string[];
}
export interface Matrix {
  range: PeriodRange;
  /** Việc có hạn rơi vào kỳ, xếp theo hạn. */
  tasks: { task: TaskItem; done: number; total: number }[];
  rows: MatrixRow[];
  /** Số người còn nợ (quá hạn trong kỳ hoặc từ kỳ trước), tổng lượt nợ, tổng lượt đang chờ. */
  owing: number;
  debts: number;
  waiting: number;
}

/** Bảng người × việc của một tuần / tháng, kèm phần còn đọng ngoài kỳ. Người nợ nhiều xếp trên. */
export function buildMatrix(board: BoardData, kind: PeriodKind, offset: number, now: number): Matrix {
  const range = periodRange(kind, offset, now);
  const due = (t: TaskItem): number => (t.dueAt ? Date.parse(t.dueAt) : NaN);
  const live = board.tasks.filter((t) => t.progress !== 'cancelled' && isAssigned(t, now));
  const reports = new Map(live.map((t) => [t.id, buildTaskReport(board, t)]));
  const inRange = live.filter((t) => due(t) >= range.from.getTime() && due(t) < range.to.getTime()).sort((a, b) => due(a) - due(b));
  // Chỉ tính nợ cũ khi hạn đã qua thật sự (xem kỳ tương lai thì việc kỳ này chưa phải nợ).
  const before = live.filter((t) => due(t) < Math.min(range.from.getTime(), now));
  const undated = live.filter((t) => !t.dueAt);
  const entry = (t: TaskItem, id: string) => reports.get(t.id)?.done.find((d) => d.member.id === id);
  const lacks = (t: TaskItem, m: RosterMember): boolean => targetsMember(t, m) && !entry(t, m.id);

  const rows = board.roster.map((member): MatrixRow => {
    const cells = inRange.map((t): MatrixCell => {
      if (!targetsMember(t, member)) return { state: 'na' };
      const d = entry(t, member.id);
      if (d) return { state: d.late ? 'late' : 'done', at: d.card.resubmittedAt ?? d.card.submittedAt, revised: !!d.card.resubmittedAt };
      return { state: due(t) < now ? 'debt' : 'open' };
    });
    const count = (s: CellState): number => cells.filter((c) => c.state === s).length;
    return {
      member, cells, done: count('done'), late: count('late'), debt: count('debt'), open: count('open'),
      carried: before.filter((t) => lacks(t, member)).map((t) => t.label),
      noDue: undated.filter((t) => lacks(t, member)).map((t) => t.label),
    };
  }).sort((a, b) => (b.debt + b.carried.length) - (a.debt + a.carried.length) || (b.open + b.noDue.length) - (a.open + a.noDue.length) || a.member.name.localeCompare(b.member.name, 'vi', { numeric: true }));

  return {
    range,
    tasks: inRange.map((task) => ({ task, done: reports.get(task.id)?.done.length ?? 0, total: reports.get(task.id)?.total ?? 0 })),
    rows,
    owing: rows.filter((r) => r.debt + r.carried.length > 0).length,
    debts: rows.reduce((n, r) => n + r.debt + r.carried.length, 0),
    waiting: rows.reduce((n, r) => n + r.open + r.noDue.length, 0),
  };
}

export const CELL_TEXT: Record<CellState, string> = { done: 'Đúng hạn', late: 'Nộp muộn', debt: 'Còn nợ', open: 'Đang chờ', na: '' };

/** Bảng chữ để xuất Excel: một dòng mỗi người, một cột mỗi việc. */
export function matrixRows(m: Matrix, stamp: (iso: string) => string): (string | number)[][] {
  return [
    ['STT', 'Họ tên', 'Chức vụ', ...m.tasks.map((t) => t.task.label), 'Đã nộp', 'Nộp muộn', 'Còn nợ trong kỳ', 'Đang chờ', 'Nợ từ kỳ trước', 'Việc chưa có hạn'],
    ...m.rows.map((r, i) => [
      i + 1, r.member.name, r.member.role ?? '',
      ...r.cells.map((c) => (c.at ? `${CELL_TEXT[c.state]} ${stamp(c.at)}${c.revised ? ' (nộp lại)' : ''}` : CELL_TEXT[c.state])),
      r.done + r.late, r.late, r.debt, r.open, r.carried.join('; '), r.noDue.join('; '),
    ]),
  ];
}
