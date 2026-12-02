-- Mở rộng loại tệp đính kèm: mọi người nộp bài (học sinh, học viên, thành viên tổ) được tải tệp nén .zip, .rar, .7z;
-- thêm tệp biểu tượng .ico. Chạy một lần trong Supabase -> SQL Editor. An toàn khi chạy lại.

-- 1) Kho nhận thêm tệp nén và .ico (giữ nguyên các loại đang có).
update storage.buckets
set allowed_mime_types = (
  select array(select distinct unnest(allowed_mime_types || array['application/zip', 'application/vnd.rar', 'application/x-7z-compressed', 'image/x-icon']))
)
where id = 'board-files';

-- 2) Bỏ điều kiện "chỉ chủ bảng / đồng quản lý mới ghi được .zip .rar .7z".
--    Vẫn giữ: chỉ ghi được vào bảng đang nhận bài từ khách, hoặc người ghi là chủ / đồng quản lý.
drop policy if exists board_files_insert on storage.objects;
create policy board_files_insert on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'board-files' and public.can_upload_to_board((storage.foldername(name))[1]));
