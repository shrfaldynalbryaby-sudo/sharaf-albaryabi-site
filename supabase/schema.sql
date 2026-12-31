-- =====================================================================
-- قاعدة بيانات منصة شرف البريابي (Supabase / PostgreSQL)
-- إعداد: بنية كاملة مع المصادقة، سياسات RLS، التوثيق الشرعي، وسجل التعديلات
-- شغّل هذا الملف مرة واحدة داخل Supabase SQL Editor
-- =====================================================================

-- 1) التفعيل الأساسي
create extension if not exists "pgcrypto";

-- 2) جدول حسابات المدراء (مرتبط بمصادقة Supabase auth.users)
create table if not exists public.admin_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default 'شرف البريابي',
  role text not null default 'admin' check (role in ('admin', 'editor')),
  created_at timestamptz not null default now()
);

-- دالة مساعدة للتحقق من صلاحية المدير في جميع سياسات RLS
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_profiles ap
    where ap.user_id = auth.uid()
      and ap.role in ('admin', 'editor')
  );
$$;

-- 3) جدول الأقسام الرئيسية
create table if not exists public.sections (
  key text primary key,
  name text not null,
  description text default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

insert into public.sections (key, name, description, sort_order) values
  ('aqeedah',  'العقيدة',               'بحوث ومسائل العقيدة وأقوال العلماء الموثقة.', 1),
  ('fiqh',     'الفقه',                 'أبواب الفقه الإسلامي والمجمع والمختلف فيه.', 2),
  ('hadith',   'الحديث وعلومه',         'الأحاديث النبوية وتخريجها وشرحها.', 3),
  ('tafsir',   'التفسير وعلوم القرآن',  'فوائد الآيات وغريب القرآن والتفسير.', 4),
  ('fatawa',   'فتاوى العلماء',         'الفتاوى الموثقة المصنفة حسب العلماء والأبواب.', 5),
  ('qawaid',   'القواعد الفقهية والأصولية', 'القواعد الفقهية والأصولية وتطبيقاتها وأدلتها.', 6),
  ('research', 'البحوث العلمية',        'بحوث ومقالات محررة وموثقة بالمراجع.', 7),
  ('library',  'المكتبة العلمية',       'فهرس الكتب والمراجع والمصادر الشرعية.', 8)
on conflict (key) do update set
  name = excluded.name,
  description = excluded.description,
  sort_order = excluded.sort_order;

-- 4) جدول التصنيفات الفرعية
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  section_key text not null references public.sections(key) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (section_key, name)
);

-- 5) جدول العلماء والمؤلفين
create table if not exists public.scholars (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  bio text default '',
  official_url text default '',
  created_at timestamptz not null default now()
);

-- 6) جدول الكتب والمراجع
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  scholar_id uuid references public.scholars(id) on delete set null,
  author_name text default '',
  publisher text default '',
  edition text default '',
  url text default '',
  created_at timestamptz not null default now()
);

