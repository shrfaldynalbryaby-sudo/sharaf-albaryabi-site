/* محرك الاختبارات التفاعلية المطوّر (3-4 خيارات، ترتيب عشوائي، حفظ التقدم، مراجعة الأخطاء) */
(function () {
  const root = document.getElementById('quizApp');
  if (!root || !window.Sharaf) return;

  const { esc, safeUrl, loadData } = window.Sharaf;
  const PROGRESS_KEY = 'sb_quiz_progress_v2';
  const CAT_LABELS = {
    all: 'جميع المجالات',
    aqeedah: 'العقيدة',
    fiqh: 'الفقه',
    hadith: 'الحديث وعلومه',
    tafsir: 'التفسير وعلوم القرآن',
    qawaid: 'القواعد الفقهية والأصولية',
    fatawa: 'فتاوى العلماء',
    usul: 'أصول الفقه',
    arabic: 'اللغة العربية'
  };

  let allQuestions = [];
  let selectedCat = 'all';
  let shuffleOn = false;
  let activeQuestions = [];
  let index = 0;
  let score = 0;
  let wrongs = [];
  let answered = false;

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function saveProgress() {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify({
        selectedCat, shuffleOn, index, score, wrongs,
        questionIds: activeQuestions.map((q) => q.id)
      }));
    } catch {}
  }

  function clearProgress() {
    try { localStorage.removeItem(PROGRESS_KEY); } catch {}
  }

  function renderCats() {
    const bar = document.getElementById('quizCats');
    if (!bar) return;
    const avail = new Set(allQuestions.map((q) => q.category));
    bar.innerHTML = Object.entries(CAT_LABELS)
      .filter(([k]) => k === 'all' || avail.has(k))
      .map(([key, label]) => `<button type="button" class="chip ${selectedCat === key ? 'active' : ''}" data-cat="${esc(key)}" aria-pressed="${selectedCat === key}">${esc(label)}</button>`)
      .join('');
  }

  function startQuiz(cat, useShuffle) {
    if (cat !== undefined) selectedCat = cat;
    if (useShuffle !== undefined) shuffleOn = useShuffle;
    renderCats();
    let pool = selectedCat === 'all' ? [...allQuestions] : allQuestions.filter((q) => q.category === selectedCat);
    if (shuffleOn) pool = shuffle(pool);
    activeQuestions = pool;
    index = 0; score = 0; wrongs = []; answered = false;
    saveProgress();
    renderQuestion();
  }

  function renderQuestion() {
    if (!activeQuestions.length) {
      root.innerHTML = `<div class="quiz-card empty-panel">
        <h3>لا توجد أسئلة متاحة في هذا القسم حاليًا</h3>
        <p>يمكن إضافة أسئلة جديدة موثقة بمصادرها من لوحة الإدارة.</p>
        <a class="btn btn-dark btn-sm" href="admin.html">إدارة الأسئلة</a>
      </div>`;
      return;
    }

    if (index >= activeQuestions.length) {
      clearProgress();
      const pct = Math.round((score / activeQuestions.length) * 100);
      let msg = 'أداء طيب، داوم على المراجعة وطلب العلم النافع.';
      if (pct === 100) msg = 'ما شاء الله! إجابات كاملة وصحيحة، بارك الله في علمك.';
      else if (pct >= 75) msg = 'مستوى متميز جدًا، وفقك الله لكل خير.';

      const wrongHtml = wrongs.length ? `
        <div class="quiz-wrong-list">
          <h3 style="color:var(--danger);margin:8px 0 0">مراجعة الإجابات الخاطئة (${wrongs.length}):</h3>
          ${wrongs.map((w) => `
            <div class="quiz-wrong-item">
              <div><strong>السؤال:</strong> ${esc(w.question)}</div>
              <div style="color:var(--danger);margin-top:4px"><strong>إجابتك:</strong> ${esc(w.chosen)}</div>
              <div style="color:var(--success);margin-top:4px"><strong>الإجابة الصحيحة:</strong> ${esc(w.correct)}</div>
              ${w.explanation ? `<div style="margin-top:4px"><strong>التوضيح:</strong> ${esc(w.explanation)}</div>` : ''}
              ${w.source ? `<div class="hint" style="margin-top:4px"><strong>المصدر:</strong> ${esc(w.source)}</div>` : ''}
            </div>`).join('')}
        </div>` : '';

      root.innerHTML = `<div class="quiz-card quiz-result">
        <span class="tag tag-gold">نتيجة الاختبار</span>
        <div class="quiz-score">${score} / ${activeQuestions.length}</div>
        <h2 style="margin-bottom:8px;color:var(--primary)">نسبة الإجابات الصحيحة: ${pct}%</h2>
        <p style="color:var(--muted);margin-bottom:18px">${msg}</p>
        ${wrongHtml}
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px">
          <button type="button" class="btn btn-dark" id="quizRetry">إعادة الاختبار</button>
          <button type="button" class="btn btn-soft" id="quizRetryShuffle">إعادة بترتيب عشوائي</button>
          <a class="btn btn-soft" href="index.html">العودة إلى الرئيسية</a>
        </div>
      </div>`;
      document.getElementById('quizRetry').addEventListener('click', () => startQuiz(selectedCat, false));
      document.getElementById('quizRetryShuffle').addEventListener('click', () => startQuiz(selectedCat, true));
      return;
    }

    const q = activeQuestions[index];
    const progress = Math.round((index / activeQuestions.length) * 100);
    const srcHref = safeUrl(q.sourceUrl);
    root.innerHTML = `<div class="quiz-card">
      <div class="quiz-progress-bar" aria-hidden="true">
        <div class="quiz-progress-fill" style="width:${progress}%"></div>
      </div>
      <div class="quiz-meta">
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <span class="tag">${esc(CAT_LABELS[q.category] || q.category)}</span>
          ${q.topic ? `<span class="tag tag-gold">${esc(q.topic)}</span>` : ''}
        </div>
        <span>السؤال ${index + 1} من ${activeQuestions.length} • الدرجة: ${score}</span>
      </div>
      <div class="quiz-question">${esc(q.question)}</div>
      <div class="quiz-options" id="quizOpts">
        ${q.options.map((opt, i) => `<button type="button" class="quiz-opt" data-idx="${i}">${esc(opt)}</button>`).join('')}
      </div>
      <div id="quizFeedback" hidden class="quiz-feedback"></div>
      <div style="margin-top:18px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <span class="hint">${srcHref ? `للمراجعة: <a href="${esc(srcHref)}" target="_blank" rel="noopener noreferrer" style="color:var(--secondary);text-decoration:underline">المصدر العلمي ↗</a>` : ''}</span>
        <button type="button" class="btn btn-dark btn-sm" id="quizNext" hidden>${index + 1 === activeQuestions.length ? 'عرض النتيجة ومراجعة الأخطاء' : 'السؤال التالي ←'}</button>
      </div>
    </div>`;

    document.getElementById('quizOpts').addEventListener('click', (e) => {
      const btn = e.target.closest('.quiz-opt');
      if (!btn || answered) return;
      answered = true;
      const chosen = Number(btn.dataset.idx);
      const isRight = chosen === q.answer;
      if (isRight) score++;
      else {
        wrongs.push({
          question: q.question,
          chosen: q.options[chosen] || '',
          correct: q.options[q.answer] || '',
          explanation: q.explanation || '',
          source: q.source || ''
        });
      }
      document.querySelectorAll('.quiz-opt').forEach((b, i) => {
        b.disabled = true;
        if (i === q.answer) b.classList.add('correct');
        else if (i === chosen && !isRight) b.classList.add('wrong');
      });
      const fb = document.getElementById('quizFeedback');
      fb.hidden = false;
      fb.innerHTML = `<strong>${isRight ? '✓ إجابة صحيحة.' : '✕ إجابة غير صحيحة.'}</strong>` +
        (q.explanation ? `<div style="margin-top:6px">${esc(q.explanation)}</div>` : '') +
        (q.source ? `<div style="margin-top:6px;color:var(--text-soft)"><strong>المصدر:</strong> ${esc(q.source)}</div>` : '');
      document.getElementById('quizNext').hidden = false;
      saveProgress();
    });

    document.getElementById('quizNext').addEventListener('click', () => {
      index++;
      answered = false;
      saveProgress();
      renderQuestion();
    });
  }

  async function init() {
    const data = await loadData();
    allQuestions = Array.isArray(data.quiz) ? data.quiz : [];
    const bar = document.getElementById('quizCats');
    if (bar) {
      bar.addEventListener('click', (e) => {
        const b = e.target.closest('.chip');
        if (!b) return;
        startQuiz(b.dataset.cat, shuffleOn);
      });
    }
    const shufToggle = document.getElementById('quizShuffleToggle');
    if (shufToggle) {
      shufToggle.addEventListener('change', (e) => startQuiz(selectedCat, e.target.checked));
    }

    // Resume saved progress if compatible
    try {
      const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null');
      if (saved && Array.isArray(saved.questionIds) && saved.index > 0 && saved.index < saved.questionIds.length) {
        const byId = new Map(allQuestions.map((q) => [q.id, q]));
        const restored = saved.questionIds.map((id) => byId.get(id)).filter(Boolean);
        if (restored.length) {
          selectedCat = saved.selectedCat || 'all';
          shuffleOn = Boolean(saved.shuffleOn);
          if (shufToggle) shufToggle.checked = shuffleOn;
          activeQuestions = restored;
          index = saved.index;
          score = saved.score || 0;
          wrongs = Array.isArray(saved.wrongs) ? saved.wrongs : [];
          renderCats();
          renderQuestion();
          return;
        }
      }
    } catch {}
    startQuiz('all', false);
  }

  init();
})();
