-- VisionStack Complete PostgreSQL Schema, RLS Policies, Storage & Realtime
-- Target Project: obauqhfhjnvmrorcqcjn

-- 1. Core Timestamp Helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Age Verification Helper (18+ Check)
create or replace function public.is_adult_birth_date(dob text)
returns boolean
language plpgsql
immutable
as $$
declare
  parsed_date date;
begin
  if dob is null or dob !~ '^(19|20)[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$' then
    return false;
  end if;
  parsed_date := to_date(dob, 'YYYY-MM-DD');
  return parsed_date <= (current_date - interval '18 years')::date
     and parsed_date >= (current_date - interval '120 years')::date;
exception
  when others then
    return false;
end;
$$;

-- 3. Tables
create table if not exists public.profiles (
  uid uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default '',
  photo_url text not null default '',
  role text not null default 'owner' check (role in ('owner', 'admin')),
  date_of_birth text,
  age_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admins (
  uid uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_email text,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) between 2 and 80),
  name text not null check (char_length(name) between 1 and 120),
  tagline text not null default '',
  description text not null default '',
  cuisine_type text not null default '',
  address text not null default '',
  opening_hours text not null default '',
  phone text not null default '',
  contact_email text not null default '',
  logo_url text not null default '',
  banner_url text not null default '',
  pdf_menu_url text not null default '',
  pdf_menu_name text not null default '',
  instagram_url text not null default '',
  whatsapp_number text not null default '',
  website_url text not null default '',
  google_maps_url text not null default '',
  currency_symbol text not null default '₹',
  is_active boolean not null default false,
  theme jsonb not null default '{
    "template": "atelier",
    "primaryColor": "#142B24",
    "backgroundColor": "#F9F9F6",
    "mode": "light",
    "fontFamily": "jakarta",
    "cardStyle": "elevated",
    "buttonShape": "rounded",
    "cardSpacing": "comfortable"
  }'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_restaurants_owner_id on public.restaurants(owner_id);

create table if not exists public.slugs (
  slug text primary key check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) between 2 and 80),
  restaurant_id uuid not null unique references public.restaurants(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  is_active boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.staff_assignments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  restaurant_name text not null,
  restaurant_slug text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  staff_email text not null,
  staff_name text not null,
  staff_uid uuid references auth.users(id) on delete set null,
  role text not null default 'staff' check (role = 'staff'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, staff_email)
);

create index if not exists idx_staff_assignments_email on public.staff_assignments(lower(staff_email));
create index if not exists idx_staff_assignments_owner on public.staff_assignments(owner_id);

