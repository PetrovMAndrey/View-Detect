/* ============================================================
   12. Модальные окна
   ============================================================ */
function openModal(title, body, foot, wide, badge) {
  $('#modalTitle').textContent = title;
  $('#modalBadge').innerHTML = badge || '';
  $('#modalBody').innerHTML = body;
  $('#modalFoot').innerHTML = foot || '';
  $('#modal').classList.toggle('wide', !!wide);
  $('#modal').classList.add('on');
  $('#overlay').classList.add('on');
}
function closeModal() { $('#modal').classList.remove('on'); $('#overlay').classList.remove('on'); $('#drawer').classList.remove('on'); }

/* --- экспорт --- */
function openExport() {
  const res = S.res;
  if (!res) { toast('Сначала выполните сравнение', 'err'); return; }
  const body =
    '<div class="field" style="margin-bottom:10px"><span class="lab">Что сформировать</span>' +
      '<select class="select" id="expKind">' +
        '<option value="report">Отчёт о выявленных различиях</option>' +
        '<option value="html">Интерактивный автономный HTML-отчёт</option>' +
        '<option value="table">Сравнительная таблица</option>' +
        '<option value="doc">Сравнительный документ с примечаниями</option>' +
      '</select></div>' +
    '<div class="row" style="margin-bottom:10px">' +
      '<div class="field grow"><span class="lab">Имя файла</span><input class="input" id="expName" value="view-detect-report"></div>' +
      '<div class="field" style="max-width:150px"><span class="lab">Формат</span><select class="select" id="expFmt"><option>HTML</option><option>CSV</option><option>TXT</option></select></div>' +
    '</div>' +
    '<p class="sec-title" style="margin-bottom:6px">Состав данных</p>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 14px">' +
      '<label class="check"><input type="checkbox" data-exp="add" checked>Добавленные изменения</label>' +
      '<label class="check"><input type="checkbox" data-exp="del" checked>Удалённые изменения</label>' +
      '<label class="check"><input type="checkbox" data-exp="mod" checked>Изменённые изменения</label>' +
      '<label class="check"><input type="checkbox" data-exp="mov" checked>Перемещённые изменения</label>' +
      '<label class="check"><input type="checkbox" id="expOnlyFiltered">Только отфильтрованные</label>' +
      '<label class="check"><input type="checkbox" id="expMeta" checked>Сведения о документах и дате</label>' +
    '</div>' +
    '<div class="notice" style="margin-top:10px">' + ico('i-info') + '<div>Файл формируется в браузере, без отправки данных. В прототипе DOCX, XLSX и PDF не создаются — доступен предварительный просмотр и выгрузка HTML, CSV или TXT.</div></div>' +
    '<div style="margin-top:10px"><button class="btn btn-sm" id="expPreview">' + ico('i-eye') + 'Предварительный просмотр</button></div>' +
    '<div id="expPrev" style="margin-top:9px"></div>';
  openModal('Сохранение результатов', body, '<div class="grow"></div><button class="btn" id="expCancel">Отмена</button><button class="btn btn-primary" id="expGo">' + ico('i-save') + 'Сформировать файл</button>', true, '<span class="badge">' + (res.isDemo ? 'Демонстрационные данные' : 'TXT · CSV · HTML') + '</span>');
  $('#expCancel').onclick = closeModal;
  $('#expPreview').onclick = () => { $('#expPrev').innerHTML = previewHTML(collectExport()); };
  $('#expGo').onclick = doExport;
  const kindSel = $('#expKind');
  kindSel.onchange = () => {
    const f = $('#expFmt');
    f.value = kindSel.value === 'table' ? 'CSV' : kindSel.value === 'report' ? 'TXT' : 'HTML';
  };
}

function collectExport() {
  const res = S.res;
  const types = $$('[data-exp]').filter(c => c.checked).map(c => c.dataset.exp);
  const onlyFiltered = $('#expOnlyFiltered') && $('#expOnlyFiltered').checked;
  const list = (onlyFiltered ? filteredChanges() : res.changes).filter(c => types.indexOf(c.type) >= 0);
  return {
    res: res, list: list, kind: $('#expKind') ? $('#expKind').value : 'report',
    fmt: $('#expFmt') ? $('#expFmt').value : 'HTML',
    name: ($('#expName') && $('#expName').value.trim()) || 'view-detect-report',
    meta: $('#expMeta') ? $('#expMeta').checked : true
  };
}

