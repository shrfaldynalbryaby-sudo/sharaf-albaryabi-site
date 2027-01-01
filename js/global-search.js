/* محرك البحث العلمي الشامل - موقع شرف البريابي
   يبحث في: مواد content.json (عناوين ونصوص) + فهرس directory.json + موسوعات الدرر + الاختبارات + أدوات الذكاء الاصطناعي.
   النتائج مجمعة حسب التصنيف، مع مقتطف وبحث بالكلمات المتقاربة. */
(function () {
  const grid = document.getElementById('dirGrid');
  const searchInput = document.getElementById('dirSearch');
  const sortSelect = document.getElementById('dirSort');
  const countEl = document.getElementById('dirCount');
  const emptyEl = document.getElementById('dirEmpty');
  if (!grid || !searchInput) return;

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const norm = (v) => String(v ?? '').toLowerCase()
    .replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
    .replace(/[ًٌٍَُِّْـ]/g,'').replace(/\s+/g,' ').trim();
  const safeUrl = (v) => { try { const u = new URL(v, location.href); return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : ''; } catch { return ''; } };

  const DIR_LABELS = {'sites':'مواقع أهل السنة والجماعة','fatwa-sites':'مواقع الفتاوى','encyclopedias':'الموسوعات العلمية','libraries':'المكتبات الإلكترونية','books':'كتب العلماء','research-tools':'أدوات البحث العلمي','ai-tools':'الذكاء الاصطناعي','articles':'المقالات والبحوث العلمية','quizzes':'الاختبارات العلمية'};
  const DIR_PAGE = {'sites':'sites.html','fatwa-sites':'fatwa-sites.html','encyclopedias':'encyclopedias.html','libraries':'libraries.html','books':'books.html','research-tools':'research-tools.html','ai-tools':'ai-tools.html','articles':'articles.html','quizzes':'quizzes.html'};
  const SEC_LABELS = {aqeedah:'العقيدة',fiqh:'الفقه',hadith:'الحديث وعلومه',tafsir:'التفسير وعلوم القرآن',fatawa:'فتاوى العلماء',qawaid:'القواعد الفقهية والأصولية',research:'البحوث العلمية',library:'المكتبة العلمية'};
  const SEC_PAGE = {aqeedah:'aqeedah.html',fiqh:'fiqh.html',hadith:'hadith.html',tafsir:'tafsir.html',fatawa:'fatawa.html',qawaid:'qawaid.html',research:'research.html',library:'library.html'};

  let index = [];

  function add(o){ if(o && o.title) index.push(o); }

  function snippet(text, q){
    const t = String(text || '');
    if(!t) return '';
    const pos = norm(t).indexOf(norm(q));
    if(pos < 0) return esc(t.slice(0,180)) + (t.length>180?'…':'');
    const start = Math.max(0, pos-60);
    return esc((start>0?'…':'') + t.slice(start, pos+140)) + (pos+140<t.length?'…':'');
  }

  function card(r, q){
    const url = safeUrl(r.url);
    const target = r.external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<article class="source-card dir-card">
      <div class="card-tags"><span class="tag">${esc(r.sectionLabel)}</span>${r.sub?`<span class="tag tag-gold">${esc(r.sub)}</span>`:''}${r.sourceName?`<span class="tag">المصدر: ${esc(r.sourceName)}</span>`:''}</div>
      <h3>${esc(r.title)}</h3><p>${snippet(r.text, q)}</p>
      <p class="dir-section-line">القسم: <a href="${esc(r.page)}">${esc(r.sectionLabel)}</a></p>
      ${url?`<a href="${esc(url)}"${target}>${r.external?'فتح المصدر ↗':'فتح المادة'}</a>`:''}
    </article>`;
  }

  function fuzzyMatch(hay, q){
    const h = norm(hay);
    if(h.includes(q)) return true;
    const words = q.split(' ').filter(w=>w.length>1);
    if(!words.length) return false;
    return words.every(w=>{
      if(h.includes(w)) return true;
      for(let i=0;i<w.length;i++){ if(h.includes(w.slice(0,i)+w.slice(i+1))) return true; }
      return false;
    });
  }

  function render(){
    const raw = searchInput.value.trim();
    const q = norm(raw);
    const mode = sortSelect ? sortSelect.value : 'alpha';
    if(!q){
      grid.innerHTML='';
      if(countEl) countEl.textContent = `اكتب كلمة للبحث في جميع محتويات الموقع (${index.length} عنصرًا: مواد وفهرس وموسوعات واختبارات وأدوات).`;
      if(emptyEl) emptyEl.hidden = true;
      return;
    }
    let list = index.filter(r => fuzzyMatch([r.title,r.text,r.sub,r.sourceName,r.sectionLabel].join(' '), q));
    list.sort((a,b)=>{
      const as = norm(a.title).includes(q)?0:1, bs = norm(b.title).includes(q)?0:1;
      if(as!==bs) return as-bs;
      if(mode==='sub') return a.sectionLabel.localeCompare(b.sectionLabel,'ar') || a.title.localeCompare(b.title,'ar');
      return a.title.localeCompare(b.title,'ar');
    });
    const grouped = new Map();
    list.forEach(r=>{ if(!grouped.has(r.sectionLabel)) grouped.set(r.sectionLabel,[]); grouped.get(r.sectionLabel).push(r); });
    let html = '';
    grouped.forEach((items,label)=>{
      html += `<h2 class="search-group-title" style="grid-column:1/-1;margin:18px 0 4px">${esc(label)} (${items.length})</h2>` + items.map(r=>card(r,raw)).join('');
    });
    grid.innerHTML = html;
    if(emptyEl) emptyEl.hidden = list.length>0;
    if(countEl) countEl.textContent = list.length ? `عدد النتائج: ${list.length} في ${grouped.size} قسمًا` : '';
  }

  async function init(){
    const [dirRes, conRes] = await Promise.allSettled([
      fetch('data/directory.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{entries:[]}),
      fetch('data/content.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{})
    ]);
    const dir = dirRes.status==='fulfilled' ? dirRes.value : {entries:[]};
    const con = conRes.status==='fulfilled' ? conRes.value : {};
    (dir.entries||[]).forEach(e=>{
      add({title:e.name, text:[e.description,e.scholar,e.subsection].filter(Boolean).join(' — '),
        sectionLabel: DIR_LABELS[e.section]||e.section, sub:e.subsection, page: DIR_PAGE[e.section]||'directory.html',
        url: e.url, external: !e.internal, sourceName: e.scholar||''});
    });
    (con.items||[]).forEach(it=>{
      add({title: it.title, text:[it.quotedText,it.commentary,it.scholar,it.book,it.kind,it.category].filter(Boolean).join(' — '),
        sectionLabel: SEC_LABELS[it.section]||it.section||'مواد علمية', sub: it.category||it.kind||'',
        page: SEC_PAGE[it.section]||'index.html',
        url: it.sourceUrl || ('item.html?slug='+encodeURIComponent(it.slug||it.id)), external: !!it.sourceUrl,
        sourceName: it.sourceName||it.book||''});
    });
    (con.dorarResources||[]).forEach(r=>{
      if(r.visible===false) return;
      add({title:r.name, text:r.description||'', sectionLabel:'موسوعات الدرر السنية', sub:r.science||'', page:'dorar-encyclopedias.html', url:r.url, external:true, sourceName:'الدرر السنية'});
    });
    (con.quiz||[]).forEach(qz=>{
      add({title:'اختبار: '+qz.question, text:[qz.source].filter(Boolean).join(' — '), sectionLabel:'الاختبارات العلمية', sub:'', page:'quiz.html', url:'quiz.html', external:false, sourceName:''});
    });
    (con.aiPlatforms||[]).forEach(a=>{
      add({title:a.name, text:a.description||'', sectionLabel:'الذكاء الاصطناعي', sub:a.category||'', page:'ai-tools.html', url:a.url, external:true, sourceName:''});
    });
    (con.islamicSearchEngines||[]).forEach(a=>{
      add({title:a.name, text:a.description||'', sectionLabel:'أدوات البحث العلمي', sub:a.category||'', page:'research-tools.html', url:a.url, external:true, sourceName:''});
    });
    (con.fatwaSites||[]).forEach(s=>{
      add({title:s.name, text:s.description||'', sectionLabel:'مواقع الفتاوى', sub:s.category||'', page:'fatwa-sites.html', url:s.url, external:true, sourceName:''});
    });
    render();
    searchInput.addEventListener('input', render);
    if(sortSelect) sortSelect.addEventListener('change', render);
  }
  init();
})();
