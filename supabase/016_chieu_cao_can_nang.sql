begin;

alter table public.players
 add column if not exists chieu_cao numeric(5,2),
 add column if not exists can_nang numeric(5,2);

alter table public.players
 drop constraint if exists players_chieu_cao_check,
 drop constraint if exists players_can_nang_check;

alter table public.players
 add constraint players_chieu_cao_check
  check(chieu_cao is null or (chieu_cao >= 50 and chieu_cao <= 250)),
 add constraint players_can_nang_check
  check(can_nang is null or (can_nang >= 20 and can_nang <= 300));

drop view if exists public.v_thong_ke_cau_thu;
create view public.v_thong_ke_cau_thu with(security_invoker=on) as
select p.id player_id,p.ho_ten,p.so_ao,p.vi_tri,p.anh_url,p.chieu_cao,p.can_nang,p.dang_hoat_dong,
 (select count(distinct x.match_id) from (
  select mp.match_id from public.match_players mp where mp.player_id=p.id and mp.attendance_status='co_mat'
  union select g.match_id from public.goals g where g.player_id=p.id
  union select a.match_id from public.assists a where a.player_id=p.id
 ) x join public.matches m on m.id=x.match_id
 where public.trang_thai_tran_theo_ngay(m.ngay_thi_dau,m.trang_thai_thu_cong,m.ngay_chinh_trang_thai)='da_thi_dau')::int so_tran,
 (select count(*) from public.goals g join public.matches m on m.id=g.match_id
  where g.player_id=p.id and public.trang_thai_tran_theo_ngay(m.ngay_thi_dau,m.trang_thai_thu_cong,m.ngay_chinh_trang_thai)='da_thi_dau')::int ban_thang,
 (select count(*) from public.assists a join public.matches m on m.id=a.match_id
  where a.player_id=p.id and public.trang_thai_tran_theo_ngay(m.ngay_thi_dau,m.trang_thai_thu_cong,m.ngay_chinh_trang_thai)='da_thi_dau')::int kien_tao,
 (select count(*) from public.match_players mp join public.matches m on m.id=mp.match_id
  where mp.player_id=p.id and mp.attendance_status='vang_mat'
   and public.trang_thai_tran_theo_ngay(m.ngay_thi_dau,m.trang_thai_thu_cong,m.ngay_chinh_trang_thai)='da_thi_dau')::int so_buoi_vang,
 (select count(*) from public.match_players mp join public.matches m on m.id=mp.match_id
  where mp.player_id=p.id and mp.attendance_status='co_phep'
   and public.trang_thai_tran_theo_ngay(m.ngay_thi_dau,m.trang_thai_thu_cong,m.ngay_chinh_trang_thai)='da_thi_dau')::int so_buoi_co_phep,
 (select count(*) from public.match_players mp join public.matches m on m.id=mp.match_id
  where mp.player_id=p.id and mp.attendance_status='chua_ghi_nhan'
   and public.trang_thai_tran_theo_ngay(m.ngay_thi_dau,m.trang_thai_thu_cong,m.ngay_chinh_trang_thai)='da_thi_dau')::int so_buoi_chua_ghi_nhan,
 (select count(*) from public.match_players mp join public.matches m on m.id=mp.match_id
  where mp.player_id=p.id and mp.la_xuat_sac_nhat
   and public.trang_thai_tran_theo_ngay(m.ngay_thi_dau,m.trang_thai_thu_cong,m.ngay_chinh_trang_thai)='da_thi_dau')::int xuat_sac,
 p.loai_thanh_vien
from public.players p;

grant select on public.v_thong_ke_cau_thu to anon,authenticated;
notify pgrst,'reload schema';
commit;
