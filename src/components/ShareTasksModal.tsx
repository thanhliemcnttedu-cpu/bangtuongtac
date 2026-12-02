import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, ExternalLink, Link2, Mail, RefreshCw, ShieldAlert, Trash2, UserPlus } from 'lucide-react';
import type { BoardStore } from '../hooks/useBoardStore';
import type { BoardData, CollabRole } from '../types/board';
import { newShareKey, shareUrl } from '../lib/taskShare';
import { ModalShell } from './ModalShell';
import { EmailSuggestions } from './EmailSuggestions';
import { SECTION_NAME, knownShareEmails, sectionRole } from '../lib/shareEmails';
import type { ShareSection } from '../lib/shareEmails';

type Mode = 'off' | 'view' | 'edit';

/**
 * Chia sẻ "Công việc của tôi" bằng link: tắt, chỉ xem, hoặc xem và sửa. Link chỉ cho ĐỌC; việc sửa chỉ làm được sau khi
 * đăng nhập đúng Gmail chủ tài khoản. Tắt chia sẻ hoặc tạo link mới thì link cũ ngừng hoạt động.
 */
export function ShareTasksModal({ store, section, onClose, onChanged }: { store: BoardStore; /** Mở từ mục nào thì chia sẻ đúng mục đó: Công việc của tôi hoặc Lịch. */ section: ShareSection; onClose: () => void; onChanged: (msg: string) => void }) {
  const gmailOnly = section === 'lich';
  const board = store.boards.find((b) => b.settings.personal && !b.deletedAt && (b.access ?? 'owner') === 'owner');
  const share = board?.settings.taskShare;
  const mode: Mode = share?.mode ?? 'off';
  const url = share ? shareUrl(share.key) : '';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState('');

  useEffect(() => {
    let alive = true;
    if (!url) { setQr(''); return; }
    QRCode.toDataURL(url, { width: 360, margin: 1, color: { dark: '#0a1730', light: '#ffffff' } }).then((d) => { if (alive) setQr(d); }).catch(() => { if (alive) setQr(''); });
    return () => { alive = false; };
  }, [url]);

  const save = async (next: Mode, regenerate = false): Promise<void> => {
    setBusy(true); setError('');
    try {
      const b = board ?? await store.ensurePersonalBoard();
      const settings = { ...b.settings };
      if (next === 'off') delete settings.taskShare;
      else settings.taskShare = { mode: next, key: regenerate || !b.settings.taskShare ? newShareKey() : b.settings.taskShare.key };
      await store.updateMeta(b.id, { title: b.title, goals: b.goals, settings });
      onChanged(next === 'off' ? 'Đã tắt chia sẻ. Link cũ không còn dùng được.' : regenerate ? 'Đã tạo link mới. Link cũ không còn dùng được.' : next === 'view' ? 'Đã bật chia sẻ chỉ xem.' : 'Đã bật chia sẻ xem và sửa.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Không lưu được cài đặt chia sẻ.'); } finally { setBusy(false); }
  };

  const copy = async (): Promise<void> => {
    try { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2500); } catch { setError('Không sao chép tự động được. Hãy bôi đen link và sao chép thủ công.'); }
  };

  const opts = useMemo(() => [
    { id: 'off' as Mode, label: 'Không chia sẻ', hint: 'Chỉ mình tôi xem khi đăng nhập.' },
    { id: 'view' as Mode, label: 'Chỉ xem', hint: 'Ai có link đều xem được, kể cả tôi khi mở link. Phù hợp để xem trên máy tính bảng dùng chung, không sợ sửa nhầm.' },
    { id: 'edit' as Mode, label: 'Xem và sửa (khi đăng nhập đúng Gmail của tôi)', hint: 'Người có link chỉ xem. Riêng tôi, đăng nhập đúng Gmail chủ tài khoản thì có nút “Chỉnh sửa” để sửa.' },
  ], []);

  return (
    <ModalShell title={`Chia sẻ ${SECTION_NAME[section]}`} onClose={onClose} maxWidth="max-w-2xl">
      <div className="space-y-4">
        <GmailShare store={store} board={board} section={section} onChanged={onChanged} />
        {!gmailOnly && <>
        <h3 className="flex items-center gap-1.5 border-t border-brand-100 pt-4 text-base font-extrabold"><Link2 className="h-5 w-5 text-brand-700" aria-hidden /> Chia sẻ bằng link</h3>
        {!store.isReal && <p role="status" className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-bold text-amber-900">Bản mẫu: chưa nối máy chủ nên link chỉ để minh họa, chưa mở được.</p>}
        <fieldset className="space-y-2">
          <legend className="field-label">Chế độ chia sẻ</legend>
          {opts.map((o) => (
            <label key={o.id} className={`flex cursor-pointer items-start gap-2 rounded-2xl border-2 p-3 transition ${mode === o.id ? 'border-brand-600 bg-brand-50' : 'border-brand-100 hover:border-brand-300'}`}>
              <input type="radio" name="ts-mode" className="mt-1 h-4 w-4 shrink-0 accent-brand-600" checked={mode === o.id} disabled={busy} onChange={() => void save(o.id)} />
              <span className="min-w-0"><span className="block text-sm font-extrabold">{o.label}</span><span className="block text-xs text-ink-2">{o.hint}</span></span>
            </label>
          ))}
        </fieldset>

        {share && (
          <div className="space-y-3 rounded-2xl border border-brand-100 bg-white p-3">
            <div>
              <label htmlFor="ts-url" className="field-label flex items-center gap-1"><Link2 className="h-4 w-4 text-brand-700" aria-hidden /> Link chia sẻ</label>
              <div className="flex flex-wrap gap-2">
                <input id="ts-url" className="input min-w-0 flex-1 basis-60" readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
                <button type="button" onClick={() => void copy()} className="btn-primary max-lg:min-h-[44px]">{copied ? <><Check className="h-4 w-4" aria-hidden /> Đã chép</> : <><Copy className="h-4 w-4" aria-hidden /> Sao chép</>}</button>
                <a href={url} target="_blank" rel="noopener noreferrer" className="btn-ghost max-lg:min-h-[44px]"><ExternalLink className="h-4 w-4" aria-hidden /> Mở thử</a>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {qr && <img src={qr} alt="Mã QR của link chia sẻ" className="h-36 w-36 rounded-xl ring-1 ring-brand-100" />}
              <div className="min-w-0 flex-1 space-y-2 text-xs text-ink-2">
                <p>Quét mã QR bằng điện thoại hoặc máy tính bảng để xem ngay.</p>
                <button type="button" disabled={busy} onClick={() => { if (window.confirm('Tạo link mới? Link và mã QR cũ sẽ ngừng hoạt động ngay.')) void save(mode, true); }} className="btn-ghost btn-sm max-lg:!min-h-[44px]"><RefreshCw className="h-3.5 w-3.5" aria-hidden /> Tạo link mới</button>
              </div>
            </div>
          </div>
        )}

        <p className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-900"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>Ai có link đều xem được toàn bộ công việc riêng, ghi chú, đầu việc, kết quả và tệp đính kèm của bạn. Chỉ gửi cho người tin cậy hoặc thiết bị của bạn. Khi không cần nữa, hãy tắt chia sẻ hoặc tạo link mới.</span></p>
        {error && <p role="alert" className="text-sm font-bold text-rose-700">{error}</p>}
        </>}
        <div className="flex justify-end"><button type="button" onClick={onClose} className="btn-ghost">Đóng</button></div>
      </div>
    </ModalShell>
  );
}