-- 7) جدول المصادر والمنصات الموثوقة
create table if not exists public.sources (
  id text primary key,
  name text not null,
  url text not null,
  category text not null default 'مصادر علمية',
  description text default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

insert into public.sources (id, name, url, category, description, sort_order) values
  ('src-dorar',        'الدرر السنية',            'https://dorar.net',          'موسوعات علمية',    'منصة علمية متخصصة في الموسوعة الحديثية والعقدية والفقهية والتفسيرية.', 1),
  ('src-islamqa',      'الإسلام سؤال وجواب',      'https://islamqa.info/ar',    'فتاوى وبحوث',      'موقع علمي دعوي يضم فتاوى وأجوبة موثقة في العقيدة والفقه والآداب.', 2),
  ('src-turath',       'مكتبة تراث',              'https://turath.io',          'مكتبات إلكترونية', 'منصة للبحث في أمهات كتب التراث الإسلامي بواجهة سريعة وخفيفة.', 3),
  ('src-shamela',      'المكتبة الشاملة',         'https://shamela.ws',         'مكتبات إلكترونية', 'مرجع رقمي واسع لكتب العقيدة والفقه والحديث والتفسير واللغة.', 4),
  ('src-binbaz',       'موقع الإمام ابن باز',     'https://binbaz.org.sa',      'مواقع العلماء',    'الموقع الرسمي للشيخ عبد العزيز بن عبد الله بن باز رحمه الله.', 5),
  ('src-binothaimeen', 'موقع العلامة ابن عثيمين', 'https://binothaimeen.net',   'مواقع العلماء',    'الموقع الرسمي للشيخ محمد بن صالح العثيمين رحمه الله.', 6)
on conflict (id) do nothing;

-- 8) جدول المواد العلمية (فوائد، فتاوى، بحوث، قواعد، كتب، أحاديث، تفسير)
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  section_key text not null references public.sections(key) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  category_name text default '',
  kind text not null default 'فائدة علمية',
  title text not null,
  -- فصل صريح بين النص المنقول والتعليق والتحرير العلمي
  quoted_text text not null default '',
  commentary text not null default '',
  -- حقول التوثيق الشرعي
  speaker text default '',
  scholar_id uuid references public.scholars(id) on delete set null,
  scholar_name text default '',
  book_id uuid references public.books(id) on delete set null,
  book_name text default '',
  source_id text references public.sources(id) on delete set null,
  source_name text default '',
  volume_page text default '',
  source_url text default '',
  verification_status text not null default 'incomplete'
    check (verification_status in ('direct', 'secondary', 'incomplete', 'unverified')),
  allow_unverified_publish boolean not null default false,
  -- المرفقات والصور
  image_url text default '',
  attachment_url text default '',
  attachment_name text default '',
  -- حالة النشر والتواريخ
  status text not null default 'draft'
    check (status in ('draft', 'review', 'published')),
  published_at timestamptz,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- منع النشر الفارغ
  constraint items_has_content check (length(btrim(quoted_text)) > 0 or length(btrim(commentary)) > 0),
  constraint items_safe_source_url check (source_url = '' or source_url ~* '^https?://'),
  constraint items_safe_image_url check (image_url = '' or image_url ~* '^https?://'),
  constraint items_safe_attach_url check (attachment_url = '' or attachment_url ~* '^https?://')
);

create index if not exists idx_items_section_status on public.items(section_key, status, published_at desc);
create index if not exists idx_items_status_date on public.items(status, published_at desc);
create index if not exists idx_items_scholar on public.items(scholar_name);

-- حارس قاعدة البيانات: لا يُسمح بنشر مادة غير مكتملة التحقق أو غير متحققة إلا باعتماد صريح
create or replace function public.enforce_verification_before_publish()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);

  if new.status = 'published' then
    if new.verification_status in ('incomplete', 'unverified') and not coalesce(new.allow_unverified_publish, false) then
      raise exception 'لا يمكن نشر مادة بحالة توثيق غير مكتملة أو غير متحققة دون تفعيل اعتماد المدير الصريح.';
    end if;
    if new.published_at is null then
      new.published_at := now();
    end if;
  end if;

  if new.slug is null or btrim(new.slug) = '' then
    new.slug := 'item-' || substr(replace(new.id::text, '-', ''), 1, 10);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_items_guard on public.items;
create trigger trg_items_guard
  before insert or update on public.items
  for each row execute function public.enforce_verification_before_publish();

-- 9) جدول أسئلة الاختبارات التفاعلية
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('aqeedah', 'fiqh', 'hadith', 'tafsir', 'qawaid', 'fatawa')),
  topic text default '',
  question text not null,
  options jsonb not null, -- مصفوفة من 3 أو 4 خيارات نصية
  answer_index int not null,
  explanation text default '',
  source_text text not null default '',
  source_url text default '',
  status text not null default 'published' check (status in ('draft', 'published')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quiz_options_len check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 3 and 4),
  constraint quiz_answer_bounds check (answer_index >= 0 and answer_index < jsonb_array_length(options)),
  constraint quiz_safe_url check (source_url = '' or source_url ~* '^https?://')
);

-- 10) جدول سجل التعديلات المهمة (Audit Log)
create table if not exists public.audit_logs (
  id bigserial primary key,
  actor_id uuid,
  action text not null,
  table_name text not null,
  record_id text not null,
  summary text default '',
  created_at timestamptz not null default now()
);

create or replace function public.log_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  rec_id text;
  rec_summary text;
