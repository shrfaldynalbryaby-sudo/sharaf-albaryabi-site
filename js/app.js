/* النواة المشتركة لموقع شرف البريابي (v2: دعم Supabase المباشر + Fallback JSON) */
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
    qawaid: { label: 'القواعد الفقهية والأصولية', href: 'qawaid.html' },
    research: { label: 'البحوث العلمية', href: 'research.html' },
    library: { label: 'المكتبة العلمية', href: 'library.html' }
  };

  const VERIFICATION_META = {
    direct: { label: 'موثق مباشرة من المصدر الأصلي', short: 'موثق مباشرة', cls: 'ver-direct' },
    secondary: { label: 'موثق من مصدر ناقل', short: 'مصدر ناقل', cls: 'ver-secondary' },
    incomplete: { label: 'غير مكتمل التحقق', short: 'غير مكتمل التحقق', cls: 'ver-incomplete' },
    unverified: { label: 'غير متحقق', short: 'غير متحقق', cls: 'ver-unverified' }
  };

  const STATUS_META = {
    published: { label: 'منشورة', cls: 'st-published' },
    draft: { label: 'مسودة', cls: 'st-draft' },
    review: { label: 'قيد المراجعة', cls: 'st-review' }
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
    } catch { return ''; }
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
    if (theme === 'dark') root.setAttribute('data-theme', 'dark');
    else root.removeAttribute('data-theme');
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
  function isFav(id) { return getFavs().includes(id); }
  function toggleFav(id) {
    const favs = getFavs();
    const idx = favs.indexOf(id);
    if (idx === -1) { favs.push(id); saveFavs(favs); showToast('تم حفظ المادة في المفضلة.'); return true; }
    favs.splice(idx, 1); saveFavs(favs); showToast('تمت إزالة المادة من المفضلة.'); return false;
  }
  function updateFavBadges() {
    const count = getFavs().length;
    document.querySelectorAll('.fav-badge').forEach((el) => {
      el.textContent = count > 99 ? '99+' : String(count);
      el.hidden = count === 0;
    });
  }

  // Unified Data Loader: Supabase Live -> Local Fallback JSON
  let cachedDataPromise = null;
  function loadData(forceReload = false) {
    if (cachedDataPromise && !forceReload) return cachedDataPromise;
    cachedDataPromise = (async () => {
      if (window.SharafDB && window.SharafDB.isConfigured()) {
        try {
          return await window.SharafDB.fetchPublicBundle();
        } catch (err) {
          console.warn('Supabase fallback to local JSON:', err);
        }
      }
      const remote = await fetch('data/content.json', { cache: 'no-cache' })
        .then((r) => r.ok ? r.json() : {})
        .catch(() => ({}));
      let localOverride = null;
      try {
        const raw = localStorage.getItem(STORAGE_LOCAL_DATA);
        if (raw) localOverride = JSON.parse(raw);
      } catch {}
      const src = (localOverride && Array.isArray(localOverride.items)) ? localOverride : remote;
      return {
        _mode: localOverride ? 'local-preview' : 'json',
        site: remote.site || {},
        sources: Array.isArray(src.sources) && src.sources.length ? src.sources : (remote.sources || []),
        scholars: Array.isArray(src.scholars) ? src.scholars : [],
        books: Array.isArray(src.books) ? src.books : [],
        categories: Array.isArray(src.categories) ? src.categories : [],
        items: (Array.isArray(src.items) ? src.items : []).filter((i) => !i.status || i.status === 'published'),
        quiz: Array.isArray(src.quiz) ? src.quiz : (remote.quiz || [])
      };
    })();
    return cachedDataPromise;
  }

  function saveLocalData(data) {
    const payload = {
      site: data.site || { name: 'شرف البريابي', slogan: 'منصة علمية شرعية تُعنى بنشر الفوائد والبحوث والفتاوى الموثقة من مصادرها.', supervisor: 'شرف البريابي', updatedAt: new Date().toISOString().slice(0, 10) },
      sources: Array.isArray(data.sources) ? data.sources : [],
      scholars: Array.isArray(data.scholars) ? data.scholars : [],
      books: Array.isArray(data.books) ? data.books : [],
      categories: Array.isArray(data.categories) ? data.categories : [],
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


  // نظام التصنيف التلقائي للمواد: يصنف المادة من نوعها ونصها وعنوانها.
  // إذا تعذر التصنيف بثقة تُحفظ في «قيد المراجعة» ولا تُنشر في تصنيف خاطئ.
  const CLASSIFY_RULES = [
    { section: 'fatawa',  kw: ['فتوى','فتاوى','سُئل','سُئل الشيخ','ما حكم','حكم الشرع في'] },
    { section: 'hadith',  kw: ['حديث','رواه','أخرجه','صحيح البخاري','صحيح مسلم','سنن','شرح الحديث','تخريج'] },
    { section: 'tafsir',  kw: ['تفسير','قال الله','قوله تعالى','سورة','آية','غريب القرآن','إعراب'] },
    { section: 'qawaid',  kw: ['قاعدة فقهية','قاعدة أصولية','الأمور بمقاصدها','اليقين لا يزول','الضرر يزال','المشقة تجلب'] },
    { section: 'aqeedah', kw: ['عقيدة','توحيد','إيمان','شرك','بدعة','فرق','أسماء الله وصفاته','قدر'] },
    { section: 'fiqh',    kw: ['فقه','صلاة','زكاة','صوم','حج','طهارة','بيع','نكاح'] },
    { section: 'library', kw: ['كتاب','مؤلف','مخطوط'] },
    { section: 'research',kw: ['بحث','مقال','دراسة','تحقيق'] }
  ];
  function classifyItem(item) {
    if (!item) return { section: 'review', confidence: 0, reason: 'مادة فارغة' };
    if (item.section && SECTION_META[item.section]) return { section: item.section, confidence: 1, reason: 'مصنفة يدويًا' };
    const kind = String(item.kind || item.type || '');
    const kindMap = { 'فتوى':'fatawa','حديث':'hadith','شرح حديث':'hadith','قاعدة':'qawaid','قاعدة فقهية':'qawaid','كتاب':'library','بحث':'research','مقال':'research','آية':'tafsir','تفسير':'tafsir','مسألة عقدية':'aqeedah' };
    if (kindMap[kind]) return { section: kindMap[kind], confidence: 0.9, reason: 'من نوع المادة' };
    const hay = norm([item.title, item.quotedText, item.commentary, kind, item.category].join(' '));
    let best = null, bestScore = 0;
    for (const r of CLASSIFY_RULES) {
      let score = 0;
      for (const k of r.kw) if (hay.includes(norm(k))) score++;
      if (score > bestScore) { bestScore = score; best = r.section; }
    }
    if (best && bestScore >= 2) return { section: best, confidence: Math.min(0.95, 0.5 + bestScore * 0.15), reason: 'من النص والعنوان' };
    if (best && bestScore === 1) return { section: 'review', confidence: 0.4, reason: 'إشارة واحدة ضعيفة: ' + best };
    return { section: 'review', confidence: 0, reason: 'تعذر التصنيف بثقة' };
  }

  function itemUrl(item) {
    const base = location.href.replace(/[^/]*([?#].*)?$/, '');
    return base + 'item.html?slug=' + encodeURIComponent(item.slug || item.id);
  }

  function formatCitationText(item) {
    const parts = [item.title];
    if (item.quotedText) parts.push('\n«' + item.quotedText + '»');
    if (item.commentary) parts.push('\nالتعليق والتحرير العلمي: ' + item.commentary);
    const meta = [];
    if (item.speaker) meta.push('القائل: ' + item.speaker);
    if (item.scholar) meta.push('العالم: ' + item.scholar);
    if (item.book) meta.push('الكتاب: ' + item.book);
    if (item.sourceName) meta.push('المصدر: ' + item.sourceName);
    if (item.volumePage) meta.push('الموضع: ' + item.volumePage);
    if (meta.length) parts.push('\n' + meta.join(' | '));
    const vm = VERIFICATION_META[item.verificationStatus];
    if (vm) parts.push('حالة التوثيق: ' + vm.label);
    const sUrl = safeUrl(item.sourceUrl);
    if (sUrl) parts.push('رابط المصدر: ' + sUrl);
    parts.push('\n— منصة شرف البريابي');
    return parts.join('\n');
  }

  async function copyText(text, successMsg = 'تم نسخ النص مع التوثيق بنجاح.') {
    try { await navigator.clipboard.writeText(text); showToast(successMsg); }
    catch {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); showToast(successMsg); }
      catch { showToast('تعذر النسخ تلقائيًا، يرجى النسخ يدويًا.'); }
      ta.remove();
    }
  }

  function shareLinks(item) {
    const link = itemUrl(item);
    const text = formatCitationText(item) + '\n' + link;
    return {
      url: link,
      whatsapp: 'https://wa.me/?text=' + encodeURIComponent(text),
      facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(link) + '&quote=' + encodeURIComponent(item.title + ' — شرف البريابي')
    };
  }

  function renderItemCard(item) {
    const sec = SECTION_META[item.section] || { label: item.section || 'علمي', href: 'index.html' };
    const vm = VERIFICATION_META[item.verificationStatus];
    const favActive = isFav(item.id);
    const preview = item.quotedText || item.commentary || '';
    const snippet = preview.length > 170 ? preview.slice(0, 170) + '…' : preview;
    const srcHref = safeUrl(item.sourceUrl);
    const permalink = 'item.html?slug=' + encodeURIComponent(item.slug || item.id);
    return `<article class="content-card" data-item-id="${esc(item.id)}">
      <div class="card-body">
        <div class="card-tags">
          <a href="${esc(sec.href)}" class="tag">${esc(sec.label)}</a>
          ${item.kind ? `<span class="tag tag-gold">${esc(item.kind)}</span>` : ''}
          ${vm ? `<span class="ver-badge ${esc(vm.cls)}" title="${esc(vm.label)}">${esc(vm.short)}</span>` : ''}
        </div>
        <h3><a href="${esc(permalink)}">${esc(item.title)}</a></h3>
        ${snippet ? `<p class="card-excerpt">${esc(snippet)}</p>` : ''}
        <div class="citation-line">
          ${item.scholar ? `<span><strong>العالم:</strong> ${esc(item.scholar)}</span>` : (item.speaker ? `<span><strong>القائل:</strong> ${esc(item.speaker)}</span>` : '')}
          ${item.book ? `<span><strong>الكتاب:</strong> ${esc(item.book)}${item.volumePage ? ' — ' + esc(item.volumePage) : ''}</span>` : (item.volumePage ? `<span><strong>الموضع:</strong> ${esc(item.volumePage)}</span>` : '')}
          ${srcHref ? `<span><a href="${esc(srcHref)}" target="_blank" rel="noopener noreferrer" style="color:var(--secondary);text-decoration:underline">رابط المصدر المباشر ↗</a></span>` : ''}
        </div>
        <div class="card-actions">
          <button type="button" class="action-btn ${favActive ? 'active' : ''}" data-action="fav" data-id="${esc(item.id)}" aria-pressed="${favActive}">${favActive ? '★ محفوظة' : '☆ مفضلة'}</button>
          <button type="button" class="action-btn" data-action="copy" data-id="${esc(item.id)}">نسخ</button>
          <a class="action-btn read-btn" href="${esc(permalink)}">قراءة التوثيق ←</a>
        </div>
      </div>
    </article>`;
  }

  function renderFullItemHTML(item) {
    const sec = SECTION_META[item.section] || { label: item.section || 'علمي', href: 'index.html' };
    const vm = VERIFICATION_META[item.verificationStatus];
    const srcHref = safeUrl(item.sourceUrl);
    const imgHref = safeUrl(item.imageUrl);
    const attHref = safeUrl(item.attachmentUrl);
    const links = shareLinks(item);
    return `
      <div class="card-tags">
        <a href="${esc(sec.href)}" class="tag">${esc(sec.label)}</a>
        ${item.kind ? `<span class="tag tag-gold">${esc(item.kind)}</span>` : ''}
        ${item.category ? `<span class="tag">${esc(item.category)}</span>` : ''}
        ${vm ? `<span class="ver-badge ${esc(vm.cls)}">${esc(vm.label)}</span>` : ''}
        ${item.date ? `<span class="hint">تاريخ النشر: ${esc(item.date)}</span>` : ''}
      </div>
      ${imgHref ? `<img class="item-cover" src="${esc(imgHref)}" alt="${esc(item.title)}" loading="lazy">` : ''}
      ${item.quotedText ? `
        <div class="doc-block doc-quote">
          <div class="doc-block-label">✦ النص المنقول</div>
          <div>${esc(item.quotedText).replace(/\n/g, '<br>')}</div>
        </div>` : ''}
      ${item.commentary ? `
        <div class="doc-block doc-comment">
          <div class="doc-block-label">✎ التعليق والتحرير العلمي</div>
          <div>${esc(item.commentary).replace(/\n/g, '<br>')}</div>
        </div>` : ''}
      <div class="citation-box">
        <div><strong>بطاقة التوثيق الشرعي:</strong></div>
        ${item.speaker ? `<div><strong>القائل:</strong> ${esc(item.speaker)}</div>` : ''}
        ${item.scholar ? `<div><strong>العالم / المؤلف:</strong> ${esc(item.scholar)}</div>` : ''}
        ${item.book ? `<div><strong>الكتاب / المرجع:</strong> ${esc(item.book)}</div>` : ''}
        ${item.sourceName ? `<div><strong>المصدر:</strong> ${esc(item.sourceName)}</div>` : ''}
        ${item.volumePage ? `<div><strong>الجزء والصفحة / الموضع:</strong> ${esc(item.volumePage)}</div>` : ''}
        ${vm ? `<div><strong>درجة التحقق من النقل:</strong> ${esc(vm.label)}</div>` : ''}
        ${srcHref ? `<div><strong>رابط المصدر المباشر:</strong> <a href="${esc(srcHref)}" target="_blank" rel="noopener noreferrer">${esc(srcHref)}</a></div>` : ''}
        ${attHref ? `<div><strong>ملف مرفق:</strong> <a href="${esc(attHref)}" target="_blank" rel="noopener noreferrer">${esc(item.attachmentName || 'تحميل المرفق')} ↗</a></div>` : ''}
        <div class="hint">إعداد وإشراف: شرف البريابي</div>
      </div>
      <div class="modal-share">
        <button type="button" class="btn btn-dark btn-sm" data-copy-item="${esc(item.id)}">نسخ مع التوثيق</button>
        <button type="button" class="btn btn-soft btn-sm" data-copy-link="${esc(links.url)}">نسخ رابط المادة</button>
        <a class="btn btn-soft btn-sm" href="${esc(links.whatsapp)}" target="_blank" rel="noopener noreferrer">واتساب</a>
        <a class="btn btn-soft btn-sm" href="${esc(links.facebook)}" target="_blank" rel="noopener noreferrer">فيسبوك</a>
        <button type="button" class="btn btn-soft btn-sm" data-action="fav" data-id="${esc(item.id)}">${isFav(item.id) ? '★ إزالة من المفضلة' : '☆ حفظ في المفضلة'}</button>
      </div>`;
  }

  // Reader Modal (used for Admin Preview)
  const allItemsIndex = new Map();
  function registerItems(items) { items.forEach((it) => allItemsIndex.set(it.id, it)); }

  function ensureModal() {
    let backdrop = $('readerModal');
    if (backdrop) return backdrop;
    backdrop = document.createElement('div');
    backdrop.id = 'readerModal';
    backdrop.className = 'modal-backdrop';
    backdrop.hidden = true;
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.innerHTML = `<div class="modal-dialog">
      <div class="modal-head">
        <h2 id="readerModalTitle"></h2>
        <button type="button" class="modal-close" id="readerModalClose" aria-label="إغلاق">✕</button>
      </div>
      <div class="modal-body" id="readerModalBody"></div>
    </div>`;
    document.body.appendChild(backdrop);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) backdrop.hidden = true; });
    $('readerModalClose').addEventListener('click', () => { backdrop.hidden = true; });
    return backdrop;
  }

  function openReader(id) {
    const item = allItemsIndex.get(id);
    if (!item) return;
    const modal = ensureModal();
    $('readerModalTitle').textContent = item.title;
    $('readerModalBody').innerHTML = renderFullItemHTML(item);
    modal.hidden = false;
  }

  // Global delegated actions
  function bindGlobalActions() {
    document.addEventListener('click', (e) => {
      const linkBtn = e.target.closest('[data-copy-link]');
      if (linkBtn) { copyText(linkBtn.dataset.copyLink, 'تم نسخ رابط المادة للمشاركة.'); return; }
      const ciBtn = e.target.closest('[data-copy-item]');
      if (ciBtn) {
        const it = allItemsIndex.get(ciBtn.dataset.copyItem);
        if (it) copyText(formatCitationText(it));
        return;
      }
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const item = allItemsIndex.get(btn.dataset.id);
      if (!item) return;
      if (btn.dataset.action === 'copy') copyText(formatCitationText(item));
      else if (btn.dataset.action === 'fav') {
        const added = toggleFav(item.id);
        btn.classList.toggle('active', added);
        btn.setAttribute('aria-pressed', String(added));
        btn.textContent = added ? '★ محفوظة' : '☆ مفضلة';
        if (typeof window.onFavoritesChanged === 'function') window.onFavoritesChanged();
      }
    });
  }

  function initChrome() {
    const menu = $('menuToggle'), nav = $('mainNav');
    function setMenu(open) {
      if (!nav || !menu) return;
      nav.classList.toggle('open', open);
      menu.setAttribute('aria-expanded', String(open));
    }
    if (menu && nav) {
      menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
      nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
      document.addEventListener('click', (e) => { if (!nav.contains(e.target) && !menu.contains(e.target)) setMenu(false); });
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

  function initTestHubNav() {
    document.querySelectorAll('.nav-links, .sections-strip, .footer-links').forEach((group) => {
      const quizLinks = [...group.querySelectorAll('a[href="quiz.html"]')];
      let hubLink = group.querySelector('a[href="tests.html"]');
      quizLinks.forEach((link) => {
        if (hubLink) {
          if (link.classList.contains('active')) hubLink.classList.add('active');
          link.remove();
        } else {
          link.href = 'tests.html';
          link.textContent = 'اختبر معلوماتك';
          hubLink = link;
        }
      });
      const duplicates = [...group.querySelectorAll('a[href="tests.html"]')];
      duplicates.slice(1).forEach((link) => link.remove());
    });
    const page = location.pathname.split('/').pop();
    if (page === 'quiz.html') {
      document.querySelectorAll('.nav-links a[href="tests.html"], .sections-strip a[href="tests.html"]').forEach((link) => {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      });
    }
    const homeQuizButton = document.querySelector('.hero-buttons a[href="quiz.html"]');
    if (homeQuizButton) { homeQuizButton.href = 'tests.html'; homeQuizButton.textContent = 'اختبر معلوماتك'; }
    const categories = document.querySelector('.categories');
    if (categories) {
      const quizCard = categories.querySelector('a[href="quiz.html"]');
      const hubCard = categories.querySelector('a[href="tests.html"]');
      if (quizCard && hubCard) {
        quizCard.href = 'tests.html';
        const title = quizCard.querySelector('h3');
        const description = quizCard.querySelector('p');
        if (title) title.textContent = 'اختبر معلوماتك';
        if (description) description.textContent = 'اختبارات الموقع والدرر السنية في بوابة واحدة';
        hubCard.remove();
      } else if (quizCard) {
        quizCard.href = 'tests.html';
        const title = quizCard.querySelector('h3');
        if (title) title.textContent = 'اختبر معلوماتك';
      }
    }
  }

  function initRelatedEncyclopedias() {
    const root = document.querySelector('#catalogRoot[data-section]');
    if (!root) return;
    const mapping = {
      aqeedah: ['العقيدة', 'الأديان', 'الفرق'],
      fiqh: ['الفقه', 'أصول الفقه'],
      hadith: ['الحديث وعلومه'],
      tafsir: ['التفسير وعلوم القرآن'],
      qawaid: ['القواعد الفقهية'],
      research: ['التاريخ'],
      library: ['الأخلاق والسلوك', 'الآداب الشرعية', 'اللغة العربية']
    };
    const sciences = mapping[root.dataset.section];
    if (!sciences) return;
    const section = document.createElement('section');
    section.className = 'section';
    section.innerHTML = `<div class="container">
      <div class="section-head"><div><div class="section-kicker">مصادر مرتبطة بالقسم</div><h2 class="section-title">موسوعات الدرر السنية ذات الصلة</h2><p class="section-desc">روابط مباشرة للموسوعات الرسمية الموافقة لموضوع هذا القسم.</p></div></div>
      <div class="dorar-hub-grid" data-related-grid></div>
      <p class="dorar-note">تفتح الموسوعات في نافذة جديدة، ويُعرض هنا رابط المصدر الرسمي دون نسخ محتواه.</p>
    </div>`;
    root.before(section);
    fetch('data/content.json', { cache: 'no-cache' }).then((response) => response.ok ? response.json() : {}).catch(() => ({})).then((data) => {
      let local = {};
      try { local = JSON.parse(localStorage.getItem('sb_dorar_catalog_override_v1') || '{}'); } catch {}
      const all = Array.isArray(local.dorarResources) ? local.dorarResources : (data.dorarResources || []);
      const rows = all.filter((item) => item.group === 'encyclopedia' && item.visible !== false && sciences.includes(item.science));
      const grid = section.querySelector('[data-related-grid]');
      grid.innerHTML = rows.map((item) => {
        const url = safeUrl(item.url);
        if (!url || !url.startsWith('https://')) return '';
        return `<a class="dorar-hub-card" href="${esc(url)}" target="_blank" rel="noopener noreferrer">
          <span class="tag">${esc(item.science)}</span><h3>${esc(item.name)}</h3><p>${esc(item.description || '')}</p>
          <span class="btn btn-soft btn-sm">افتح الموسوعة ↗</span>
        </a>`;
      }).join('');
      if (!grid.children.length) section.hidden = true;
    });
  }

  function initFatwaSites() {
    const root = document.querySelector('#catalogRoot[data-section="fatawa"]');
    if (!root) return;
    const section = document.createElement('section');
    section.className = 'section';
    section.id = 'fatwaSitesSection';
    section.innerHTML = `<div class="container">
      <div class="section-head"><div><div class="section-kicker">مواقع ومراكز علمية</div><h2 class="section-title">مواقع الفتاوى الشرعية</h2><p class="section-desc">روابط مباشرة لمواقع الفتاوى والجهات والعلماء والمنصات العلمية التي أُدرجت في هذا القسم.</p></div></div>
      <div class="cards" data-fatwa-sites-grid></div>
      <p class="dorar-note">تفتح الروابط في نافذة جديدة، ويُنشر محتوى كل موقع على مسؤوليته.</p>
    </div>`;
    root.before(section);
    fetch('data/content.json', { cache: 'no-cache' })
      .then((response) => response.ok ? response.json() : {})
      .catch(() => ({}))
      .then((data) => {
        const rows = Array.isArray(data.fatwaSites) ? data.fatwaSites : [];
        const grid = section.querySelector('[data-fatwa-sites-grid]');
        grid.innerHTML = rows.map((site) => {
          const url = safeUrl(site.url);
          if (!url || !url.startsWith('https://')) return '';
          return `<article class="source-card">
            <span class="tag">${esc(site.category || 'مواقع فتاوى')}</span>
            <h3>${esc(site.name)}</h3><p>${esc(site.description || '')}</p>
            <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">زيارة الموقع مباشرة ↗</a>
          </article>`;
        }).join('');
        if (!grid.children.length) section.hidden = true;
      });
  }


  // AI platforms & Islamic search engines grids (data/content.json: aiPlatforms / islamicSearchEngines)
  // Static fallback cards in the HTML stay in place if the fetch fails or returns no rows.
  // To add a platform/engine: add one entry in data/content.json (name, url, icon, category, buttonText, description).
  function initToolGrids() {
    const grids = [
      { id: 'aiPlatformsGrid', key: 'aiPlatforms', fallbackLetter: '✦' },
      { id: 'islamicSearchGrid', key: 'islamicSearchEngines', fallbackLetter: 'ق' }
    ].filter((g) => document.getElementById(g.id));
    if (!grids.length) return;
    fetch('data/content.json', { cache: 'no-cache' })
      .then((response) => response.ok ? response.json() : {})
      .catch(() => ({}))
      .then((data) => {
        grids.forEach((g) => {
          const rows = Array.isArray(data[g.key]) ? data[g.key] : [];
          const grid = document.getElementById(g.id);
          const html = rows.map((tool) => {
            const url = safeUrl(tool.url);
            if (!url || !url.startsWith('https://')) return '';
            const icon = safeUrl(tool.icon || '');
            const letter = (String(tool.name || '').trim().charAt(0)) || g.fallbackLetter;
            const host = (() => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } })();
            return `<article class="tool-card">
              <div class="tool-card-top">
                <span class="tool-logo" aria-hidden="true"><span class="tool-logo-letter">${esc(letter)}</span>${icon ? `<img src="${esc(icon)}" alt="" loading="lazy" width="64" height="64" onerror="this.remove()">` : ''}</span>
                <span class="tag">${esc(tool.category || 'أدوات بحثية')}</span>
              </div>
              <h3>${esc(tool.name || '')}</h3><p>${esc(tool.description || '')}</p>
              ${host ? `<p class="tool-url" dir="ltr">${esc(host)}</p>` : ''}
              <div class="card-actions"><a class="btn btn-dark btn-sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(tool.buttonText || 'فتح المنصة')} ↗</a></div>
            </article>`;
          }).join('');
          if (html) grid.innerHTML = html;
        });
      });
  }

  // Enhanced Home Search (filters by section, scholar, source + suggestions)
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
      latestGrid.innerHTML = latest.length
        ? latest.map(renderItemCard).join('')
        : `<div class="empty-panel">
            <h3>المنصة جاهزة للنشر المباشر</h3>
            <p>لم تُنشر مواد بعد. عند إضافة فائدة أو فتوى أو بحث من لوحة التحكم والضغط على «نشر»، تظهر هنا تلقائيًا للزوار دون أي تعديل يدوي في ملفات الموقع.</p>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
              <a class="btn btn-dark btn-sm" href="tests.html">اختبر معلوماتك</a>
              <a class="btn btn-soft btn-sm" href="library.html">المكتبة والمصادر</a>
              <a class="btn btn-soft btn-sm" href="admin.html">لوحة الإدارة</a>
            </div>
          </div>`;
    }

    if (searchForm && searchInput && searchResults) {
      const fSec = $('homeFilterSection');
      const fSch = $('homeFilterScholar');
      const fSrc = $('homeFilterSource');
      if (fSch) {
        const schList = [...new Set(data.items.map((i) => i.scholar).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
        fSch.innerHTML = '<option value="">جميع العلماء</option>' + schList.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
        fSch.hidden = schList.length === 0;
      }
      if (fSrc) {
        fSrc.innerHTML = '<option value="">جميع المصادر</option>' + data.sources.map((s) => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('');
      }

      const runSearch = () => {
        const q = norm(searchInput.value);
        const sec = fSec ? fSec.value : '';
        const sch = fSch ? fSch.value : '';
        const src = fSrc ? fSrc.value : '';
        if (!q && !sec && !sch && !src) { searchResults.hidden = true; searchResults.innerHTML = ''; return; }
        const matchedItems = data.items.filter((it) => {
          if (sec && it.section !== sec) return false;
          if (sch && it.scholar !== sch) return false;
          if (src && !(it.sourceName || '').includes(src) && !(it.book || '').includes(src)) return false;
          if (!q) return true;
          return norm([it.title, it.quotedText, it.commentary, it.scholar, it.speaker, it.book, it.sourceName, it.category, it.kind, (SECTION_META[it.section] || {}).label].join(' ')).includes(q);
        });
        const matchedSources = q ? data.sources.filter((s) => norm(s.name + ' ' + s.description + ' ' + s.category).includes(q)) : [];
        searchResults.hidden = false;
        if (!matchedItems.length && !matchedSources.length) {
          searchResults.innerHTML = `<div class="empty-panel">
            <h3>لم يُعثر على نتائج مطابقة</h3>
            <p>يمكنك البحث مباشرة في المصادر العلمية الموثوقة:</p>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
              <a class="btn btn-soft btn-sm" href="https://dorar.net/hadith/search?q=${encodeURIComponent(searchInput.value.trim())}" target="_blank" rel="noopener noreferrer">الدرر السنية ↗</a>
              <a class="btn btn-soft btn-sm" href="https://islamqa.info/ar/search?q=${encodeURIComponent(searchInput.value.trim())}" target="_blank" rel="noopener noreferrer">الإسلام سؤال وجواب ↗</a>
            </div>
          </div>`;
          return;
        }
        let html = '';
        if (matchedItems.length) html += `<p class="result-count">عدد المواد المطابقة: ${matchedItems.length}</p><div class="cards">${matchedItems.map(renderItemCard).join('')}</div>`;
        if (matchedSources.length) html += `<p class="result-count" style="margin-top:14px">مصادر موثوقة مطابقة: ${matchedSources.length}</p><div class="cards">${matchedSources.map((s) => `<article class="source-card"><span class="tag">${esc(s.category)}</span><h3>${esc(s.name)}</h3><p>${esc(s.description)}</p><a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">زيارة المصدر ↗</a></article>`).join('')}</div>`;
        searchResults.innerHTML = html;
      };

      searchForm.addEventListener('submit', (e) => { e.preventDefault(); runSearch(); });
      searchInput.addEventListener('input', () => { if (!searchInput.value.trim()) runSearch(); });
      [fSec, fSch, fSrc].forEach((el) => { if (el) el.addEventListener('change', runSearch); });
      document.querySelectorAll('[data-suggest]').forEach((btn) => {
        btn.addEventListener('click', () => { searchInput.value = btn.dataset.suggest; runSearch(); });
      });
    }
  }

  // Dedicated Shareable Item Page (item.html?slug=...)
  async function initItemPage() {
    const wrap = $('itemDetailRoot');
    if (!wrap) return;
    const key = new URLSearchParams(location.search).get('slug') || new URLSearchParams(location.search).get('id');
    if (!key) {
      wrap.innerHTML = '<div class="empty-panel"><h3>لم يُحدد رابط مادة</h3><a class="btn btn-dark btn-sm" href="index.html">العودة إلى الرئيسية</a></div>';
      return;
    }
    let item = null;
    if (window.SharafDB && window.SharafDB.isConfigured()) {
      item = await window.SharafDB.fetchItemBySlugOrId(key).catch(() => null);
    }
    if (!item) {
      const data = await loadData();
      item = data.items.find((x) => x.slug === key || x.id === key) || null;
    }
    if (!item) {
      wrap.innerHTML = '<div class="empty-panel"><h3>المادة غير موجودة أو لم تُنشر بعد</h3><a class="btn btn-dark btn-sm" href="index.html">العودة إلى الرئيسية</a></div>';
      return;
    }
    registerItems([item]);
    document.title = item.title + ' | شرف البريابي';
    const h1 = $('itemDetailTitle');
    if (h1) h1.textContent = item.title;
    wrap.innerHTML = `<div class="item-page-card">${renderFullItemHTML(item)}</div>`;
  }

  // Favorites Page
  async function initFavorites() {
    const grid = $('favoritesGrid');
    if (!grid) return;
    const data = await loadData();
    registerItems(data.items);
    const render = () => {
      const favIds = getFavs();
      const favItems = data.items.filter((it) => favIds.includes(it.id));
      const c = $('favCount');
      if (c) c.textContent = favItems.length ? `عدد المواد المحفوظة: ${favItems.length}` : '';
      grid.innerHTML = favItems.length
        ? favItems.map(renderItemCard).join('')
        : `<div class="empty-panel"><h3>قائمة المفضلة فارغة</h3><p>اضغط على زر «مفضلة» في أي مادة لحفظها هنا والرجوع إليها دون إنترنت.</p><a class="btn btn-dark btn-sm" href="index.html">تصفح الموقع</a></div>`;
    };
    window.onFavoritesChanged = render;
    render();
  }

  window.Sharaf = {
    SECTION_META, VERIFICATION_META, STATUS_META,
    esc, norm, safeUrl, toast: showToast,
    loadData, saveLocalData, clearLocalData, classifyItem,
    getFavs, isFav, toggleFav, registerItems, renderItemCard, openReader, copyText, formatCitationText
  };

  initTheme();
  initChrome();
  initTestHubNav();
  initRelatedEncyclopedias();
  initFatwaSites();
  initToolGrids();
  bindGlobalActions();
  updateFavBadges();
  initHome();
  initItemPage();
  initFavorites();
})();
