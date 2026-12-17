-- =====================================================================
-- Spot-Fi — Tes RLS & Trigger Keamanan (Bagian 9 IMPLEMENTATION_PLAN.md)
-- Jalankan dengan hak superuser / postgres (membungkus dalam ROLLBACK agar bersih).
-- =====================================================================

begin;

do $$
declare
  v_user_a   uuid := '11111111-1111-4111-8111-111111111111';
  v_user_b   uuid := '22222222-2222-4222-8222-222222222222';
  v_admin    uuid := '33333333-3333-4333-8333-333333333333';

  v_place_approved uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_place_pending  uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  v_place_extra    uuid := 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  v_count    integer;
  v_status   public.place_status;
  v_outlet   public.outlet_level;
  v_failed   boolean;
  i          integer;
begin
  -- Setup user uji di auth.users (trigger on_auth_user_created otomatis buat profiles)
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values
    (v_user_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'usera@test.local', '{"full_name":"User A"}', now(), now()),
    (v_user_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'userb@test.local', '{"full_name":"User B"}', now(), now()),
    (v_admin,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@test.local', '{"full_name":"Admin"}',  now(), now());

  update public.profiles set role = 'admin' where id = v_admin;

  -- Setup 1 tempat approved dan 1 tempat pending milik User B
  insert into public.places (id, name, category, location, outlet_level, wifi_quality, status, created_by)
  values
    (v_place_approved, 'Kafe Approved Uji', 'cafe', 'SRID=4326;POINT(104.03 1.13)', 'enough', 'ok', 'approved', v_user_b),
    (v_place_pending,  'Kafe Pending Uji',  'cafe', 'SRID=4326;POINT(104.04 1.14)', 'few',    'slow', 'pending', v_user_b);

  -- 1. Anon membaca places -> hanya approved (pending tidak terlihat)
  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.jwt.claim.sub', '', true);

  select count(*) into v_count from public.places where id = v_place_approved;
  if v_count <> 1 then
    raise exception 'TEST 1 GAGAL: anon harus bisa membaca tempat approved';
  end if;

  select count(*) into v_count from public.places where id = v_place_pending;
  if v_count <> 0 then
    raise exception 'TEST 1 GAGAL: anon tidak boleh melihat tempat pending';
  end if;

  -- 2. Anon insert ke places -> ditolak
  v_failed := false;
  begin
    insert into public.places (name, category, location, outlet_level, wifi_quality, status)
    values ('Anon Place', 'cafe', 'SRID=4326;POINT(104.03 1.13)', 'few', 'ok', 'pending');
  exception when others then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'TEST 2 GAGAL: anon insert ke places seharusnya ditolak';
  end if;

  -- 3. User A insert tempat dengan status = 'approved' -> ditolak
  execute 'reset role';
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user_a::text, true);

  v_failed := false;
  begin
    insert into public.places (name, category, location, outlet_level, wifi_quality, status, created_by)
    values ('Bypass Approved', 'cafe', 'SRID=4326;POINT(104.03 1.13)', 'many', 'fast', 'approved', v_user_a);
  exception when others then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'TEST 3 GAGAL: user biasa insert status=approved seharusnya ditolak';
  end if;

  -- 4. User A membaca pending milik User B -> tidak terlihat
  select count(*) into v_count from public.places where id = v_place_pending;
  if v_count <> 0 then
    raise exception 'TEST 4 GAGAL: User A tidak boleh melihat pending milik User B';
  end if;

  -- 5. User A mengubah role miliknya -> ditolak
  v_failed := false;
  begin
    update public.profiles set role = 'admin' where id = v_user_a;
  exception when others then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'TEST 5 GAGAL: user tidak boleh mengubah kolom role miliknya';
  end if;

  -- 6. User B mengubah status tempat pending miliknya menjadi approved -> ditolak
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_b::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user_b::text, true);

  v_failed := false;
  begin
    update public.places set status = 'approved' where id = v_place_pending;
  exception when others then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'TEST 6 GAGAL: user tidak boleh mengubah status tempat menjadi approved';
  end if;

  -- 7. User A memberi vote pada tempat pending -> ditolak
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user_a::text, true);

  v_failed := false;
  begin
    insert into public.place_confirmations (place_id, user_id, vote)
    values (v_place_pending, v_user_a, 'still_correct');
  exception when others then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'TEST 7 GAGAL: user tidak boleh vote pada tempat pending';
  end if;

  -- 8. User A membuat vote di tempat approved, lalu User B mencoba mengubah vote milik User A -> ditolak
  insert into public.place_confirmations (place_id, user_id, vote, observed_outlet_level)
  values (v_place_approved, v_user_a, 'changed', 'many');

  -- Verifikasi trigger apply_confirmation langsung memperbarui places
  select outlet_level into v_outlet from public.places where id = v_place_approved;
  if v_outlet <> 'many' then
    raise exception 'TEST 8a GAGAL: trigger apply_confirmation harus memperbarui outlet_level menjadi many';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_user_b::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user_b::text, true);

  update public.place_confirmations
     set vote = 'still_correct', observed_outlet_level = null
   where place_id = v_place_approved and user_id = v_user_a;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'TEST 8b GAGAL: User B tidak boleh mengubah vote milik User A (row_count=%)', v_count;
  end if;

  -- 9. Admin approve, reject, dan hapus -> berhasil
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin::text, true);

  update public.places set status = 'approved' where id = v_place_pending;
  select status into v_status from public.places where id = v_place_pending;
  if v_status <> 'approved' then
    raise exception 'TEST 9a GAGAL: admin gagal approve tempat';
  end if;

  update public.places set status = 'rejected', rejection_reason = 'Data uji' where id = v_place_pending;
  select status into v_status from public.places where id = v_place_pending;
  if v_status <> 'rejected' then
    raise exception 'TEST 9b GAGAL: admin gagal reject tempat';
  end if;

  delete from public.places where id = v_place_pending;
  select count(*) into v_count from public.places where id = v_place_pending;
  if v_count <> 0 then
    raise exception 'TEST 9c GAGAL: admin gagal hapus tempat';
  end if;

  -- 10. Tempat ke-6 dalam 24 jam oleh non-admin -> ditolak oleh trigger rate limit
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user_a::text, true);

  for i in 1..5 loop
    insert into public.places (name, category, location, outlet_level, wifi_quality, status, created_by)
    values ('Rate Limit Place ' || i, 'cafe', 'SRID=4326;POINT(104.03 1.13)', 'few', 'ok', 'pending', v_user_a);
  end loop;

  v_failed := false;
  begin
    insert into public.places (id, name, category, location, outlet_level, wifi_quality, status, created_by)
    values (v_place_extra, 'Rate Limit Place 6', 'cafe', 'SRID=4326;POINT(104.03 1.13)', 'few', 'ok', 'pending', v_user_a);
  exception when others then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'TEST 10 GAGAL: tempat ke-6 dalam 24 jam harus ditolak oleh trigger rate limit';
  end if;

  execute 'reset role';
  raise notice 'SEMUA 10 TES RLS & TRIGGER LOLOS!';
end;
$$;

rollback;
