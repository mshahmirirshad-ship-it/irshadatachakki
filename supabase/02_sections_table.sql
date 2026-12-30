-- Sections (categories) table for the Irshad Ata Chakki website.
-- The Browse page builds its category buttons from this table, in sort_order.
-- Add a row to add a category, change "label" to rename it, delete a row to
-- remove it. "slug" must match the "section" value of the products in it.
-- Anyone can read. Only the service role and the dashboard can write.
create table if not exists public.sections (
  slug text primary key,
  label text not null,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.sections enable row level security;
grant select on public.sections to anon, authenticated;
drop policy if exists "Sections are public" on public.sections;
create policy "Sections are public" on public.sections for select using (true);

insert into public.sections (slug, label, sort_order) values
  ('atta', 'Atta & flour', 1),
  ('saboot-masala', 'Whole garam masala', 2),
  ('masala', 'Masala', 3),
  ('chawal', 'Rice', 4),
  ('oil', 'Cooking oil & banaspati', 5),
  ('supply', 'Supply', 6)
on conflict (slug) do nothing;
