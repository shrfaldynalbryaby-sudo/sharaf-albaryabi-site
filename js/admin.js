/* لوحة إدارة المحتوى لموقع شرف البريابي (حماية SHA-256 + إدارة محلية + تصدير/استيراد JSON) */
(function () {
  const AUTH_HASH_KEY = 'sb_admin_pass_hash';
  const SESSION_KEY = 'sb_admin_session_ok';
  const { esc, toast, loadData, saveLocalData, clearLocalData, SECTION_META } = window.Sharaf || {};
  if (!esc) return;

  const gate = document.getElementById('adminGate');
  const panel = document.getElementById('adminPanel');
  const gateForm = document.getElementById('gateForm');
  const gateTitle = document.getElementById('gateTitle');
  const gateHint = document.getElementById('gateHint');
  const gateSubmit = document.getElementById('gateSubmit');
  const gatePass = document.getElementById('gatePass');
  const gatePassConfirmWrap = document.getElementById('gatePassConfirmWrap');
  const gatePassConfirm = document.getElementById('gatePassConfirm');
  const gateStatus = document.getElementById('gateStatus');

  let stateData = { site: {}, sources: [], items: [], quiz: [] };
  let activeTab = 'items';
  let editingItemId = null;

  async function sha256Hex(str) {
    const buf = new TextEncoder().encode('sharaf-albaryabi::' + str);
    const hash = await crypto.subtle.digest('SHA-256', buf);
    return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function showGateStatus(msg, ok = false) {
    gateStatus.textContent = msg;
    gateStatus.className = 'form-status ' + (ok ? 'ok' : 'err');
    gateStatus.hidden = false;
  }

  function initGate() {
    const savedHash = localStorage.getItem(AUTH_HASH_KEY);
    if (sessionStorage.getItem(SESSION_KEY) === '1' && savedHash) {
      unlockPanel();
      return;
    }
    if (!savedHash) {
      gateTitle.textContent = 'إعداد كلمة مرور لوحة التحكم لأول مرة';
      gateHint.textContent = 'أنشئ كلمة مرور خاصة بك (6 أحرف على الأقل). تُحفظ بصمتها المشفّرة (SHA-256) داخل متصفحك فقط.';
      gateSubmit.textContent = 'حفظ كلمة المرور والدخول';
      gatePassConfirmWrap.hidden = false;
    } else {
      gateTitle.textContent = 'تسجيل الدخول إلى لوحة التحكم';
      gateHint.textContent = 'أدخل كلمة المرور لإدارة المواد والأسئلة العلمية.';
      gateSubmit.textContent = 'دخول';
      gatePassConfirmWrap.hidden = true;
    }

    gateForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      gateStatus.hidden = true;
      const pw = gatePass.value;
      const existing = localStorage.getItem(AUTH_HASH_KEY);
      if (!existing) {
        if (pw.length < 6) { showGateStatus('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.'); return; }
        if (pw !== gatePassConfirm.value) { showGateStatus('كلمتا المرور غير متطابقتين.'); return; }
        const h = await sha256Hex(pw);
        localStorage.setItem(AUTH_HASH_KEY, h);
        sessionStorage.setItem(SESSION_KEY, '1');
        toast('تم إعداد كلمة المرور بنجاح.');
        unlockPanel();
      } else {
        const h = await sha256Hex(pw);
        if (h !== existing) { showGateStatus('كلمة المرور غير صحيحة.'); return; }
        sessionStorage.setItem(SESSION_KEY, '1');
        unlockPanel();
      }
    });
  }

  async function unlockPanel() {
    gate.hidden = true;
    panel.hidden = false;
    stateData = await loadData(true);
    renderTabs();
    renderItemsList();
    renderQuizList();
    updatePreviewNotice();
  }

  function updatePreviewNotice() {
    const notice = document.getElementById('localPreviewNotice');
    if (notice) notice.hidden = !localStorage.getItem('sb_admin_data_v1');
  }

  function renderTabs() {
    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      const isActive = btn.dataset.adminTab === activeTab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
    document.getElementById('tabItems').hidden = activeTab !== 'items';
    document.getElementById('tabQuiz').hidden = activeTab !== 'quiz';
    document.getElementById('tabBackup').hidden = activeTab !== 'backup';
  }

  // Items CRUD
  const itemForm = document.getElementById('itemForm');
  const itemStatus = document.getElementById('itemStatus');

  function resetItemForm() {
    editingItemId = null;
    itemForm.reset();
    document.getElementById('fDate').value = new Date().toISOString().slice(0, 10);
    document.getElementById('itemSubmitBtn').textContent = 'حفظ ونشر المادة';
    document.getElementById('itemCancelEditBtn').hidden = true;
    itemStatus.hidden = true;
  }

  function renderItemsList() {
    const container = document.getElementById('itemsAdminList');
    if (!stateData.items.length) {
      container.innerHTML = `<div class="empty-panel"><p style="margin:0">لا توجد مواد منشورة بعد. استخدم النموذج أعلاه لإضافة أول فائدة أو بحث أو فتوى موثقة.</p></div>`;
      return;
    }
    container.innerHTML = stateData.items.map((it) => `
      <div class="admin-item">
        <div class="admin-item-info">
          <h4>${esc(it.title)}</h4>
          <p>${esc((SECTION_META[it.section] || {}).label || it.section)} ${it.scholar ? '• ' + esc(it.scholar) : ''} ${it.book ? '• ' + esc(it.book) : ''} • ${esc(it.date || '')}</p>
        </div>
        <div class="admin-item-actions">
          <button type="button" class="btn btn-soft btn-sm" data-edit-item="${esc(it.id)}">تعديل</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-item="${esc(it.id)}">حذف</button>
        </div>
      </div>`).join('');
  }

  itemForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('fTitle').value.trim();
    const section = document.getElementById('fSection').value;
    const kind = document.getElementById('fKind').value.trim();
    const scholar = document.getElementById('fScholar').value.trim();
    const book = document.getElementById('fBook').value.trim();
    const volumePage = document.getElementById('fVolPage').value.trim();
    const sourceUrl = document.getElementById('fSourceUrl').value.trim();
    const quotedText = document.getElementById('fQuoted').value.trim();
    const commentary = document.getElementById('fComment').value.trim();
    const date = document.getElementById('fDate').value || new Date().toISOString().slice(0, 10);

    if (!title || (!quotedText && !commentary)) {
      itemStatus.textContent = 'يرجى إدخال العنوان وواحد على الأقل من (النص المنقول أو التعليق العلمي).';
      itemStatus.className = 'form-status err';
      itemStatus.hidden = false;
      return;
    }

    const record = {
      id: editingItemId || ('item-' + Date.now()),
      title, section, kind, scholar, book, volumePage, sourceUrl, quotedText, commentary, date
    };

    if (editingItemId) {
      const idx = stateData.items.findIndex((x) => x.id === editingItemId);
      if (idx !== -1) stateData.items[idx] = record;
    } else {
      stateData.items.unshift(record);
    }

    saveLocalData(stateData);
    updatePreviewNotice();
    renderItemsList();
    resetItemForm();
    itemStatus.textContent = 'تم حفظ المادة محليًا! لنشرها لجميع الزوار على الموقع، صدّر ملف content.json من تبويب النسخ الاحتياطي والنشر.';
    itemStatus.className = 'form-status ok';
    itemStatus.hidden = false;
    toast('تم حفظ المادة بنجاح.');
  });

  document.getElementById('itemCancelEditBtn').addEventListener('click', resetItemForm);

  document.getElementById('itemsAdminList').addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit-item]');
    const delBtn = e.target.closest('[data-del-item]');
    if (editBtn) {
      const it = stateData.items.find((x) => x.id === editBtn.dataset.editItem);
      if (!it) return;
      editingItemId = it.id;
      document.getElementById('fTitle').value = it.title || '';
      document.getElementById('fSection').value = it.section || 'aqeedah';
      document.getElementById('fKind').value = it.kind || '';
      document.getElementById('fScholar').value = it.scholar || '';
      document.getElementById('fBook').value = it.book || '';
      document.getElementById('fVolPage').value = it.volumePage || '';
      document.getElementById('fSourceUrl').value = it.sourceUrl || '';
      document.getElementById('fQuoted').value = it.quotedText || '';
      document.getElementById('fComment').value = it.commentary || '';
      document.getElementById('fDate').value = it.date || '';
      document.getElementById('itemSubmitBtn').textContent = 'تحديث المادة';
      document.getElementById('itemCancelEditBtn').hidden = false;
      itemForm.scrollIntoView({ behavior: 'smooth' });
    } else if (delBtn) {
      if (!confirm('هل أنت متأكد من حذف هذه المادة؟')) return;
      stateData.items = stateData.items.filter((x) => x.id !== delBtn.dataset.delItem);
      saveLocalData(stateData);
      updatePreviewNotice();
      renderItemsList();
      toast('تم حذف المادة.');
    }
  });

  // Quiz CRUD
  const quizForm = document.getElementById('quizForm');
  function renderQuizList() {
    const container = document.getElementById('quizAdminList');
    if (!stateData.quiz.length) {
      container.innerHTML = `<div class="empty-panel"><p style="margin:0">لا توجد أسئلة بعد.</p></div>`;
      return;
    }
    container.innerHTML = stateData.quiz.map((q) => `
      <div class="admin-item">
        <div class="admin-item-info">
          <h4>${esc(q.question)}</h4>
          <p>${esc((SECTION_META[q.category] || {}).label || q.category)} • ${esc(q.source || '')}</p>
        </div>
        <div class="admin-item-actions">
          <button type="button" class="btn btn-danger btn-sm" data-del-quiz="${esc(q.id)}">حذف</button>
        </div>
      </div>`).join('');
  }

  quizForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const opts = [
      document.getElementById('qOpt0').value.trim(),
      document.getElementById('qOpt1').value.trim(),
      document.getElementById('qOpt2').value.trim(),
      document.getElementById('qOpt3').value.trim()
    ];
    if (opts.some((o) => !o)) { toast('يرجى إدخال الخيارات الأربعة كلها.'); return; }
    stateData.quiz.push({
      id: 'q-' + Date.now(),
      category: document.getElementById('qCat').value,
      question: document.getElementById('qText').value.trim(),
      options: opts,
      answer: Number(document.getElementById('qAnswer').value),
      source: document.getElementById('qSource').value.trim(),
      sourceUrl: document.getElementById('qSourceUrl').value.trim()
    });
    saveLocalData(stateData);
    updatePreviewNotice();
    renderQuizList();
    quizForm.reset();
    toast('تمت إضافة السؤال بنجاح.');
  });

  document.getElementById('quizAdminList').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del-quiz]');
    if (!del || !confirm('حذف هذا السؤال؟')) return;
    stateData.quiz = stateData.quiz.filter((x) => x.id !== del.dataset.delQuiz);
    saveLocalData(stateData);
    updatePreviewNotice();
    renderQuizList();
    toast('تم حذف السؤال.');
  });

  // Tabs & Backup/Export/Import
  document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.adminTab;
      renderTabs();
    });
  });

  document.getElementById('exportJsonBtn').addEventListener('click', () => {
    const payload = {
      site: {
        name: 'موقع شرف البريابي',
        slogan: 'فوائد علمية موثقة من مصادرها',
        supervisor: 'شرف البريابي',
        updatedAt: new Date().toISOString().slice(0, 10)
      },
      sources: stateData.sources || [],
      items: stateData.items || [],
      quiz: stateData.quiz || []
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'content.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('تم تصدير ملف content.json بنجاح.');
  });

  document.getElementById('importJsonInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.items)) throw new Error('صيغة غير صالحة');
        stateData = saveLocalData(parsed);
        updatePreviewNotice();
        renderItemsList();
        renderQuizList();
        toast('تم استيراد البيانات بنجاح.');
      } catch {
        toast('الملف غير صالح، يرجى اختيار ملف content.json صحيح.');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  });

  document.getElementById('resetLocalBtn').addEventListener('click', async () => {
    if (!confirm('هل تريد مسح التعديلات المحلية والعودة إلى محتوى data/content.json المنشور؟')) return;
    clearLocalData();
    stateData = await loadData(true);
    updatePreviewNotice();
    renderItemsList();
    renderQuizList();
    toast('تمت استعادة البيانات المنشورة.');
  });

  document.getElementById('logoutBtn').addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_KEY);
    location.reload();
  });

  document.getElementById('fDate').value = new Date().toISOString().slice(0, 10);
  initGate();
})();
