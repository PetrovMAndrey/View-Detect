/* ============================================================
   7. Экран результатов
   ============================================================ */
function goScreen(name) {
  S.screen = name;
  $$('.screen').forEach(el => el.classList.toggle('on', el.id === 'screen-' + name));
  $$('.side-link').forEach(b => b.classList.toggle('on', b.dataset.screen === name));
  $$('.tab').forEach(b => b.classList.toggle('on', b.dataset.screen === name));
  const titles = { new: 'Новое сравнение', results: 'Результаты сравнения', history: 'История сравнений', settings: 'Настройки' };
  $('#topTitle').textContent = titles[name] || '';
  if (name === 'results') renderResults();
  if (name === 'history') renderHistory();
  if (name === 'settings') renderSettings();
  const sc = $('#screen-' + name);
  document.body.dataset.screen = name;
  if (sc && name !== 'results') sc.scrollTop = 0;
}

function typeName(t) {
  return { word: 'Word', pdf: 'PDF', excel: 'Excel', text: 'Текст', code: 'Код', cross: 'Разные языки' }[t] || 'Документы';
}

function docIcon(name) {
  const n = String(name || '').toLowerCase();
  if (/\.pdf$/.test(n)) return 'i-pdf';
  if (/\.(xlsx|xls|csv)$/.test(n)) return 'i-xls';
  if (/\.(js|ts|py|java|cs|php|go|sql|html|css|json)$/.test(n)) return 'i-code';
  if (/\.docx?$/.test(n)) return 'i-doc';
  return 'i-file';
}

function segsHTML(segs, side, type) {
  if (!segs || !segs.length) return '<span class="hint">—</span>';
  const mode = type === 'mov' ? 'mov' : (type === 'add' && side === 'new') || (type === 'del' && side === 'old') ? type : 'mod';
  const mark = { add: '+', del: '−', mod: '~', mov: '⇅' }[mode] || '';
  let html = '', marked = false;
  segs.forEach(s => {
    if (!s.chg) { html += esc(s.s); return; }
    const cls = side === 'old'
      ? (mode === 'mod' ? 'seg-mod-o' : mode === 'mov' ? 'seg-mov' : 'seg-del')
      : (mode === 'mod' ? 'seg-mod-n' : mode === 'mov' ? 'seg-mov' : 'seg-add');
    const mk = marked ? '' : '<span class="mark-' + (mode === 'mov' ? 'mov' : mode) + '">' + mark + '</span>';
    marked = true;
    html += mk + '<span class="' + cls + '">' + esc(s.s) + '</span>';
  });
  return html;
}

function locHTML(c, res) {
  const l = c.loc || {};
  const parts = [];
  if (l.sec) parts.push('<span>' + esc(l.sec) + '</span>');
  if (l.num) parts.push('<span class="chip">' + esc(l.num) + '</span>');
  if (l.page) parts.push('<span class="sep">·</span><span>стр. ' + l.page + '</span>');
  if (l.cell) parts.push('<span class="sep">·</span><span class="chip">' + esc(l.cell) + '</span>');
  if (res.type === 'pdf' && res.docB && res.docB.pages) parts.push('<span class="sep">·</span><span>' + esc(res.docB.name) + '</span>');
  return (l.sec ? '<b>' + esc(l.sec) + '</b>' : '') +
    (l.num ? ' <span class="chip">' + esc(l.num) + '</span>' : '') +
    (l.page ? ' <span class="sep">·</span> стр. ' + l.page : '') +
    (l.cell ? ' <span class="sep">·</span> <span class="chip">' + esc(l.cell) + '</span>' : '') +
    (!l.sec && !l.num && !l.page && !l.cell ? esc(l.label || '') : '');
}

function renumHTML(c) {
  if (!c.renum) return '';
  return '<span class="chip" title="Нумерация пунктов изменилась">№ ' + esc(c.renum.from) + ' → ' + esc(c.renum.to) + '</span>';
}