begin
  if tg_op = 'DELETE' then
    rec_id := old.id::text;
    rec_summary := case when tg_table_name = 'items' then old.title else old.question end;
  else
    rec_id := new.id::text;
    rec_summary := case when tg_table_name = 'items' then new.title else new.question end;
  end if;

  insert into public.audit_logs (actor_id, action, table_name, record_id, summary)
  values (auth.uid(), tg_op, tg_table_name, rec_id, left(coalesce(rec_summary, ''), 180));

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_audit_items on public.items;
create trigger trg_audit_items
  after insert or update or delete on public.items
  for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_quiz on public.quiz_questions;
create trigger trg_audit_quiz
  after insert or update or delete on public.quiz_questions
  for each row execute function public.log_audit_event();

-- =====================================================================
-- سياسات الحماية على مستوى الصفوف (Row Level Security - RLS)
-- =====================================================================
alter table public.admin_profiles enable row level security;
alter table public.sections enable row level security;
alter table public.categories enable row level security;
alter table public.scholars enable row level security;
alter table public.books enable row level security;
alter table public.sources enable row level security;
alter table public.items enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.audit_logs enable row level security;

-- admin_profiles: المدير يقرأ حسابه فقط
drop policy if exists "admins read own profile" on public.admin_profiles;
create policy "admins read own profile" on public.admin_profiles
  for select using (auth.uid() = user_id);

-- الجداول المرجعية: قراءة عامة، تعديل للمدير فقط
do $$
declare tbl text;
begin
  foreach tbl in array array['sections','categories','scholars','books','sources'] loop
    execute format('drop policy if exists "public read %s" on public.%I;', tbl, tbl);
    execute format('create policy "public read %s" on public.%I for select using (true);', tbl, tbl);
    execute format('drop policy if exists "admin write %s" on public.%I;', tbl, tbl);
    execute format('create policy "admin write %s" on public.%I for all using (public.is_admin()) with check (public.is_admin());', tbl, tbl);
  end loop;
end $$;

-- items: الزوار يقرؤون المنشور فقط، المدير يدير الكل
drop policy if exists "public read published items" on public.items;
create policy "public read published items" on public.items
  for select using (status = 'published' or public.is_admin());

drop policy if exists "admin insert items" on public.items;
create policy "admin insert items" on public.items
  for insert with check (public.is_admin());

drop policy if exists "admin update items" on public.items;
create policy "admin update items" on public.items
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin delete items" on public.items;
create policy "admin delete items" on public.items
  for delete using (public.is_admin());

-- quiz_questions: الزوار يقرؤون المنشور فقط، المدير يدير الكل
drop policy if exists "public read published quiz" on public.quiz_questions;
create policy "public read published quiz" on public.quiz_questions
  for select using (status = 'published' or public.is_admin());

drop policy if exists "admin manage quiz" on public.quiz_questions;
create policy "admin manage quiz" on public.quiz_questions
  for all using (public.is_admin()) with check (public.is_admin());

-- audit_logs: المدير يقرأ فقط (الإضافة تتم عبر الـ Trigger)
drop policy if exists "admin read audit logs" on public.audit_logs;
create policy "admin read audit logs" on public.audit_logs
  for select using (public.is_admin());

-- =====================================================================
-- تخزين الملفات والصور (Supabase Storage bucket: media)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

drop policy if exists "public read media" on storage.objects;
create policy "public read media" on storage.objects
  for select using (bucket_id = 'media');

drop policy if exists "admin upload media" on storage.objects;
create policy "admin upload media" on storage.objects
  for insert with check (bucket_id = 'media' and public.is_admin());

drop policy if exists "admin update media" on storage.objects;
create policy "admin update media" on storage.objects
  for update using (bucket_id = 'media' and public.is_admin());

drop policy if exists "admin delete media" on storage.objects;
create policy "admin delete media" on storage.objects
  for delete using (bucket_id = 'media' and public.is_admin());

-- =====================================================================
-- خطوة تفعيل المدير (نفّذها بعد إنشاء حسابك من Authentication -> Users)
-- استبدل القيم التالية ببريدك ومعرّف المستخدم الخاص بك:
--
-- insert into public.admin_profiles (user_id, email, full_name, role)
-- values ('ضع_هنا_UUID_الخاص_بحسابك', 'بريدك@example.com', 'شرف البريابي', 'admin')
-- on conflict (user_id) do nothing;
-- =====================================================================
