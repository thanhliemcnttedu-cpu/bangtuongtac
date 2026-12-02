import type { User } from '@supabase/supabase-js';
import type { GmailAccount } from '../types/board';
import { supabase } from './supabase';

const KNOWN_KEY = 'bt.knownAccounts';

function hueFromEmail(email: string): number {
  let h = 0;
  for (const ch of email) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

export function userToAccount(user: User): GmailAccount {
  const email = user.email ?? '';
  const meta = user.user_metadata as { full_name?: string; name?: string };
  return { id: user.id, email, name: meta.full_name ?? meta.name ?? email, hue: hueFromEmail(email) };
}

/**
 * Đăng nhập Google. `prompt: 'select_account'` luôn hiện danh sách Gmail để chọn,
 * nhờ đó giáo viên đổi qua lại giữa Gmail dạy học và Gmail công tác/tập huấn.
 * `loginHint` (tùy chọn) gợi sẵn một Gmail đã dùng trước đó.
 */
export async function signInWithGoogle(loginHint?: string): Promise<void> {
  if (!supabase) throw new Error('Chưa cấu hình Supabase (.env).');
  const queryParams: Record<string, string> = { prompt: 'select_account' };
  if (loginHint) queryParams.login_hint = loginHint;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin, queryParams },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

const FILES_BUCKET = 'board-files';
const NEED_SQL = 'Chức năng xóa tài khoản chưa được cài trên máy chủ. Quản trị cần chạy tệp docs/cap-nhat-xoa-tai-khoan.sql trong Supabase.';

/** Số tệp trong kho thuộc các bảng của tài khoản đang đăng nhập (tối đa 1000 mỗi lần hỏi). Cũng là phép thử máy chủ đã cài hàm xóa tài khoản chưa. */
export async function listMyAccountFiles(): Promise<string[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('my_account_files');
  if (error) throw new Error(error.code === 'PGRST202' || /my_account_files/.test(error.message) ? NEED_SQL : `Không đọc được danh sách tệp: ${error.message}`);
  return ((data ?? []) as unknown[]).map((x) => (typeof x === 'string' ? x : String((x as { my_account_files?: string }).my_account_files ?? ''))).filter(Boolean);
}

/**
 * Xóa hẳn tài khoản đang đăng nhập: dọn tệp trong kho trước (từng lô 100 tệp), rồi gọi máy chủ xóa tài khoản
 * (các bảng, bài nộp, nhận xét của tài khoản xóa theo). Không hoàn tác được.
 */
export async function deleteMyAccount(email: string): Promise<void> {
  if (!supabase) return;
  for (let round = 0; round < 60; round += 1) {
    const files = await listMyAccountFiles();
    if (files.length === 0) break;
    for (let i = 0; i < files.length; i += 100) {
      const { data, error } = await supabase.storage.from(FILES_BUCKET).remove(files.slice(i, i + 100));
      if (error) throw new Error(`Không xóa được tệp khỏi kho: ${error.message}. Tài khoản chưa bị xóa, bạn thử lại sau.`);
      if (!data || data.length === 0) throw new Error('Kho tệp không cho xóa tệp của các bảng. Tài khoản chưa bị xóa; hãy báo quản trị kiểm tra chính sách kho.');
    }
  }
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw new Error(error.code === 'PGRST202' ? NEED_SQL : `Không xóa được tài khoản: ${error.message}`);
  try { localStorage.setItem(KNOWN_KEY, JSON.stringify(loadKnownAccounts().filter((a) => a.email !== email))); } catch { /* bỏ qua */ }
  try { await supabase.auth.signOut({ scope: 'local' }); } catch { /* phiên đã mất cùng tài khoản */ }
}

/** Danh sách Gmail đã từng đăng nhập trên trình duyệt này (chỉ email/tên, KHÔNG lưu mã phiên). */
export function loadKnownAccounts(): GmailAccount[] {
  try {
    const raw = localStorage.getItem(KNOWN_KEY);
    return raw ? (JSON.parse(raw) as GmailAccount[]) : [];
  } catch {
    return [];
  }
}

export function rememberAccount(account: GmailAccount): GmailAccount[] {
  const list = [account, ...loadKnownAccounts().filter((a) => a.email !== account.email)].slice(0, 6);
  try {
    localStorage.setItem(KNOWN_KEY, JSON.stringify(list));
  } catch {
    /* trình duyệt chặn lưu trữ: bỏ qua, chỉ mất tiện ích chuyển nhanh */
  }
  return list;
}
