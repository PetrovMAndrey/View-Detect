/* ============================================================
   10. История сравнений
   ============================================================ */
const SS = {};
function saveHistory(res, isDemo) {
  if (!Store.d.histSave) return;
  const id = 'h' + Date.now() + Math.floor(Math.random() * 1000);
  SS[id] = res;
  const rec = {
    id: id, title: res.title, type: res.type,
    docA: res.docA.name, docB: res.docB.name,
    date: Date.now(), count: res.stats.all,
    isDemo: !!isDemo, demoKey: isDemo ? (res.demoNote || 'contract') : null,
    opts: res.opts, mode: S.mode
  };
  Store.d.hist.unshift(rec);
  const lim = parseInt(Store.d.histLimit, 10) || 50;
  if (Store.d.hist.length > lim) Store.d.hist = Store.d.hist.slice(0, lim);
  Store.save();
  renderHistBadge();
}

function renderHistBadge() {
  const n = Store.d.hist.length;
  const b = $('#navHistBadge'); b.hidden = !n; b.textContent = n;
  const l = $('#histCountLbl'); if (l) l.textContent = n ? n + ' ' + plural(n, 'запись', 'записи', 'записей') : 'нет записей';
}

function renderHistory() {
  const list = $('#histList');
  const q = S.histQ.trim().toLowerCase();
  let items = Store.d.hist.slice();
  if (S.histFilter) items = items.filter(h => h.type === S.histFilter || (S.histFilter === 'cross' && h.type === 'cross'));
  if (q) items = items.filter(h => (h.title + ' ' + h.docA + ' ' + h.docB).toLowerCase().indexOf(q) >= 0);
  if (!Store.d.hist.length) {
    list.innerHTML = '<div class="card"><div class="state-box"><div class="sb-ico">' + ico('i-hist') + '</div><h3>История пуста</h3>' +
      '<p>Здесь появятся выполненные сравнения: названия документов, тип, дата и количество различий. Содержимое документов не сохраняется.</p>' +
      '<button class="btn btn-primary" data-go="new">' + ico('i-new') + 'Новое сравнение</button></div></div>';
    return;
  }
  if (!items.length) {
    list.innerHTML = '<div class="card"><div class="state-box"><div class="sb-ico">' + ico('i-search') + '</div><h3>Ничего не найдено</h3><p>Измените поисковый запрос или фильтр типа сравнения.</p></div></div>';
    return;
  }
  list.innerHTML = items.map(h =>
    '<div class="hist" data-hid="' + h.id + '">' +
      '<div class="h-ico">' + ico(h.type === 'code' ? 'i-code' : h.type === 'excel' ? 'i-xls' : h.type === 'pdf' ? 'i-pdf' : h.type === 'cross' ? 'i-globe' : h.type === 'word' ? 'i-doc' : 'i-text') + '</div>' +
      '<div class="h-main">' +
        '<div class="h-name">' + esc(h.title) + '</div>' +
        '<div class="h-files">' + esc(h.docA) + ' → ' + esc(h.docB) + '</div>' +
        '<div class="h-meta">' +
          '<span class="pill">' + esc(typeName(h.type)) + '</span>' +
          '<span>' + fmtDate(h.date) + '</span><span>·</span>' +
          '<span>' + h.count + ' ' + plural(h.count, 'различие', 'различия', 'различий') + '</span>' +
          (h.isDemo ? '<span class="badge badge-demo">демо</span>' : '') +
          (!SS[h.id] && !h.isDemo ? '<span class="badge">содержимое не сохранено</span>' : '') +
        '</div>' +
      '</div>' +
      '<div class="h-acts">' +
        '<button class="icon-btn sm" data-hopen="' + h.id + '" title="Открыть результаты">' + ico('i-arrow-r') + '</button>' +
        '<button class="icon-btn sm" data-hren="' + h.id + '" title="Переименовать">' + ico('i-edit') + '</button>' +
        '<button class="icon-btn sm" data-hdel="' + h.id + '" title="Удалить">' + ico('i-trash') + '</button>' +
      '</div>' +
    '</div>').join('');
}

function openHist(id) {
  const rec = Store.d.hist.filter(h => h.id === id)[0];
  if (!rec) return;
  if (SS[id]) {
    S.res = SS[id]; S.filter = 'all'; S.q = ''; S.cur = 0; S.mode = rec.mode || 'registry';
    goScreen('results');
    return;
  }
  if (rec.isDemo && rec.demoKey) {
    const d = DEMO_MAP[rec.demoKey] || DEMO_MAP.contract;
    const res = buildResult(d.build(), rec.opts || S.opts, S);
    res.isDemo = true; res.demoLabel = 'демонстрационные данные';
    S.res = res; S.filter = 'all'; S.q = ''; S.cur = 0; S.mode = rec.mode || 'registry';
    goScreen('results');
    return;
  }
  toast('Содержимое документов не сохраняется в истории — выполните сравнение заново', 'err');
  goScreen('new');
}