function miniTable(tbl) {
  const head = tbl.head || [], oldRow = tbl.oldRow || [], newRow = tbl.newRow || [], flags = tbl.flags || [];
  let h = '<div class="table-wrap" style="margin-top:6px"><table class="gt" style="min-width:0"><thead><tr>';
  head.forEach(x => { h += '<th>' + esc(x) + '</th>'; });
  h += '</tr></thead><tbody><tr>';
  head.forEach((_, i) => { h += '<td' + (flags[i] ? ' style="background:var(--mod-bg)"' : '') + '>' + esc(oldRow[i] || '—') + '</td>'; });
  h += '</tr><tr>';
  head.forEach((_, i) => { h += '<td' + (flags[i] ? ' style="background:var(--add-bg);font-weight:600"' : '') + '>' + esc(newRow[i] || '—') + '</td>'; });
  h += '</tr></tbody></table></div>';
  return h;
}

function cardHTML(c, res, idx) {
  const ctxId = 'ctx' + idx;
  const isTbl = !!c.tbl;
  const isXl = res.type === 'excel';
  const labOld = isXl ? 'Было' : 'Оригинал';
  const labNew = isXl ? 'Стало' : 'Проверяемая версия';
  const tagOld = isXl ? (c.col || 'значение') : (c.loc && c.loc.num ? 'п. ' + c.loc.num : 'было');
  const tagNew = isXl ? (c.loc && c.loc.cell ? 'ячейка ' + c.loc.cell : 'значение') : (c.renum ? 'п. ' + c.renum.to : 'стало');
  let frag;
  if (c.type === 'add') {
    frag = '<div class="frag single"><div class="frag-box new"><div class="frag-lbl">' + (isXl ? 'Новая запись / значение' : 'Добавленный фрагмент') + ' <span class="tag">' + (isXl ? esc(tagNew) : 'в проверяемой версии') + '</span></div><div class="frag-txt">' + segsHTML(c.newSegs, 'new', 'add') + '</div>' + (isTbl ? miniTable(c.tbl) : '') + '</div></div>';
  } else if (c.type === 'del') {
    frag = '<div class="frag single"><div class="frag-box old"><div class="frag-lbl">' + (isXl ? 'Удалённая запись / значение' : 'Удалённый фрагмент') + ' <span class="tag">' + (isXl ? esc(tagOld) : 'был в оригинале') + '</span></div><div class="frag-txt">' + segsHTML(c.oldSegs, 'old', 'del') + '</div>' + (isTbl ? miniTable(c.tbl) : '') + '</div></div>';
  } else {
    frag = '<div class="frag">' +
      '<div class="frag-box old"><div class="frag-lbl">' + labOld + ' <span class="tag">' + esc(tagOld) + '</span></div><div class="frag-txt">' + segsHTML(c.oldSegs, 'old', c.type) + '</div>' + (isTbl ? miniTable(c.tbl) : '') + '</div>' +
      '<div class="frag-box new"><div class="frag-lbl">' + labNew + ' <span class="tag">' + esc(tagNew) + '</span></div><div class="frag-txt">' + segsHTML(c.newSegs, 'new', c.type) + '</div>' + (isTbl ? miniTable(c.tbl) : '') + '</div>' +
      '</div>';
  }
  const ctx = buildContext(c, res);
  return '<article class="chg t-' + c.type + (idx === S.cur ? ' cur' : '') + '" data-idx="' + idx + '" id="chg-' + idx + '">' +
    '<div class="chg-head">' +
      '<span class="chg-num">' + c.n + '</span>' +
      '<span class="badge ' + TCOLOR[c.type] + '">' + ico(ICONS[c.type]) + TNAMES[c.type] + '</span>' +
      '<span class="loc">' + locHTML(c, res) + ' ' + renumHTML(c) + (c.type === 'mov' && c.movedFrom ? ' <span class="sep">·</span> было: ' + esc(c.movedFrom.label) + (c.movedFrom.num ? ' ' + esc(c.movedFrom.num) : '') : '') + '</span>' +
      '<span class="acts">' +
        '<button class="icon-btn sm" data-act="copy" data-idx="' + idx + '" title="Скопировать описание изменения">' + ico('i-clip') + '</button>' +
      '</span>' +
    '</div>' + frag +
    (ctx ? '<button class="ctx-btn" data-act="ctx" data-idx="' + idx + '">' + ico('i-chev-down') + 'Дополнительный контекст</button><div class="ctx-box" id="' + ctxId + '">' + ctx + '</div>' : '') +
    '</article>';
}

