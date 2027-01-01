/* لوحة إدارة المحتوى الاحترافية — متوافقة مع هاتف Android وتدعم Supabase + وضع JSON الاحتياطي */
(function () {
  const { esc, toast, loadData, saveLocalData, clearLocalData, SECTION_META, VERIFICATION_META, STATUS_META } = window.Sharaf || {};
  const DB = window.SharafDB;
  if (!esc || !DB) return;

  const $ = (id) => document.getElementById(id);
  const usingSupabase = DB.isConfigured();

  let state = { items: [], quiz: [], scholars: [], books: [], categories: [], sources: [], logs: [] };
  let activeTab = 'stats';
  let editingId = null;
  let listStatusFilter = 'all';

  // Elements
  const setupBanner = $('supabaseSetupBanner');
  const authGate = $('adminGate');
  const authForm = $('gateForm');
  const authTitle = $('gateTitle');
  const authHint = $('gateHint');
  const authStatus = $('gateStatus');
  const authEmailWrap = $('gateEmailWrap');
  const authConfirmWrap = $('gatePassConfirmWrap');
  const panel = $('adminPanel');
  const modeBadge = $('adminModeBadge');

  function setStatus(el, msg, ok = false) {
    if (!el) return;
    el.textContent = msg;
    el.className = 'form-status ' + (ok ? 'ok' : 'err');
    el.hidden = false;
  }

  // ---- Authentication (Real Supabase Auth when configured, local SHA-256 fallback otherwise) ----
  const LOCAL_HASH_KEY = 'sb_admin_pass_hash';
  const LOCAL_SESSION_KEY = 'sb_admin_session_ok';
  async function sha256Hex(str) {
    const buf = new TextEncoder().encode('sharaf-albaryabi::' + str);
    const hash = await crypto.subtle.digest('SHA-256', buf);
    return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function initAuth() {
    if (usingSupabase) {
      if (setupBanner) setupBanner.hidden = true;
      if (modeBadge) modeBadge.textContent = 'متصل بقاعدة بيانات Supabase (نشر فوري للجمهور)';
      if (authEmailWrap) authEmailWrap.hidden = false;
      if (authConfirmWrap) authConfirmWrap.hidden = true;
      authTitle.textContent = 'تسجيل دخول المدير (Supabase Auth)';
      authHint.textContent = 'دخول آمن ومرتبط بصلاحيات RLS في قاعدة البيانات.';
      $('gateSubmit').textContent = 'تسجيل الدخول';

      const profile = await DB.getAdminProfile().catch(() => null);
      if (profile) {
        await openPanel(profile.full_name || profile.email);
        return;
      }
    } else {
      if (setupBanner) setupBanner.hidden = false;
      if (modeBadge) modeBadge.textContent = 'وضع محلي (قبل ربط Supabase)';
      if (authEmailWrap) authEmailWrap.hidden = true;
      const savedHash = localStorage.getItem(LOCAL_HASH_KEY);
      if (sessionStorage.getItem(LOCAL_SESSION_KEY) === '1' && savedHash) {
        await openPanel('المدير (وضع محلي)');
        return;
      }
      if (!savedHash) {
        authTitle.textContent = 'إعداد كلمة مرور لوحة الإدارة';
        authHint.textContent = 'قبل ربط Supabase يمكنك العمل بالوضع المحلي وتصدير content.json. أنشئ كلمة مرور للدخول.';
        authConfirmWrap.hidden = false;
        $('gateSubmit').textContent = 'حفظ والدخول';
      } else {
        authTitle.textContent = 'دخول المدير (الوضع المحلي)';
        authHint.textContent = 'أدخل كلمة المرور الخاصة بك.';
        authConfirmWrap.hidden = true;
        $('gateSubmit').textContent = 'دخول';
      }
    }

    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      authStatus.hidden = true;
      const pw = $('gatePass').value;

      if (usingSupabase) {
        const email = $('gateEmail').value.trim();
        if (!email || !pw) { setStatus(authStatus, 'يرجى إدخال البريد الإلكتروني وكلمة المرور.'); return; }
        try {
          $('gateSubmit').disabled = true;
          await DB.signIn(email, pw);
          const profile = await DB.getAdminProfile();
          if (!profile) {
            await DB.signOut();
            setStatus(authStatus, 'تم تسجيل الدخول، لكن هذا الحساب ليس مضافًا إلى جدول admin_profiles بصلاحية مدير.');
            return;
          }
          toast('مرحبًا بك! تم تسجيل الدخول بنجاح.');
          await openPanel(profile.full_name || profile.email);
        } catch (err) {
          setStatus(authStatus, 'فشل تسجيل الدخول: ' + (err.message || 'تأكد من البريد وكلمة المرور.'));
        } finally {
          $('gateSubmit').disabled = false;
        }
        return;
      }

      // Local fallback
      const existing = localStorage.getItem(LOCAL_HASH_KEY);
      if (!existing) {
        if (pw.length < 6) { setStatus(authStatus, 'كلمة المرور يجب أن لا تقل عن 6 أحرف.'); return; }
        if (pw !== $('gatePassConfirm').value) { setStatus(authStatus, 'كلمتا المرور غير متطابقتين.'); return; }
        localStorage.setItem(LOCAL_HASH_KEY, await sha256Hex(pw));
        sessionStorage.setItem(LOCAL_SESSION_KEY, '1');
        await openPanel('المدير (وضع محلي)');
      } else {
        if ((await sha256Hex(pw)) !== existing) { setStatus(authStatus, 'كلمة المرور غير صحيحة.'); return; }
        sessionStorage.setItem(LOCAL_SESSION_KEY, '1');
        await openPanel('المدير (وضع محلي)');
      }
    });
  }

  async function refreshState() {
    if (usingSupabase) {
      state = await DB.fetchAdminBundle();
    } else {
      const d = await loadData(true);
      state = {
        items: d.items || [],
        quiz: d.quiz || [],
        scholars: d.scholars || [],
        books: d.books || [],
        categories: d.categories || [],
        sources: d.sources || [],
        logs: []
      };
    }
    populateDropdowns();
    renderStats();
    renderItemsList();
    renderQuizList();
    renderTaxonomy();
    renderLogs();
  }

  async function openPanel(adminName) {
    authGate.hidden = true;
    panel.hidden = false;
    const badge = $('adminUserLabel');
    if (badge) badge.textContent = adminName || 'شرف البريابي';
    const localNote = $('localPreviewNotice');
    if (localNote) localNote.hidden = usingSupabase;
    await refreshState();
    switchTab('stats');
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('[data-admin-tab]').forEach((b) => {
      const active = b.dataset.adminTab === tab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    ['stats', 'items', 'taxonomy', 'quiz', 'catalog', 'backup'].forEach((t) => {
      const el = $('tab-' + t);
      if (el) el.hidden = t !== tab;
    });
  }

  function populateDropdowns() {
    const schSel = $('fScholarSelect');
    if (schSel) {
      schSel.innerHTML = '<option value="">— اختر عالمًا محفوظًا أو اكتب يدويًا —</option>' +
        state.scholars.map((s) => `<option value="${esc(s.id || '')}" data-name="${esc(s.name)}">${esc(s.name)}</option>`).join('');
    }
    const srcSel = $('fSourceSelect');
    if (srcSel) {
      srcSel.innerHTML = '<option value="">— اختر مصدرًا موثوقًا (اختياري) —</option>' +
        state.sources.map((s) => `<option value="${esc(s.id || '')}" data-name="${esc(s.name)}" data-url="${esc(s.url)}">${esc(s.name)}</option>`).join('');
    }
    const bookSel = $('bScholarSelect');
    if (bookSel) {
      bookSel.innerHTML = '<option value="">— المؤلف (اختياري) —</option>' +
        state.scholars.map((s) => `<option value="${esc(s.id || '')}" data-name="${esc(s.name)}">${esc(s.name)}</option>`).join('');
    }
  }

  // ---- Stats ----
  function renderStats() {
    const pub = state.items.filter((i) => (i.status || 'published') === 'published').length;
    const draft = state.items.filter((i) => i.status === 'draft').length;
    const review = state.items.filter((i) => i.status === 'review').length;
    const unv = state.items.filter((i) => i.verificationStatus === 'incomplete' || i.verificationStatus === 'unverified').length;
    const set = (id, v) => { const el = $(id); if (el) el.textContent = String(v); };
    set('statPublished', pub);
    set('statDraft', draft);
    set('statReview', review);
    set('statUnverified', unv);
    set('statQuiz', state.quiz.length);
    set('statScholars', state.scholars.length);
    set('statBooks', state.books.length);
  }

  function renderLogs() {
    const el = $('auditLogList');
    if (!el) return;
    if (!state.logs || !state.logs.length) {
      el.innerHTML = `<p class="hint" style="margin:0">${usingSupabase ? 'لا توجد تعديلات مسجلة بعد.' : 'سجل التعديلات التلقائي يتفعل تلقائيًا بعد ربط Supabase.'}</p>`;
      return;
    }
    const actMap = { INSERT: 'إضافة', UPDATE: 'تعديل', DELETE: 'حذف' };
    el.innerHTML = state.logs.map((l) => `
      <div class="admin-item" style="padding:11px 14px">
        <div class="admin-item-info">
          <p style="color:var(--text);font-weight:600">${esc(actMap[l.action] || l.action)} — ${esc(l.summary || l.table_name)}</p>
          <p>${esc(l.table_name)} • ${esc((l.created_at || '').replace('T', ' ').slice(0, 16))}</p>
        </div>
      </div>`).join('');
  }

  // ---- Items CRUD ----
  function renderItemsList() {
    const el = $('itemsAdminList');
    const list = state.items.filter((i) => listStatusFilter === 'all' || (i.status || 'published') === listStatusFilter);
    if (!list.length) {
      el.innerHTML = `<div class="empty-panel"><p style="margin:0">لا توجد مواد مطابقة للتصفية الحالية.</p></div>`;
      return;
    }
    el.innerHTML = list.map((it) => {
      const st = STATUS_META[it.status || 'published'] || STATUS_META.published;
      const vm = VERIFICATION_META[it.verificationStatus] || VERIFICATION_META.incomplete;
      const sec = (SECTION_META[it.section] || {}).label || it.section;
      return `<div class="admin-item">
        <div class="admin-item-info">
          <div class="card-tags" style="margin-bottom:6px">
            <span class="tag">${esc(sec)}</span>
            <span class="status-pill ${esc(st.cls)}">${esc(st.label)}</span>
            <span class="ver-badge ${esc(vm.cls)}">${esc(vm.short)}</span>
          </div>
          <h4>${esc(it.title)}</h4>
          <p>${it.scholar ? esc(it.scholar) + ' • ' : ''}${it.book ? esc(it.book) + ' • ' : ''}${esc(it.date || '')}</p>
        </div>
        <div class="admin-item-actions">
          ${it.status !== 'published' ? `<button type="button" class="btn btn-dark btn-sm" data-quick-pub="${esc(it.id)}">نشر</button>` : `<a class="btn btn-soft btn-sm" href="item.html?slug=${encodeURIComponent(it.slug || it.id)}" target="_blank" rel="noopener">عرض ↗</a>`}
          <button type="button" class="btn btn-soft btn-sm" data-edit-item="${esc(it.id)}">تعديل</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-item="${esc(it.id)}">حذف</button>
        </div>
      </div>`;
    }).join('');
  }

  function readItemForm() {
    const schSel = $('fScholarSelect');
    const srcSel = $('fSourceSelect');
    return {
      title: $('fTitle').value.trim(),
      section: $('fSection').value,
      category: $('fCategory').value.trim(),
      kind: $('fKind').value.trim() || 'فائدة علمية',
      speaker: $('fSpeaker').value.trim(),
      scholar: $('fScholar').value.trim(),
      scholarId: (schSel && schSel.value) || '',
      book: $('fBook').value.trim(),
      sourceName: $('fSourceName').value.trim(),
      sourceId: (srcSel && srcSel.value) || '',
      volumePage: $('fVolPage').value.trim(),
      sourceUrl: $('fSourceUrl').value.trim(),
      verificationStatus: $('fVerification').value,
      allowUnverifiedPublish: $('fAllowUnverified').checked,
      status: $('fStatus').value,
      quotedText: $('fQuoted').value.trim(),
      commentary: $('fComment').value.trim(),
      imageUrl: $('fImageUrl').value.trim(),
      attachmentUrl: $('fAttachUrl').value.trim(),
      attachmentName: $('fAttachName').value.trim(),
      date: $('fDate').value || new Date().toISOString().slice(0, 10)
    };
  }

  function resetItemForm() {
    editingId = null;
    $('itemForm').reset();
    $('fDate').value = new Date().toISOString().slice(0, 10);
    $('fVerification').value = 'direct';
    $('fStatus').value = 'draft';
    $('fAllowUnverified').checked = false;
    $('itemSubmitBtn').textContent = 'حفظ المادة';
    $('itemCancelEditBtn').hidden = true;
    $('itemStatus').hidden = true;
    toggleUnverifiedBox();
  }

  function toggleUnverifiedBox() {
    const v = $('fVerification').value;
    const wrap = $('unverifiedConsentWrap');
    if (wrap) wrap.hidden = !(v === 'incomplete' || v === 'unverified');
  }

  $('fVerification').addEventListener('change', toggleUnverifiedBox);
  $('fScholarSelect').addEventListener('change', (e) => {
    const opt = e.target.selectedOptions[0];
    if (opt && opt.dataset.name) $('fScholar').value = opt.dataset.name;
  });
  $('fSourceSelect').addEventListener('change', (e) => {
    const opt = e.target.selectedOptions[0];
    if (opt && opt.dataset.name) $('fSourceName').value = opt.dataset.name;
    if (opt && opt.dataset.url && !$('fSourceUrl').value.trim()) $('fSourceUrl').value = opt.dataset.url;
  });

  // Upload handlers (Supabase Storage)
  async function handleFileUpload(inputEl, targetUrlId, targetNameId, folder) {
    const file = inputEl.files && inputEl.files[0];
    if (!file) return;
    if (!usingSupabase) { toast('رفع الملفات يتطلب ربط Supabase Storage أولًا.'); inputEl.value = ''; return; }
    try {
      toast('جارٍ رفع الملف...');
      const uploaded = await DB.uploadMedia(file, folder);
      $(targetUrlId).value = uploaded.url;
      if (targetNameId) $(targetNameId).value = uploaded.name;
      toast('تم رفع الملف بنجاح.');
    } catch (err) {
      toast(err.message || 'تعذر رفع الملف.');
    } finally {
      inputEl.value = '';
    }
  }
  $('fImageUpload').addEventListener('change', (e) => handleFileUpload(e.target, 'fImageUrl', null, 'images'));
  $('fAttachUpload').addEventListener('change', (e) => handleFileUpload(e.target, 'fAttachUrl', 'fAttachName', 'files'));

  // Preview before publish
  const acBtn = $('autoClassifyBtn');
  if (acBtn) acBtn.addEventListener('click', () => {
    const d = readItemForm();
    const r = window.Sharaf && window.Sharaf.classifyItem ? window.Sharaf.classifyItem(d) : { section: 'review', reason: 'غير متاح' };
    if (r.section && r.section !== 'review') {
      const sel = $('fSection'); if (sel) sel.value = r.section;
      toast(`صُنفت المادة تلقائيًا في: ${(window.Sharaf.SECTION_META[r.section]||{}).label || r.section} — ${r.reason}`);
    } else {
      const st = $('fStatus'); if (st) st.value = 'review';
      toast('تعذر التصنيف بثقة — حُفظت في قيد المراجعة: ' + r.reason);
    }
  });
  $('previewItemBtn').addEventListener('click', () => {
    const d = readItemForm();
    if (!d.title) { toast('أدخل عنوان المادة أولًا للمعاينة.'); return; }
    const temp = { ...d, id: 'preview-temp', slug: 'preview-temp' };
    window.Sharaf.registerItems([temp]);
    window.Sharaf.openReader('preview-temp');
  });

  // Submit helper (Save Draft or Publish directly)
  async function submitItem(overrideStatus) {
    const d = readItemForm();
    if (overrideStatus) d.status = overrideStatus;
    const stEl = $('itemStatus');

    if (!d.title || (!d.quotedText && !d.commentary)) {
      setStatus(stEl, 'يرجى إدخال عنوان المادة وواحد على الأقل من (النص المنقول أو التعليق العلمي).');
      return;
    }
    if (d.status === 'published' && (d.verificationStatus === 'incomplete' || d.verificationStatus === 'unverified') && !d.allowUnverifiedPublish) {
      setStatus(stEl, 'لا يمكن نشر مادة غير مكتملة التحقق أو غير متحققة إلا بتفعيل مربع «اعتماد المدير الصريح للنشر» أدناه.');
      return;
    }

    try {
      if (usingSupabase) {
        const saved = await DB.upsertItem(d, editingId);
        await refreshState();
        resetItemForm();
        const msg = saved.status === 'published'
          ? 'تم النشر فورًا في قاعدة البيانات! المادة ظاهرة الآن للزوار.'
          : 'تم حفظ المادة في قاعدة البيانات بنجاح.';
        setStatus(stEl, msg, true);
        toast(msg);
      } else {
        const record = { ...d, id: editingId || ('item-' + Date.now()), slug: editingId || ('item-' + Date.now()) };
        if (editingId) {
          const idx = state.items.findIndex((x) => x.id === editingId);
          if (idx !== -1) state.items[idx] = record;
        } else {
          state.items.unshift(record);
        }
        saveLocalData(state);
        renderStats();
        renderItemsList();
        resetItemForm();
        setStatus(stEl, 'تم الحفظ محليًا! لتظهر المادة للجميع تلقائيًا دون رفع يدوي، اربط Supabase في js/config.js أو صدّر content.json.', true);
        toast('تم الحفظ في الوضع المحلي.');
      }
    } catch (err) {
      setStatus(stEl, 'تعذر الحفظ: ' + (err.message || 'تحقق من الاتصال وصلاحيات المدير.'));
    }
  }

  $('itemForm').addEventListener('submit', (e) => { e.preventDefault(); submitItem(); });
  $('saveAndPublishBtn').addEventListener('click', () => submitItem('published'));
  $('itemCancelEditBtn').addEventListener('click', resetItemForm);

  // Filter chips for items list
  $('adminStatusFilters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-status-filter]');
    if (!b) return;
    listStatusFilter = b.dataset.statusFilter;
    document.querySelectorAll('[data-status-filter]').forEach((x) => x.classList.toggle('active', x === b));
    renderItemsList();
  });

  // Quick actions inside items list
  $('itemsAdminList').addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-edit-item]');
    const delBtn = e.target.closest('[data-del-item]');
    const pubBtn = e.target.closest('[data-quick-pub]');
    if (editBtn) {
      const it = state.items.find((x) => x.id === editBtn.dataset.editItem);
      if (!it) return;
      editingId = it.id;
      $('fTitle').value = it.title || '';
      $('fSection').value = it.section || 'aqeedah';
      $('fCategory').value = it.category || '';
      $('fKind').value = it.kind || '';
      $('fSpeaker').value = it.speaker || '';
      $('fScholar').value = it.scholar || '';
      $('fBook').value = it.book || '';
      $('fSourceName').value = it.sourceName || '';
      $('fVolPage').value = it.volumePage || '';
      $('fSourceUrl').value = it.sourceUrl || '';
      $('fVerification').value = it.verificationStatus || 'incomplete';
      $('fAllowUnverified').checked = Boolean(it.allowUnverifiedPublish);
      $('fStatus').value = it.status || 'draft';
      $('fQuoted').value = it.quotedText || '';
      $('fComment').value = it.commentary || '';
      $('fImageUrl').value = it.imageUrl || '';
      $('fAttachUrl').value = it.attachmentUrl || '';
      $('fAttachName').value = it.attachmentName || '';
      $('fDate').value = it.date || '';
      $('itemSubmitBtn').textContent = 'تحديث المادة';
      $('itemCancelEditBtn').hidden = false;
      toggleUnverifiedBox();
      $('itemForm').scrollIntoView({ behavior: 'smooth' });
    } else if (pubBtn) {
      const it = state.items.find((x) => x.id === pubBtn.dataset.quickPub);
      if (!it) return;
      if ((it.verificationStatus === 'incomplete' || it.verificationStatus === 'unverified') && !it.allowUnverifiedPublish) {
        if (!confirm('حالة التوثيق لهذه المادة غير مكتملة أو غير متحققة. هل تعتمد نشرها صراحةً مع إظهار حالة التوثيق للزوار؟')) return;
        it.allowUnverifiedPublish = true;
      }
      it.status = 'published';
      try {
        if (usingSupabase) await DB.upsertItem(it, it.id);
        else saveLocalData(state);
        await refreshState();
        toast('تم نشر المادة للجمهور.');
      } catch (err) { toast('تعذر النشر: ' + err.message); }
    } else if (delBtn) {
      if (!confirm('تأكيد الحذف النهائي: هل أنت متأكد من حذف هذه المادة؟ لا يمكن التراجع بعد الحذف.')) return;
      try {
        if (usingSupabase) await DB.deleteItem(delBtn.dataset.delItem);
        else { state.items = state.items.filter((x) => x.id !== delBtn.dataset.delItem); saveLocalData(state); }
        await refreshState();
        toast('تم حذف المادة.');
      } catch (err) { toast('تعذر الحذف: ' + err.message); }
    }
  });

  // ---- Taxonomy CRUD (Scholars, Books, Categories) ----
  function renderTaxonomy() {
    $('scholarsAdminList').innerHTML = state.scholars.length
      ? state.scholars.map((s) => `<div class="admin-item"><div class="admin-item-info"><h4>${esc(s.name)}</h4><p>${esc(s.bio || s.official_url || '')}</p></div><button type="button" class="btn btn-danger btn-sm" data-del-tax="scholars" data-id="${esc(s.id)}">حذف</button></div>`).join('')
      : '<p class="hint">لم يُضف علماء بعد.</p>';
    $('booksAdminList').innerHTML = state.books.length
      ? state.books.map((b) => `<div class="admin-item"><div class="admin-item-info"><h4>${esc(b.title)}</h4><p>${esc(b.author_name || '')} ${b.publisher ? '• ' + esc(b.publisher) : ''}</p></div><button type="button" class="btn btn-danger btn-sm" data-del-tax="books" data-id="${esc(b.id)}">حذف</button></div>`).join('')
      : '<p class="hint">لم تُضف كتب بعد.</p>';
    $('categoriesAdminList').innerHTML = state.categories.length
      ? state.categories.map((c) => `<div class="admin-item"><div class="admin-item-info"><h4>${esc(c.name)}</h4><p>${esc((SECTION_META[c.section_key] || {}).label || c.section_key)}</p></div><button type="button" class="btn btn-danger btn-sm" data-del-tax="categories" data-id="${esc(c.id)}">حذف</button></div>`).join('')
      : '<p class="hint">لم تُضف تصنيفات فرعية بعد.</p>';
  }

  $('scholarForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const row = { name: $('schName').value.trim(), bio: $('schBio').value.trim(), official_url: $('schUrl').value.trim() };
    if (!row.name) return;
    try {
      if (usingSupabase) await DB.insertSimple('scholars', row);
      else { state.scholars.push({ id: 'sch-' + Date.now(), ...row }); saveLocalData(state); }
      e.target.reset();
      await refreshState();
      toast('تمت إضافة العالم.');
    } catch (err) { toast(err.message); }
  });

  $('bookForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const sel = $('bScholarSelect');
    const row = {
      title: $('bTitle').value.trim(),
      scholar_id: (sel && sel.value) || null,
      author_name: $('bAuthor').value.trim() || (sel && sel.selectedOptions[0] && sel.selectedOptions[0].dataset.name) || '',
      publisher: $('bPublisher').value.trim(),
      edition: $('bEdition').value.trim(),
      url: $('bUrl').value.trim()
    };
    if (!row.title) return;
    try {
      if (usingSupabase) await DB.insertSimple('books', row);
      else { state.books.push({ id: 'bk-' + Date.now(), ...row }); saveLocalData(state); }
      e.target.reset();
      await refreshState();
      toast('تمت إضافة الكتاب.');
    } catch (err) { toast(err.message); }
  });

  $('categoryForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const row = { section_key: $('catSecKey').value, name: $('catName').value.trim() };
    if (!row.name) return;
    try {
      if (usingSupabase) await DB.insertSimple('categories', row);
      else { state.categories.push({ id: 'cat-' + Date.now(), ...row }); saveLocalData(state); }
      e.target.reset();
      await refreshState();
      toast('تمت إضافة التصنيف.');
    } catch (err) { toast(err.message); }
  });

  $('tab-taxonomy').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-del-tax]');
    if (!b || !confirm('هل أنت متأكد من الحذف؟')) return;
    const tbl = b.dataset.delTax;
    try {
      if (usingSupabase) await DB.deleteSimple(tbl, b.dataset.id);
      else { state[tbl] = state[tbl].filter((x) => x.id !== b.dataset.id); saveLocalData(state); }
      await refreshState();
      toast('تم الحذف.');
    } catch (err) { toast(err.message); }
  });

  // ---- Quiz CRUD (3 or 4 options) ----
  function renderQuizList() {
    const el = $('quizAdminList');
    if (!state.quiz.length) { el.innerHTML = '<div class="empty-panel"><p style="margin:0">لا توجد أسئلة بعد.</p></div>'; return; }
    el.innerHTML = state.quiz.map((q) => `
      <div class="admin-item">
        <div class="admin-item-info">
          <h4>${esc(q.question)}</h4>
          <p>${esc((SECTION_META[q.category] || {}).label || q.category)} ${q.topic ? '• ' + esc(q.topic) : ''} • ${q.options.length} خيارات</p>
        </div>
        <button type="button" class="btn btn-danger btn-sm" data-del-quiz="${esc(q.id)}">حذف</button>
      </div>`).join('');
  }

  $('quizForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const opts = [$('qOpt0').value.trim(), $('qOpt1').value.trim(), $('qOpt2').value.trim(), $('qOpt3').value.trim()].filter(Boolean);
    const ans = Number($('qAnswer').value);
    if (opts.length < 3) { toast('يرجى إدخال 3 خيارات على الأقل.'); return; }
    if (ans >= opts.length) { toast('رقم الإجابة الصحيحة يتجاوز عدد الخيارات المدخلة.'); return; }
    const q = {
      category: $('qCat').value,
      topic: $('qTopic').value.trim(),
      question: $('qText').value.trim(),
      options: opts,
      answer: ans,
      explanation: $('qExplain').value.trim(),
      source: $('qSource').value.trim(),
      sourceUrl: $('qSourceUrl').value.trim(),
      status: 'published'
    };
    try {
      if (usingSupabase) await DB.createQuizQuestion(q);
      else { state.quiz.push({ id: 'q-' + Date.now(), ...q }); saveLocalData(state); }
      e.target.reset();
      await refreshState();
      toast('تمت إضافة السؤال بنجاح.');
    } catch (err) { toast(err.message); }
  });

  $('quizAdminList').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-del-quiz]');
    if (!b || !confirm('هل أنت متأكد من حذف هذا السؤال؟')) return;
    try {
      if (usingSupabase) await DB.deleteQuizQuestion(b.dataset.delQuiz);
      else { state.quiz = state.quiz.filter((x) => x.id !== b.dataset.delQuiz); saveLocalData(state); }
      await refreshState();
      toast('تم حذف السؤال.');
    } catch (err) { toast(err.message); }
  });

  // ---- Backup & Export / Import ----
  $('exportJsonBtn').addEventListener('click', async () => {
    let base = {};
    try { const response = await fetch('data/content.json', { cache: 'no-cache' }); if (response.ok) base = await response.json(); } catch {}
    let catalogOverride = {};
    try { catalogOverride = JSON.parse(localStorage.getItem('sb_dorar_catalog_override_v1') || '{}'); } catch {}
    const payload = {
      ...base,
      site: { name: 'شرف البريابي', slogan: 'منصة علمية شرعية تُعنى بنشر الفوائد والبحوث والفتاوى الموثقة من مصادرها.', supervisor: 'شرف البريابي', updatedAt: new Date().toISOString().slice(0, 10) },
      sources: state.sources, scholars: state.scholars, books: state.books, categories: state.categories, items: state.items, quiz: state.quiz,
      ...catalogOverride
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sharaf-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('تم تصدير النسخة الاحتياطية بنجاح.');
  });

  $('importJsonInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.items)) throw new Error('صيغة غير صالحة');
        if (usingSupabase) {
          if (!confirm(`سيتم استيراد ${parsed.items.length} مادة كمسودات جديدة في Supabase. هل تريد المتابعة؟`)) return;
          for (const it of parsed.items) {
            await DB.upsertItem({ ...it, status: 'draft' }, null).catch(() => {});
          }
          await refreshState();
          toast('تم استيراد المواد كمسودات بنجاح.');
        } else {
          saveLocalData(parsed);
          const catalogKeys = ['dorarResources', 'dorarM3lamaTests', 'dorarAzkarTests'];
          const catalogPayload = Object.fromEntries(catalogKeys.filter((key) => Array.isArray(parsed[key])).map((key) => [key, parsed[key]]));
          if (Object.keys(catalogPayload).length) localStorage.setItem('sb_dorar_catalog_override_v1', JSON.stringify(catalogPayload));
          await refreshState();
          toast('تم استيراد البيانات إلى الوضع المحلي.');
        }
      } catch { toast('الملف غير صالح، يرجى اختيار ملف JSON صحيح.'); }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  });

  $('resetLocalBtn').addEventListener('click', async () => {
    if (!confirm('مسح المسودة المحلية واستعادة بيانات data/content.json؟')) return;
    clearLocalData();
    await refreshState();
    toast('تمت الاستعادة.');
  });

  // Tabs & Logout
  document.querySelectorAll('[data-admin-tab]').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.adminTab)));
  $('logoutBtn').addEventListener('click', async () => {
    if (usingSupabase) await DB.signOut();
    else sessionStorage.removeItem(LOCAL_SESSION_KEY);
    location.reload();
  });

  $('fDate').value = new Date().toISOString().slice(0, 10);
  toggleUnverifiedBox();
  initAuth();
})();
