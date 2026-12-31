# دليل ربط Supabase والنشر الفوري من هاتف Android

> بعد إكمال هذه الخطوات لمرة واحدة فقط (5–10 دقائق، مجانًا بالكامل)، ستتمكن من فتح **`admin.html`** من هاتف Android، وكتابة أي فائدة علمية، ثم الضغط على **«نشر مباشر للجمهور»** فتظهر فورًا لجميع الزوار دون فتح GitHub أو تعديل أي ملف!

## الخطوة 1: إنشاء مشروع Supabase مجاني
1. افتح متصفح Chrome على هاتفك وادخل إلى: https://supabase.com
2. سجّل الدخول بحساب GitHub أو بريدك الإلكتروني.
3. اضغط **New Project**، واختر اسمًا للمشروع مثل `sharaf-albaryabi`، واختر كلمة مرور قوية لقاعدة البيانات، ثم **Create new project**.

## الخطوة 2: إنشاء الجداول وسياسات الحماية (RLS)
1. من القائمة الجانبية في Supabase افتح **SQL Editor**.
2. انسخ كامل محتوى الملف **`supabase/schema.sql`** من مستودع GitHub والصقه، ثم اضغط **Run**.
3. *(اختياري)* لاستيراد الأسئلة الثمانية الأساسية إلى قاعدة البيانات، شغّل أيضًا محتوى **`supabase/seed_existing_quiz.sql`**.

## الخطوة 3: إنشاء حساب المدير وتفعيله
1. في Supabase افتح **Authentication → Users**.
2. اضغط **Add user → Create new user**.
3. أدخل **بريدك الإلكتروني** و**كلمة مرور قوية**، وفعّل **Auto Confirm User**، ثم احفظ.
4. انسخ **`User UID`** الخاص بحسابك.
5. افتح **SQL Editor** وشغّل الأمر التالي بعد استبدال القيم:
```sql
insert into public.admin_profiles (user_id, email, full_name, role)
values ('ضع_هنا_USER_UID', 'بريدك@example.com', 'شرف البريابي', 'admin')
on conflict (user_id) do nothing;
```

## الخطوة 4: ربط الموقع العام بـ Supabase
1. في Supabase افتح **Project Settings → API**.
2. انسخ:
   - **Project URL**
   - **anon / public key**  *(انتبه: لا تنسخ `service_role` إطلاقًا!)*
3. افتح ملف **`js/config.js`** داخل مستودع GitHub من تطبيق أو متصفح الهاتف، واضغط أيقونة القلم (Edit)، وضع القيمتين:
```js
window.SHARAF_CONFIG = {
  SUPABASE_URL: 'https://YOUR-PROJECT.supabase.co',
  SUPABASE_ANON_KEY: 'YOUR-PUBLIC-ANON-KEY',
  STORAGE_BUCKET: 'media'
};
```
4. اضغط **Commit changes**. خلال دقيقة واحدة سيتصل الموقع تلقائيًا بقاعدة البيانات!

## الخطوة 5: تفعيل النسخ الاحتياطي التلقائي الأسبوعي (اختياري وموصى به)
1. في مستودع GitHub افتح **Settings → Secrets and variables → Actions**.
2. أضف السرّين التاليين (يبقيان سريَّين بالكامل ولا يظهران في الكود أبدًا):
   - `SUPABASE_URL`: رابط المشروع
   - `SUPABASE_SERVICE_ROLE_KEY`: مفتاح `service_role` (للنسخ الاحتياطي في GitHub Actions فقط)
3. سيعمل سير العمل `.github/workflows/supabase-backup.yml` تلقائيًا كل يوم جمعة لحفظ نسخة في مجلد `backups/`.

## الخطوة 6: الاستخدام اليومي من هاتف Android
1. افتح: https://shrfaldynalbryaby-sudo.github.io/sharaf-albaryabi-site/admin.html
2. من قائمة Chrome (⋮) اختر **إضافة إلى الشاشة الرئيسية** ليظهر كأيقونة تطبيق خفيفة.
3. سجّل الدخول ببريدك وكلمة مرورك.
4. أضف المادة العلمية + التوثيق الشرعي، واضغط **«معاينة قبل النشر»** ثم **«نشر مباشر للجمهور»**.
5. ستظهر المادة فورًا في الرئيسية وفي قسمها وبرابط مشاركة مباشر (`item.html?slug=...`).
