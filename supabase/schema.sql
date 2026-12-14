create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  email text not null,
  phone text,
  city text,
  space_type text,
  budget_range text,
  description text not null,
  photo_paths text[] not null default '{}',
  ai_summary jsonb,
  status text not null default 'new'
    check (status in ('new', 'contacted', 'booked', 'closed'))
);

-- Locked by default: no public policies, server-only access
alter table public.inquiries enable row level security;
grant all on public.inquiries to service_role;

-- Private photo bucket, images only, 10MB max
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'inquiry-photos', 'inquiry-photos', false, 10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do nothing;