function buildContext(c, res) {
  if(res.schemaVersion===1){const x=c.context;return '<b>Оригинал</b><pre class="core-text">'+esc(x.beforeOld+c.oldText+x.afterOld)+'</pre><b>Проверяемая версия</b><pre class="core-text">'+esc(x.beforeNew+c.newText+x.afterNew)+'</pre>';}
  if (!res.blocks || !c.bl) return '';
  const bl = c.bl;
  const sec = bl.sec || '';
  const list = (res.blocks.b || []).filter(x => (x.sec || '') === sec && x.kind === 'p');
  const idx = list.indexOf(bl);
  if (idx < 0) {
    if (bl.kind === 'table') return '<span class="dim">Встроенная таблица «' + esc(bl.text) + '» · строк: ' + (bl.table.rows || []).length + '</span>';
    return '';
  }
  const prev = list[idx - 1], next = list[idx + 1];
  let h = '';
  if (prev) h += '<span class="dim">…' + esc(prev.text) + '</span>\n';
  h += '<b>' + esc(bl.num ? 'п. ' + bl.num + '. ' : '') + '</b>' + esc(bl.text);
  if (next) h += '\n<span class="dim">' + esc(next.text) + ' …</span>';
  return h;
}

function statChip(key, label) {
  const v = S.res ? S.res.stats[key] : 0;
  return '<button class="stat' + (S.filter === key ? ' on' : '') + '" data-filter="' + key + '">' +
    '<i class="dot dot-' + (key === 'all' ? 'all' : key) + '"></i>' +
    '<span class="lbl">' + label + '</span><span class="sn">' + (v || 0) + '</span></button>';
}

