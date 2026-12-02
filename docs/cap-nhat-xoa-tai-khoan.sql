-- =====================================================================
-- CẬP NHẬT: GIÁO VIÊN TỰ XÓA TÀI KHOẢN CỦA MÌNH
-- Chạy MỘT LẦN trong Supabase → SQL Editor → New query → Run. Chạy lại nhiều lần vẫn an toàn.
--   • my_account_files(): liệt kê tệp trong kho thuộc các bảng do người đang đăng nhập làm chủ
--     (trang web dùng danh sách này để xóa tệp qua kho trước khi xóa tài khoản).
--   • delete_my_account(): xóa tài khoản của CHÍNH người đang đăng nhập. Các bảng họ làm chủ,
--     bài nộp, nhận xét, danh sách lớp, nhật ký của các bảng đó bị xóa theo (on delete cascade).
--     Họ cũng bị gỡ khỏi danh sách đồng quản lý ở bảng của người khác.
--   • Không ai xóa được tài khoản của người khác bằng hai hàm này: cả hai chỉ dùng auth.uid().
--   • KHÔNG hoàn tác được.
-- =====================================================================

create or replace function public.my_account_files() returns setof text
language sql stable security definer set search_path = public as $$
  select o.name
    from storage.objects o
   where auth.uid() is not null
     and o.bucket_id = 'board-files'
     and (storage.foldername(o.name))[1] in (select b.id::text from public.boards b where b.owner_id = auth.uid());
$$;

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if uid is null then raise exception 'Cần đăng nhập để xóa tài khoản.'; end if;
  -- Gỡ khỏi danh sách đồng quản lý ở bảng của người khác (dòng mời theo Gmail không gắn user_id sẽ không tự mất).
  if mail <> '' then delete from public.board_collaborators where lower(email) = mail; end if;
  -- Xóa tài khoản: public.users → boards → bài nộp, nhận xét, danh sách… xóa theo nhờ on delete cascade.
  delete from auth.users where id = uid;
end $$;

revoke all on function public.my_account_files(), public.delete_my_account() from public, anon;
grant execute on function public.my_account_files(), public.delete_my_account() to authenticated;
