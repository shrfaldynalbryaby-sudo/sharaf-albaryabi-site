/* محرك عرض وتصفية الأقسام العلمية والمكتبة */
(function () {
  const root = document.getElementById('catalogRoot');
  if (!root || !window.Sharaf) return;

  const { esc, norm, safeUrl, loadData, registerItems, renderItemCard, SECTION_META } = window.Sharaf;
  const sectionKey = root.dataset.section;
  const secLabel = (SECTION_META[sectionKey] || {}).label || 'القسم العلمي';

  const searchInput = document.getElementById('catSearch');
  const scholarSelect = document.getElementById('catScholar');
  const sortSelect = document.getElementById('catSort');
  const grid = document.getElementById('catGrid');
  const countEl = document.getElementById('catCount');
  const sourcesGrid = document.getElementById('librarySourcesGrid');

  let items = [];

  function populateScholars() {
    if (!scholarSelect) return;
    const scholars = [...new Set(items.map((i) => (i.scholar || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
    scholarSelect.innerHTML = `<option value="">جميع العلماء والمؤلفين</option>` +
      scholars.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
    scholarSelect.hidden = scholars.length === 0;
  }

  function render() {
    const q = searchInput ? norm(searchInput.value) : '';
    const scholar = scholarSelect ? scholarSelect.value : '';
    const sort = sortSelect ? sortSelect.value : 'new';

    let list = items.filter((it) => {
      if (scholar && (it.scholar || '').trim() !== scholar) return false;
      if (!q) return true;
      const hay = norm([it.title, it.quotedText, it.commentary, it.scholar, it.book, it.volumePage, it.kind].join(' '));
      return hay.includes(q);
    });

    if (sort === 'old') {
      list.sort((a, b) => Date.parse(a.date || '2000-01-01') - Date.parse(b.date || '2000-01-01'));
    } else if (sort === 'alpha') {
      list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'ar'));
    } else {
      list.sort((a, b) => Date.parse(b.date || '2000-01-01') - Date.parse(a.date || '2000-01-01'));
    }

    if (countEl) {
      countEl.textContent = list.length ? `عدد المواد المعروضة: ${list.length}` : '';
    }

    if (!list.length) {
      const hasAny = items.length > 0;
      grid.innerHTML = `<div class="empty-panel">
        <div class="empty-icon" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M8 8h8M8 12h6"/></svg></div>
        <h3>${hasAny ? 'لا توجد نتائج مطابقة لبحثك' : `قسم ${esc(secLabel)} مهيأ للنشر العلمي`}</h3>
        <p>${hasAny
          ? 'جرّب تعديل كلمات البحث أو تغيير اسم العالم المختار.'
          : 'لم تُضف مواد موثقة إلى هذا القسم بعد. التزامًا بالأمانة العلمية وعدم عرض محتوى تجريبي، ستظهر المواد هنا فور إضافتها عبر لوحة التحكم.'}</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <a class="btn btn-dark btn-sm" href="admin.html">إضافة مادة موثقة</a>
          <a class="btn btn-soft btn-sm" href="https://dorar.net" target="_blank" rel="noopener noreferrer">الدرر السنية ↗</a>
          <a class="btn btn-soft btn-sm" href="https://islamqa.info/ar" target="_blank" rel="noopener noreferrer">الإسلام سؤال وجواب ↗</a>
        </div>
      </div>`;
      return;
    }

    grid.innerHTML = list.map(renderItemCard).join('');
  }

  async function init() {
    const data = await loadData();
    items = data.items.filter((it) => it.section === sectionKey);
    registerItems(items);
    populateScholars();
    render();

    if (sourcesGrid && Array.isArray(data.sources)) {
      const fatwaSites = Array.isArray(data.fatwaSites) ? data.fatwaSites : [];
      const fatwaSiteIds = new Set(fatwaSites.map((site) => site.id));
      const sources = [...data.sources.filter((source) => !fatwaSiteIds.has(source.id)), ...fatwaSites];
      sourcesGrid.innerHTML = sources.map((s) => `
        <article class="source-card">
          <span class="tag">${esc(s.category)}</span>
          <h3>${esc(s.name)}</h3>
          <p>${esc(s.description)}</p>
          <a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">زيارة المصدر الموثوق ↗</a>
        </article>`).join('');
    }

    if (searchInput) searchInput.addEventListener('input', render);
    if (scholarSelect) scholarSelect.addEventListener('change', render);
    if (sortSelect) sortSelect.addEventListener('change', render);
  }

  init();
})();