create table if not exists public.restaurant_members (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  uid uuid not null references auth.users(id) on delete cascade,
  email text not null,
  name text not null,
  role text not null check (role in ('owner', 'manager', 'staff')),
  assignment_id uuid references public.staff_assignments(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (restaurant_id, uid)
);

create table if not exists public.restaurant_links (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  type text not null check (type in ('menu', 'google_reviews', 'pay_online', 'whatsapp', 'instagram', 'call', 'directions', 'reservation', 'website', 'custom')),
  title text not null check (char_length(title) between 1 and 80),
  subtitle text not null default '',
  url text not null default '',
  icon text not null default 'ExternalLink',
  custom_icon_url text not null default '',
  card_style text not null default 'default' check (card_style in ('default', 'featured', 'outline', 'minimal')),
  prefill_message text not null default '',
  enabled boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_restaurant_links_rest on public.restaurant_links(restaurant_id, sort_order);

create table if not exists public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_menu_categories_rest on public.menu_categories(restaurant_id, sort_order);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid not null references public.menu_categories(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  price numeric(12,2) not null default 0 check (price >= 0 and price <= 1000000),
  image_url text not null default '',
  dietary text not null default 'veg' check (dietary in ('veg', 'non-veg', 'vegan')),
  available boolean not null default true,
  featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_menu_items_rest on public.menu_items(restaurant_id, sort_order);

create table if not exists public.payment_methods (
  id text not null default 'upi-primary',
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  type text not null default 'upi' check (type = 'upi'),
  upi_id text not null default '',
  merchant_name text not null default '',
  qr_image_url text not null default '',
  instructions text not null default '',
  is_active boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (restaurant_id, id)
);

create table if not exists public.nfc_cards (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  code text not null check (code ~ '^[a-zA-Z0-9_-]+$' and char_length(code) between 2 and 40),
  label text not null check (char_length(label) between 1 and 80),
  location_tag text not null default '',
  source_type text not null default 'nfc' check (source_type in ('nfc', 'qr')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_nfc_cards_rest on public.nfc_cards(restaurant_id);

create table if not exists public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_number text not null check (char_length(table_number) between 1 and 20),
  label text not null check (char_length(label) between 1 and 80),
  code text not null check (code ~ '^[a-zA-Z0-9_-]+$' and char_length(code) between 2 and 40),
  zone text not null default '',
  seats integer not null default 4 check (seats >= 1 and seats <= 50),
  status text not null default 'available' check (status in ('available', 'occupied', 'needs_service', 'reserved', 'cleaning')),
  is_active boolean not null default true,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_dining_tables_rest on public.dining_tables(restaurant_id);

create table if not exists public.page_views (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  source text not null check (source in ('nfc', 'qr', 'direct')),
  card_code text not null default '',
  date_key text not null check (date_key ~ '^\d{4}-\d{2}-\d{2}$'),
  visitor_id text not null check (char_length(visitor_id) between 4 and 64),
  device_type text not null check (device_type in ('mobile', 'tablet', 'desktop')),
  created_at timestamptz not null default now()
);

create index if not exists idx_page_views_rest on public.page_views(restaurant_id, created_at desc);

create table if not exists public.link_clicks (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  link_id text not null,
  link_type text not null,
  link_title text not null,
  source text not null check (source in ('nfc', 'qr', 'direct')),
  card_code text not null default '',
  date_key text not null check (date_key ~ '^\d{4}-\d{2}-\d{2}$'),
  created_at timestamptz not null default now()
);

create index if not exists idx_link_clicks_rest on public.link_clicks(restaurant_id, created_at desc);

create table if not exists public.waiter_calls (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_number text not null check (char_length(table_number) between 1 and 20),
  reason text not null check (char_length(reason) between 1 and 80),
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'acknowledged', 'resolved')),
  visitor_id text not null check (char_length(visitor_id) between 4 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_waiter_calls_rest on public.waiter_calls(restaurant_id, created_at desc);

create table if not exists public.table_orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_number text not null check (char_length(table_number) between 1 and 20),
  guest_name text not null default '',
  items jsonb not null default '[]'::jsonb,
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0 and total_amount <= 1000000),
  notes text not null default '',
  status text not null default 'pending' check (status in ('pending', 'preparing', 'served', 'completed', 'canceled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'payment_sent', 'paid')),
  payment_method text not null default 'none' check (payment_method in ('none', 'upi', 'app_direct', 'cash')),
  payment_ref text not null default '',
  visitor_id text not null check (char_length(visitor_id) between 4 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_table_orders_rest on public.table_orders(restaurant_id, created_at desc);

create table if not exists public.direct_payments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_number text not null check (char_length(table_number) between 1 and 20),
  order_id uuid references public.table_orders(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0 and amount <= 1000000),
  method text not null check (method in ('upi_app', 'upi_qr', 'card', 'wallet')),
  reference_id text not null default '',
  note text not null default '',
  status text not null default 'submitted' check (status in ('submitted', 'verified', 'rejected')),
  visitor_id text not null check (char_length(visitor_id) between 4 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_direct_payments_rest on public.direct_payments(restaurant_id, created_at desc);

create table if not exists public.table_reservations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  reservation_date text not null check (reservation_date ~ '^(19|20)[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
  time_slot text not null check (char_length(time_slot) between 3 and 20),
  party_size integer not null check (party_size between 1 and 20),
  guest_name text not null check (char_length(guest_name) between 1 and 80),
  guest_phone text not null check (char_length(guest_phone) between 5 and 24),
  seating_preference text not null default 'any' check (seating_preference in ('any', 'indoor', 'window', 'patio')),
  notes text not null default '',
  assigned_table text not null default '',
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'seated', 'completed', 'canceled')),
  visitor_id text not null check (char_length(visitor_id) between 4 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_table_reservations_rest on public.table_reservations(restaurant_id, created_at desc);

create table if not exists public.subscriptions (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  plan text not null default 'starter' check (plan in ('starter', 'pro', 'enterprise')),
  requested_plan text check (requested_plan in ('starter', 'pro', 'enterprise')),
  request_note text,
  requested_at timestamptz,
  status text not null default 'pending_approval' check (status in ('pending_approval', 'trial', 'active', 'past_due', 'canceled')),
  nfc_card_limit integer not null default 10 check (nfc_card_limit between 1 and 10000),
  monthly_price numeric(10,2) not null default 499 check (monthly_price >= 0 and monthly_price <= 100000),
  due_date text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists idx_subscriptions_owner on public.subscriptions(owner_id);

create table if not exists public.payment_reminders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  restaurant_name text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_email text not null,
  owner_phone text not null default '',
  admin_email text not null,
  amount_due numeric(10,2) not null default 0,
  due_date text not null default '',
  channel text not null default 'in_app' check (channel in ('in_app', 'email', 'whatsapp')),
  audience text not null default 'both' check (audience in ('both', 'owner', 'admin')),
  message text not null,
  status text not null default 'unread' check (status in ('unread', 'acknowledged', 'resolved')),
  sent_by_uid uuid not null references auth.users(id) on delete cascade,
  sent_by_email text not null,
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz
);

create index if not exists idx_payment_reminders_owner on public.payment_reminders(owner_id, created_at desc);

create table if not exists public.platform_settings (
  id text primary key,
  admin_email text not null default 'yt.vgaming560798@gmail.com',
  admin_whatsapp text not null default '',
  auto_remind_on_past_due boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.platform_activity (
  id uuid primary key default gen_random_uuid(),
  actor_uid uuid not null references auth.users(id) on delete cascade,
  actor_email text not null,
  action text not null,
  target_name text not null,
  restaurant_id uuid references public.restaurants(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_platform_activity_created on public.platform_activity(created_at desc);

-- 4. Updated-at Triggers
create trigger trg_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger trg_restaurants_updated_at before update on public.restaurants for each row execute function public.set_updated_at();
create trigger trg_slugs_updated_at before update on public.slugs for each row execute function public.set_updated_at();
create trigger trg_staff_assignments_updated_at before update on public.staff_assignments for each row execute function public.set_updated_at();
create trigger trg_restaurant_links_updated_at before update on public.restaurant_links for each row execute function public.set_updated_at();
create trigger trg_menu_categories_updated_at before update on public.menu_categories for each row execute function public.set_updated_at();
create trigger trg_menu_items_updated_at before update on public.menu_items for each row execute function public.set_updated_at();
create trigger trg_payment_methods_updated_at before update on public.payment_methods for each row execute function public.set_updated_at();
create trigger trg_nfc_cards_updated_at before update on public.nfc_cards for each row execute function public.set_updated_at();
create trigger trg_dining_tables_updated_at before update on public.dining_tables for each row execute function public.set_updated_at();
create trigger trg_waiter_calls_updated_at before update on public.waiter_calls for each row execute function public.set_updated_at();
create trigger trg_table_orders_updated_at before update on public.table_orders for each row execute function public.set_updated_at();
create trigger trg_direct_payments_updated_at before update on public.direct_payments for each row execute function public.set_updated_at();
create trigger trg_table_reservations_updated_at before update on public.table_reservations for each row execute function public.set_updated_at();
create trigger trg_subscriptions_updated_at before update on public.subscriptions for each row execute function public.set_updated_at();
create trigger trg_platform_settings_updated_at before update on public.platform_settings for each row execute function public.set_updated_at();

-- 5. Security Helper Functions (SECURITY DEFINER to avoid recursive RLS evaluation)
create or replace function public.is_verified_user()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select auth.uid() is not null and exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select public.is_verified_user() and (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'yt.vgaming560798@gmail.com'
    or exists (select 1 from public.admins a where a.uid = auth.uid())
  );
$$;

create or replace function public.is_restaurant_owner(rest_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_verified_user() and exists (
    select 1 from public.restaurants r
    where r.id = rest_id and r.owner_id = auth.uid()
  );
$$;

create or replace function public.is_restaurant_staff(rest_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_verified_user() and exists (
    select 1 from public.restaurant_members m
    where m.restaurant_id = rest_id
      and m.uid = auth.uid()
      and m.role in ('owner', 'manager', 'staff')
  );
$$;

create or replace function public.is_restaurant_active(rest_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.restaurants r
    where r.id = rest_id and r.is_active = true
  );
$$;

create or replace function public.can_activate_restaurant(rest_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.restaurant_id = rest_id and s.status in ('active', 'trial')
  );
$$;

-- Guard non-admins against self-promoting role or mutating DOB once verified
create or replace function public.guard_profile_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.role := old.role;
    if old.date_of_birth is not null then
      new.date_of_birth := old.date_of_birth;
      new.age_verified := old.age_verified;
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_guard_profile_mutation
before update on public.profiles
for each row execute function public.guard_profile_mutation();

-- Guard non-admins against self-upgrading subscription tier/status
create or replace function public.guard_subscription_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.plan := old.plan;
    new.status := old.status;
    new.nfc_card_limit := old.nfc_card_limit;
    new.monthly_price := old.monthly_price;
    new.due_date := old.due_date;
  end if;
  return new;
end;
$$;

create trigger trg_guard_subscription_mutation
before update on public.subscriptions
for each row execute function public.guard_subscription_mutation();

-- Claim Waiter Floor Assignments RPC (called when waiter signs into /waiter)
create or replace function public.claim_waiter_assignments()
returns setof public.staff_assignments
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_name text;
  rec public.staff_assignments%rowtype;
begin
  if not public.is_verified_user() or v_email = '' then
    return;
  end if;

  select coalesce(nullif(display_name, ''), split_part(v_email, '@', 1))
  into v_name
  from public.profiles
  where uid = v_uid;

  for rec in
    select * from public.staff_assignments sa
    where lower(sa.staff_email) = v_email and sa.is_active = true
  loop
    insert into public.restaurant_members (restaurant_id, uid, email, name, role, assignment_id)
    values (rec.restaurant_id, v_uid, v_email, coalesce(v_name, rec.staff_name), 'staff', rec.id)
    on conflict (restaurant_id, uid) do nothing;

    if rec.staff_uid is distinct from v_uid then
      update public.staff_assignments
      set staff_uid = v_uid, updated_at = now()
      where id = rec.id;
      rec.staff_uid := v_uid;
    end if;

    return next rec;
  end loop;
end;
$$;

-- 6. Enable RLS on Every Table
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.restaurants enable row level security;
alter table public.slugs enable row level security;
alter table public.staff_assignments enable row level security;
alter table public.restaurant_members enable row level security;
alter table public.restaurant_links enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.payment_methods enable row level security;
alter table public.nfc_cards enable row level security;
alter table public.dining_tables enable row level security;
alter table public.page_views enable row level security;
alter table public.link_clicks enable row level security;
alter table public.waiter_calls enable row level security;
alter table public.table_orders enable row level security;
alter table public.direct_payments enable row level security;
alter table public.table_reservations enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payment_reminders enable row level security;
alter table public.platform_settings enable row level security;
alter table public.platform_activity enable row level security;

-- 7. Row Level Security Policies
-- Profiles
create policy "profiles_select" on public.profiles
for select using (auth.uid() = uid or public.is_admin());

create policy "profiles_insert" on public.profiles
for insert with check (
  public.is_verified_user()
  and auth.uid() = uid
  and age_verified = true
  and public.is_adult_birth_date(date_of_birth)
  and (role = 'owner' or public.is_admin())
);

create policy "profiles_update" on public.profiles
for update using (public.is_verified_user() and (auth.uid() = uid or public.is_admin()))
with check (
  public.is_verified_user()
  and age_verified = true
  and public.is_adult_birth_date(date_of_birth)
);

create policy "profiles_delete" on public.profiles
for delete using (public.is_admin());

-- Admins
create policy "admins_select" on public.admins
for select using (auth.uid() = uid or public.is_admin());
create policy "admins_manage" on public.admins
for all using (public.is_admin()) with check (public.is_admin());

-- Restaurants
create policy "restaurants_select" on public.restaurants
for select using (
  is_active = true
  or owner_id = auth.uid()
  or public.is_restaurant_staff(id)
  or public.is_admin()
);

create policy "restaurants_insert" on public.restaurants
for insert with check (
  public.is_verified_user()
  and owner_id = auth.uid()
  and (is_active = false or public.is_admin())
);

create policy "restaurants_update" on public.restaurants
for update using (
  public.is_verified_user() and (owner_id = auth.uid() or public.is_admin())
)
with check (
  public.is_verified_user()
  and (
    public.is_admin()
    or (owner_id = auth.uid() and (is_active = false or public.can_activate_restaurant(id)))
  )
);

create policy "restaurants_delete" on public.restaurants
for delete using (
  public.is_verified_user() and (owner_id = auth.uid() or public.is_admin())
);

-- Slugs
create policy "slugs_select" on public.slugs for select using (true);
create policy "slugs_insert" on public.slugs
for insert with check (
  public.is_verified_user() and (owner_id = auth.uid() or public.is_admin())
);
create policy "slugs_update" on public.slugs
for update using (
  public.is_verified_user() and (owner_id = auth.uid() or public.is_admin())
);
create policy "slugs_delete" on public.slugs
for delete using (
  public.is_verified_user() and (owner_id = auth.uid() or public.is_admin())
);

-- Staff Assignments
create policy "staff_assignments_select" on public.staff_assignments
for select using (
  public.is_admin()
  or (
    public.is_verified_user() and (
      owner_id = auth.uid()
      or lower(staff_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      or staff_uid = auth.uid()
    )
  )
);

create policy "staff_assignments_insert" on public.staff_assignments
for insert with check (
  public.is_verified_user() and (
    public.is_admin() or (public.is_restaurant_owner(restaurant_id) and owner_id = auth.uid())
  )
);

create policy "staff_assignments_update" on public.staff_assignments
for update using (
  public.is_verified_user() and (
    public.is_admin()
    or public.is_restaurant_owner(restaurant_id)
    or lower(staff_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
);

create policy "staff_assignments_delete" on public.staff_assignments
for delete using (
  public.is_verified_user() and (public.is_admin() or public.is_restaurant_owner(restaurant_id))
);

-- Restaurant Members
create policy "members_select" on public.restaurant_members
for select using (
  public.is_restaurant_owner(restaurant_id)
  or public.is_admin()
  or (public.is_verified_user() and uid = auth.uid())
);

create policy "members_manage" on public.restaurant_members
for all using (
  public.is_restaurant_owner(restaurant_id) or public.is_admin()
)
with check (
  public.is_restaurant_owner(restaurant_id) or public.is_admin()
);

-- Restaurant Links, Menu Categories, Menu Items, Payment Methods
create policy "links_select" on public.restaurant_links
for select using (
  public.is_restaurant_active(restaurant_id)
  or public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "links_manage" on public.restaurant_links
for all using (public.is_restaurant_owner(restaurant_id) or public.is_admin())
with check (public.is_restaurant_owner(restaurant_id) or public.is_admin());

create policy "categories_select" on public.menu_categories
for select using (
  public.is_restaurant_active(restaurant_id)
  or public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "categories_manage" on public.menu_categories
for all using (public.is_restaurant_owner(restaurant_id) or public.is_admin())
with check (public.is_restaurant_owner(restaurant_id) or public.is_admin());

create policy "items_select" on public.menu_items
for select using (
  public.is_restaurant_active(restaurant_id)
  or public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "items_manage" on public.menu_items
for all using (public.is_restaurant_owner(restaurant_id) or public.is_admin())
with check (public.is_restaurant_owner(restaurant_id) or public.is_admin());

create policy "payment_methods_select" on public.payment_methods
for select using (
  public.is_restaurant_active(restaurant_id)
  or public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "payment_methods_manage" on public.payment_methods
for all using (public.is_restaurant_owner(restaurant_id) or public.is_admin())
with check (public.is_restaurant_owner(restaurant_id) or public.is_admin());

-- NFC Cards
create policy "nfc_cards_manage" on public.nfc_cards
for all using (public.is_restaurant_owner(restaurant_id) or public.is_admin())
with check (public.is_restaurant_owner(restaurant_id) or public.is_admin());

-- Dining Tables
create policy "dining_tables_select" on public.dining_tables
for select using (
  public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "dining_tables_insert" on public.dining_tables
for insert with check (public.is_restaurant_owner(restaurant_id) or public.is_admin());
create policy "dining_tables_update" on public.dining_tables
for update using (
  public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "dining_tables_delete" on public.dining_tables
for delete using (public.is_restaurant_owner(restaurant_id) or public.is_admin());

-- Analytics (Guest Append-Only on Active Restaurant; Owner/Admin Read)
create policy "page_views_select" on public.page_views
for select using (public.is_restaurant_owner(restaurant_id) or public.is_admin());
create policy "page_views_insert" on public.page_views
for insert with check (
  public.is_restaurant_active(restaurant_id)
  or public.is_restaurant_owner(restaurant_id)
  or public.is_admin()
);
create policy "page_views_admin_manage" on public.page_views
for delete using (public.is_admin());

create policy "link_clicks_select" on public.link_clicks
for select using (public.is_restaurant_owner(restaurant_id) or public.is_admin());
create policy "link_clicks_insert" on public.link_clicks
for insert with check (
  public.is_restaurant_active(restaurant_id)
  or public.is_restaurant_owner(restaurant_id)
  or public.is_admin()
);
create policy "link_clicks_admin_manage" on public.link_clicks
for delete using (public.is_admin());

-- Live Operations: Waiter Calls, Table Orders, Direct Payments, Reservations
create policy "waiter_calls_select" on public.waiter_calls
for select using (
  public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "waiter_calls_insert" on public.waiter_calls
for insert with check (
  status = 'pending'
  and (
    public.is_restaurant_active(restaurant_id)
    or public.is_restaurant_owner(restaurant_id)
    or public.is_admin()
  )
);
create policy "waiter_calls_update" on public.waiter_calls
for update using (
  public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "waiter_calls_delete" on public.waiter_calls
for delete using (public.is_restaurant_owner(restaurant_id) or public.is_admin());

create policy "table_orders_select" on public.table_orders
for select using (
  public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "table_orders_insert" on public.table_orders
for insert with check (
  status = 'pending'
  and (
    public.is_restaurant_active(restaurant_id)
    or public.is_restaurant_owner(restaurant_id)
    or public.is_admin()
  )
);
create policy "table_orders_update" on public.table_orders
for update using (
  public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "table_orders_delete" on public.table_orders
for delete using (public.is_restaurant_owner(restaurant_id) or public.is_admin());

create policy "direct_payments_select" on public.direct_payments
for select using (
  public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "direct_payments_insert" on public.direct_payments
for insert with check (
  status = 'submitted'
  and (
    public.is_restaurant_active(restaurant_id)
    or public.is_restaurant_owner(restaurant_id)
    or public.is_admin()
  )
);
create policy "direct_payments_update" on public.direct_payments
for update using (
  public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "direct_payments_delete" on public.direct_payments
for delete using (public.is_restaurant_owner(restaurant_id) or public.is_admin());

create policy "reservations_select" on public.table_reservations
for select using (
  public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "reservations_insert" on public.table_reservations
for insert with check (
  status = 'pending'
  and (
    public.is_restaurant_active(restaurant_id)
    or public.is_restaurant_owner(restaurant_id)
    or public.is_admin()
  )
);
create policy "reservations_update" on public.table_reservations
for update using (
  public.is_restaurant_owner(restaurant_id)
  or public.is_restaurant_staff(restaurant_id)
  or public.is_admin()
);
create policy "reservations_delete" on public.table_reservations
for delete using (public.is_restaurant_owner(restaurant_id) or public.is_admin());

-- Subscriptions
create policy "subscriptions_select" on public.subscriptions
for select using (owner_id = auth.uid() or public.is_admin());

create policy "subscriptions_insert" on public.subscriptions
for insert with check (
  public.is_verified_user() and (
    public.is_admin()
    or (
      owner_id = auth.uid()
      and plan = 'starter'
      and status = 'pending_approval'
      and nfc_card_limit = 10
      and monthly_price = 499
    )
  )
);

create policy "subscriptions_update" on public.subscriptions
for update using (
  public.is_verified_user() and (owner_id = auth.uid() or public.is_admin())
);

create policy "subscriptions_delete" on public.subscriptions
for delete using (public.is_admin());

-- Payment Reminders
create policy "payment_reminders_select" on public.payment_reminders
for select using (owner_id = auth.uid() or public.is_admin());

create policy "payment_reminders_insert" on public.payment_reminders
for insert with check (public.is_admin() and sent_by_uid = auth.uid());

create policy "payment_reminders_update" on public.payment_reminders
for update using (
  public.is_admin()
  or (public.is_verified_user() and owner_id = auth.uid() and status = 'unread')
);

create policy "payment_reminders_delete" on public.payment_reminders
for delete using (public.is_admin());

-- Platform Settings & Activity
create policy "platform_settings_admin" on public.platform_settings
for all using (public.is_admin()) with check (public.is_admin());

create policy "platform_activity_select" on public.platform_activity
for select using (public.is_admin());

create policy "platform_activity_insert" on public.platform_activity
for insert with check (
  public.is_verified_user() and actor_uid = auth.uid()
);

-- 8. Realtime Publication
alter publication supabase_realtime add table
  public.dining_tables,
  public.waiter_calls,
  public.table_orders,
  public.direct_payments,
  public.table_reservations,
  public.payment_reminders;

-- 9. Storage Bucket & Policies (venue-media)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'venue-media',
  'venue-media',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "venue_media_public_read" on storage.objects
for select using (bucket_id = 'venue-media');

create policy "venue_media_authenticated_upload" on storage.objects
for insert with check (
  bucket_id = 'venue-media'
  and public.is_verified_user()
  and (
    public.is_admin()
    or exists (
      select 1 from public.restaurants r
      where r.owner_id = auth.uid()
        and r.id::text = (storage.foldername(name))[1]
    )
    or (storage.foldername(name))[1] = auth.uid()::text
  )
);

create policy "venue_media_owner_update" on storage.objects
for update using (
  bucket_id = 'venue-media'
  and public.is_verified_user()
  and (
    public.is_admin()
    or exists (
      select 1 from public.restaurants r
      where r.owner_id = auth.uid()
        and r.id::text = (storage.foldername(name))[1]
    )
    or (storage.foldername(name))[1] = auth.uid()::text
  )
);

create policy "venue_media_owner_delete" on storage.objects
for delete using (
  bucket_id = 'venue-media'
  and public.is_verified_user()
  and (
    public.is_admin()
    or exists (
      select 1 from public.restaurants r
      where r.owner_id = auth.uid()
        and r.id::text = (storage.foldername(name))[1]
    )
    or (storage.foldername(name))[1] = auth.uid()::text
  )
);
