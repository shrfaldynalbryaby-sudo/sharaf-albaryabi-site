/* محرك عرض وبحث التصنيفات الموحد - موقع شرف البريابي */
(function () {
  const root = document.getElementById('dirRoot');
  const grid = document.getElementById('dirGrid');
  if (!root || !grid) return;
  const sectionKey = root.dataset.section;
  const searchInput = document.getElementById('dirSearch');
  const subSelect = document.getElementById('dirSub');
  const sortSelect = document.getElementById('dirSort');
  const countEl = document.getElementById('dirCount');
  const emptyEl = document.getElementById('dirEmpty');

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const norm = (v) => String(v ?? '').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ًٌٍَُِّْـ]/g,'').trim();
  const safeUrl = (v) => { try { const u = new URL(v, location.href); return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : ''; } catch { return ''; } };
  const SECTION_LABELS = {
    'sites':'مواقع أهل السنة والجماعة','fatwa-sites':'مواقع الفتاوى','encyclopedias':'الموسوعات العلمية',
    'libraries':'المكتبات الإلكترونية','books':'كتب العلماء','research-tools':'أدوات البحث العلمي',
    'ai-tools':'الذكاء الاصطناعي','articles':'المقالات والبحوث العلمية','quizzes':'الاختبارات العلمية'
  };

  let entries = [];

  function card(e) {
    const url = safeUrl(e.url);
    const internal = !!e.internal || (url && url.indexOf(location.origin) === 0);
    const label = internal ? 'افتح الصفحة الداخلية' : 'زيارة المصدر ↗';
    const target = internal ? '' : ' target="_blank" rel="noopener noreferrer"';
    const scholar = e.scholar ? `<span class="tag tag-gold">العالم: ${esc(e.scholar)}</span>` : '';
    const official = e.official && !internal ? `<span class="tag">مصدر رسمي موثق</span>` : '';
    return `<article class="source-card dir-card">
      <div class="card-tags"><span class="tag">${esc(e.subsection || '')}</span>${scholar}${official}</div>
      <h3>${esc(e.name)}</h3>
      <p>${esc(e.description || '')}</p>
      <p class="dir-section-line">التصنيف: ${esc(SECTION_LABELS[e.section] || e.section)}</p>
      ${url ? `<a href="${esc(url)}"${target}>${label}</a>` : ''}
    </article>`;
  }

  function render() {
    const q = searchInput ? norm(searchInput.value) : '';
    const sub = subSelect ? subSelect.value : '';
    const mode = sortSelect ? sortSelect.value : 'alpha';
    let list = entries.filter((e) => {
      if (sub && e.subsection !== sub) return false;
      if (!q) return true;
      return norm([e.name, e.description, e.subsection, e.scholar, SECTION_LABELS[e.section]].join(' ')).includes(q);
    });
    if (mode === 'alpha') list.sort((a,b) => String(a.name).localeCompare(String(b.name),'ar'));
    else if (mode === 'sub') list.sort((a,b) => String(a.subsection).localeCompare(String(b.subsection),'ar') || String(a.name).localeCompare(String(b.name),'ar'));
    else list.sort((a,b) => String(a.name).localeCompare(String(b.name),'ar'));
    grid.innerHTML = list.length ? list.map(card).join('') : '';
    if (emptyEl) emptyEl.hidden = list.length > 0;
    if (countEl) countEl.textContent = list.length ? `عدد العناصر الظاهرة: ${list.length} من ${entries.length}` : '';
  }

  async function init() {
    try {
      const r = await fetch('data/directory.json', { cache: 'no-cache' });
      const data = r.ok ? await r.json() : { entries: [] };
      entries = (data.entries || []).filter((e) => e.section === sectionKey);
    } catch { entries = []; }
    if (subSelect) {
      const subs = [...new Set(entries.map((e) => e.subsection).filter(Boolean))].sort((a,b) => a.localeCompare(b,'ar'));
      subSelect.innerHTML = '<option value="">جميع التصنيفات الفرعية</option>' + subs.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
    }
    render();
    if (searchInput) searchInput.addEventListener('input', render);
    if (subSelect) subSelect.addEventListener('change', render);
    if (sortSelect) sortSelect.addEventListener('change', render);
  }
  init();
})();
