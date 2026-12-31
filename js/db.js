/* عميل Supabase خفيف وسريع (REST + Auth + Storage) مناسب للهواتف والشبكات البطيئة */
(function () {
  const SESSION_KEY = 'sb_supabase_session_v2';

  function cfg() {
    const c = window.SHARAF_CONFIG || {};
    return {
      url: String(c.SUPABASE_URL || '').replace(/\/+$/, ''),
      anon: String(c.SUPABASE_ANON_KEY || '').trim(),
      bucket: String(c.STORAGE_BUCKET || 'media').trim()
    };
  }

  function isConfigured() {
    const { url, anon } = cfg();
    return Boolean(url && anon && /^https:\/\/.+/i.test(url));
  }

  function getStoredSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      return (s && s.access_token) ? s : null;
    } catch { return null; }
  }

  function saveSession(s) {
    try {
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESSION_KEY);
    } catch {}
  }

  async function request(path, { method = 'GET', body, auth = false, prefer, headers = {} } = {}) {
    const { url, anon } = cfg();
    if (!url || !anon) throw new Error('Supabase غير مهيأ بعد في js/config.js');
    const hdrs = {
      apikey: anon,
      ...headers
    };
    if (body !== undefined && !(body instanceof FormData) && !(body instanceof Blob)) {
      hdrs['Content-Type'] = 'application/json';
    }
    if (prefer) hdrs['Prefer'] = prefer;
    const session = getStoredSession();
    if (auth && session && session.access_token) {
      hdrs['Authorization'] = 'Bearer ' + session.access_token;
    } else if (!hdrs['Authorization']) {
      hdrs['Authorization'] = 'Bearer ' + anon;
    }

    const res = await fetch(url + path, {
      method,
      headers: hdrs,
      body: (body === undefined || body instanceof FormData || body instanceof Blob) ? body : JSON.stringify(body)
    });

    if (res.status === 204) return null;
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch {}

    if (!res.ok) {
      const msg = (json && (json.message || json.error_description || json.msg || json.error)) || ('HTTP ' + res.status);
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return json;
  }

  // ---- Auth ----
  async function signIn(email, password) {
    const data = await request('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email: String(email).trim(), password }
    });
    const session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + ((data.expires_in || 3600) * 1000),
      user: data.user
    };
    saveSession(session);
    return session;
  }

  async function refreshSessionIfNeeded() {
    const session = getStoredSession();
    if (!session) return null;
    if (session.expires_at && session.expires_at - Date.now() > 60000) return session;
    if (!session.refresh_token) { saveSession(null); return null; }
    try {
      const data = await request('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        body: { refresh_token: session.refresh_token }
      });
      const next = {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: Date.now() + ((data.expires_in || 3600) * 1000),
        user: data.user
      };
      saveSession(next);
      return next;
    } catch {
      saveSession(null);
      return null;
    }
  }

  async function signOut() {
    try {
      if (isConfigured() && getStoredSession()) {
        await request('/auth/v1/logout', { method: 'POST', auth: true });
      }
    } catch {}
    saveSession(null);
  }

  async function getAdminProfile() {
    const session = await refreshSessionIfNeeded();
    if (!session || !session.user) return null;
    const rows = await request(`/rest/v1/admin_profiles?user_id=eq.${encodeURIComponent(session.user.id)}&select=*`, { auth: true });
    return (Array.isArray(rows) && rows[0]) ? rows[0] : null;
  }

  // Normalizer from DB row to unified frontend item format
  function mapItemRow(r) {
    return {
      id: r.id,
      slug: r.slug || r.id,
      section: r.section_key,
      category: r.category_name || '',
      categoryId: r.category_id || '',
      kind: r.kind || 'فائدة علمية',
      title: r.title || '',
      quotedText: r.quoted_text || '',
      commentary: r.commentary || '',
      speaker: r.speaker || '',
      scholar: r.scholar_name || '',
      scholarId: r.scholar_id || '',
      book: r.book_name || '',
      bookId: r.book_id || '',
      sourceName: r.source_name || '',
      sourceId: r.source_id || '',
      volumePage: r.volume_page || '',
      sourceUrl: r.source_url || '',
      verificationStatus: r.verification_status || 'incomplete',
      allowUnverifiedPublish: Boolean(r.allow_unverified_publish),
      imageUrl: r.image_url || '',
      attachmentUrl: r.attachment_url || '',
      attachmentName: r.attachment_name || '',
      status: r.status || 'published',
      date: (r.published_at || r.created_at || '').slice(0, 10),
      updatedAt: (r.updated_at || r.created_at || '').slice(0, 10)
    };
  }

  function mapQuizRow(r) {
    return {
      id: r.id,
      category: r.category,
      topic: r.topic || '',
      question: r.question,
      options: Array.isArray(r.options) ? r.options : [],
      answer: Number(r.answer_index),
      explanation: r.explanation || '',
      source: r.source_text || '',
      sourceUrl: r.source_url || '',
      status: r.status || 'published'
    };
  }

  // ---- Public Read ----
  async function fetchPublicBundle() {
    const [items, quiz, sources, scholars, books, categories] = await Promise.all([
      request('/rest/v1/items?status=eq.published&order=published_at.desc.nullslast,created_at.desc&select=*'),
      request('/rest/v1/quiz_questions?status=eq.published&order=created_at.asc&select=*'),
      request('/rest/v1/sources?order=sort_order.asc,name.asc&select=*'),
      request('/rest/v1/scholars?order=name.asc&select=*'),
      request('/rest/v1/books?order=title.asc&select=*'),
      request('/rest/v1/categories?order=name.asc&select=*')
    ]);
    return {
      _mode: 'supabase',
      sources: sources || [],
      scholars: scholars || [],
      books: books || [],
      categories: categories || [],
      items: (items || []).map(mapItemRow),
      quiz: (quiz || []).map(mapQuizRow)
    };
  }

  async function fetchItemBySlugOrId(key) {
    const safe = encodeURIComponent(key);
    const bySlug = await request(`/rest/v1/items?slug=eq.${safe}&status=eq.published&select=*`);
    if (bySlug && bySlug[0]) return mapItemRow(bySlug[0]);
    if (/^[0-9a-f-]{36}$/i.test(key)) {
      const byId = await request(`/rest/v1/items?id=eq.${safe}&status=eq.published&select=*`);
      if (byId && byId[0]) return mapItemRow(byId[0]);
    }
    return null;
  }

  // ---- Admin Reads & Writes ----
  async function fetchAdminBundle() {
    await refreshSessionIfNeeded();
    const [items, quiz, sources, scholars, books, categories, logs] = await Promise.all([
      request('/rest/v1/items?order=updated_at.desc&select=*', { auth: true }),
      request('/rest/v1/quiz_questions?order=created_at.desc&select=*', { auth: true }),
      request('/rest/v1/sources?order=sort_order.asc,name.asc&select=*', { auth: true }),
      request('/rest/v1/scholars?order=name.asc&select=*', { auth: true }),
      request('/rest/v1/books?order=title.asc&select=*', { auth: true }),
      request('/rest/v1/categories?order=name.asc&select=*', { auth: true }),
      request('/rest/v1/audit_logs?order=created_at.desc&limit=40&select=*', { auth: true }).catch(() => [])
    ]);
    return {
      items: (items || []).map(mapItemRow),
      quiz: (quiz || []).map(mapQuizRow),
      sources: sources || [],
      scholars: scholars || [],
      books: books || [],
      categories: categories || [],
      logs: logs || []
    };
  }

  async function upsertItem(payload, existingId) {
    await refreshSessionIfNeeded();
    const row = {
      slug: payload.slug || undefined,
      section_key: payload.section,
      category_name: payload.category || '',
      category_id: payload.categoryId || null,
      kind: payload.kind || 'فائدة علمية',
      title: payload.title,
      quoted_text: payload.quotedText || '',
      commentary: payload.commentary || '',
      speaker: payload.speaker || '',
      scholar_name: payload.scholar || '',
      scholar_id: payload.scholarId || null,
      book_name: payload.book || '',
      book_id: payload.bookId || null,
      source_name: payload.sourceName || '',
      source_id: payload.sourceId || null,
      volume_page: payload.volumePage || '',
      source_url: payload.sourceUrl || '',
      verification_status: payload.verificationStatus || 'incomplete',
      allow_unverified_publish: Boolean(payload.allowUnverifiedPublish),
      image_url: payload.imageUrl || '',
      attachment_url: payload.attachmentUrl || '',
      attachment_name: payload.attachmentName || '',
      status: payload.status || 'draft',
      published_at: payload.status === 'published' ? (payload.publishedAt || new Date().toISOString()) : null
    };
    if (existingId) {
      const res = await request(`/rest/v1/items?id=eq.${encodeURIComponent(existingId)}`, {
        method: 'PATCH', body: row, auth: true, prefer: 'return=representation'
      });
      return mapItemRow(res[0]);
    }
    if (!row.slug) row.slug = 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    const res = await request('/rest/v1/items', {
      method: 'POST', body: row, auth: true, prefer: 'return=representation'
    });
    return mapItemRow(res[0]);
  }

  async function deleteItem(id) {
    await refreshSessionIfNeeded();
    return request(`/rest/v1/items?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });
  }

  async function createQuizQuestion(q) {
    await refreshSessionIfNeeded();
    const res = await request('/rest/v1/quiz_questions', {
      method: 'POST',
      auth: true,
      prefer: 'return=representation',
      body: {
        category: q.category,
        topic: q.topic || '',
        question: q.question,
        options: q.options,
        answer_index: Number(q.answer),
        explanation: q.explanation || '',
        source_text: q.source || '',
        source_url: q.sourceUrl || '',
        status: q.status || 'published'
      }
    });
    return mapQuizRow(res[0]);
  }

  async function deleteQuizQuestion(id) {
    await refreshSessionIfNeeded();
    return request(`/rest/v1/quiz_questions?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });
  }

  async function insertSimple(table, row) {
    await refreshSessionIfNeeded();
    const res = await request(`/rest/v1/${table}`, {
      method: 'POST', body: row, auth: true, prefer: 'return=representation'
    });
    return res[0];
  }

  async function deleteSimple(table, id) {
    await refreshSessionIfNeeded();
    return request(`/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });
  }

  async function uploadMedia(file, folder = 'uploads') {
    await refreshSessionIfNeeded();
    const session = getStoredSession();
    const { url, anon, bucket } = cfg();
    const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
    const safeName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const res = await fetch(`${url}/storage/v1/object/${bucket}/${safeName}`, {
      method: 'POST',
      headers: {
        apikey: anon,
        Authorization: 'Bearer ' + (session ? session.access_token : anon),
        'Content-Type': file.type || 'application/octet-stream',
        'x-upsert': 'false'
      },
      body: file
    });
    if (!res.ok) throw new Error('تعذر رفع الملف إلى التخزين السحابي.');
    return {
      url: `${url}/storage/v1/object/public/${bucket}/${safeName}`,
      name: file.name
    };
  }

  window.SharafDB = {
    isConfigured,
    getStoredSession,
    signIn,
    signOut,
    getAdminProfile,
    fetchPublicBundle,
    fetchItemBySlugOrId,
    fetchAdminBundle,
    upsertItem,
    deleteItem,
    createQuizQuestion,
    deleteQuizQuestion,
    insertSimple,
    deleteSimple,
    uploadMedia
  };
})();
