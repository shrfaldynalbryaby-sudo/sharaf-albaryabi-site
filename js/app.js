/* النواة المشتركة لموقع شرف البريابي */
(function () {
  const STORAGE_THEME = 'sb_theme';
  const STORAGE_FAVS = 'sb_favorites';
  const STORAGE_LOCAL_DATA = 'sb_admin_data_v1';

  const SECTION_META = {
    aqeedah: { label: 'العقيدة', href: 'aqeedah.html' },
    fiqh: { label: 'الفقه', href: 'fiqh.html' },
    hadith: { label: 'الحديث وعلومه', href: 'hadith.html' },
    tafsir: { label: 'التفسير وعلوم القرآن', href: 'tafsir.html' },
    fatawa: { label: 'فتاوى العلماء', href: 'fatawa.html' },
    qawaid: { label: 'القواعد الفقهية', href: 'qawaid.html' },
    research: { label: 'البحوث العلمية', href: 'research.html' },
    library: { label: 'المكتبة العلمية', href: 'library.html' }
  };

  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function norm(str) {
    return String(str ?? '')
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[ًٌٍَُِّْـ]/g, '')
      .trim();
  }

  function safeUrl(url) {
    if (!url) return '';
    try {
      const u = new URL(url, location.href);
      return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
    } catch {
      return '';
    }
  }

  // Toast
  let toastTimer;
  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  // Theme (Dark Mode)
  function applyTheme(theme) {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.setAttribute('data-theme', 'dark');
    } else {
      root.removeAttribute('data-theme');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#0B1F19' : '#173F32');
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-label', theme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي');
      btn.setAttribute('title', theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي');
      btn.setAttribute('aria-pressed', String(theme === 'dark'));
      btn.innerHTML = theme === 'dark'
        ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
        : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
    });
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(STORAGE_THEME); } catch {}
    if (!saved) {
      saved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    applyTheme(saved);
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        try { localStorage.setItem(STORAGE_THEME, next); } catch {}
        showToast(next === 'dark' ? 'تم تفعيل الوضع الليلي.' : 'تم تفعيل الوضع النهاري.');
      });
    });
  }

  // Favorites
  function getFavs() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_FAVS) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch { return []; }
  }

  function saveFavs(list) {
    try { localStorage.setItem(STORAGE_FAVS, JSON.stringify(list)); } catch {}
    updateFavBadges();
  }

  function isFav(id) {
    return getFavs().includes(id);
  }

  function toggleFav(id) {
    const favs = getFavs();
    const idx = favs.indexOf(id);
    if (idx === -1) {
      favs.push(id);
      saveFavs(favs);
      showToast('تم حفظ المادة في المفضلة.');
      return true;
    }
    favs.splice(idx, 1);
    saveFavs(favs);
    showToast('تمت إزالة المادة من المفضلة.');
    return false;
  }

  function updateFavBadges() {
    const count = getFavs().length;
    document.querySelectorAll('.fav-badge').forEach((el) => {
      el.textContent = count > 99 ? '99+' : String(count);
      el.hidden = count === 0;
    });
  }

  // Data Loader (merges data/content.json with local preview edits from admin.html)
  let cachedDataPromise = null;
  function loadData(forceReload = false) {
    if (cachedDataPromise && !forceReload) return cachedDataPromise;
    cachedDataPromise = fetch('data/content.json', { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error('تعذر تحميل ملف البيانات');
        return res.json();
      })
      .catch(() => ({ site: {}, sources: [], items: [], quiz: [] }))
      .then((remote) => {
        let localOverride = null;
        try {
          const raw = localStorage.getItem(STORAGE_LOCAL_DATA);
          if (raw) localOverride = JSON.parse(raw);
        } catch {}
        if (localOverride && Array.isArray(localOverride.items)) {
          return {
            site: { ...remote.site, ...(localOverride.site || {}) },
            sources: Array.isArray(localOverride.sources) && localOverride.sources.length ? localOverride.sources : (remote.sources || []),
            items: localOverride.items,
            quiz: Array.isArray(localOverride.quiz) ? localOverride.quiz : (remote.quiz || []),
            _isLocalPreview: true
          };
        }
        return {
          site: remote.site || {},
          sources: Array.isArray(remote.sources) ? remote.sources : [],
          items: Array.isArray(remote.items) ? remote.items : [],
          quiz: Array.isArray(remote.quiz) ? remote.quiz : [],
          _isLocalPreview: false
        };
      });
    return cachedDataPromise;
  }

  function saveLocalData(data) {
    const payload = {
      site: data.site || { name: 'موقع شرف البريابي', slogan: 'فوائد علمية موثقة من مصادرها', supervisor: 'شرف البريابي', updatedAt: new Date().toISOString().slice(0, 10) },
      sources: Array.isArray(data.sources) ? data.sources : [],
      items: Array.isArray(data.items) ? data.items : [],
      quiz: Array.isArray(data.quiz) ? data.quiz : []
    };
    localStorage.setItem(STORAGE_LOCAL_DATA, JSON.stringify(payload));
    cachedDataPromise = null;
    return payload;
  }

  function clearLocalData() {
    localStorage.removeItem(STORAGE_LOCAL_DATA);
    cachedDataPromise = null;
  }

  // Formatting citation & sharing
  function formatCitationText(item) {
    const parts = [];
    parts.push(item.title);
    if (item.quotedText) parts.push('\n«' + item.quotedText + '»');
    if (item.commentary) parts.push('\nالتعليق العلمي: ' + item.commentary);
    const meta = [];
    if (item.scholar) meta.push('العالم: ' + item.scholar);
    if (item.book) meta.push('الكتاب: ' + item.book);
    if (item.volumePage) meta.push('الموضع: ' + item.volumePage);
    if (meta.length) parts.push('\nالمصدر: ' + meta.join(' | '));
    const url = safeUrl(item.sourceUrl);
    if (url) parts.push('رابط المصدر: ' + url);
    parts.push('\n— موقع شرف البريابي | فوائد علمية موثقة من مصادرها');
    return parts.join('\n');
  }

  async function copyText(text, successMsg = 'تم نسخ النص مع التوثيق بنجاح.') {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast(successMsg);
      } catch {
        showToast('تعذر النسخ تلقائيًا، يرجى النسخ يدويًا.');
      }
      ta.remove();
    }
  }

  function shareLinks(item) {
    const pageUrl = location.href.split('#')[0];
    const summary = formatCitationText(item);
    return {
      whatsapp: 'https://wa.me/?text=' + encodeURIComponent(summary + '\n' + pageUrl),
      facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(pageUrl) + '&quote=' + encodeURIComponent(item.title + ' — موقع شرف البريابي')
    };
  }

  // Render an item card
  function renderItemCard(item) {
    const sec = SECTION_META[item.section] || { label: item.section || 'علمي', href: 'index.html' };
    const favActive = isFav(item.id);
    const preview = item.quotedText || item.commentary || item.summary || '';
    const snippet = preview.length > 170 ? preview.slice(0, 170) + '…' : preview;
    const srcHref = safeUrl(item.sourceUrl);
    return `<article class="content-card" data-item-id="${esc(item.id)}">
      <div class="card-body">
        <div class="card-tags">
          <a href="${esc(sec.href)}" class="tag">${esc(sec.label)}</a>
          ${item.kind ? `<span class="tag tag-gold">${esc(item.kind)}</span>` : ''}
        </div>
        <h3>${esc(item.title)}</h3>
        ${snippet ? `<p class="card-excerpt">${esc(snippet)}</p>` : ''}
        <div class="citation-line">
          ${item.scholar ? `<span><strong>العالم:</strong> ${esc(item.scholar)}</span>` : ''}
          ${item.book ? `<span><strong>الكتاب:</strong> ${esc(item.book)}${item.volumePage ? ' — ' + esc(item.volumePage) : ''}</span>` : (item.volumePage ? `<span><strong>الموضع:</strong> ${esc(item.volumePage)}</span>` : '')}
          ${srcHref ? `<span><a href="${esc(srcHref)}" target="_blank" rel="noopener noreferrer" style="color:var(--secondary);text-decoration:underline">رابط المصدر المباشر ↗</a></span>` : ''}
        </div>
        <div class="card-actions">
          <button type="button" class="action-btn ${favActive ? 'active' : ''}" data-action="fav" data-id="${esc(item.id)}" aria-pressed="${favActive}" title="حفظ في المفضلة">
            ${favActive ? '★ محفوظة' : '☆ مفضلة'}
          </button>
          <button type="button" class="action-btn" data-action="copy" data-id="${esc(item.id)}" title="نسخ الفائدة مع التوثيق">نسخ</button>
          <button type="button" class="action-btn read-btn" data-action="read" data-id="${esc(item.id)}">قراءة التوثيق ←</button>
        </div>
      </div>
    </article>`;
  }

  // Reader Modal
  let allItemsIndex = new Map();
  function registerItems(items) {
    items.forEach((it) => allItemsIndex.set(it.id, it));
  }

  function ensureModal() {
    let backdrop = $('readerModal');
    if (backdrop) return backdrop;
    backdrop = document.createElement('div');
    backdrop.id = 'readerModal';
    backdrop.className = 'modal-backdrop';
    backdrop.hidden = true;
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'readerModalTitle');
    backdrop.innerHTML = `<div class="modal-dialog">
      <div class="modal-head">
        <h2 id="readerModalTitle"></h2>
        <button type="button" class="modal-close" id="readerModalClose" aria-label="إغلاق">✕</button>
      </div>
      <div class="modal-body" id="readerModalBody"></div>
    </div>`;
    document.body.appendChild(backdrop);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    $('readerModalClose').addEventListener('click', closeModal);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !backdrop.hidden) closeModal();
    });
    return backdrop;
  }

  function closeModal() {
    const m = $('readerModal');
    if (m) m.hidden = true;
    document.body.style.overflow = '';
  }

  function openReader(id) {
    const item = allItemsIndex.get(id);
    if (!item) return;
    const modal = ensureModal();
    const sec = SECTION_META[item.section] || { label: item.section || 'علمي', href: 'index.html' };
    const srcHref = safeUrl(item.sourceUrl);
    const links = shareLinks(item);
    $('readerModalTitle').textContent = item.title;
    $('readerModalBody').innerHTML = `
      <div class="card-tags">
        <span class="tag">${esc(sec.label)}</span>
        ${item.kind ? `<span class="tag tag-gold">${esc(item.kind)}</span>` : ''}
        ${item.date ? `<span class="hint">تاريخ النشر: ${esc(item.date)}</span>` : ''}
      </div>
      ${item.quotedText ? `
        <div class="doc-block doc-quote">
          <div class="doc-block-label">✦ النص المنقول</div>
          <div>${esc(item.quotedText).replace(/\n/g, '<br>')}</div>
        </div>` : ''}
      ${item.commentary ? `
        <div class="doc-block doc-comment">
          <div class="doc-block-label">✎ التعليق العلمي</div>
          <div>${esc(item.commentary).replace(/\n/g, '<br>')}</div>
        </div>` : ''}
      <div class="citation-box">
        <div><strong>بطاقة التوثيق العلمي:</strong></div>
        ${item.scholar ? `<div><strong>العالم / المؤلف:</strong> ${esc(item.scholar)}</div>` : ''}
        ${item.book ? `<div><strong>الكتاب / المرجع:</strong> ${esc(item.book)}</div>` : ''}
        ${item.volumePage ? `<div><strong>الجزء والصفحة / الموضع:</strong> ${esc(item.volumePage)}</div>` : ''}
        ${srcHref ? `<div><strong>رابط المصدر المباشر:</strong> <a href="${esc(srcHref)}" target="_blank" rel="noopener noreferrer">${esc(srcHref)}</a></div>` : ''}
        <div class="hint">إعداد وإشراف: شرف البريابي</div>
      </div>
      <div class="modal-share">
        <button type="button" class="btn btn-dark btn-sm" id="modalCopyBtn">نسخ مع التوثيق</button>
        <a class="btn btn-soft btn-sm" href="${esc(links.whatsapp)}" target="_blank" rel="noopener noreferrer">مشاركة واتساب</a>
        <a class="btn btn-soft btn-sm" href="${esc(links.facebook)}" target="_blank" rel="noopener noreferrer">مشاركة فيسبوك</a>
        <button type="button" class="btn btn-soft btn-sm" id="modalFavBtn">${isFav(item.id) ? '★ إزالة من المفضلة' : '☆ حفظ في المفضلة'}</button>
      </div>
    `;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    $('modalCopyBtn').addEventListener('click', () => copyText(formatCitationText(item)));
    $('modalFavBtn').addEventListener('click', (e) => {
      const added = toggleFav(item.id);
      e.currentTarget.textContent = added ? '★ إزالة من المفضلة' : '☆ حفظ في المفضلة';
      document.querySelectorAll(`.action-btn[data-action="fav"][data-id="${CSS.escape(item.id)}"]`).forEach((b) => {
        b.classList.toggle('active', added);
        b.setAttribute('aria-pressed', String(added));
        b.textContent = added ? '★ محفوظة' : '☆ مفضلة';
      });
    });
  }

  // Global delegated card actions
  function bindCardActions() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      const item = allItemsIndex.get(id);
      if (!item) return;
      if (action === 'read') {
        openReader(id);
      } else if (action === 'copy') {
        copyText(formatCitationText(item));
      } else if (action === 'fav') {
        const added = toggleFav(id);
        btn.classList.toggle('active', added);
        btn.setAttribute('aria-pressed', String(added));
        btn.textContent = added ? '★ محفوظة' : '☆ مفضلة';
        if (typeof window.onFavoritesChanged === 'function') window.onFavoritesChanged();
      }
    });
  }

  // Mobile Menu, Accordion, Back-to-Top, Year
  function initChrome() {
    const menu = $('menuToggle');
    const nav = $('mainNav');
    function setMenu(open) {
      if (!nav || !menu) return;
      nav.classList.toggle('open', open);
      menu.setAttribute('aria-expanded', String(open));
      menu.setAttribute('aria-label', open ? 'إغلاق القائمة' : 'فتح القائمة');
    }
    if (menu && nav) {
      menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
      nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
      document.addEventListener('click', (e) => {
        if (!nav.contains(e.target) && !menu.contains(e.target)) setMenu(false);
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
      });
    }

    document.querySelectorAll('.acc-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') === 'true';
        const panel = $(btn.getAttribute('aria-controls'));
        btn.setAttribute('aria-expanded', String(!open));
        if (panel) panel.hidden = open;
      });
    });

    const back = $('backTop');
    if (back) {
      window.addEventListener('scroll', () => back.classList.toggle('show', window.scrollY > 420), { passive: true });
      back.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    }

    const year = $('year');
    if (year) year.textContent = String(new Date().getFullYear());
  }

  // Home page instant search + latest items
  async function initHome() {
    const latestGrid = $('homeLatestGrid');
    const searchForm = $('homeSearchForm');
    const searchInput = $('homeSearchInput');
    const searchResults = $('homeSearchResults');
    const sourcesGrid = $('homeSourcesGrid');
    if (!latestGrid && !searchForm && !sourcesGrid) return;

    const data = await loadData();
    registerItems(data.items);

    if (sourcesGrid && data.sources.length) {
      sourcesGrid.innerHTML = data.sources.map((s) => `
        <article class="source-card">
          <span class="tag">${esc(s.category)}</span>
          <h3>${esc(s.name)}</h3>
          <p>${esc(s.description)}</p>
          <a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">زيارة المصدر الموثوق ↗</a>
        </article>`).join('');
    }

    if (latestGrid) {
      const latest = [...data.items]
        .sort((a, b) => Date.parse(b.date || '2000-01-01') - Date.parse(a.date || '2000-01-01'))
        .slice(0, 6);
      if (latest.length) {
        latestGrid.innerHTML = latest.map(renderItemCard).join('');
      } else {
        latestGrid.innerHTML = `<div class="empty-panel">
          <div class="empty-icon" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20"/></svg></div>
          <h3>المنصة جاهزة للنشر العلمي الموثّق</h3>
          <p>حرصًا على الأمانة العلمية وعدم عرض أي نصوص تجريبية على أنها محتوى حقيقي، ستظهر هنا أحدث الفوائد والبحوث فور إضافتها وتوثيقها من لوحة التحكم.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
            <a class="btn btn-dark btn-sm" href="quiz.html">جرّب اختبر معلوماتك</a>
            <a class="btn btn-soft btn-sm" href="library.html">تصفح المصادر الموثوقة</a>
            <a class="btn btn-soft btn-sm" href="admin.html">لوحة إدارة المحتوى</a>
          </div>
        </div>`;
      }
    }

    if (searchForm && searchInput && searchResults) {
      const runSearch = () => {
        const q = norm(searchInput.value);
        if (!q) {
          searchResults.hidden = true;
          searchResults.innerHTML = '';
          return;
        }
        const matchedItems = data.items.filter((it) => {
          const hay = norm([it.title, it.quotedText, it.commentary, it.scholar, it.book, it.kind, (SECTION_META[it.section] || {}).label].join(' '));
          return hay.includes(q);
        });
        const matchedSources = data.sources.filter((s) => norm(s.name + ' ' + s.description + ' ' + s.category).includes(q));
        searchResults.hidden = false;
        if (!matchedItems.length && !matchedSources.length) {
          searchResults.innerHTML = `<div class="empty-panel">
            <h3>لم يُعثر على نتائج مطابقة لعبارة «${esc(searchInput.value.trim())}»</h3>
            <p>يمكنك البحث مباشرة في المصادر العلمية الموثوقة:</p>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
              <a class="btn btn-soft btn-sm" href="https://dorar.net/hadith/search?q=${encodeURIComponent(searchInput.value.trim())}" target="_blank" rel="noopener noreferrer">بحث في الدرر السنية ↗</a>
              <a class="btn btn-soft btn-sm" href="https://islamqa.info/ar/search?q=${encodeURIComponent(searchInput.value.trim())}" target="_blank" rel="noopener noreferrer">بحث في الإسلام سؤال وجواب ↗</a>
            </div>
          </div>`;
          return;
        }
        let html = '';
        if (matchedItems.length) {
          html += `<p class="result-count">نتائج المواد الموثقة: ${matchedItems.length}</p><div class="cards">${matchedItems.map(renderItemCard).join('')}</div>`;
        }
        if (matchedSources.length) {
          html += `<p class="result-count" style="margin-top:16px">نتائج المصادر الموثوقة: ${matchedSources.length}</p><div class="cards">${matchedSources.map((s) => `
            <article class="source-card"><span class="tag">${esc(s.category)}</span><h3>${esc(s.name)}</h3><p>${esc(s.description)}</p><a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">زيارة المصدر ↗</a></article>`).join('')}</div>`;
        }
        searchResults.innerHTML = html;
      };
      searchForm.addEventListener('submit', (e) => { e.preventDefault(); runSearch(); });
      searchInput.addEventListener('input', () => { if (!searchInput.value.trim()) runSearch(); });
      if (location.hash === '#siteSearch') searchInput.focus();
    }
  }

  // Favorites page
  async function initFavorites() {
    const grid = $('favoritesGrid');
    if (!grid) return;
    const data = await loadData();
    registerItems(data.items);
    const render = () => {
      const favIds = getFavs();
      const favItems = data.items.filter((it) => favIds.includes(it.id));
      const countEl = $('favCount');
      if (countEl) countEl.textContent = favItems.length ? `عدد المواد المحفوظة: ${favItems.length}` : '';
      if (!favItems.length) {
        grid.innerHTML = `<div class="empty-panel">
          <h3>قائمة المفضلة فارغة حاليًا</h3>
          <p>يمكنك حفظ أي فائدة أو بحث أو فتوى عبر الضغط على زر «مفضلة» داخل بطاقة المادة للرجوع إليها لاحقًا بسهولة.</p>
          <a class="btn btn-dark btn-sm" href="index.html">العودة إلى الرئيسية</a>
        </div>`;
        return;
      }
      grid.innerHTML = favItems.map(renderItemCard).join('');
    };
    window.onFavoritesChanged = render;
    render();
  }

  window.Sharaf = {
    SECTION_META,
    esc,
    norm,
    safeUrl,
    toast: showToast,
    loadData,
    saveLocalData,
    clearLocalData,
    getFavs,
    isFav,
    toggleFav,
    registerItems,
    renderItemCard,
    openReader,
    copyText,
    formatCitationText
  };

  initTheme();
  initChrome();
  bindCardActions();
  updateFavBadges();
  initHome();
  initFavorites();
})();
