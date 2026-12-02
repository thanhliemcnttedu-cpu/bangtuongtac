import type { BoardData, CollabRole } from '../types/board';

/** Hai mục của bảng việc riêng được chia sẻ tách nhau: Công việc của tôi và Lịch. */
export type ShareSection = 'viec' | 'lich';
export const SECTION_NAME: Record<ShareSection, string> = { viec: 'Công việc của tôi', lich: 'Lịch' };

/**
 * Quyền của một Gmail ở một mục của bảng việc riêng. Có ghi riêng theo mục thì theo đó;
 * chia sẻ kiểu cũ (chưa ghi theo mục) thì coi như cả hai mục, theo quyền trên bảng.
 */
export function sectionRole(b: BoardData, email: string, section: ShareSection): CollabRole | undefined {
  const mail = email.trim().toLowerCase();
  const collab = (b.collaborators ?? []).find((c) => c.email.toLowerCase() === mail);
  const entry = b.settings.shareSections?.[mail];
  if (!entry) return collab?.role;
  const r = entry[section];
  if (!r) return undefined;
  // Máy chủ chỉ cho sửa khi quyền trên bảng là "editor".
  return r === 'editor' && collab && collab.role !== 'editor' ? 'viewer' : r;
}

/** Các Gmail tôi đã từng chia sẻ ở bất kỳ bảng hay mục nào (bảng do tôi làm chủ), để chọn lại không phải gõ. */
export function knownShareEmails(boards: BoardData[]): string[] {
  const set = new Set<string>();
  for (const b of boards) {
    if (b.deletedAt || (b.access ?? 'owner') !== 'owner') continue;
    for (const c of b.collaborators ?? []) set.add(c.email.toLowerCase());
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}
