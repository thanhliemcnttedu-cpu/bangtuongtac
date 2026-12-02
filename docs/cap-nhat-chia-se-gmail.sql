-- =====================================================================
-- CẬP NHẬT: CHIA SẺ "CÔNG VIỆC CỦA TÔI" VÀ "LỊCH" VỚI GMAIL KHÁC
-- Chạy MỘT LẦN trong Supabase -> SQL Editor -> New query -> Run. Chạy lại nhiều lần vẫn an toàn.
-- Không thêm bảng, không đổi dữ liệu. Chỉ thêm quyền ĐỌC cho người được chia sẻ ở chế độ "Chỉ xem"
-- (người "Được sửa" đã ghi được nhờ các chính sách sẵn có), và thu hẹp Hồ sơ cá nhân về đúng chủ tài khoản.
--
-- Cách quay lại:
--   drop policy if exists timetables_read on public.timetables;
--   drop policy if exists timetable_entries_read on public.timetable_entries;
--   drop policy if exists timetable_notes_read on public.timetable_notes;
--   drop policy if exists calendar_events_read on public.calendar_events;
--   drop policy if exists task_items_read on public.task_items;
--   drop policy if exists task_logs_member_read on public.task_logs;
--   (Hồ sơ: chạy lại docs/cap-nhat-ho-so.sql để trả chính sách cũ.)
-- =====================================================================

do $$
declare
  t text;
begin
  -- 1) Người được chia sẻ (kể cả "Chỉ xem") đọc được lịch và đầu việc của bảng việc riêng đã chia sẻ cho họ.
  foreach t in array array['timetables', 'timetable_entries', 'timetable_notes', 'calendar_events', 'task_items'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists %I on public.%I', t || '_read', t);
      execute format('create policy %I on public.%I for select using (public.is_board_member(board_id))', t || '_read', t);
    end if;
  end loop;

  -- 2) Nhật ký tiến độ của công việc: người được chia sẻ đọc được, vẫn không ai sửa hay xóa được.
  if to_regclass('public.task_logs') is not null then
    drop policy if exists task_logs_member_read on public.task_logs;
    create policy task_logs_member_read on public.task_logs for select using (public.is_board_member(board_id));
  end if;

  -- 3) Hồ sơ cá nhân nằm cùng bảng việc riêng: chỉ CHỦ tài khoản đọc và ghi, người được chia sẻ không chạm tới.
  if to_regclass('public.profile_docs') is not null then
    drop policy if exists profile_docs_manage on public.profile_docs;
    create policy profile_docs_manage on public.profile_docs for all
      using (public.is_board_owner(board_id)) with check (public.is_board_owner(board_id));
  end if;
end $$;
