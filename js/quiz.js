/* محرك الاختبارات التفاعلية — اختبر معلوماتك */
(function () {
  const root = document.getElementById('quizApp');
  if (!root || !window.Sharaf) return;

  const { esc, safeUrl, loadData } = window.Sharaf;
  const CAT_LABELS = {
    all: 'جميع المجالات',
    aqeedah: 'العقيدة',
    fiqh: 'الفقه',
    hadith: 'الحديث وعلومه',
    tafsir: 'التفسير وعلوم القرآن'
  };

  let allQuestions = [];
  let selectedCat = 'all';
  let activeQuestions = [];
  let index = 0;
  let score = 0;
  let answered = false;

  function renderCats() {
    const bar = document.getElementById('quizCats');
    if (!bar) return;
    bar.innerHTML = Object.entries(CAT_LABELS).map(([key, label]) =>
      `<button type="button" class="chip ${selectedCat === key ? 'active' : ''}" data-cat="${esc(key)}" aria-pressed="${selectedCat === key}">${esc(label)}</button>`
    ).join('');
  }

  function startQuiz(cat) {
    selectedCat = cat || selectedCat;
    renderCats();
    activeQuestions = selectedCat === 'all'
      ? [...allQuestions]
      : allQuestions.filter((q) => q.category === selectedCat);
    index = 0;
    score = 0;
    answered = false;
    renderQuestion();
  }

  function renderQuestion() {
    if (!activeQuestions.length) {
      root.innerHTML = `<div class="quiz-card empty-panel">
        <h3>لا توجد أسئلة متاحة في هذا القسم حاليًا</h3>
        <p>يمكن إضافة أسئلة جديدة موثقة بمصادرها من لوحة التحكم.</p>
        <a class="btn btn-dark btn-sm" href="admin.html">إدارة الأسئلة</a>
      </div>`;
      return;
    }

    if (index >= activeQuestions.length) {
      const pct = Math.round((score / activeQuestions.length) * 100);
      let msg = 'أداء طيب، داوم على المراجعة وطلب العلم النافع.';
      if (pct === 100) msg = 'ما شاء الله! إجابات كاملة وصحيحة، بارك الله في علمك.';
      else if (pct >= 75) msg = 'مستوى متميز جدًا، وفقك الله لكل خير.';
      root.innerHTML = `<div class="quiz-card quiz-result">
        <span class="tag tag-gold">نتيجة الاختبار</span>
        <div class="quiz-score">${score} / ${activeQuestions.length}</div>
        <h2 style="margin-bottom:8px;color:var(--primary)">نسبة الإجابات الصحيحة: ${pct}%</h2>
        <p style="color:var(--muted);margin-bottom:22px">${msg}</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn btn-dark" id="quizRetry">إعادة الاختبار</button>
          <a class="btn btn-soft" href="index.html">العودة إلى الرئيسية</a>
        </div>
      </div>`;
      document.getElementById('quizRetry').addEventListener('click', () => startQuiz(selectedCat));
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
        <span class="tag">${esc(CAT_LABELS[q.category] || q.category)}</span>
        <span>السؤال ${index + 1} من ${activeQuestions.length}</span>
      </div>
      <div class="quiz-question">${esc(q.question)}</div>
      <div class="quiz-options" id="quizOpts">
        ${q.options.map((opt, i) => `<button type="button" class="quiz-opt" data-idx="${i}">${esc(opt)}</button>`).join('')}
      </div>
      <div id="quizFeedback" hidden class="quiz-feedback"></div>
      <div style="margin-top:18px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <span class="hint">${srcHref ? `للمراجعة: <a href="${esc(srcHref)}" target="_blank" rel="noopener noreferrer" style="color:var(--secondary);text-decoration:underline">المصدر العلمي ↗</a>` : ''}</span>
        <button type="button" class="btn btn-dark btn-sm" id="quizNext" hidden>${index + 1 === activeQuestions.length ? 'عرض النتيجة' : 'السؤال التالي ←'}</button>
      </div>
    </div>`;

    document.getElementById('quizOpts').addEventListener('click', (e) => {
      const btn = e.target.closest('.quiz-opt');
      if (!btn || answered) return;
      answered = true;
      const chosen = Number(btn.dataset.idx);
      const isRight = chosen === q.answer;
      if (isRight) score++;
      document.querySelectorAll('.quiz-opt').forEach((b, i) => {
        b.disabled = true;
        if (i === q.answer) b.classList.add('correct');
        else if (i === chosen && !isRight) b.classList.add('wrong');
      });
      const fb = document.getElementById('quizFeedback');
      fb.hidden = false;
      fb.innerHTML = `<strong>${isRight ? '✓ إجابة صحيحة.' : '✕ إجابة غير صحيحة.'}</strong> ${q.source ? `<div style="margin-top:6px;color:var(--text-soft)"><strong>المصدر:</strong> ${esc(q.source)}</div>` : ''}`;
      document.getElementById('quizNext').hidden = false;
    });

    document.getElementById('quizNext').addEventListener('click', () => {
      index++;
      answered = false;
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
        startQuiz(b.dataset.cat);
      });
    }
    startQuiz('all');
  }

  init();
})();
