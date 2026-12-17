-- =====================================================================
-- Spot-Fi — skema awal (Supabase: Postgres + PostGIS)
-- Simpan sebagai: supabase/migrations/<timestamp>_init_schema.sql
-- =====================================================================

-- 1. EXTENSIONS ------------------------------------------------------
create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- 2. ENUM TYPES ------------------------------------------------------
create type public.user_role      as enum ('user', 'admin');
create type public.place_status   as enum ('pending', 'approved', 'rejected');
create type public.place_category as enum ('cafe', 'library', 'coworking', 'campus', 'restaurant', 'other');
create type public.outlet_level   as enum ('none', 'few', 'enough', 'many');
create type public.wifi_quality   as enum ('none', 'slow', 'ok', 'fast');
create type public.confirm_vote   as enum ('still_correct', 'changed');
create type public.report_reason  as enum ('wrong_info', 'closed', 'duplicate', 'spam', 'other');
create type public.report_status  as enum ('open', 'resolved', 'dismissed');

-- 3. TABLES ----------------------------------------------------------

-- 3.1 profiles: 1 baris per akun auth (email tetap di auth.users, tidak disalin)
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Pengguna'
               check (char_length(display_name) between 1 and 60),
  avatar_url   text,
  role         public.user_role not null default 'user',
  created_at   timestamptz not null default now()
);

-- 3.2 places: tempat nugas. Nilai colokan/wifi di sini = kondisi "terkini".
create table public.places (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (char_length(name) between 2 and 120),
  category         public.place_category not null default 'other',
  address          text check (char_length(address) <= 300),
  city             text check (char_length(city) <= 100),      -- diisi otomatis (reverse geocoding), opsional
  location         extensions.geography(Point, 4326) not null,
  opening_hours    text check (char_length(opening_hours) <= 200),
  outlet_level     public.outlet_level not null,
  wifi_quality     public.wifi_quality not null,
  wifi_speed_mbps  numeric(7, 2) check (wifi_speed_mbps between 0 and 10000),
  notes            text check (char_length(notes) <= 500),
  status           public.place_status not null default 'pending',
  created_by       uuid references public.profiles (id) on delete set null,
  reviewed_by      uuid references public.profiles (id) on delete set null,
  reviewed_at      timestamptz,
  rejection_reason text check (char_length(rejection_reason) <= 300),
  last_verified_at timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index places_location_gix      on public.places using gist (location);
create index places_location_geom_gix on public.places using gist ((location::extensions.geometry));
create index places_name_trgm_idx     on public.places using gin (name extensions.gin_trgm_ops);
create index places_status_idx        on public.places (status);
create index places_city_idx          on public.places (city) where status = 'approved';
create index places_creator_idx       on public.places (created_by, created_at desc);

-- 3.3 place_confirmations: 1 suara per user per tempat ("masih benar" / "sudah berubah")
create table public.place_confirmations (
  id                       uuid primary key default gen_random_uuid(),
  place_id                 uuid not null references public.places (id) on delete cascade,
  user_id                  uuid not null references public.profiles (id) on delete cascade,
  vote                     public.confirm_vote not null,
  observed_outlet_level    public.outlet_level,
  observed_wifi_quality    public.wifi_quality,
  observed_wifi_speed_mbps numeric(7, 2) check (observed_wifi_speed_mbps between 0 and 10000),
  note                     text check (char_length(note) <= 300),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  unique (place_id, user_id),
  -- vote 'changed' wajib membawa minimal satu nilai baru
  check (
    vote = 'still_correct'
    or observed_outlet_level is not null
    or observed_wifi_quality is not null
    or observed_wifi_speed_mbps is not null
  )
);

create index place_confirmations_place_idx on public.place_confirmations (place_id, updated_at desc);

-- 3.4 place_reports: laporan data salah / spam, ditangani admin
create table public.place_reports (
  id          uuid primary key default gen_random_uuid(),
  place_id    uuid not null references public.places (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason      public.report_reason not null,
  detail      text check (char_length(detail) <= 500),
  status      public.report_status not null default 'open',
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);

-- satu laporan terbuka per user per tempat (cegah spam laporan)
create unique index place_reports_one_open_per_user
  on public.place_reports (place_id, reporter_id) where status = 'open';
create index place_reports_status_idx on public.place_reports (status, created_at desc);

-- 4. HELPER FUNCTIONS & TRIGGERS ------------------------------------

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- updated_at otomatis
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger places_set_updated_at
  before update on public.places
  for each row execute function public.set_updated_at();

create trigger place_confirmations_set_updated_at
  before update on public.place_confirmations
  for each row execute function public.set_updated_at();

-- profil dibuat otomatis saat user pertama kali login (Google)
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name',
                  new.raw_user_meta_data ->> 'name',
                  'Pengguna'), 60),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- rate limit per akun (admin dikecualikan)
