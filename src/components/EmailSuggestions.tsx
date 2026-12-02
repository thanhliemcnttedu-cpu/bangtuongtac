/** Các Gmail đã từng chia sẻ ở mục khác: bấm để điền vào ô, không phải gõ lại. */
export function EmailSuggestions({ emails, onPick, disabled }: { emails: string[]; onPick: (email: string) => void; disabled?: boolean }) {
  if (emails.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Gmail đã từng chia sẻ">
      <span className="text-xs font-bold text-ink-2">Đã từng chia sẻ, bấm để chọn:</span>
      {emails.slice(0, 12).map((m) => (
        <button key={m} type="button" disabled={disabled} onClick={() => onPick(m)} className="chip max-w-full cursor-pointer break-all bg-white text-brand-800 ring-brand-200 hover:bg-brand-50 max-lg:!min-h-[44px] max-lg:!px-3">{m}</button>
      ))}
    </div>
  );
}
