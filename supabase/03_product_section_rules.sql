-- Product section rules for the Irshad Ata Chakki website.
-- Run this once in the Supabase SQL Editor (after 02_sections_table.sql).
--
-- After this:
--   1. Every product must use a section that exists in public.sections.
--      Adding a product needs a valid section. A wrong section gives an error.
--   2. products.section_label is filled from sections.label by itself.
--      You only change products.section. Changing sections.label also renames
--      the section on all products in it.
--   3. Changing a section "slug" in public.sections updates products.section too.
--   4. A section that still has products cannot be deleted. Move those products
--      to another section first.

-- If any product already uses a section that is not in public.sections,
-- create that section from the product data first (label from section_label).
insert into public.sections (slug, label, sort_order)
select p.section, min(p.section_label), 99
from public.products p
left join public.sections s on s.slug = p.section
where s.slug is null
group by p.section
on conflict (slug) do nothing;

-- 1 + 3. Products must point to a real section.
alter table public.products drop constraint if exists products_section_fkey;
alter table public.products
  add constraint products_section_fkey foreign key (section)
  references public.sections (slug) on update cascade on delete restrict;

create index if not exists products_section_idx on public.products (section);

-- 2. Fill section_label from the sections table on insert and on section change.
create or replace function public.products_fill_section_label()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  lbl text;
begin
  select s.label into lbl from public.sections s where s.slug = new.section;
  if lbl is null then
    raise exception 'Section "%" is not in public.sections. Add the section or pick an existing one.', new.section
      using errcode = '23503';
  end if;
  new.section_label := lbl;
  return new;
end;
$$;

drop trigger if exists products_fill_section_label on public.products;
create trigger products_fill_section_label
before insert or update of section on public.products
for each row execute function public.products_fill_section_label();

-- Keep products.section_label in step when a section label or slug changes.
create or replace function public.sections_sync_product_labels()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.products
     set section_label = new.label
   where section in (old.slug, new.slug);
  return new;
end;
$$;

drop trigger if exists sections_sync_product_labels on public.sections;
create trigger sections_sync_product_labels
after update of label, slug on public.sections
for each row execute function public.sections_sync_product_labels();

-- Make sure every existing product label matches its section now.
update public.products p
   set section_label = s.label
  from public.sections s
 where s.slug = p.section
   and p.section_label is distinct from s.label;