create or replace function public.enforce_places_rate_limit()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if public.is_admin() then
    return new;
  end if;
  if (select count(*) from public.places
      where created_by = new.created_by
        and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Batas tambah tempat harian (5) tercapai';
  end if;
  return new;
end;
$$;

create trigger places_rate_limit
  before insert on public.places
  for each row execute function public.enforce_places_rate_limit();

create or replace function public.enforce_reports_rate_limit()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if public.is_admin() then
    return new;
  end if;
  if (select count(*) from public.place_reports
      where reporter_id = new.reporter_id
        and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Batas laporan harian (10) tercapai';
  end if;
  return new;
end;
$$;

create trigger place_reports_rate_limit
  before insert on public.place_reports
  for each row execute function public.enforce_reports_rate_limit();

-- catat siapa & kapan approve/reject; set last_verified_at saat approve
create or replace function public.set_review_meta()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and new.status in ('approved', 'rejected') then
    new.reviewed_by := (select auth.uid());
    new.reviewed_at := now();
    if new.status = 'approved' then
      new.last_verified_at := coalesce(new.last_verified_at, now());
      new.rejection_reason := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger places_review_meta
  before update on public.places
  for each row execute function public.set_review_meta();

-- konfirmasi user memperbarui kondisi terkini di tabel places.
-- 'still_correct' -> hanya memperbarui last_verified_at
-- 'changed'       -> menimpa nilai yang diamati + last_verified_at
-- Riwayat lengkap tetap tersimpan di place_confirmations.
create or replace function public.apply_confirmation()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.vote = 'changed' then
    update public.places
       set outlet_level     = coalesce(new.observed_outlet_level, outlet_level),
           wifi_quality     = coalesce(new.observed_wifi_quality, wifi_quality),
           wifi_speed_mbps  = coalesce(new.observed_wifi_speed_mbps, wifi_speed_mbps),
           last_verified_at = now()
     where id = new.place_id;
  else
    update public.places
       set last_verified_at = now()
     where id = new.place_id;
  end if;
  return new;
end;
$$;

create trigger place_confirmations_apply
  after insert or update on public.place_confirmations
  for each row execute function public.apply_confirmation();

-- 5. ROW LEVEL SECURITY ----------------------------------------------
alter table public.profiles            enable row level security;
alter table public.places              enable row level security;
alter table public.place_confirmations enable row level security;
alter table public.place_reports       enable row level security;

-- 5.1 profiles
create policy profiles_select_all on public.profiles
  for select to anon, authenticated using (true);

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- user hanya boleh mengubah nama & avatar; kolom role tidak bisa diubah dari klien
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

-- 5.2 places
create policy places_select on public.places
  for select to anon, authenticated
  using (
    status = 'approved'
    or created_by = (select auth.uid())
    or public.is_admin()
  );

create policy places_insert_own_pending on public.places
  for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'pending');

create policy places_update_own_pending on public.places
  for update to authenticated
  using (created_by = (select auth.uid()) and status = 'pending')
  with check (created_by = (select auth.uid()) and status = 'pending');

create policy places_update_admin on public.places
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy places_delete_admin on public.places
  for delete to authenticated using (public.is_admin());

revoke insert, update, delete on public.places from anon;

-- 5.3 place_confirmations
create policy confirmations_select on public.place_confirmations
  for select to anon, authenticated using (true);

create policy confirmations_insert_own on public.place_confirmations
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.places p
      where p.id = place_id and p.status = 'approved'
    )
  );

