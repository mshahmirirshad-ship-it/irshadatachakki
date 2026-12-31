-- Home page product shelf ("Flours on the shelf") for the Irshad Ata Chakki
-- website. Run this once in the Supabase SQL Editor (after 02_ and 03_).
--
-- The home page builds the shelf cards from this table.
-- To add a product: insert a row with its product slug.
-- To remove a product: delete the row, or set is_active to false.
-- "slug" must be a product slug from public.products (Table Editor >
-- products > slug). The card name, photo, price, unit and tag come from the
-- products table, so you change them there.
-- "detail" is the one-line text under the name (optional).
-- "sort_order" sets the left-to-right order (low number first).
-- The number of active rows is the number of cards shown on the home page.
-- Anyone can read. Only the service role and the dashboard can write.
create table if not exists public.home_shelf (
  slug text primary key references public.products (slug) on update cascade on delete cascade,
  detail text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.home_shelf enable row level security;
grant select on public.home_shelf to anon, authenticated;
drop policy if exists "Home shelf is public" on public.home_shelf;
create policy "Home shelf is public" on public.home_shelf for select using (true);

insert into public.home_shelf (slug, detail, sort_order, is_active) values
  ('gandum-atta', 'Wheat, ground on stone for daily roti. Packed in the weight you ask for.', 1, true),
  ('besun-khalis', 'Pure gram flour, ground fine for pakora, bhajia and kadhi.', 2, true),
  ('bajra-ka-atta', 'Millet flour, milled fresh for bajra roti and cold-weather meals.', 3, true),
  ('chawall-ka-atta', 'Rice flour, ground fine for dosa, sweets and crisp fried snacks.', 4, true),
  ('gundum-ka-dalia', 'Cracked wheat, cut coarse for dalia and halwa.', 5, true)
on conflict (slug) do nothing;
