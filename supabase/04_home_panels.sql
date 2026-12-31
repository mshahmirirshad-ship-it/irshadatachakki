-- Home page category panels for the Irshad Ata Chakki website.
-- Run this once in the Supabase SQL Editor (after 02_sections_table.sql).
--
-- The home page builds the "Store sections" panels from this table.
-- To add a panel: insert a row.
-- To remove a panel: delete the row, or set is_active to false.
-- To change a panel: edit title, body, image or sections.
-- "sections" is the list of Browse categories the panel opens, as section
-- slugs separated by commas (see public.sections). Example:
--   'saboot-masala,masala'  ->  /browse?sections=saboot-masala,masala
-- "image" can be a full https URL, a site path like /assets/img/x.webp,
-- or a file name inside the Storage bucket "product-images".
-- "sort_order" sets the left-to-right order (low number first).
-- Anyone can read. Only the service role and the dashboard can write.
create table if not exists public.home_panels (
  id text primary key,
  title text not null,
  body text not null default '',
  image text not null default '',
  image_alt text not null default '',
  sections text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.home_panels enable row level security;
grant select on public.home_panels to anon, authenticated;
drop policy if exists "Home panels are public" on public.home_panels;
create policy "Home panels are public" on public.home_panels for select using (true);

insert into public.home_panels (id, title, body, image, image_alt, sections, sort_order, is_active) values
  (
    'atta',
    'Atta & flour',
    'Wheat, fain, jo, bajra, corn and rice flour, plus dalia, maida and pure besan. Ground on stone and packed in the weight you ask for.',
    'panels/category-atta.webp',
    'Atta flour, wheat grains, besan and bajra on a dark slate board.',
    'atta',
    1,
    true
  ),
  (
    'masala',
    'Whole & ground masala',
    'Saboot kali mirchi, zeera, dar cheeni and elaichi, next to ready blends for biryani, nihari, karahi and tikka.',
    'panels/category-masala.webp',
    'Bowls of whole spices and piles of ground masala on a dark slate board.',
    'saboot-masala,masala',
    2,
    true
  ),
  (
    'rice-oil',
    'Rice, oil & supply',
    'Basmati and sela rice, cooking oil and banaspati, and the powders a busy kitchen runs through each week.',
    'panels/category-rice-oil.webp',
    'A bowl of basmati rice, a bottle of cooking oil, banaspati and salt on a dark slate board.',
    'chawal,oil,supply',
    3,
    true
  )
on conflict (id) do nothing;
