-- =====================================================================
-- Spot-Fi — Cooldown 30 hari per user per tempat + Hybrid Consensus (Opsi C)
-- =====================================================================

-- 1. Enum & kolom moderasi untuk place_confirmations
create type public.confirmation_review_status as enum ('pending', 'applied', 'rejected');

alter table public.place_confirmations
  add column review_status public.confirmation_review_status not null default 'pending',
  add column reviewed_by   uuid references public.profiles (id) on delete set null,
  add column reviewed_at   timestamptz;

-- Data lama yang sudah ada sebelumnya sudah langsung diterapkan oleh trigger lama
update public.place_confirmations
   set review_status = 'applied'
 where review_status = 'pending';

create index place_confirmations_review_idx
  on public.place_confirmations (review_status, updated_at desc);

-- Admin boleh menyetujui / menolak usulan perubahan
create policy confirmations_update_admin on public.place_confirmations
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 2. Cooldown 30 hari per user per tempat pada place_reports (+ batas 10/hari)
create or replace function public.enforce_reports_rate_limit()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if public.is_admin() then
    return new;
  end if;

  if exists (
    select 1
    from public.place_reports
    where place_id = new.place_id
      and reporter_id = new.reporter_id
      and created_at > now() - interval '30 days'
  ) then
    raise exception 'Cooldown laporan 30 hari untuk tempat ini belum berakhir';
  end if;

  if (
    select count(*)
    from public.place_reports
    where reporter_id = new.reporter_id
      and created_at > now() - interval '1 day'
  ) >= 10 then
    raise exception 'Batas laporan harian (10) tercapai';
  end if;

  return new;
end;
$$;

-- 3. Guard & penentu status konsensus pada place_confirmations (BEFORE INSERT OR UPDATE)
--    - Non-admin: cooldown 30 hari per tempat sebelum bisa mengubah suara lagi.
--    - Non-admin tidak bisa memalsukan review_status = 'applied'.
--    - Vote 'changed' dari non-admin berstatus 'pending' sampai mencapai
--      konsensus >= 3 user berbeda (dalam 30 hari terakhir) atau disetujui admin.
create or replace function public.guard_place_confirmation()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  consensus_threshold constant integer := 3;
  matching_pending_count integer := 0;
begin
  if tg_op = 'UPDATE' then
    -- Admin melakukan moderasi (approve / reject) terhadap suara user lain
    if public.is_admin()
       and new.user_id is distinct from (select auth.uid())
       and new.review_status is distinct from old.review_status then
      if new.review_status in ('applied', 'rejected') then
        new.reviewed_by := (select auth.uid());
        new.reviewed_at := now();
      end if;
      return new;
    end if;

    -- Non-admin terkena cooldown 30 hari per tempat
    if not public.is_admin()
       and old.updated_at > now() - interval '30 days' then
      raise exception 'Cooldown konfirmasi 30 hari untuk tempat ini belum berakhir';
    end if;
  end if;

  if new.vote = 'still_correct' then
    new.observed_outlet_level := null;
    new.observed_wifi_quality := null;
    new.observed_wifi_speed_mbps := null;
    new.review_status := 'applied';
    new.reviewed_by := null;
    new.reviewed_at := null;
    return new;
  end if;

  -- Vote 'changed'
  if public.is_admin() then
    new.review_status := 'applied';
    new.reviewed_by := (select auth.uid());
    new.reviewed_at := now();
    return new;
  end if;

  select count(distinct pc.user_id)
    into matching_pending_count
    from public.place_confirmations pc
   where pc.place_id = new.place_id
     and pc.user_id <> new.user_id
     and pc.vote = 'changed'
     and pc.review_status = 'pending'
     and pc.updated_at > now() - interval '30 days'
     and pc.observed_outlet_level is not distinct from new.observed_outlet_level
     and pc.observed_wifi_quality is not distinct from new.observed_wifi_quality;

  if matching_pending_count + 1 >= consensus_threshold then
    new.review_status := 'applied';
    new.reviewed_by := null;
    new.reviewed_at := now();
  else
    new.review_status := 'pending';
    new.reviewed_by := null;
    new.reviewed_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists place_confirmations_guard on public.place_confirmations;
create trigger place_confirmations_guard
  before insert or update on public.place_confirmations
  for each row execute function public.guard_place_confirmation();

-- 4. Terapkan perubahan ke places hanya jika review_status = 'applied'
create or replace function public.apply_confirmation()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.vote = 'changed' then
    if new.review_status = 'applied'
       and (tg_op = 'INSERT' or old.review_status is distinct from 'applied' or old.updated_at is distinct from new.updated_at) then
      update public.places
         set outlet_level     = coalesce(new.observed_outlet_level, outlet_level),
             wifi_quality     = coalesce(new.observed_wifi_quality, wifi_quality),
             wifi_speed_mbps  = coalesce(new.observed_wifi_speed_mbps, wifi_speed_mbps),
             last_verified_at = now()
       where id = new.place_id;

      -- Tandai usulan pending lain yang cocok agar tidak menumpuk di antrean admin
      update public.place_confirmations
         set review_status = 'applied',
             reviewed_by   = coalesce(reviewed_by, new.reviewed_by),
             reviewed_at   = coalesce(reviewed_at, now())
       where place_id = new.place_id
         and id <> new.id
         and vote = 'changed'
         and review_status = 'pending'
         and observed_outlet_level is not distinct from new.observed_outlet_level
         and observed_wifi_quality is not distinct from new.observed_wifi_quality;
    end if;
  else
    update public.places
       set last_verified_at = now()
     where id = new.place_id;
  end if;

  return new;
end;
$$;