function previewHTML(p) {
  const res = p.res;
  const head = p.meta ? '<div class="hint" style="margin-bottom:6px"><b>' + esc(res.docA.name) + '</b> → <b>' + esc(res.docB.name) + '</b> · ' + esc(typeName(res.type)) + ' · ' + fmtDate(Date.now()) + '</div>' : '';
  if (p.fmt === 'CSV') {
    const rows = ['№;Тип;Место;Было;Стало'].concat(p.list.map(c => [c.n, TNAMES[c.type], (c.loc && (c.loc.sec || '') + ' ' + (c.loc.num ? 'п. ' + c.loc.num : '')).trim(), c.oldText || '', c.newText || ''].map(x => '"' + String(x).replace(/"/g, '""') + '"').join(';')));
    return head + '<div class="frag-box" style="max-height:230px;overflow:auto"><pre style="margin:0;font-family:var(--mono);font-size:11.5px;white-space:pre-wrap">' + esc(rows.slice(0, 12).join('\n')) + (rows.length > 12 ? '\n…' : '') + '</pre></div>';
  }
  if (p.fmt === 'TXT') {
    const lines = p.list.map(c => c.n + '. ' + TNAMES[c.type].toUpperCase() + ' — ' + ((c.loc && (c.loc.sec || '') + ' ' + (c.loc.num ? 'п. ' + c.loc.num : '')) || '') + '\n   Было: ' + (c.oldText || '—') + '\n   Стало: ' + (c.newText || '—')).join('\n');
    return head + '<div class="frag-box" style="max-height:230px;overflow:auto"><pre style="margin:0;font-family:var(--mono);font-size:11.5px;white-space:pre-wrap">' + esc(lines.slice(0, 900)) + '</pre></div>';
  }
  return head + '<div class="frag-box" style="max-height:250px;overflow:auto;display:flex;flex-direction:column;gap:6px">' +
    p.list.slice(0, 6).map(c => '<div><span class="badge ' + TCOLOR[c.type] + '">' + TNAMES[c.type] + '</span> <span class="hint">' + esc((c.loc && c.loc.label) || '') + '</span><div style="font-size:12.5px;margin-top:3px">' + esc(short(c.oldText || '—', 150)) + ' → ' + esc(short(c.newText || '—', 150)) + '</div></div>').join('') +
    (p.list.length > 6 ? '<div class="hint">… ещё ' + (p.list.length - 6) + ' ' + plural(p.list.length - 6, 'изменение', 'изменения', 'изменений') + '</div>' : '') + '</div>';
}

function doExport() {
  const p = collectExport();
  if (p.fmt === 'CSV') {
    const rows = ['№;Тип;Место;Было;Стало'].concat(p.list.map(c => [c.n, TNAMES[c.type], ((c.loc && ((c.loc.sec || '') + ' ' + (c.loc.num ? 'п. ' + c.loc.num : ''))).trim()), c.oldText || '', c.newText || ''].map(x => '"' + String(x).replace(/"/g, '""') + '"').join(';')));
    download(p.name + '.csv', rows.join('\r\n'), 'text/csv;charset=utf-8');
  } else if (p.fmt === 'TXT') {
    const txt = reportText(p);
    download(p.name + '.txt', txt, 'text/plain;charset=utf-8');
  } else {
    download(p.name + '.html', reportHTML(p), 'text/html;charset=utf-8');
  }
  closeModal();
  toast('Файл сформирован: ' + p.name + '.' + p.fmt.toLowerCase(), 'ok');
}

function download(name, content, mime) {
  const blob = new Blob(['\ufeff' + content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 900);
}

function reportText(p) {
  const res = p.res;
  let s = 'Отчёт о выявленных различиях View&Detect\n';
  if (p.meta) s += 'Оригинал: ' + res.docA.name + '\nПроверяемая версия: ' + res.docB.name + '\nТип сравнения: ' + typeName(res.type) + '\nДата: ' + fmtDate(Date.now()) + '\n';
  s += 'Всего различий: ' + p.res.stats.all + ' (добавлено ' + res.stats.add + ', удалено ' + res.stats.del + ', изменено ' + res.stats.mod + ', перемещено ' + res.stats.mov + ')\n\n';
  p.list.forEach(c => {
    s += c.n + '. ' + TNAMES[c.type].toUpperCase() + ' — ' + ((c.loc && ((c.loc.sec || '') + ' ' + (c.loc.num ? 'п. ' + c.loc.num : ''))).trim() || '') + '\n';
    if (c.oldText) s += '   Было: ' + c.oldText + '\n';
    if (c.newText) s += '   Стало: ' + c.newText + '\n';
    s += '\n';
  });
  s += '\nОтчёт сформирован в демонстрационном прототипе View&Detect.\n';
  return s;
}

function reportHTML(p) {
  const res = p.res;
  const groups = ['add', 'del', 'mod', 'mov'];
  const items = p.list.map(c => ({
    n: c.n, t: c.type, tn: TNAMES[c.type],
    loc: ((c.loc && ((c.loc.sec || '') + ' ' + (c.loc.num ? 'п. ' + c.loc.num : ''))).trim() || (c.loc && c.loc.label) || ''),
    o: c.oldText || '', v: c.newText || ''
  }));
  const data = JSON.stringify(items).replace(/</g, '\\u003c');
  return '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>View&Detect — отчёт о различиях</title><style>' +
    ':root{--bg:#f5f6f8;--el:#fff;--tx:#161a20;--tx2:#5b6573;--bd:#e2e5ea;--ac:#3a5bd9;--ad:#177f4d;--adb:#e2f5e9;--dl:#bf2f2f;--dlb:#fdeaea;--md:#a86500;--mdb:#fdf1dc;--mv:#1c6bb8;--mvb:#e5f0fb}' +
    '@media(prefers-color-scheme:dark){:root{--bg:#0e1116;--el:#151a21;--tx:#e8ecf2;--tx2:#aab4c2;--bd:#232b36;--ac:#6d8bff;--adb:#122c1f;--dlb:#331a1c;--mdb:#322512;--mvb:#132539;--ad:#57d189;--dl:#f28b8b;--md:#f0b45e;--mv:#6fb0f5}}' +
    'body{margin:0;font:14px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif;background:var(--bg);color:var(--tx)}' +
    'header{position:sticky;top:0;background:var(--el);border-bottom:1px solid var(--bd);padding:10px 14px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;z-index:2}' +
    'h1{font-size:15px;margin:0 8px 0 0}input,select,button{font:inherit;padding:6px 9px;border:1px solid var(--bd);border-radius:7px;background:var(--el);color:var(--tx)}' +
    'main{max-width:1000px;margin:0 auto;padding:12px}' +
    '.it{background:var(--el);border:1px solid var(--bd);border-left:3px solid var(--bd);border-radius:9px;padding:10px 12px;margin-bottom:8px}' +
    '.it.add{border-left-color:var(--ad)}.it.del{border-left-color:var(--dl)}.it.mod{border-left-color:var(--md)}.it.mov{border-left-color:var(--mv)}' +
    '.hd{display:flex;gap:7px;align-items:center;flex-wrap:wrap;font-size:12px;color:var(--tx2)}' +
    '.bd{font-size:11px;font-weight:700;padding:1px 6px;border-radius:4px}' +
    '.add .bd{background:var(--adb);color:var(--ad)}.del .bd{background:var(--dlb);color:var(--dl)}.mod .bd{background:var(--mdb);color:var(--md)}.mov .bd{background:var(--mvb);color:var(--mv)}' +
    '.fr{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:7px}@media(max-width:640px){.fr{grid-template-columns:1fr}}' +
    '.fb{border:1px solid var(--bd);border-radius:6px;padding:6px 8px;white-space:pre-wrap;font-size:13px;background:var(--bg)}' +
    '.fl{font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:var(--tx2);font-weight:700;margin-bottom:3px}' +
    '.cnt{color:var(--tx2);font-size:12px;margin:0 0 10px}footer{text-align:center;color:var(--tx2);font-size:12px;padding:16px}' +
    '</style></head><body><header><h1>View&Detect · отчёт о различиях</h1>' +
    '<input id="q" placeholder="Поиск" style="min-width:140px"><select id="f"><option value="">Все типы</option><option value="add">Добавлено</option><option value="del">Удалено</option><option value="mod">Изменено</option><option value="mov">Перемещено</option></select>' +
    '<button id="prev">←</button><span id="pos" style="font-size:12px;color:var(--tx2)">0 / 0</span><button id="next">→</button></header>' +
    '<main>' + (p.meta ? '<p class="cnt"><b>' + esc(res.docA.name) + '</b> → <b>' + esc(res.docB.name) + '</b><br>Тип: ' + esc(typeName(res.type)) + ' · Дата: ' + fmtDate(Date.now()) + ' · Всего различий: ' + res.stats.all + '</p>' : '') +
    '<div id="list"></div></main><footer>Отчёт сформирован автономно в View&Detect. Данные не передавались на серверы.</footer>' +
    '<script>var D=' + data + ';var q=document.getElementById("q"),f=document.getElementById("f"),L=document.getElementById("list"),pos=document.getElementById("pos"),cur=0,vis=[];' +
    'function cls(t){return "it "+t}function esc2(s){return String(s==null?"":s).replace(/[&<>]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;"}[c]})}' +
    'function render(){var t=q.value.toLowerCase(),ty=f.value;vis=D.filter(function(d){if(ty&&d.t!==ty)return false;return !t||(d.o+" "+d.v+" "+d.loc).toLowerCase().indexOf(t)>=0});' +
    'L.innerHTML=vis.map(function(d,i){return "<div class=\\""+cls(d.t)+"\\" id=\\"i"+i+"\\"><div class=\\"hd\\"><b>"+d.n+"</b><span class=\\"bd\\">"+d.tn+"</span><span>"+esc2(d.loc)+"</span></div>"+(d.o||d.v?"<div class=\\"fr\\"><div class=\\"fb\\"><div class=\\"fl\\">Было</div>"+esc2(d.o||"—")+"</div><div class=\\"fb\\"><div class=\\"fl\\">Стало</div>"+esc2(d.v||"—")+"</div></div>":"")+"</div>"}).join("")||"<p class=\\"cnt\\">Ничего не найдено</p>";' +
    'pos.textContent=(vis.length?cur+1:0)+" / "+vis.length}' +
    'function go(d){if(!vis.length)return;cur=(cur+d+vis.length)%vis.length;var el=document.getElementById("i"+cur);if(el)el.scrollIntoView({block:"start",behavior:"smooth"});pos.textContent=(cur+1)+" / "+vis.length}' +
    'q.oninput=function(){cur=0;render()};f.onchange=function(){cur=0;render()};document.getElementById("next").onclick=function(){go(1)};document.getElementById("prev").onclick=function(){go(-1)};render();' +
    '<\/script></body></html>';
}

/* --- сравнительный документ --- */
function openComparative() {
  const res = S.res;
  if (!res) { toast('Сначала выполните сравнение', 'err'); return; }
  const body =
    '<div class="notice">' + ico('i-comment') + '<div>Копия оригинального документа с примечаниями к обнаруженным расхождениям. Исходный документ не изменяется.</div></div>' +
    '<div class="row" style="margin-top:10px">' +
      '<div class="field grow"><span class="lab">Имя выходного файла</span><input class="input" id="cmpName" value="' + esc((res.docA.name || 'document').replace(/\.[^.]+$/, '')) + '_с_примечаниями"></div>' +
      '<div class="field" style="max-width:170px"><span class="lab">Формат результата</span><select class="select" id="cmpFmt"><option>DOCX</option><option>PDF</option><option>HTML</option></select></div>' +
    '</div>' +
    '<p class="sec-title" style="margin:12px 0 6px">Состав примечаний</p>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 14px">' +
      '<label class="check"><input type="checkbox" data-cmp="add" checked>Добавленные фрагменты</label>' +
      '<label class="check"><input type="checkbox" data-cmp="del" checked>Удалённые фрагменты</label>' +
      '<label class="check"><input type="checkbox" data-cmp="mod" checked>Изменённые фрагменты</label>' +
      '<label class="check"><input type="checkbox" data-cmp="mov" checked>Перемещённые фрагменты</label>' +
      '<label class="check"><input type="checkbox" id="cmpOld" checked>Исходная редакция</label>' +
      '<label class="check"><input type="checkbox" id="cmpNew" checked>Новая редакция</label>' +
      '<label class="check"><input type="checkbox" id="cmpMeta" checked>Сведения о файлах</label>' +
      '<label class="check"><input type="checkbox" id="cmpDate" checked>Дата сравнения</label>' +
      '<label class="check"><input type="checkbox" id="cmpFiltered">Только отфильтрованные изменения</label>' +
    '</div>' +
    '<div style="margin-top:11px;display:flex;gap:6px;align-items:center"><button class="btn btn-sm btn-soft" id="cmpPreview">' + ico('i-eye') + 'Обновить предпросмотр</button><span class="hint" id="cmpCount"></span></div>' +
    '<div id="cmpPrev" style="margin-top:9px"></div>';
  openModal('Сравнительный документ', body, '<div class="grow"></div><button class="btn" id="cmpCancel">Отмена</button><button class="btn btn-primary" id="cmpGo">' + ico('i-comment') + 'Сформировать документ</button>', true, '<span class="badge badge-demo">предпросмотр</span>');
  $('#cmpCancel').onclick = closeModal;
  updateCmpPreview();
  $('#cmpPreview').onclick = updateCmpPreview;
  $$('[data-cmp],#cmpOld,#cmpNew,#cmpMeta,#cmpDate,#cmpFiltered').forEach(c => { c.onchange = updateCmpPreview; });
  $('#cmpGo').onclick = () => {
    const fmt = $('#cmpFmt').value;
    if (fmt === 'HTML') {
      download(($('#cmpName').value || 'comparative') + '.html', comparativeHTML(), 'text/html;charset=utf-8');
    } else {
      toast('Формирование ' + fmt + ' будет доступно после подключения движка документов; сохранён HTML-предпросмотр', 'err');
      download(($('#cmpName').value || 'comparative') + '.html', comparativeHTML(), 'text/html;charset=utf-8');
    }
    closeModal();
  };
}

function cmpList() {
  const res = S.res;
  const types = $$('[data-cmp]').filter(c => c.checked).map(c => c.dataset.cmp);
  const only = $('#cmpFiltered') && $('#cmpFiltered').checked;
  return (only ? filteredChanges() : res.changes).filter(c => types.indexOf(c.type) >= 0);
}

function updateCmpPreview() {
  const res = S.res;
  const list = cmpList();
  const cnt = $('#cmpCount');
  if (cnt) cnt.textContent = list.length + ' ' + plural(list.length, 'примечание', 'примечания', 'примечаний') + ' будет добавлено';
  if (!res.blocks) {
    $('#cmpPrev').innerHTML = '<div class="notice warn">' + ico('i-alert') + '<div>Полноценный сравнительный документ для этого типа формируется на основании оригинала; предпросмотр ниже показывает только примечания.</div></div>' + notesPreview(list);
    return;
  }
  /* документ = оригинал + примечания к соответствующим пунктам */
  const byA = {};
  list.forEach(c => { const key = (c.blA && c.blA.num) || (c.bl && c.bl.num) || ''; (byA[key] = byA[key] || []).push(c); });
  let html = '<div class="card"><div class="card-b" style="background:var(--bg)">' +
    ($('#cmpMeta') && $('#cmpMeta').checked ? '<div class="hint" style="margin-bottom:8px">' + esc(res.docA.name) + ' · сравнение с ' + esc(res.docB.name) + ($('#cmpDate') && $('#cmpDate').checked ? ' · ' + fmtDate(Date.now()) : '') + '</div>' : '') +
    '<div style="font-family:Georgia,serif;font-size:13px;line-height:1.6;display:flex;flex-direction:column;gap:7px">';
  (res.blocks.a || []).forEach(bl => {
    if (bl.kind === 'table') {
      html += '<div style="margin:6px 0">' + miniTable({ head: bl.table.head, oldRow: bl.table.rows[0], newRow: bl.table.rows[0] }) + '</div>';
      return;
    }
    const notes = byA[bl.num || ''];
    const has = notes && notes.length;
    html += '<div style="display:flex;gap:8px;align-items:flex-start">' +
      '<div style="flex:1">' + (bl.kind === 'h' ? '<b>' + esc(bl.text) + '</b>' : (bl.num ? bl.num + '. ' : '') + esc(bl.text)) + '</div>' +
      (has ? '<div style="flex:0 0 148px;border-left:2px solid var(--mod);background:var(--mod-bg);border-radius:5px;padding:4px 6px;font-size:11px;font-family:var(--font);color:var(--mod)">' +
        notes.map(n => '<div><b>' + TNAMES[n.type] + ':</b> ' + esc(short(n.newText || n.oldText || '', 90)) + '</div>').join('') + '</div>' : '') +
      '</div>';
  });
  html += '</div></div></div>';
  $('#cmpPrev').innerHTML = html;
}

function notesPreview(list) {
  return '<div class="card"><div class="card-b" style="display:flex;flex-direction:column;gap:6px">' +
    list.map(c => '<div style="font-size:12.5px"><span class="badge ' + TCOLOR[c.type] + '">' + TNAMES[c.type] + '</span> <b>' + esc((c.loc && c.loc.label) || '') + '</b><div class="hint">' + esc(short(c.newText || c.oldText || '', 160)) + '</div></div>').join('') + '</div></div>';
}

function comparativeHTML() {
  const res = S.res;
  const list = cmpList();
  const byA = {};
  list.forEach(c => { const k = (c.blA && c.blA.num) || (c.bl && c.bl.num) || ''; (byA[k] = byA[k] || []).push(c); });
  let body = '';
  if (res.blocks) {
    (res.blocks.a || []).forEach(bl => {
      const notes = byA[bl.num || ''] || [];
      body += '<p>' + (bl.kind === 'h' ? '<b>' + esc(bl.text) + '</b>' : (bl.num ? '<b>' + esc(bl.num) + '.</b> ' : '') + esc(bl.text)) +
        notes.map(n => '<span class="note"><b>Примечание:</b> ' + esc(n.type === 'add' ? 'добавлено в новой редакции' : n.type === 'del' ? 'удалено в новой редакции' : n.type === 'mov' ? 'перемещено' : 'изменено') + ' — «' + esc(n.newText || n.oldText || '') + '»</span>').join('') + '</p>';
    });
  } else {
    body = list.map(c => '<p><b>' + esc((c.loc && c.loc.label) || '') + '</b> — ' + esc(c.newText || c.oldText || '') + '<span class="note">' + TNAMES[c.type] + '</span></p>').join('');
  }
  return '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc(res.title) + ' — сравнительный документ</title><style>' +
    'body{margin:0;background:#f0f1f4;font:14px/1.65 Georgia,serif;color:#161a20}' +
    '.pg{max-width:780px;margin:20px auto;background:#fff;padding:38px 44px;box-shadow:0 2px 14px rgba(0,0,0,.09);border-radius:3px}' +
    '@media(max-width:640px){.pg{padding:20px 16px;margin:0;border-radius:0}h1{font-size:19px}}' +
    'h1{font-size:22px;margin:0 0 6px}.sub{color:#6b7280;font-size:12px;font-family:sans-serif;margin-bottom:22px}' +
    'p{margin:0 0 11px}.note{display:block;margin-top:5px;padding:5px 8px;background:#fdf1dc;border-left:2px solid #a86500;font:12px/1.45 sans-serif;color:#8a5300;border-radius:0 4px 4px 0}' +
    'footer{max-width:780px;margin:0 auto 26px;text-align:center;font:12px sans-serif;color:#6b7280}' +
    '</style></head><body><div class="pg"><h1>' + esc(res.title || 'Сравнительный документ') + '</h1>' +
    '<div class="sub">Оригинал: ' + esc(res.docA.name) + ' · Сравнение с: ' + esc(res.docB.name) + ' · ' + fmtDate(Date.now()) + '</div>' +
    body + '</div><footer>Сформировано View&Detect. Примечания описывают расхождения со второй версией документа.</footer></body></html>';
}

