import { useState } from 'react';
import type { BoardData, CollabRole } from '../types/board';
import { sectionRole } from '../lib/shareEmails';
import type { ShareSection } from '../lib/shareEmails';

const KEY = 'bt.personalView';

export interface PersonalView {
  /** Bảng việc riêng của chính tôi (chưa có thì undefined). */
  mine?: BoardData;
  /** Bảng việc riêng người khác chia sẻ mục này cho Gmail của tôi. */
  shared: BoardData[];
  /** Quyền của tôi ở mục này trên một bảng được chia sẻ. */
  roleOf: (b: BoardData) => CollabRole | undefined;
  /** Đang xem của người khác: bảng của họ; đang xem của tôi: null. */
  other: BoardData | null;
  /** Bảng đang xem (của người khác nếu đã chọn, không thì của tôi). */
  board?: BoardData;
  /** Được thêm, sửa, xóa ở bảng đang xem. */
  canEdit: boolean;
  /** Chọn xem của ai: '' = của tôi, còn lại là mã bảng được chia sẻ. */
  pick: (boardId: string) => void;
}

/**
 * "Công việc của tôi" và "Lịch" đang xem của ai: của tôi, hay của thầy cô đã chia sẻ đúng mục đó cho Gmail của tôi.
 * Lựa chọn giữ trong phiên trình duyệt; mục nào không được chia sẻ thì tự về "của tôi".
 */
export function usePersonalView(boards: BoardData[], section: ShareSection, myEmail: string): PersonalView {
  const [id, setId] = useState<string>(() => { try { return sessionStorage.getItem(KEY) ?? ''; } catch { return ''; } });
  const mine = boards.find((b) => b.settings.personal && !b.deletedAt && (b.access ?? 'owner') === 'owner');
  const roleOf = (b: BoardData): CollabRole | undefined => {
    if (b.access !== 'editor' && b.access !== 'viewer') return undefined;
    return myEmail ? sectionRole(b, myEmail, section) : b.access;
  };
  const shared = boards.filter((b) => b.settings.personal && !b.deletedAt && !b.archivedAt && !!roleOf(b));
  const other = shared.find((b) => b.id === id) ?? null;
  const pick = (boardId: string): void => { setId(boardId); try { sessionStorage.setItem(KEY, boardId); } catch { /* trình duyệt chặn lưu: chỉ giữ trong trang */ } };
  return { mine, shared, roleOf, other, board: other ?? mine, canEdit: !other || roleOf(other) === 'editor', pick };
}