function renderResults() {
  const root = $('#resRoot');
  const res = S.res;
  if (!res) {
    root.innerHTML = '<div class="res-body"><div class="res-inner"><div class="card"><div class="state-box">' +
      '<div class="sb-ico">' + ico('i-res') + '</div><h3>Результатов пока нет</h3>' +
      '<p>Загрузите два документа или откройте готовый демонстрационный пример — здесь появится реестр обнаруженных различий.</p>' +
      '<button class="btn btn-primary" data-go="new">' + ico('i-new') + 'Новое сравнение</button></div></div></div></div>';
    return;
  }
  const list = filteredChanges();
  if (S.cur >= list.length) S.cur = Math.max(0, list.length - 1);
  const head = '<div class="res-head"><div class="res-head-in">' +
    '<div class="docchips">' +
      '<span class="docchip">' + ico(docIcon(res.docA.name)) + 'Оригинал <b>' + esc(res.docA.name) + '</b></span>' +
      '<span class="docchip ar">' + ico('i-arrow-r') + '</span>' +
      '<span class="docchip">' + ico(docIcon(res.docB.name)) + 'Проверяемая <b>' + esc(res.docB.name) + '</b></span>' +
      '<span class="badge badge-demo">' + esc(typeName(res.type)) + (res.isDemo ? ' · демо' : '') + '</span>' +
    '</div>' +
    '<div class="stats">' + statChip('all', 'Всего') + statChip('add', 'Добавлено') + statChip('del', 'Удалено') + statChip('mod', 'Изменено') + statChip('mov', 'Перемещено') + '</div>' +
    '</div>' +
    '<div class="res-tools">' +
      '<div class="segmented" id="modeSeg">' +
        '<button class="seg' + (S.mode === 'registry' ? ' on' : '') + '" data-mode="registry">' + ico('i-list') + 'Реестр изменений</button>' +
        '<button class="seg' + (S.mode === 'parallel' ? ' on' : '') + '" data-mode="parallel">' + ico('i-cols') + 'Параллельно</button>' +
        '<button class="seg' + (S.mode === 'unified' ? ' on' : '') + '" data-mode="unified">' + ico('i-uni') + 'Совмещённо</button>' +
      '</div>' +
      '<div class="tool-extra">' +
        '<div class="nav-count">' +
          '<button class="icon-btn sm" data-nav="-1" title="Предыдущее изменение" aria-label="Предыдущее изменение">' + ico('i-chev-l') + '</button>' +
          '<span class="cnt">' + (list.length ? (S.cur + 1) + ' / ' + list.length : '0 / 0') + '</span>' +
          '<button class="icon-btn sm" data-nav="1" title="Следующее изменение" aria-label="Следующее изменение">' + ico('i-chev-r') + '</button>' +
        '</div>' +
        '<button class="btn btn-sm hide-sm" data-act="export">' + ico('i-save') + '<span class="txt">Сохранить</span></button>' +
        '<button class="btn btn-sm btn-soft hide-sm" data-act="comparative">' + ico('i-comment') + '<span class="txt">Сравнительный документ</span></button>' +
        '<button class="btn btn-sm btn-ghost hide-sm" data-go="new" title="Начать новое сравнение">' + ico('i-plus') + '<span class="txt">Новое</span></button>' +
        '<button class="icon-btn monly" data-more="1" aria-label="Другие действия">' + ico('i-more') + '</button>' +
      '</div>' +
    '</div>' +
    '<div class="res-tools reset-row">' +
      '<div class="search-box' + (S.q ? ' has' : '') + '">' + ico('i-search') +
        '<input class="input" id="resSearch" placeholder="Поиск по изменениям" value="' + esc(S.q) + '">' +
        '<button class="clr" data-act="qclear" aria-label="Очистить поиск">' + ico('i-x') + '</button></div>' +
      '<button class="btn btn-sm ' + (S.filter !== 'all' || S.q ? 'btn-soft' : 'btn-ghost') + '" data-act="resetf" style="margin-left:auto">' + ico('i-filter') + 'Сбросить</button>' +
    '</div></div>';

  let body = '';
  if (!list.length) {
    body = list.length === 0 && !res.changes.length
      ? '<div class="card"><div class="empty"><div class="e-ico">' + ico('i-check') + '</div><h3>Различия не обнаружены</h3><p>Содержимое документов совпадает с учётом выбранных параметров сравнения. Проверять нечего.</p><button class="btn" data-act="export">' + ico('i-save') + 'Сохранить отчёт о результате</button></div></div>'
      : '<div class="card"><div class="empty"><div class="e-ico" style="background:var(--sunken);border-color:var(--border)">' + ico('i-search') + '</div><h3>Ничего не найдено</h3><p>По текущему фильтру и запросу изменений нет. Сбросьте фильтры, чтобы увидеть все различия.</p><button class="btn" data-act="resetf">Сбросить фильтры</button></div></div>';
  } else if (S.mode === 'registry') {
    body = renderRegistry(list, res);
  } else if (S.mode === 'parallel') {
    body = renderParallel(res);
  } else {
    body = renderUnified(res);
  }

  const notice = (res.type === 'code' ? '<div class="notice">' + ico('i-info') + '<div>Режим кода: точный учёт регистра, пробелов, отступов и переносов. Изменения сгруппированы по соседним фрагментам; перемещения отмечаются отдельно.</div></div>' : '') +
    (res.formal && res.formal.some(f => f.items.length) ? renderFormal(res) : '') +
    (res.renums && res.renums.length ? '<div class="notice">' + ico('i-info') + '<div>Нумерация пунктов изменилась: ' + res.renums.slice(0, 4).map(r => '<b>' + esc(r.from) + ' → ' + esc(r.to) + '</b>').join(', ') + (res.renums.length > 4 ? ' и ещё ' + (res.renums.length - 4) : '') + '. Пункты сопоставлены по содержанию, а не по номеру.</div></div>' : '') +
    (res.demoLabel ? '<div class="notice warn">' + ico('i-alert') + '<div><b>Демонстрационные данные</b> — сравнение встроенным учебным движком на подготовленном примере. Промышленные движки подключаются без переработки интерфейса.</div></div>' : '');

  root.innerHTML = head + '<div class="res-body"><div class="res-inner">' + notice + body + '</div></div>';
  bindResults();
}

function renderFormal(res) {
  const rows = res.formal.filter(f => f.items.length);
  let h = '<div class="notice" style="display:block">' + '<div style="display:flex;gap:8px;align-items:flex-start">' + ico('i-globe') + '<div><b>Проверка формализованных данных.</b> Числа, даты, суммы, валюты, проценты и единицы измерения сопоставлены отдельно от текста.</div></div>';
  h += '<div class="table-wrap" style="margin-top:7px"><table class="gt"><thead><tr><th>Пункт</th><th>Что проверялось</th><th>Оригинал</th><th>Проверяемая версия</th><th>Результат</th></tr></thead><tbody>';
  rows.forEach(f => f.items.forEach(it => {
    h += '<tr><td class="mono">' + esc(f.num) + '</td><td>' + esc(it.what) + '</td><td>' + esc(it.a) + '</td><td>' + esc(it.b) + '</td><td>' +
      (it.equal ? '<span class="badge b-mov">совпадает по значению</span>' : '<span class="badge b-mod">расхождение</span>') + '</td></tr>';
  }));
  h += '</tbody></table></div></div>';
  return h;
}

