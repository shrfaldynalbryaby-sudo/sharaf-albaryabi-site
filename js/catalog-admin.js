/* إدارة روابط الدرر والاختبارات من لوحة الموقع. في GitHub Pages تُصدّر البيانات ثم تُنشر كملف JSON. */
(function () {
  const STORE_KEY = 'sb_dorar_catalog_override_v1';
  const DATA_URL = 'data/content.json';
  const keys = ['dorarResources', 'dorarM3lamaTests', 'dorarAzkarTests'];
  const labels = {
    dorarResources: 'الموسوعات والخدمات',
    dorarM3lamaTests: 'اختبارات معلمة الدرر',
    dorarAzkarTests: 'اختبارات الأذكار والأدعية'
  };
  const $ = (id) => document.getElementById(id);
  const form = $('catalogItemForm');
  if (!form) return;
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  let catalog = { dorarResources: [], dorarM3lamaTests: [], dorarAzkarTests: [] };
  let editingId = null;

  async function readBase() {
    try { const r = await fetch(DATA_URL, { cache: 'no-cache' }); if (r.ok) return await r.json(); } catch {}
    return {};
  }
  function readLocal() {
    try { const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); return parsed && typeof parsed === 'object' ? parsed : {}; } catch { return {}; }
  }
  async function initialize() {
    const base = await readBase();
    const local = readLocal();
    for (const key of keys) catalog[key] = Array.isArray(local[key]) ? local[key] : (Array.isArray(base[key]) ? base[key] : []);
    render();
  }
  function persist(message = 'تم حفظ التعديل في هذا المتصفح.') {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(catalog)); }
    catch { status('تعذر الحفظ محليًا. تحقق من مساحة المتصفح.', false); return false; }
    render();
    status(message, true);
    return true;
  }
  function currentKey() { return $('catalogManageType').value; }
  function formKey() { return $('catalogItemType').value; }
  function sortRows(rows) { return [...rows].sort((a,b) => Number(a.order || 0) - Number(b.order || 0) || String(a.name).localeCompare(String(b.name),'ar')); }
  function status(message, ok) {
    const box = $('catalogItemStatus');
    if (!box) return;
    box.textContent = message;
    box.className = 'form-status ' + (ok ? 'ok' : 'err');
    box.hidden = false;
  }
  function resetForm() {
    editingId = null;
    form.reset();
    $('catalogItemOrder').value = String((catalog[formKey()] || []).length + 1);
    $('catalogItemVisible').checked = true;
    $('catalogSaveBtn').textContent = 'حفظ الرابط';
    $('catalogCancelEdit').hidden = true;
    $('catalogItemStatus').hidden = true;
    toggleGroup();
  }
  function toggleGroup() {
    $('catalogGroupWrap').hidden = formKey() !== 'dorarResources';
    if (formKey() !== currentKey()) $('catalogManageType').value = formKey();
    render();
  }
  function render() {
    const list = $('catalogManagerList');
    if (!list) return;
    const key = currentKey();
    const rows = sortRows(catalog[key] || []);
    list.innerHTML = rows.length ? rows.map((item, index) => `
      <article class="catalog-entry">
        <div class="catalog-entry-info"><div class="card-tags"><span class="tag">${esc(item.science || 'دون تصنيف')}</span><span class="status-pill ${item.visible === false ? 'st-draft' : 'st-published'}">${item.visible === false ? 'مخفي' : 'ظاهر'}</span>${item.group ? `<span class="tag tag-gold">${item.group === 'service' ? 'خدمة' : 'موسوعة'}</span>` : ''}</div><h4>${esc(item.name)}</h4><p>${esc(item.description || '')}<br><span dir="ltr">${esc(item.url || '')}</span></p></div>
        <div class="catalog-entry-actions"><button type="button" class="btn btn-soft btn-sm" data-move="up" data-index="${index}" aria-label="رفع الترتيب">↑</button><button type="button" class="btn btn-soft btn-sm" data-move="down" data-index="${index}" aria-label="خفض الترتيب">↓</button><button type="button" class="btn btn-soft btn-sm" data-edit="${esc(item.id)}">تعديل</button><button type="button" class="btn btn-soft btn-sm" data-toggle="${esc(item.id)}">${item.visible === false ? 'إظهار' : 'إخفاء'}</button><button type="button" class="btn btn-danger btn-sm" data-delete="${esc(item.id)}">حذف</button></div>
      </article>`).join('') : '<div class="empty-panel"><h3>لا توجد روابط في هذه القائمة</h3><p>أضف رابطًا من النموذج أعلاه.</p></div>';
  }
  function findItem(key, id) { return (catalog[key] || []).find((item) => item.id === id); }
  function startEdit(key, item) {
    $('catalogItemType').value = key;
    $('catalogManageType').value = key;
    editingId = item.id;
    $('catalogItemGroup').value = item.group || 'encyclopedia';
    $('catalogItemName').value = item.name || '';
    $('catalogItemScience').value = item.science || '';
    $('catalogItemDescription').value = item.description || '';
    $('catalogItemUrl').value = item.url || '';
    $('catalogItemOrder').value = String(item.order || 1);
    $('catalogItemVisible').checked = item.visible !== false;
    $('catalogSaveBtn').textContent = 'حفظ التعديلات';
    $('catalogCancelEdit').hidden = false;
    toggleGroup();
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  $('catalogManageType').addEventListener('change', render);
  $('catalogItemType').addEventListener('change', () => { toggleGroup(); $('catalogItemOrder').value = String((catalog[formKey()] || []).length + 1); });
  $('catalogCancelEdit').addEventListener('click', resetForm);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const key = formKey();
    const name = $('catalogItemName').value.trim();
    const science = $('catalogItemScience').value.trim();
    const description = $('catalogItemDescription').value.trim();
    const rawUrl = $('catalogItemUrl').value.trim();
    let url;
    try { url = new URL(rawUrl); } catch { status('أدخل رابطًا صالحًا يبدأ بـ https://', false); return; }
    if (url.protocol !== 'https:') { status('لأمان الزوار، يجب أن يبدأ الرابط بـ https://', false); return; }
    const rows = catalog[key] || [];
    const old = editingId ? findItem(key, editingId) : null;
    const item = {
      id: editingId || ('dorar-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,7)),
      name, science, description, url: url.href,
      visible: $('catalogItemVisible').checked,
      order: Math.max(1, Number($('catalogItemOrder').value) || rows.length + 1)
    };
    if (key === 'dorarResources') item.group = $('catalogItemGroup').value;
    if (old) Object.assign(old, item);
    else rows.push(item);
    catalog[key] = rows;
    if (persist(old ? 'تم تحديث الرابط في هذا المتصفح.' : 'تمت إضافة الرابط في هذا المتصفح.')) resetForm();
  });

  $('catalogManagerList').addEventListener('click', (event) => {
    const key = currentKey();
    const button = event.target.closest('button');
    if (!button) return;
    const rows = sortRows(catalog[key] || []);
    if (button.dataset.edit) {
      const item = findItem(key, button.dataset.edit); if (item) startEdit(key, item);
    } else if (button.dataset.delete) {
      const item = findItem(key, button.dataset.delete);
      if (item && confirm(`هل تريد حذف «${item.name}» من القائمة؟`)) { catalog[key] = (catalog[key] || []).filter((entry) => entry.id !== item.id); persist('تم حذف الرابط.'); }
    } else if (button.dataset.toggle) {
      const item = findItem(key, button.dataset.toggle); if (item) { item.visible = item.visible === false; persist(item.visible ? 'تم إظهار الرابط.' : 'تم إخفاء الرابط.'); }
    } else if (button.dataset.move) {
      const i = Number(button.dataset.index), j = button.dataset.move === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= rows.length) return;
      [rows[i], rows[j]] = [rows[j], rows[i]];
      rows.forEach((entry, idx) => { entry.order = idx + 1; });
      catalog[key] = rows; persist('تم تغيير ترتيب العناصر.');
    }
  });

  async function exportContent() {
    const base = await readBase();
    let localContent = {};
    try { localContent = JSON.parse(localStorage.getItem('sb_admin_data_v1') || '{}'); } catch {}
    const payload = { ...base, ...localContent, ...catalog };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'content.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    status('تم تنزيل content.json كاملًا. راجعه ثم استبدل data/content.json في المستودع لنشره للزوار.', true);
  }
  $('catalogExportBtn').addEventListener('click', exportContent);
  $('catalogImportInput').addEventListener('change', (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!keys.some((key) => Array.isArray(parsed[key]))) throw new Error('missing');
        for (const key of keys) if (Array.isArray(parsed[key])) catalog[key] = parsed[key];
        persist('تم استيراد روابط الكتالوج إلى هذا المتصفح.');
      } catch { status('تعذر الاستيراد: الملف ليس نسخة صالحة من بيانات الكتالوج.', false); }
      event.target.value = '';
    };
    reader.readAsText(file, 'utf-8');
  });

  $('catalogManageType').value = 'dorarResources';
  initialize();
})();
