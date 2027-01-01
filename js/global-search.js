/* محرك البحث الشامل في فهرس التصنيفات - موقع شرف البريابي */
(function () {
  const grid = document.getElementById('dirGrid');
  const searchInput = document.getElementById('dirSearch');
  const sortSelect = document.getElementById('dirSort');
  const countEl = document.getElementById('dirCount');
  const emptyEl = document.getElementById('dirEmpty');
  if (!grid || !searchInput) return;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const norm = (v) => String(v ?? '').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ًٌٍَُِّْـ]/g,'').trim();
  const safeUrl = (v) => { try { const u = new URL(v, location.href); return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : ''; } catch { return ''; } };
  const LABELS = {'sites':'مواقع أهل السنة والجماعة','fatwa-sites':'مواقع الفتاوى','encyclopedias':'الموسوعات العلمية','libraries':'المكتبات الإلكترونية','books':'كتب العلماء','research-tools':'أدوات البحث العلمي','ai-tools':'الذكاء الاصطناعي','articles':'المقالات والبحوث العلمية','quizzes':'الاختبارات العلمية'};
  const PAGE = {'sites':'sites.html','fatwa-sites':'fatwa-sites.html','encyclopedias':'encyclopedias.html','libraries':'libraries.html','books':'books.html','research-tools':'research-tools.html','ai-tools':'ai-tools.html','articles':'articles.html','quizzes':'quizzes.html'};
  let entries = [];
  function card(e) {
    const url = safeUrl(e.url);
    const internal = !!e.internal;
    const target = internal ? '' : ' target="_blank" rel="noopener noreferrer"';
    const page = PAGE[e.section] || 'directory.html';
    return `<article class="source-card dir-card">
      <div class="card-tags"><span class="tag">${esc(LABELS[e.section] || e.section)}</span><span class="tag tag-gold">${esc(e.subsection || '')}</span>${e.scholar ? `<span class="tag">العالم: ${esc(e.scholar)}</span>` : ''}</div>
      <h3>${esc(e.name)}</h3><p>${esc(e.description || '')}</p>
      <p class="dir-section-line">القسم: <a href="${page}">${esc(LABELS[e.section] || e.section)}</a></p>
      ${url ? `<a href="${esc(url)}"${target}>${internal ? 'افتح الصفحة الداخلية' : 'زيارة المصدر ↗'}</a>` : ''}
    </article>`;
  }
  function render() {
    const q = norm(searchInput.value);
    const mode = sortSelect ? sortSelect.value : 'alpha';
    if (!q) { grid.innerHTML = ''; if (countEl) countEl.textContent = 'اكتب كلمة للبحث في الفهرس الشامل (' + entries.length + ' عنصرًا موثقًا).'; if (emptyEl) emptyEl.hidden = true; return; }
    let list = entries.filter((e) => norm([e.name, e.description, e.subsection, e.scholar, LABELS[e.section]].join(' ')).includes(q));
    if (mode === 'sub') list.sort((a,b) => String(LABELS[a.section]).localeCompare(String(LABELS[b.section]),'ar') || String(a.name).localeCompare(String(b.name),'ar'));
    else list.sort((a,b) => String(a.name).localeCompare(String(b.name),'ar'));
    grid.innerHTML = list.map(card).join('');
    if (emptyEl) emptyEl.hidden = list.length > 0;
    if (countEl) countEl.textContent = list.length ? `عدد النتائج: ${list.length}` : '';
  }
  (async function init() {
    try { const r = await fetch('data/directory.json', { cache: 'no-cache' }); const data = r.ok ? await r.json() : { entries: [] }; entries = data.entries || []; } catch { entries = []; }
    render();
    searchInput.addEventListener('input', render);
    if (sortSelect) sortSelect.addEventListener('change', render);
  })();
})();