function renderRegistry(list, res) {
  if (res.type === 'excel') {
    let h = '<div class="notice">' + ico('i-info') + '<div>Лист «' + esc(res.excel.sheet) + '» · сравнение по содержанию записей (идентификатор — <b>' + esc(res.excel.head[res.excel.key || 0]) + '</b>). Порядок строк в проверяемой версии изменён — записи сопоставлены по коду.</div></div>';
    h += '<div class="table-wrap xl-tabwrap xl-tab"><table class="gt"><thead><tr><th style="width:44px">№</th><th>Тип</th><th>Запись</th><th>Ячейка</th><th>Столбец</th><th>Было</th><th>Стало</th></tr></thead><tbody>';
    list.forEach((c, i) => {
      h += '<tr data-idx="' + i + '"' + (i === S.cur ? ' style="outline:2px solid var(--accent-line)"' : '') + '>' +
        '<td class="mono">' + c.n + '</td>' +
        '<td><span class="badge ' + TCOLOR[c.type] + '">' + TNAMES[c.type] + '</span></td>' +
        '<td class="mono">' + esc((c.loc && c.loc.num) || '—') + '</td>' +
        '<td class="mono">' + esc((c.loc && c.loc.cell) || '—') + '</td>' +
        '<td>' + esc(c.col || '—') + '</td>' +
        '<td>' + esc(c.oldText || '—') + '</td>' +
        '<td style="background:var(--add-bg)">' + esc(c.newText || '—') + '</td></tr>';
    });
    h += '</tbody></table></div>';
    h += '<div class="xl-mob chg-list">' + list.map((c, i) => cardHTML(c, res, i)).join('') + '</div>';
    return h;
  }
  return '<div class="chg-list">' + list.map((c, i) => cardHTML(c, res, i)).join('') + '</div>';
}

/* --- параллельный режим: единая сетка, пары всегда напротив --- */
function parModel(res) {
  const out = [];
  if (res.type === 'code' && res.code) {
    res.code.rows.forEach(r => {
      out.push({ cls: r.type === 'eq' ? 'eq' : 't-' + r.type, a: r.a != null ? hl(r.textA, res.code.lang) : '', b: r.b != null ? hl(r.textB, res.code.lang) : '', na: r.a != null ? 'стр. ' + (r.a + 1) : '', nb: r.b != null ? 'стр. ' + (r.b + 1) : '' });
    });
    return out;
  }
  if (res.type === 'excel' && res.excel) {
    res.changes.forEach(c => {
      out.push({ cls: 't-' + c.type, a: c.oldText ? esc(c.oldText) : '', b: c.newText ? esc(c.newText) : '', na: (c.loc && c.loc.num ? 'код ' + c.loc.num : ''), nb: (c.loc && c.loc.cell ? 'ячейка ' + c.loc.cell : ''), sub: c.col || '' });
    });
    return out;
  }
  (res.par || []).forEach(r => {
    if (r.type === 'eq') { out.push({ cls: 'eq', a: esc(r.aText), b: esc(r.bText) }); return; }
    if (r.type === 'add') { out.push({ cls: 't-add', a: '', b: esc(r.bText), nb: r.bBl && r.bBl.num ? 'п. ' + r.bBl.num : '' }); return; }
    if (r.type === 'del') { out.push({ cls: 't-del', a: esc(r.aText), b: '', na: r.aBl && r.aBl.num ? 'п. ' + r.aBl.num : '' }); return; }
    if (r.type === 'mov') { out.push({ cls: 't-mov', a: esc(r.aText), b: esc(r.bText), na: 'было здесь', nb: 'перенесено сюда' }); return; }
    out.push({ cls: 't-mod', a: segsHTML(r.oldSegs, 'old', 'mod'), b: segsHTML(r.newSegs, 'new', 'mod'), na: r.aBl && r.aBl.num ? 'п. ' + r.aBl.num : '', nb: r.bBl && r.bBl.num ? 'п. ' + r.bBl.num : '' });
  });
  return out;
}

