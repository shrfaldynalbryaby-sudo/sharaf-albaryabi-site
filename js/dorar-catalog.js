/* كتالوج روابط الدرر السنية واختباراتها: لا ينسخ محتوى المصدر، بل يحيل إلى الروابط الرسمية. */
(function () {
  const LOCAL_KEY = 'sb_dorar_catalog_override_v1';
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const norm = (value) => String(value ?? '').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ًٌٍَُِّْـ]/g,'').trim();
  const safeUrl = (value) => { try { const u = new URL(value); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };

  async function getCatalog() {
    let base = {};
    try { const response = await fetch('data/content.json', { cache: 'no-cache' }); if (response.ok) base = await response.json(); } catch {}
    let local = {};
    try { local = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}'); } catch {}
    return {
      dorarResources: Array.isArray(local.dorarResources) ? local.dorarResources : (base.dorarResources || []),
      dorarM3lamaTests: Array.isArray(local.dorarM3lamaTests) ? local.dorarM3lamaTests : (base.dorarM3lamaTests || []),
      dorarAzkarTests: Array.isArray(local.dorarAzkarTests) ? local.dorarAzkarTests : (base.dorarAzkarTests || [])
    };
  }

  function card(item, kind) {
    const url = safeUrl(item.url);
    if (!url) return '';
    const isTest = kind === 'test';
    const action = isTest ? 'ابدأ الاختبار' : (item.group === 'encyclopedia' ? 'افتح الموسوعة' : 'افتح الخدمة');
    const glyph = isTest ? '؟' : '◈';
    return `<article class="dorar-card">
      <div class="dorar-card-top"><span class="dorar-glyph" aria-hidden="true">${glyph}</span><span class="tag ${item.group === 'service' ? 'tag-gold' : ''}">${esc(item.science || '')}</span></div>
      <h3>${esc(item.name)}</h3>
      <p>${esc(item.description || '')}</p>
      ${item.group ? `<span class="dorar-type">${item.group === 'service' ? 'خدمة علمية مساندة' : 'موسوعة علمية'}</span>` : ''}
      <a class="btn btn-dark btn-sm dorar-open" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${action}<span aria-hidden="true"> ↗</span></a>
    </article>`;
  }

  function render() {
    const page = document.body.dataset.catalogPage;
    if (!page) return;
    const config = {
      encyclopedias: { key: 'dorarResources', group: 'encyclopedia', label: 'موسوعة' },
      services: { key: 'dorarResources', group: 'service', label: 'خدمة' },
      m3lama: { key: 'dorarM3lamaTests', test: true, label: 'اختبار' },
      azkar: { key: 'dorarAzkarTests', test: true, label: 'اختبار' }
    }[page];
    const grid = $('catalogGrid');
    if (!config || !grid) return;
    getCatalog().then((data) => {
      const raw = data[config.key] || [];
      const list = raw.filter((item) => item.visible !== false && (!config.group || item.group === config.group));
      const search = $('catalogSearch'), science = $('catalogScienceFilter'), sort = $('catalogSort'), count = $('catalogCount');
      if (science) {
        const sciences = [...new Set(list.map((item) => item.science).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'ar'));
        science.innerHTML = '<option value="">جميع العلوم</option>' + sciences.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
      }
      const paint = () => {
        const query = norm(search ? search.value : '');
        const selectedScience = science ? science.value : '';
        const mode = sort ? sort.value : 'order';
        let rows = list.filter((item) => (!selectedScience || item.science === selectedScience) && (!query || norm([item.name,item.description,item.science].join(' ')).includes(query)));
        rows.sort((a,b) => mode === 'alpha' ? String(a.name).localeCompare(String(b.name),'ar') : mode === 'science' ? String(a.science).localeCompare(String(b.science),'ar') || Number(a.order||0)-Number(b.order||0) : Number(a.order||0)-Number(b.order||0));
        grid.innerHTML = rows.length ? rows.map((item) => card(item, config.test ? 'test' : 'resource')).join('') : '<div class="empty-panel"><h3>لا توجد نتائج مطابقة</h3><p>جرّب تغيير كلمة البحث أو اختيار «جميع العلوم».</p></div>';
        if (count) count.textContent = `عدد العناصر الظاهرة: ${rows.length}`;
      };
      if (search) search.addEventListener('input', paint);
      if (science) science.addEventListener('change', paint);
      if (sort) sort.addEventListener('change', paint);
      paint();
    });
  }

  render();
})();