const ROLE_TEXT: Record<CollabRole, string> = { viewer: 'Chỉ xem', editor: 'Được sửa' };
const OTHER: Record<ShareSection, ShareSection> = { viec: 'lich', lich: 'viec' };
const WHAT: Record<ShareSection, string> = { viec: 'công việc riêng (kèm đầu việc, ghi chú, tệp đính kèm)', lich: 'thời khóa biểu và lịch công tác' };

/**
 * Chia sẻ một mục (Công việc của tôi hoặc Lịch) theo Gmail. Chia sẻ ở mục nào chỉ có hiệu lực ở mục đó:
 * quyền từng mục ghi trong cài đặt bảng việc riêng (shareSections), quyền trên bảng là quyền cao nhất của các mục.
 * Chủ tài khoản đổi quyền hoặc ngừng bất cứ lúc nào.
 */
function GmailShare({ store, board, section, onChanged }: { store: BoardStore; board?: BoardData; section: ShareSection; onChanged: (msg: string) => void }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<CollabRole>('viewer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Lời mời đang chờ: nếu chưa có bảng việc riêng thì tạo trước, đến lượt vẽ sau (bảng đã vào danh sách) mới mời.
  const [pending, setPending] = useState<{ email: string; role: CollabRole } | null>(null);
  const list = (board?.collaborators ?? []).flatMap((c) => { const r = board ? sectionRole(board, c.email, section) : undefined; return r ? [{ email: c.email, role: board?.settings.shareSections?.[c.email]?.[section] ?? r }] : []; });
  const known = knownShareEmails(store.boards).filter((m) => !list.some((c) => c.email === m));

  /** Đặt quyền của một Gmail ở mục này (null = ngừng chia sẻ mục này); mục kia giữ nguyên. */
  const apply = async (b: BoardData, mail: string, r: CollabRole | null): Promise<void> => {
    const cur = (b.collaborators ?? []).find((c) => c.email === mail);
    const next = { ...(b.settings.shareSections?.[mail] ?? (cur ? { viec: cur.role, lich: cur.role } : {})) };
    if (r) next[section] = r; else delete next[section];
    const roles = Object.values(next);
    const map = { ...(b.settings.shareSections ?? {}) };
    if (roles.length === 0) {
      delete map[mail];
      if (cur) await store.removeCollaborator(b.id, mail);
    } else {
      map[mail] = next;
      const top: CollabRole = roles.includes('editor') ? 'editor' : 'viewer';
      if (!cur) await store.inviteCollaborator(b.id, mail, top);
      else if (cur.role !== top) await store.changeCollaboratorRole(b.id, mail, top);
    }
    const settings = { ...b.settings };
    if (Object.keys(map).length > 0) settings.shareSections = map; else delete settings.shareSections;
    await store.updateMeta(b.id, { title: b.title, goals: b.goals, settings });
  };

  const act = async (fn: () => Promise<void>, ok: string): Promise<void> => {
    setBusy(true); setError('');
    try { await fn(); onChanged(ok); } catch (e) { setError(e instanceof Error ? e.message : 'Không lưu được chia sẻ.'); } finally { setBusy(false); }
  };

  useEffect(() => {
    if (!pending || !board) return;
    const p = pending;
    setPending(null);
    void act(async () => { await apply(board, p.email, p.role); setEmail(''); }, `Đã chia sẻ ${SECTION_NAME[section]} với ${p.email} (${ROLE_TEXT[p.role].toLowerCase()}).`);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, board]);

  const invite = (e: FormEvent): void => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean) { setError('Hãy nhập hoặc chọn Gmail của người được chia sẻ.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { setError('Địa chỉ email chưa đúng. Ví dụ: ten@gmail.com'); return; }
    if (list.some((c) => c.email === clean)) { setError('Gmail này đã được chia sẻ mục này. Đổi quyền ở danh sách bên dưới.'); return; }
    setError('');
    setPending({ email: clean, role });
    if (!board) { setBusy(true); store.ensurePersonalBoard().catch((err: unknown) => { setPending(null); setError(err instanceof Error ? err.message : 'Không tạo được bảng việc riêng.'); }).finally(() => setBusy(false)); }
  };

  return (
    <section aria-label={`Chia sẻ ${SECTION_NAME[section]} với Gmail khác`} className="space-y-3">
      <h3 className="flex items-center gap-1.5 text-base font-extrabold"><Mail className="h-5 w-5 text-brand-700" aria-hidden /> Chia sẻ với Gmail khác</h3>
      <p className="text-sm text-ink-2">Người được chia sẻ đăng nhập bằng đúng Gmail này sẽ thấy ô <b className="text-ink">Đang xem</b> ở trang {SECTION_NAME[section]} để mở {WHAT[section]} của bạn. <b className="text-ink">Chỉ có hiệu lực ở mục {SECTION_NAME[section]}</b>: muốn chia sẻ cả {SECTION_NAME[OTHER[section]]} thì vào mục đó bấm “Chia sẻ”.</p>
      <form onSubmit={invite} noValidate className="space-y-2 rounded-2xl border-[1.5px] border-brand-100 bg-white p-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 basis-60">
            <label htmlFor="gs-email" className="field-label">Gmail của người được chia sẻ</label>
            <input id="gs-email" type="email" inputMode="email" autoComplete="off" className="input" value={email} disabled={busy} placeholder="ten@gmail.com" onChange={(e) => { setEmail(e.target.value); setError(''); }} />
          </div>
          <div>
            <label htmlFor="gs-role" className="field-label">Quyền</label>
            <select id="gs-role" className="input max-lg:!min-h-[44px]" value={role} disabled={busy} onChange={(e) => setRole(e.target.value as CollabRole)}>
              <option value="viewer">Chỉ xem</option>
              <option value="editor">Được sửa</option>
            </select>
          </div>
          <button type="submit" disabled={busy} className="btn-primary whitespace-nowrap max-lg:min-h-[44px]"><UserPlus className="h-4 w-4" aria-hidden /> Chia sẻ</button>
        </div>
        <EmailSuggestions emails={known} disabled={busy} onPick={(m) => { setEmail(m); setError(''); }} />
      </form>
      <p className="text-xs text-ink-2"><b className="text-ink">Chỉ xem:</b> đọc được, không đổi được gì. <b className="text-ink">Được sửa:</b> thêm, sửa, xóa được ở mục này.</p>
      {error && <p role="alert" className="text-sm font-bold text-rose-700">{error}</p>}
      {list.length === 0 ? <p className="rounded-2xl border border-dashed border-brand-200 bg-white/70 px-3 py-3 text-sm text-ink-2">Chưa chia sẻ {SECTION_NAME[section]} với Gmail nào.</p> : (
        <ul className="space-y-2" aria-label="Những Gmail đang được chia sẻ mục này">
          {list.map((c) => (
            <li key={c.email} className="flex flex-wrap items-center gap-2 rounded-2xl border-[1.5px] border-brand-100 bg-white px-3 py-2">
              <span className="min-w-0 flex-1 basis-48 break-all text-sm font-bold">{c.email}</span>
              <select aria-label={`Quyền của ${c.email}`} className="input !w-auto max-lg:!min-h-[44px]" value={c.role} disabled={busy || !board}
                onChange={(e) => { const r = e.target.value as CollabRole; if (board) void act(() => apply(board, c.email, r), `Đã đổi quyền của ${c.email} thành ${ROLE_TEXT[r].toLowerCase()}.`); }}>
                <option value="viewer">Chỉ xem</option>
                <option value="editor">Được sửa</option>
              </select>
              <button type="button" disabled={busy || !board} className="btn-ghost btn-sm whitespace-nowrap !text-rose-700 hover:!border-rose-300 max-lg:!min-h-[44px]"
                onClick={() => { if (board && window.confirm(`Ngừng chia sẻ ${SECTION_NAME[section]} với ${c.email}?`)) void act(() => apply(board, c.email, null), `Đã ngừng chia sẻ ${SECTION_NAME[section]} với ${c.email}.`); }}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden /> Ngừng chia sẻ
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