function renderParallel(res) {
  if(res.schemaVersion===1)return renderCoreDocument(res,'parallel');
  const rows = parModel(res);
  if (!rows.length) return '<div class="card"><div class="state-box"><div class="sb-ico">' + ico('i-info') + '</div><h3>Параллельный режим недоступен</h3><p>Для этого типа сравнения используйте реестр изменений.</p></div></div>';
  let body = '';
  rows.forEach(r => {
    body += '<div class="par2-row ' + r.cls + '">' +
      '<div class="pc old' + (r.a ? '' : ' dash') + '">' + (r.na ? '<span class="rl">' + esc(r.na) + (r.sub ? ' · ' + esc(r.sub) : '') + '</span>' : '') + (r.a || '<span class="dashv">нет в оригинале</span>') + '</div>' +
      '<div class="pc new' + (r.b ? '' : ' dash') + '">' + (r.nb ? '<span class="rl">' + esc(r.nb) + (r.sub ? ' · ' + esc(r.sub) : '') + '</span>' : '') + (r.b || '<span class="dashv">нет в проверяемой версии</span>') + '</div>' +
      '</div>';
  });
  return '<div class="par2"><div class="par2-h"><div>' + ico('i-doc') + 'Оригинал<small>' + esc(short(res.docA.name, 26)) + '</small></div>' +
    '<div>' + ico('i-doc') + 'Проверяемая версия<small>' + esc(short(res.docB.name, 26)) + '</small></div></div>' +
    '<div class="par2-body">' + body + '</div></div>' +
    '<p class="hint" style="margin-top:7px">Сопоставленные фрагменты расположены напротив друг друга, панели прокручиваются вместе. На узком экране пара показывается сверху вниз: сначала оригинал, затем проверяемая версия.</p>';
}

function short(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) + ' …' : s; }