create policy confirmations_update_own on public.place_confirmations
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy confirmations_delete_own_or_admin on public.place_confirmations
  for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

revoke insert, update, delete on public.place_confirmations from anon;

-- 5.4 place_reports
create policy reports_insert_own on public.place_reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()));

create policy reports_select_own_or_admin on public.place_reports
  for select to authenticated
  using (reporter_id = (select auth.uid()) or public.is_admin());

create policy reports_update_admin on public.place_reports
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy reports_delete_admin on public.place_reports
  for delete to authenticated using (public.is_admin());

revoke all on public.place_reports from anon;

-- 6. RPC (dipanggil dari klien / Server Action) ---------------------
-- Semua security invoker: RLS tetap berlaku.

-- 6.1 marker untuk area peta yang sedang terlihat
create or replace function public.places_in_bbox(
  min_lng      double precision,
  min_lat      double precision,
  max_lng      double precision,
  max_lat      double precision,
  only_outlet  boolean default false,
  only_wifi    boolean default false,
  max_rows     integer default 500
)
returns table (
  id               uuid,
  name             text,
  category         public.place_category,
  lng              double precision,
  lat              double precision,
  outlet_level     public.outlet_level,
  wifi_quality     public.wifi_quality,
  last_verified_at timestamptz
)
language sql stable security invoker
set search_path = public, extensions
as $$
  select p.id, p.name, p.category,
         ST_X(p.location::geometry), ST_Y(p.location::geometry),
         p.outlet_level, p.wifi_quality, p.last_verified_at
  from public.places p
  where p.status = 'approved'
    and p.location::geometry && ST_MakeEnvelope(min_lng, min_lat, max_lng, max_lat, 4326)
    and (not only_outlet or p.outlet_level <> 'none')
    and (not only_wifi   or p.wifi_quality <> 'none')
  limit least(greatest(max_rows, 1), 1000);
$$;

-- 6.2 cari tempat berdasarkan nama (urut jarak dari titik tengah peta bila diberikan)
create or replace function public.search_places(
  p_query text,
  p_lng   double precision default null,
  p_lat   double precision default null,
  p_limit integer default 20
)
returns table (
  id         uuid,
  name       text,
  category   public.place_category,
  address    text,
  city       text,
  lng        double precision,
  lat        double precision,
  distance_m double precision
)
language sql stable security invoker
set search_path = public, extensions
as $$
  select p.id, p.name, p.category, p.address, p.city,
         ST_X(p.location::geometry), ST_Y(p.location::geometry),
         case when p_lng is not null and p_lat is not null
              then ST_Distance(p.location, ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography)
         end as distance_m
  from public.places p
  where p.status = 'approved'
    and (
      p.name ilike '%' || replace(replace(replace(p_query, '\', '\\'), '%', '\%'), '_', '\_') || '%'
      or similarity(p.name, p_query) > 0.25
    )
  order by distance_m nulls last, similarity(p.name, p_query) desc
  limit least(greatest(p_limit, 1), 50);
$$;

-- 6.3 cek kandidat duplikat sebelum submit (radius dekat + nama mirip)
create or replace function public.find_similar_places(
  p_name     text,
  p_lng      double precision,
  p_lat      double precision,
  p_radius_m integer default 150
)
returns table (
  id              uuid,
  name            text,
  status          public.place_status,
  distance_m      double precision,
  name_similarity real
)
language sql stable security invoker
set search_path = public, extensions
as $$
  select p.id, p.name, p.status,
         ST_Distance(p.location, ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography) as distance_m,
         similarity(p.name, p_name) as name_similarity
  from public.places p
  where p.status in ('pending', 'approved')
    and ST_DWithin(
          p.location,
          ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
          least(p_radius_m, 1000)
        )
    and similarity(p.name, p_name) > 0.3
  order by name_similarity desc, distance_m asc
  limit 5;
$$;

revoke execute on function public.find_similar_places(text, double precision, double precision, integer)
  from public, anon;
grant execute on function public.find_similar_places(text, double precision, double precision, integer)
  to authenticated;

-- 7. BOOTSTRAP ADMIN PERTAMA (jalankan manual di SQL Editor setelah login sekali)
-- update public.profiles set role = 'admin' where id = '<uuid-user-di-auth.users>';
