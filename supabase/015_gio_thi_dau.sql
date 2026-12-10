begin;

alter table public.matches add column if not exists gio_thi_dau time;
alter table public.matches add column if not exists thoi_luong_tran numeric;

do $$
begin
 if not exists (
  select 1 from pg_constraint
  where conname='matches_thoi_luong_tran_check'
 ) then
  alter table public.matches add constraint matches_thoi_luong_tran_check
   check(thoi_luong_tran is null or thoi_luong_tran in (1,1.5,2));
 end if;
end$$;

drop view if exists public.v_buoi_bong;
create view public.v_buoi_bong with(security_invoker=on) as
select m.id match_id,m.season_id,m.ngay_thi_dau,m.gio_thi_dau,m.thoi_luong_tran,m.doi_thu,m.logo_doi_thu_url,m.dia_diem,
 public.trang_thai_tran_theo_ngay(m.ngay_thi_dau,m.trang_thai_thu_cong,m.ngay_chinh_trang_thai) trang_thai,
 m.trang_thai_thu_cong,m.ban_thang,m.ban_thua,
 (select count(*) from public.match_players mp where mp.match_id=m.id and mp.attendance_status='co_mat')::int so_co_mat,
 m.ban_thang so_ban_thang
from public.matches m;

create or replace function public.save_match(p jsonb) returns bigint language plpgsql set search_path=public as $$
declare mid bigint;x jsonb;gid bigint;match_date date;match_time time;match_duration numeric;status_value text;override_value text;override_date date;player_id_value bigint;
begin
 if not is_admin() then raise exception 'Bạn không có quyền thực hiện thao tác này';end if;
 match_date:=(p->>'ngay_thi_dau')::date;
 match_time:=nullif(p->>'gio_thi_dau','')::time;
 match_duration:=nullif(p->>'thoi_luong_tran','')::numeric;
 if match_duration is not null and match_duration not in (1,1.5,2) then
  raise exception 'Thời lượng trận chỉ được chọn 1, 1.5 hoặc 2 giờ';
 end if;
 status_value:=coalesce(p->>'trang_thai','chua_thi_dau');
 override_value:=nullif(p->>'trang_thai_thu_cong','');
 override_date:=case when override_value is not null then coalesce((p->>'ngay_chinh_trang_thai')::date,(now() at time zone 'Asia/Ho_Chi_Minh')::date) else null end;
 if p->>'id' is null then
  insert into matches(season_id,ngay_thi_dau,gio_thi_dau,thoi_luong_tran,doi_thu,dia_diem,ban_thang,ban_thua,trang_thai,trang_thai_thu_cong,ngay_chinh_trang_thai)
  values((p->>'season_id')::bigint,match_date,match_time,match_duration,nullif(p->>'doi_thu',''),p->>'dia_diem',coalesce((p->>'ban_thang')::int,0),coalesce((p->>'ban_thua')::int,0),status_value,override_value,override_date) returning id into mid;
 else
  mid:=(p->>'id')::bigint;
  update matches set season_id=(p->>'season_id')::bigint,ngay_thi_dau=match_date,gio_thi_dau=match_time,thoi_luong_tran=match_duration,doi_thu=nullif(p->>'doi_thu',''),
   dia_diem=p->>'dia_diem',ban_thang=coalesce((p->>'ban_thang')::int,0),ban_thua=coalesce((p->>'ban_thua')::int,0),
   trang_thai=status_value,trang_thai_thu_cong=override_value,ngay_chinh_trang_thai=override_date where id=mid;
  delete from goals where match_id=mid;
 end if;
 if p ? 'cau_thu' then
  for x in select * from jsonb_array_elements(coalesce(p->'cau_thu','[]'::jsonb)) loop
   insert into match_players(match_id,player_id,attendance_status)
   values(mid,(x->>'player_id')::bigint,coalesce(nullif(x->>'tinh_trang',''),'chua_ghi_nhan'))
   on conflict(match_id,player_id) do update set attendance_status=excluded.attendance_status;
  end loop;
  delete from match_players mp where mp.match_id=mid and not exists(
   select 1 from jsonb_array_elements(coalesce(p->'cau_thu','[]'::jsonb)) c
   where (c->>'player_id')::bigint=mp.player_id
  );
 end if;
 for x in select * from jsonb_array_elements(coalesce(p->'ban_thang_ca_nhan','[]'::jsonb)) loop
  player_id_value:=(x->>'player_id')::bigint;
  if not exists(select 1 from match_players mp where mp.match_id=mid and mp.player_id=player_id_value and mp.attendance_status='co_mat') then
   raise exception 'Cầu thủ ghi bàn phải được điểm danh có mặt';
  end if;
  insert into goals(match_id,player_id,phut) values(mid,player_id_value,(x->>'phut')::int) returning id into gid;
  if nullif(x->>'kien_tao','') is not null then
   insert into assists(goal_id,match_id,player_id) values(gid,mid,(x->>'kien_tao')::bigint);
  end if;
 end loop;
 return mid;
end$$;

grant select on public.v_buoi_bong to anon,authenticated;
notify pgrst,'reload schema';
commit;
