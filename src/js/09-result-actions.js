/* ============================================================
   8. Фильтрация и навигация
   ============================================================ */
function filteredChanges() {
  if (!S.res) return [];
  const q = S.q.trim().toLowerCase();
  return S.res.changes.filter(c => {
    if (S.filter !== 'all' && c.type !== S.filter) return false;
    if (!q) return true;
    const hay = [c.oldText, c.newText, c.loc && c.loc.label, c.loc && c.loc.sec, c.loc && c.loc.num, c.loc && c.loc.cell, c.col].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  });
}

function bindResults() {
  const root = $('#resRoot');
  if (!root) return;
  root.onclick = function (e) {
    const t = e.target.closest('[data-filter],[data-mode],[data-nav],[data-act],[data-go],[data-idx],[data-pane],[data-expand],[data-more]');
    if (!t) return;
    if (t.dataset.more) { openResMenu(); return; }
    if (t.dataset.go) { goScreen(t.dataset.go); return; }
    if (t.dataset.filter) { S.filter = S.filter === t.dataset.filter ? 'all' : t.dataset.filter; S.cur = 0; renderResults(); return; }
    if (t.dataset.mode) { S.mode = t.dataset.mode; renderResults(); return; }
    if (t.dataset.nav) { moveCur(parseInt(t.dataset.nav, 10)); return; }
    if (t.dataset.pane) { S.parPane = S.parPane === t.dataset.pane ? null : t.dataset.pane; renderResults(); return; }
    if (t.dataset.expand) { expandHunk(parseInt(t.dataset.expand, 10), parseInt(t.dataset.end, 10)); return; }
    if (t.dataset.act) { doAct(t.dataset.act, t.dataset.idx); return; }
    if (t.dataset.idx != null && S.mode === 'registry') {
      const card = t.closest('.chg');
      if (card && card.dataset.idx != null) { S.cur = parseInt(card.dataset.idx, 10); markCur(); }
    }
  };
  root.oninput = function (e) {
    if (e.target.id === 'resSearch') {
      S.q = e.target.value; S.cur = 0;
      const pos = e.target.selectionStart;
      renderResults();
      const inp = $('#resSearch');
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    }
  };
}

function expandHunk(a, b) {
  if (!S.res || !S.res.code) return;
  const rows = S.res.code.rows;
  const el = $('#codeUni');
  if (!el) return;
  let html = '';
  for (let k = a; k < b; k++) html += '<div class="cl"><span class="ln n">' + (rows[k].a + 1) + '</span><span class="tx">' + hl(rows[k].textA, S.res.code.lang) + '</span></div>';
  const btns = $$('[data-expand]', el).filter(x => x.dataset.expand === String(a));
  if (btns.length) { const hunk = btns[0].closest('.hunk'); if (hunk) hunk.outerHTML = html; }
}

function moveCur(dir) {
  const list = filteredChanges();
  if (!list.length) return;
  S.cur = Math.min(list.length - 1, Math.max(0, S.cur + dir));
  if (S.mode === 'registry') {
    markCur();
    const el = $('#chg-' + S.cur);
    if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } else {
    renderResults();
    if(S.res.schemaVersion===1){const el=$('[data-change-id="'+list[S.cur].id+'"]');if(el)el.scrollIntoView({block:'nearest'});}
  }
  updateCounter();
}

function markCur() {
  $$('.chg', $('#resRoot')).forEach(el => el.classList.toggle('cur', parseInt(el.dataset.idx, 10) === S.cur));
}

function updateCounter() {
  const list = filteredChanges();
  const cnt = $('.nav-count .cnt');
  if (cnt) cnt.textContent = list.length ? (S.cur + 1) + ' / ' + list.length : '0 / 0';
}

function doAct(act, idx) {
  if (act === 'resetf') { S.filter = 'all'; S.q = ''; S.cur = 0; renderResults(); return; }
  if (act === 'qclear') { S.q = ''; S.cur = 0; renderResults(); return; }
  if (act === 'ctx') {
    const card = $('#chg-' + idx);
    if (card) card.classList.toggle('open');
    return;
  }
  if (act === 'copy') {
    const c = filteredChanges()[idx];
    if (!c) return;
    const txt = 'Изменение ' + c.n + ' · ' + TNAMES[c.type] + '\nМесто: ' + ((c.loc && (c.loc.sec + ' ' + (c.loc.num ? 'п. ' + c.loc.num : ''))) || '') + '\nБыло: ' + (c.oldText || '—') + '\nСтало: ' + (c.newText || '—');
    copyText(txt);
    return;
  }
  if (act === 'export') { openExport(); return; }
  if (act === 'comparative') { openComparative(); return; }
}

function copyText(txt) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => toast('Скопировано в буфер обмена', 'ok')).catch(() => fallbackCopy(txt));
  } else fallbackCopy(txt);
}
function fallbackCopy(txt) {
  const ta = document.createElement('textarea');
  ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); toast('Скопировано в буфер обмена', 'ok'); } catch (e) { toast('Не удалось скопировать', 'err'); }
  ta.remove();
}

/* меню дополнительных действий на мобильных */
function openResMenu() {
  const res = S.res;
  if (!res) return;
  $('#drawerTitle').textContent = 'Действия с результатами';
  const flt = S.filter === 'all' ? 'все изменения' : TNAMES[S.filter];
  $('#drawerBody').innerHTML =
    '<div style="display:flex;flex-direction:column;gap:7px">' +
      '<button class="btn btn-lg btn-primary" data-mact="export">' + ico('i-save') + 'Сохранить результаты</button>' +
      '<button class="btn btn-lg btn-soft" data-mact="comparative">' + ico('i-comment') + 'Сравнительный документ</button>' +
      '<button class="btn btn-lg" data-mact="new">' + ico('i-plus') + 'Новое сравнение</button>' +
      '<button class="btn btn-lg" data-mact="search">' + ico('i-search') + 'Поиск по изменениям</button>' +
      '<button class="btn btn-lg" data-mact="resetf">' + ico('i-filter') + 'Сбросить фильтры</button>' +
      '<p class="hint" style="margin-top:4px">Документы: ' + esc(res.docA.name) + ' → ' + esc(res.docB.name) + '<br>Показано: ' + flt + ' · ' + filteredChanges().length + ' из ' + res.changes.length + '</p>' +
    '</div>';
  $('#drawer').classList.add('on');
  $('#overlay').classList.add('on');
  $('#drawerBody').onclick = function (e) {
    const b = e.target.closest('[data-mact]');
    if (!b) return;
    const a = b.dataset.mact;
    closeModal();
    if (a === 'export') openExport();
    else if (a === 'comparative') openComparative();
    else if (a === 'new') goScreen('new');
    else if (a === 'resetf') { S.filter = 'all'; S.q = ''; S.cur = 0; renderResults(); }
    else if (a === 'search') { const i = $('#resSearch'); if (i) i.focus(); }
  };
}