/* --- совмещённый режим --- */
function renderUnified(res) {
  if(res.schemaVersion===1)return renderCoreDocument(res,'unified');
  if (res.type === 'code' && res.code) {
    const rows = res.code.rows;
    let out = '', i = 0;
    const matcher = /^equal$/;
    while (i < rows.length) {
      if (rows[i].type !== 'eq') {
        const r = rows[i];
        const cls = 'r-' + r.type;
        out += '<div class="cl ' + cls + '"><span class="ln n">' + (r.a != null ? r.a + 1 : '') + '</span><span class="tx">' +
          (r.type === 'add' ? '<span class="sg" style="color:var(--add)">+</span>' : r.type === 'del' ? '<span class="sg" style="color:var(--del)">−</span>' : '<span class="sg" style="color:var(--mod)">~</span>') +
          (r.segsA ? segsHTML(r.segsA, 'old', 'mod') : r.segsB ? segsHTML(r.segsB, 'new', 'mod') : hl(r.textA || r.textB, res.code.lang)) +
          '</span></div>';
        i++; continue;
      }
      let j = i; while (j < rows.length && rows[j].type === 'eq') j++;
      const n = j - i;
      if (n > 4) {
        out += '<div class="cl"><span class="ln n">' + (rows[i].a + 1) + '</span><span class="tx">' + hl(rows[i].textA, res.code.lang) + '</span></div>';
        out += '<div class="hunk"><span>…… скрыто ' + (n - 2) + ' ' + plural(n - 2, 'строка', 'строки', 'строк') + ' ……</span><button data-expand="' + i + '" data-end="' + j + '">Показать скрытые строки</button></div>';
        out += '<div class="cl"><span class="ln n">' + (rows[j - 1].a + 1) + '</span><span class="tx">' + hl(rows[j - 1].textA, res.code.lang) + '</span></div>';
      } else {
        for (let k = i; k < j; k++) out += '<div class="cl"><span class="ln n">' + (rows[k].a + 1) + '</span><span class="tx">' + hl(rows[k].textA, res.code.lang) + '</span></div>';
      }
      i = j;
    }
    return '<div class="code-wrap"><div class="code-h">' + ico('i-code') + 'Единый список строк · ' + esc(res.docA.name) + ' → ' + esc(res.docB.name) +
      '<span class="pill">' + esc(res.code.lang.toUpperCase()) + '</span></div><div class="code" id="codeUni">' + out + '</div></div>' +
      '<p class="hint" style="margin-top:7px">Зелёный — добавленные строки, красный — удалённые, оранжевый — изменённые. Внутри строк подсвечены конкретные слова.</p>';
  }
  if (!res.par) {
    return '<div class="card"><div class="state-box"><div class="sb-ico">' + ico('i-info') + '</div><h3>Совмещённый режим недоступен</h3><p>Используйте реестр изменений.</p></div></div>';
  }
  /* группировка по разделам */
  let h = '', cur = null;
  res.par.forEach(r => {
    const bl = r.bBl || r.aBl;
    const sec = (bl && bl.sec) || '';
    if (sec && sec !== cur) { cur = sec; h += '</div><div class="uni-sec"><div class="uni-h">' + ico('i-doc') + esc(sec) + (bl.num ? '<span class="chip">п. ' + esc(bl.num) + '</span>' : '') + '</div>'; }
    else if (!h) { h += '<div class="uni-sec"><div class="uni-h">' + ico('i-doc') + 'Текст документа</div>'; }
    if (r.type === 'eq') { h += '<div class="uni-p">' + esc(r.bText) + '</div>'; return; }
    if (r.type === 'add') { h += '<div class="uni-p"><span class="uni-marker" style="background:var(--add-bg);color:var(--add)">+ добавлено</span>' + segsHTML(r.bBl ? [{ s: txtOf(r.bBl), chg: true }] : [], 'new', 'add') + '</div>'; return; }
    if (r.type === 'del') { h += '<div class="uni-p"><span class="uni-marker" style="background:var(--del-bg);color:var(--del)">− удалено</span>' + segsHTML(r.aBl ? [{ s: txtOf(r.aBl), chg: true }] : [], 'old', 'del') + '</div>'; return; }
    if (r.type === 'mov') { h += '<div class="uni-p"><span class="uni-marker" style="background:var(--mov-bg);color:var(--mov)">⇅ перемещено</span><span class="seg-mov">' + esc(r.bText) + '</span></div>'; return; }
    /* mod */
    let inner = '';
    const os = r.oldSegs || [], ns = r.newSegs || [];
    let oi = 0, ni = 0;
    while (oi < os.length || ni < ns.length) {
      while (oi < os.length && !os[oi].chg) { inner += esc(os[oi].s); oi++; }
      let del = ''; while (oi < os.length && os[oi].chg) { del += os[oi].s; oi++; }
      let add = ''; while (ni < ns.length && !ns[ni].chg) { inner += ''; ni++; break; }
      while (ni < ns.length && ns[ni].chg) { add += ns[ni].s; ni++; }
      if (del) inner += '<span class="seg-mod-o" title="удалено">' + esc(del) + '</span>';
      if (add) inner += '<span class="seg-mod-n" title="добавлено">' + esc(add) + '</span>';
      if (!del && !add) break;
    }
    /* проще и надёжнее: склеить по общим пробелам */
    inner = '';
    const oTxt = os.map(s => s.s).join(''), nTxt = ns.map(s => s.s).join('');
    let k = 0;
    while (k < Math.min(oTxt.length, nTxt.length) && oTxt[k] === nTxt[k]) k++;
    let e = 0;
    while (e < Math.min(oTxt.length - k, nTxt.length - k) && oTxt[oTxt.length - 1 - e] === nTxt[nTxt.length - 1 - e]) e++;
    const pre = nTxt.slice(0, k), midO = oTxt.slice(k, oTxt.length - e), midN = nTxt.slice(k, nTxt.length - e), post = nTxt.slice(nTxt.length - e);
    inner = esc(pre) + (midO ? '<span class="seg-mod-o">' + esc(midO) + '</span>' : '') + (midN ? '<span class="seg-mod-n">' + esc(midN) + '</span>' : '') + esc(post);
    h += '<div class="uni-p"><span class="uni-marker" style="background:var(--mod-bg);color:var(--mod)">~ изменено</span>' + inner + '</div>';
  });
  h += '</div>';
  return '<div class="uni" id="uniBody">' + h + '</div>' +
    '<div class="row" style="margin-top:8px;font-size:11.5px;color:var(--text-3)">' +
    '<span class="badge b-add">+ добавлено</span><span class="badge b-del">− удалено</span><span class="badge b-mod">~ изменено</span><span class="badge b-mov">⇅ перемещено</span>' +
    '<span>Изменения обозначены не только цветом, но и знаками.</span></div>';
}

