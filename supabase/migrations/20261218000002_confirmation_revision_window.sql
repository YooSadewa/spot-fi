-- =====================================================================
-- Spot-Fi — Grace period revisi 15 menit untuk place_confirmations
-- =====================================================================
-- Menambahkan cycle_started_at agar user dapat merevisi konfirmasi dalam
-- 15 menit pertama setelah submit siklus baru (anti-typo/salah klik)
-- tanpa bisa me-reset timer dengan mengedit berulang kali. Setelah 15 menit,
-- konfirmasi terkunci selama 30 hari sejak cycle_started_at.

alter table public.place_confirmations
  add column cycle_started_at timestamptz not null default now();

update public.place_confirmations
   set cycle_started_at = updated_at;

create or replace function public.guard_place_confirmation()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  consensus_threshold constant integer := 3;
  revision_window constant interval := interval '15 minutes';
  cooldown_window constant interval := interval '30 days';
  matching_pending_count integer := 0;
begin
  if tg_op = 'INSERT' then
    new.cycle_started_at := now();
  elsif tg_op = 'UPDATE' then
    -- Admin melakukan moderasi (approve / reject) terhadap suara user lain
    if public.is_admin()
       and new.user_id is distinct from (select auth.uid())
       and new.review_status is distinct from old.review_status then
      new.cycle_started_at := old.cycle_started_at;
      if new.review_status in ('applied', 'rejected') then
        new.reviewed_by := (select auth.uid());
        new.reviewed_at := now();
      end if;
      return new;
    end if;

    if public.is_admin() then
      new.cycle_started_at := now();
    elsif now() <= old.cycle_started_at + revision_window then
      -- Masih dalam jendela revisi 15 menit: izinkan edit, pertahankan anchor siklus
      new.cycle_started_at := old.cycle_started_at;
    elsif now() < old.cycle_started_at + cooldown_window then
      -- Lewat 15 menit dan masih dalam masa jeda 30 hari
      raise exception 'COOLDOWN_ACTIVE: Konfirmasi untuk tempat ini hanya bisa dikirim 1 kali setiap 30 hari.';
    else
      -- Lewat 30 hari: mulai siklus konfirmasi baru dengan jendela revisi 15 menit
      new.cycle_started_at := now();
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
     and pc.updated_at > now() - cooldown_window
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
